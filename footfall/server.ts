// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// POST /api/footfall (core/endpoint.ts). Node only. The route file, pages/api/footfall.ts, must also export, literally:
//     export const config = { api: { bodyParser: false } };
// Nothing about a visitor is logged. The answer is 204, except 503 for a forget that was not stored.
import type { NextApiHandler, NextApiRequest } from 'next';
import { dailyEventFile } from './adapters/daily-event-file';
import { memoryVisits } from './adapters/memory-visits';
import { nodeRandom } from './adapters/node-random';
import { systemClock } from './adapters/system-clock';
import { isBot } from './core/bots';
import { dayOf, timeOf } from './core/days';
import type { SentEvent, StoredEvent } from './core/events';
import { ADDRESS_EVENTS_PER_DAY, ADDRESS_EVENTS_PER_MINUTE, ADDRESS_FORGETS_PER_HOUR, HOUR, MINUTE, take } from './core/limit';
import { buildName } from './core/text';
import { clientAddress, header, optedOut, sameOrigin } from './core/request';
import { accept, type Accepted } from './core/validate';
import type { Clock } from './ports/clock';
import type { EventFile } from './ports/event-file';
import type { Random } from './ports/random';
import type { Visit, VisitMemory } from './ports/visit-memory';

export const MAX_BODY_BYTES = 4096;

export interface RecorderOptions {
    site: string;
    build: string;
    routes: readonly string[];
    normalised?: readonly string[];
    actions?: readonly string[];
    /** Whether a page matching a variable route exists. Synchronous, given the decoded, normalised path. */
    known?: (path: string) => boolean;
    dir?: string;
    onAction?: (action: { name: string; page: string }) => void;
}

export interface ServerPorts {
    clock: Clock;
    random: Random;
    visits: VisitMemory;
    file: EventFile;
}

/** The body as text, or null when it is over the limit or never arrived. */
function readBody(req: NextApiRequest): Promise<string | null | 'too-large'> {
    if (Number(header(req.headers, 'content-length')) > MAX_BODY_BYTES) {
        req.resume();
        return Promise.resolve('too-large');
    }
    // A route file without the `config` export has had its body parsed already.
    if (req.readableEnded || req.body !== undefined) {
        const body: unknown = req.body;
        const text = Buffer.isBuffer(body) ? body.toString('utf8') : typeof body === 'string' ? body : JSON.stringify(body || null);
        return Promise.resolve(Buffer.byteLength(text) > MAX_BODY_BYTES ? 'too-large' : text);
    }
    return new Promise((resolve) => {
        const chunks: Buffer[] = [];
        let size = 0;
        let done = false;
        const finish = (result: string | null | 'too-large') => {
            if (done) return;
            done = true;
            clearTimeout(timer);
            resolve(result);
        };
        const timer = setTimeout(() => finish(null), 5000);
        req.on('data', (chunk: Buffer | string) => {
            if (done) return;
            const bytes = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
            size += bytes.length;
            if (size > MAX_BODY_BYTES) finish('too-large');
            else chunks.push(bytes);
        });
        req.on('end', () => finish(Buffer.concat(chunks).toString('utf8')));
        req.on('error', () => finish(null));
        req.on('aborted', () => finish(null));
    });
}

export function createVisitsHandler(options: RecorderOptions, ports: Partial<ServerPorts> = {}): NextApiHandler {
    const dir = options.dir !== undefined ? options.dir : process.env.FOOTFALL_DIR;
    const clock = ports.clock || systemClock;
    const random = ports.random || nodeRandom;
    const visits = ports.visits || memoryVisits();
    const file = ports.file || (dir ? dailyEventFile(dir) : null);

    const build = buildName(options.build);

    /** The lines to write for one request that is allowed to record. */
    function lines(accepted: Accepted, address: string, userAgent: string, now: number) {
        const stored: StoredEvent[] = [];
        const forgetful = accepted.events.some((event) => event.kind === 'forget');
        const from = visits.address(address, now);
        // A request to be forgotten needs no visit; it has a limit of its own.
        const forgets = forgetful && !!from
            && take(from.forgets, 1, now, ADDRESS_FORGETS_PER_HOUR, HOUR) === 1;
        // A leave alone starts no visit: its view was counted under another one, before midnight or on another network.
        const known = from && accepted.events.some((event) => event.kind !== 'forget')
            ? visits.find(address, userAgent, now, false) : null;
        const others = accepted.events.filter((event) => event.kind !== 'forget' && (known || event.kind !== 'leave'));
        const visit = known || (others.length && from ? visits.find(address, userAgent, now, true) : null);
        let allowed = visit && from && others.length
            ? take(from.day, take(from.events, take(visit, others.length, now), now, ADDRESS_EVENTS_PER_MINUTE, MINUTE),
                now, ADDRESS_EVENTS_PER_DAY, Infinity) : 0;
        accepted.events.forEach((event: SentEvent) => {
            if (event.kind === 'forget') {
                if (!forgets) return;
            } else {
                if (!visit || allowed < 1 || others.indexOf(event) < 0) return;
                allowed--;
            }
            const line = {
                v: 1, id: random.hex(8), t: timeOf(now), site: options.site, build, kind: event.kind,
            } as StoredEvent;
            if (event.kind === 'forget') {
                line.browser = accepted.browser;
            } else {
                line.visit = (visit as { visit: string }).visit;
                if (accepted.browser) line.browser = accepted.browser;
                line.device = accepted.device;
                if (accepted.signedIn !== undefined) line.signedIn = accepted.signedIn;
                Object.assign(line, event);
                if (event.view) line.view = visits.view(visit as Visit, event.view, now);
            }
            stored.push(line);
        });
        return stored;
    }

    function tellTrace(stored: StoredEvent[]): void {
        const onAction = options.onAction;
        if (!onAction) return;
        stored.forEach((event) => {
            if (event.kind !== 'action') return;
            try {
                const result: unknown = onAction({ name: event.name as string, page: event.page as string });
                if (result && typeof (result as Promise<unknown>).then === 'function') {
                    (result as Promise<unknown>).then(undefined, () => undefined);
                }
            } catch (e) {
                // the counting of actions elsewhere is not this request's concern
            }
        });
    }

    return async function visitsHandler(req, res) {
        // A request to be forgotten is told 503 until its line is written; every other one 204.
        let owed = false;
        const answer = (status: number) => {
            if (!res.writableEnded) res.status(status).end();
        };
        try {
            if (req.method !== 'POST') {
                res.setHeader('Allow', 'POST');
                res.status(405).end();
                return;
            }
            const text = await readBody(req);
            if (text === 'too-large') {
                res.setHeader('Connection', 'close');
                res.status(413).end();
                return;
            }
            // A body that never arrived may have been a forget.
            if (text === null) return answer(503);
            const headers = req.headers;
            const userAgent = header(headers, 'user-agent');
            if (!sameOrigin(headers) || isBot(userAgent)) return answer(204);
            const accepted = accept(text, {
                routes: options.routes,
                normalised: options.normalised || [],
                actions: options.actions || [],
                known: options.known,
                host: header(headers, 'host'),
            });
            // Do Not Track and Global Privacy Control: a withdrawal, and nothing else.
            if (optedOut(headers)) accepted.events = accepted.events.filter((event) => event.kind === 'forget');
            owed = accepted.events.some((event) => event.kind === 'forget');
            if (!owed) answer(204);
            if (!file || !accepted.events.length) return answer(owed ? 503 : 204);
            const now = clock.now();
            const address = clientAddress(headers, req.socket && req.socket.remoteAddress);
            const stored = lines(accepted, address, userAgent, now);
            tellTrace(stored);
            const day = dayOf(now);
            const write = (forget: boolean) => {
                const part = stored.filter((line) => (line.kind === 'forget') === forget);
                if (!part.length) return Promise.resolve(false);
                return file.append(day, part.map((line) => JSON.stringify(line)), forget);
            };
            const forgotten = owed ? write(true) : undefined;
            const rest = write(false);
            // A forget that a limit dropped is as unwritten as one the disk refused.
            if (forgotten) answer((await forgotten) ? 204 : 503);
            await rest;
        } catch (e) {
            // Nothing is logged: an error here could carry what the visitor sent.
            try {
                answer(owed ? 503 : 204);
            } catch (ignored) {
                // the response is already gone
            }
        }
    };
}
