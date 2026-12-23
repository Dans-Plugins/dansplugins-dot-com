// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// One file a day, appended one request at a time, so lines never interleave.
import { promises as fs } from 'fs';
import { join } from 'path';
import { FILE_MODE, FOLDER_MODE, FORGET_RESERVE_BYTES, isExpired, MAX_FILE_BYTES } from '../core/days';
import type { EventFile } from '../ports/event-file';

const MAX_PENDING = 1000;

interface State {
    tail: Promise<void>;
    pending: number;
    reported: boolean;
    day: string;
    /** Files known to end with a newline. */
    whole: Record<string, boolean>;
}

const KEY = Symbol.for('footfall.files');
const holder = globalThis as unknown as Record<symbol, Record<string, State> | undefined>;

function stateFor(dir: string): State {
    const all = holder[KEY] || (holder[KEY] = {});
    return all[dir] || (all[dir] = { tail: Promise.resolve(), pending: 0, reported: false, day: '', whole: {} });
}

async function removeOld(dir: string, today: string): Promise<void> {
    const names = await fs.readdir(dir);
    await Promise.all(names.filter((name) => isExpired(name, today))
        .map((name) => fs.unlink(join(dir, name)).catch(() => undefined)));
}

/** A write cut short (a full disk) leaves half a line; the next line must not be joined to it. */
async function endsWhole(path: string, size: number): Promise<boolean> {
    if (size === 0) return true;
    const handle = await fs.open(path, 'r');
    try {
        const last = Buffer.alloc(1);
        await handle.read(last, 0, 1, size - 1);
        return last[0] === 10;
    } finally {
        await handle.close();
    }
}

export function dailyEventFile(
    dir: string,
    maxBytes: number = MAX_FILE_BYTES,
    reserve: number = FORGET_RESERVE_BYTES,
): EventFile {
    const state = stateFor(dir);

    async function write(day: string, lines: readonly string[], forgets: boolean): Promise<boolean> {
        const path = join(dir, day + '.jsonl');
        try {
            // The umask may have taken bits away, so what is made here is set outright.
            if (await fs.mkdir(dir, { recursive: true, mode: FOLDER_MODE })) await fs.chmod(dir, FOLDER_MODE);
            if (state.day !== day) {
                await removeOld(dir, day).catch(() => undefined);
                state.day = day;
            }
            const size = await fs.stat(path).then((s) => s.size, () => 0);
            let text = lines.map((line) => line + '\n').join('');
            if (!state.whole[path] || size === 0) {
                if (!(await endsWhole(path, size))) text = '\n' + text;
            }
            const bytes = Buffer.byteLength(text);
            const room = forgets ? reserve : 0;
            if (size + bytes > maxBytes + room) return false;
            const first = !state.whole[path];
            state.whole[path] = false;
            await fs.appendFile(path, text, { encoding: 'utf8', mode: FILE_MODE });
            if (first) await fs.chmod(path, FILE_MODE).catch(() => undefined);
            state.whole[path] = true;
            return true;
        } catch (e) {
            state.whole[path] = false;
            if (!state.reported) {
                state.reported = true;
                const code = (e as { code?: unknown }).code;
                console.error('footfall: could not write the day file (' + (typeof code === 'string' ? code : 'error')
                    + '); later failures are not reported');
            }
            return false;
        }
    }

    return {
        append(day, lines, forgets) {
            // A disk that hangs must not grow the queue without end.
            if (state.pending >= MAX_PENDING) return Promise.resolve(false);
            state.pending++;
            const written = state.tail.then(() => write(day, lines, !!forgets)).then(
                (ok) => { state.pending--; return ok; },
                () => { state.pending--; return false; },
            );
            state.tail = written.then(() => undefined);
            return written;
        },
    };
}
