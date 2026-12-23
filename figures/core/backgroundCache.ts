import type {Reading} from '../model/Reading';

/**
 * A cache for figures read from someone else's API, that never makes a page
 * wait long for them.
 *
 * - A fresh value is served as it is.
 * - An old one is refreshed in the background. A caller waits for the new one
 *   for `staleWaitMs` at most (0: not at all), then gets the old one.
 * - A key never answered for is waited for, but only for `coldWaitMs`: the
 *   render goes ahead without it and the request carries on for the next one.
 *
 * A load that brings no value keeps the last good one (stale beats blank). One
 * that was not answered is tried again after `retryMs`: soon enough that one
 * bad moment does not hide a figure for long, and not on every render.
 */
export interface BackgroundCache<T> {
    /** One value per key, `undefined` where there is none to show. Never rejects. */
    getMany(keys: readonly string[], concurrency?: number): Promise<Map<string, T | undefined>>;
    /** Test hook: forget everything, and ignore any load still running. */
    clear(): void;
}

export interface CacheTimings {
    /** How long an answer is fresh. */
    ttlMs: number;
    /** How long after a load that was not answered the key is tried again. */
    retryMs: number;
    /** The longest a caller waits for keys never loaded before. */
    coldWaitMs: number;
    /** The longest a caller waits for a newer value than the one it could have at once. */
    staleWaitMs: number;
}

interface Entry<T> {
    value: T | undefined;
    refreshAt: number;
}

/** What a cache knows. Handed in when several caches are to share it. */
export interface CacheMemory<T> {
    entries: Map<string, Entry<T>>;
    inFlight: Map<string, Promise<void>>;
}

export const emptyMemory = <T>(): CacheMemory<T> => ({entries: new Map(), inFlight: new Map()});

/** @param load Reads one key's value. */
export function createBackgroundCache<T>(
    load: (key: string) => Promise<Reading<T>>,
    {ttlMs, retryMs, coldWaitMs, staleWaitMs}: CacheTimings,
    memory: CacheMemory<T> = emptyMemory()
): BackgroundCache<T> {
    const loadInto = async ({entries}: CacheMemory<T>, key: string): Promise<void> => {
        let reading: Reading<T> = {answered: false, value: undefined};
        try {
            reading = await load(key);
        } catch (error) {
            console.error(`Error refreshing cached figure ${key}:`, error);
        }
        entries.set(key, {
            value: reading.value ?? entries.get(key)?.value,
            refreshAt: Date.now() + (reading.answered ? ttlMs : retryMs)
        });
    };

    // Starts loading `keys`, `concurrency` at a time: whichever load finishes
    // first makes room for the next key, so one that hangs holds up no other.
    // Every key is marked in flight before any load starts, so a second render
    // that arrives meanwhile joins these instead of asking again.
    const refresh = (keys: readonly string[], concurrency: number): void => {
        // The maps as they are now: clear() replaces them, so a load still
        // running then writes where nothing reads any more.
        const current = {...memory};
        const queue = keys.map((key) => {
            let finish = () => {};
            current.inFlight.set(key, new Promise<void>((resolve) => { finish = resolve; }));
            return {key, finish};
        });
        const work = async (): Promise<void> => {
            for (let next = queue.shift(); next; next = queue.shift()) {
                await loadInto(current, next.key);
                current.inFlight.delete(next.key);
                next.finish();
            }
        };
        Array.from({length: Math.max(1, concurrency)}, work);
    };

    const isDue = (key: string): boolean => {
        const entry = memory.entries.get(key);
        return !memory.inFlight.has(key) && (!entry || Date.now() >= entry.refreshAt);
    };

    return {
        async getMany(keys, concurrency = 5) {
            const unique = Array.from(new Set(keys));
            refresh(unique.filter(isDue), concurrency);

            const loading = unique.filter((key) => memory.inFlight.has(key));
            const loads = (some: string[]) => some.map((key) => memory.inFlight.get(key));
            await Promise.all([
                atMost(coldWaitMs, loads(loading.filter((key) => !memory.entries.has(key)))),
                atMost(staleWaitMs, loads(loading.filter((key) => memory.entries.has(key))))
            ]);
            return new Map(unique.map((key) => [key, memory.entries.get(key)?.value]));
        },
        clear() {
            Object.assign(memory, emptyMemory<T>());
        }
    };
}

/** Waits for all of `work`, but no longer than `ms`. */
async function atMost(ms: number, work: readonly (Promise<void> | undefined)[]): Promise<void> {
    if (ms <= 0 || work.length === 0) {
        return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>((resolve) => { timer = setTimeout(resolve, ms); });
    try {
        await Promise.race([Promise.all(work), timeout]);
    } finally {
        clearTimeout(timer);
    }
}
