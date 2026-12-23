/**
 * A per-process cache for decorative figures read from someone else's API, that
 * never makes a page wait for a refresh.
 *
 * - A fresh value is served as it is.
 * - An old one is served too, and refreshed in the background, so it is the
 *   next render that shows the new figure.
 * - A key never answered for is waited for, but only for `coldWaitMs`: the
 *   render goes ahead without it and the request carries on for the next one.
 *
 * A load that comes back empty keeps the last good value (stale beats blank)
 * and is tried again after `retryMs`: soon enough that one bad moment does not
 * hide a figure for long, and not on every render.
 */
export interface BackgroundCache<T> {
    /** One value per key, `undefined` where there is none to show. Never rejects. */
    getMany(keys: readonly string[], concurrency?: number): Promise<Map<string, T | undefined>>;
    /** Test hook: forget everything, and ignore any load still running. */
    clear(): void;
}

export interface BackgroundCacheOptions {
    /** How long a loaded value is fresh. */
    ttlMs: number;
    /** How long after a load that came back empty the key is tried again. */
    retryMs: number;
    /** The longest a caller waits for keys never loaded before. */
    coldWaitMs: number;
}

interface Entry<T> {
    value: T | undefined;
    refreshAt: number;
}

/** @param load Reads one key's value; `undefined` when it has none or could not be read. */
export function createBackgroundCache<T>(
    load: (key: string) => Promise<T | undefined>,
    {ttlMs, retryMs, coldWaitMs}: BackgroundCacheOptions
): BackgroundCache<T> {
    // Replaced, not emptied, by clear(): a load still running then writes to
    // the maps it started with, which nothing reads any more.
    let state = {entries: new Map<string, Entry<T>>(), inFlight: new Map<string, Promise<void>>()};

    const loadInto = async ({entries}: typeof state, key: string): Promise<void> => {
        let loaded: T | undefined;
        try {
            loaded = await load(key);
        } catch (error) {
            console.error(`Error refreshing cached figure ${key}:`, error);
        }
        entries.set(key, {
            value: loaded ?? entries.get(key)?.value,
            refreshAt: Date.now() + (loaded === undefined ? retryMs : ttlMs)
        });
    };

    // Starts loading `keys`, `concurrency` at a time: whichever load finishes
    // first makes room for the next key, so one that hangs holds up no other.
    // Every key is marked in flight before any load starts, so a second render
    // that arrives meanwhile joins these instead of asking again.
    const refresh = (keys: readonly string[], concurrency: number): void => {
        const current = state;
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
        const entry = state.entries.get(key);
        return !state.inFlight.has(key) && (!entry || Date.now() >= entry.refreshAt);
    };

    return {
        async getMany(keys, concurrency = 5) {
            const unique = Array.from(new Set(keys));
            refresh(unique.filter(isDue), concurrency);

            const cold = unique.filter((key) => !state.entries.has(key));
            if (cold.length > 0) {
                await atMost(coldWaitMs, Promise.all(cold.map((key) => state.inFlight.get(key))));
            }
            return new Map(unique.map((key) => [key, state.entries.get(key)?.value]));
        },
        clear() {
            state = {entries: new Map(), inFlight: new Map()};
        }
    };
}

/** Waits for `work`, but no longer than `ms`. */
async function atMost(ms: number, work: Promise<unknown>): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>((resolve) => { timer = setTimeout(resolve, ms); });
    try {
        await Promise.race([work, timeout]);
    } finally {
        clearTimeout(timer);
    }
}

/** The timings bStats' and SpigotMC's figures share: they change slowly and are decorative. */
export const DECORATIVE_FIGURES: BackgroundCacheOptions = {
    ttlMs: 10 * 60 * 1_000,
    retryMs: 60 * 1_000,
    coldWaitMs: 1_000
};
