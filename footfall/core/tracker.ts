// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// The browser side's rules: when a view starts and ends, what is sent, and who
// is asked. Everything it touches is a port; nothing here reads the DOM.
import type { Clock } from '../ports/clock';
import type { Random } from '../ports/random';
import type { Storage } from '../ports/storage';
import type { Transport } from '../ports/transport';
import { scrollBucket, secsBucket } from './buckets';
import { CONSENT_KEY, FORGET_KEY, readConsent, readToForget, storedId, writeConsent, type Consent } from './consent';
import type { Device, SentBody, SentEvent } from './events';
import { followed, type Link } from './links';
import { cleanPath, UNKNOWN_PAGE } from './page';
import { errorDetail, MAX_SCRIPT_ERRORS, slowBucket } from './problems';
import { referrerHost, sameSitePath } from './referrer';

const SEEN_KEY = 'footfall-seen';
const DISMISSED_KEY = 'footfall-dismissed';
const MAX_WAITING = 20;

export interface Ports {
    clock: Clock;
    random: Random;
    /** Lasts until the visitor clears it: the answer and, after a yes, the id. */
    storage: Storage;
    /** Lasts as long as the tab: how many pages have been seen. */
    session: Storage;
    transport: Transport;
}

export interface Here {
    host: string;
    origin: string;
    referrer: string;
    device(): Device;
    visible(): boolean;
}

export interface Answer {
    /** `off`: Do Not Track or Global Privacy Control. `unavailable`: the browser keeps nothing. */
    state: 'off' | 'unavailable' | 'unasked' | 'yes' | 'no';
    ask: boolean;
    /** An earlier yes is stored while the browser asks not to be tracked; it can still be withdrawn. */
    withdrawable?: boolean;
}

interface View {
    path: string;
    visibleMs: number;
    since: number | null;
    depth: number;
    left: boolean;
    /** Tells this view's leaves apart from another view's; empty without a good random source. */
    id: string;
    /** The ranges last sent. */
    sent: string;
}

export function createTracker(ports: Ports, here: Here, off: boolean) {
    let signedIn: boolean | undefined;
    let current: View | null = null;
    /** The path on screen, view or not-found, so that a repeated report of it does nothing. */
    let shown: string | null = null;
    let loaded = false;
    let started = false;
    let seen = 0;
    let dismissed = false;
    const errors: string[] = [];
    let slowSent = false;
    const waiting: string[] = [];
    const listeners: Array<() => void> = [];

    function changed(): void {
        listeners.slice().forEach((listener) => listener());
    }

    function toForget(): string[] {
        return readToForget(ports.storage.get(FORGET_KEY));
    }

    /** Noted as owed before the id is dropped, so that it cannot be lost in between. */
    function owe(id: string, instead: Consent): void {
        ports.storage.set(FORGET_KEY, JSON.stringify(toForget().filter((other) => other !== id).concat(id)));
        ports.storage.set(CONSENT_KEY, writeConsent(instead));
    }

    /** A yes past its twelve months: the id is removed and owed as a forget. */
    function lapse(): string | null {
        const stored = ports.storage.get(CONSENT_KEY);
        const id = storedId(stored);
        if (!id || readConsent(stored, ports.clock.now()).answer === 'yes') return null;
        owe(id, { answer: 'unasked' });
        return id;
    }

    function consent(): Consent {
        const lapsed = lapse();
        if (lapsed) sendForget(lapsed);
        return readConsent(ports.storage.get(CONSENT_KEY), ports.clock.now());
    }

    function send(events: SentEvent[], leaving: boolean): void {
        if (off || !events.length) return;
        try {
            const body: SentBody = { events, device: here.device() };
            if (typeof signedIn === 'boolean') body.signedIn = signedIn;
            const answer = consent();
            if (answer.answer === 'yes') body.browser = answer.id;
            ports.transport.send(JSON.stringify(body), leaving);
        } catch (e) {
            // recording never gets in the page's way
        }
    }

    /** The one thing sent even when the browser asks not to be tracked. Kept until the server has answered 2xx. */
    function sendForget(id: string): void {
        try {
            const body: SentBody = { events: [{ kind: 'forget' }], browser: id };
            ports.transport.confirm(JSON.stringify(body), (ok) => {
                if (ok) ports.storage.set(FORGET_KEY, JSON.stringify(toForget().filter((other) => other !== id)));
            });
        } catch (e) {
            // still stored, so the next page load tries again
        }
    }

    /**
     * How long the view has been read so far. Sent whenever it stops being on screen, because a phone may never
     * say that a page is closed; again only when a range has grown, and the reader counts the longest.
     */
    function leaveEvent(): SentEvent[] {
        const view = current;
        if (!view) return [];
        const ms = view.visibleMs + (view.since === null ? 0 : ports.clock.now() - view.since);
        const secs = secsBucket(ms);
        const scroll = scrollBucket(view.depth);
        if (view.sent === secs + ' ' + scroll) return [];
        view.sent = secs + ' ' + scroll;
        const event: SentEvent = { kind: 'leave', page: view.path, secs, scroll };
        if (view.id) event.view = view.id;
        return [event];
    }

    function begin(path: string): void {
        current = { path, visibleMs: 0, since: here.visible() ? ports.clock.now() : null, depth: 0, left: false, id: ports.random.hex(4), sent: '' };
        seen = Math.max(seen, Number(ports.session.get(SEEN_KEY)) || 0) + 1;
        ports.session.set(SEEN_KEY, String(seen));
    }

    function page(): string | null {
        return current ? current.path : shown === null ? null : UNKNOWN_PAGE;
    }

    function action(name: string, target?: string): void {
        const path = page();
        if (off) return;
        if (path === null) {
            // A child's effect can run before the recorder's own first view.
            if (!target && waiting.length < MAX_WAITING) waiting.push(name);
            return;
        }
        const event: SentEvent = { kind: 'action', page: path, name };
        if (target) event.target = target;
        send([event], false);
    }

    return {
        off,
        /** Once per page load: withdrawals the server has not yet confirmed. */
        resend(): void {
            lapse();
            toForget().forEach(sendForget);
        },

        setSignedIn(value: boolean | undefined): void {
            signedIn = value;
        },

        /** A page is on screen: the first load, or an in-site navigation. */
        show(pathname: string, notFound: boolean): void {
            const path = cleanPath(pathname);
            if (off || path === null || path === shown) return;
            const events = leaveEvent();
            const previous = current ? current.path : undefined;
            const firstOfLoad = !loaded;
            loaded = true;
            shown = path;
            current = null;
            const name = notFound ? UNKNOWN_PAGE : path;
            const view: SentEvent = { kind: 'view', page: name };
            let from = previous;
            if (firstOfLoad) {
                const ref = referrerHost(here.referrer, here.host);
                if (ref) view.ref = ref;
                const inside = cleanPath(sameSitePath(here.referrer, here.origin));
                if (inside !== null && inside !== path) from = inside;
            }
            if (from !== undefined) view.from = from;
            events.push(view);
            // A missing page is not timed, so it has no leave.
            if (notFound) events.push({ kind: 'problem', page: name, problem: 'not-found', detail: path });
            else begin(path);
            send(events, false);
            waiting.splice(0).forEach((name) => action(name));
            started = true;
            changed();
        },

        /** The page is being put away, for good or into the back/forward cache. */
        hide(): void {
            send(leaveEvent(), true);
            if (current) current.left = true;
        },

        /** Out of the back/forward cache: seen again, so a new view with its own timing and leave. */
        restore(): void {
            if (off || !current || !current.left) return;
            const path = current.path;
            begin(path);
            send([{ kind: 'view', page: path }], false);
            changed();
        },

        visibility(visible: boolean): void {
            if (!current) return;
            if (!visible && current.since !== null) {
                current.visibleMs += ports.clock.now() - current.since;
                current.since = null;
                send(leaveEvent(), true);
            } else if (visible && current.since === null) {
                current.since = ports.clock.now();
            }
        },

        depth(share: number): void {
            if (current && share > current.depth) current.depth = share;
        },

        click(link: Link): void {
            if (off || page() === null) return;
            const what = followed(link, here.host);
            if (what) action(what.name, what.target);
        },

        action(name: string): void {
            if (!/^[a-z0-9-]{1,40}$/.test(name) || name === 'outbound' || name === 'download') return;
            action(name);
        },

        scriptError(name: unknown, file: unknown, line: unknown): void {
            const path = page();
            if (off || path === null || errors.length >= MAX_SCRIPT_ERRORS) return;
            const detail = errorDetail(name, file, line, here.origin);
            if (!detail || errors.indexOf(detail) >= 0) return;
            errors.push(detail);
            send([{ kind: 'problem', page: path, problem: 'script-error', detail }], false);
        },

        loadTook(ms: number): void {
            const path = page();
            const bucket = slowBucket(ms);
            if (off || slowSent || path === null || !bucket) return;
            slowSent = true;
            send([{ kind: 'problem', page: path, problem: 'slow-load', detail: bucket }], false);
        },

        answer(): Answer {
            if (off) {
                return consent().answer === 'yes' ? { state: 'off', ask: false, withdrawable: true } : { state: 'off', ask: false };
            }
            if (!ports.storage.works()) return { state: 'unavailable', ask: false };
            const state = consent().answer;
            const pages = Math.max(seen, Number(ports.session.get(SEEN_KEY)) || 0);
            const ask = started && state === 'unasked' && pages >= 2
                && !dismissed && !ports.session.get(DISMISSED_KEY);
            return { state, ask };
        },

        choose(yes: boolean): void {
            const before = consent();
            // Under Do Not Track only a withdrawal means anything.
            if (off && (yes || before.answer !== 'yes')) return;
            if (yes) {
                if (before.answer !== 'yes') {
                    const id = ports.random.hex(16);
                    if (id) ports.storage.set(CONSENT_KEY, writeConsent({ answer: 'yes', id, at: ports.clock.now() }));
                }
            } else {
                if (before.answer === 'yes') {
                    owe(before.id, { answer: 'no' });
                    sendForget(before.id);
                } else {
                    ports.storage.set(CONSENT_KEY, writeConsent({ answer: 'no' }));
                }
            }
            changed();
        },

        /** Closed without answering: not asked again in this tab, and nothing is kept. */
        dismiss(): void {
            dismissed = true;
            ports.session.set(DISMISSED_KEY, '1');
            changed();
        },

        subscribe(listener: () => void): () => void {
            listeners.push(listener);
            return () => {
                const at = listeners.indexOf(listener);
                if (at >= 0) listeners.splice(at, 1);
            };
        },
    };
}

export type Tracker = ReturnType<typeof createTracker>;
