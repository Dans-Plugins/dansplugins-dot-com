import type {CacheTimings} from '../core/backgroundCache';

/** bStats' and SpigotMC's figures change slowly and are decorative, so an old one is shown at once. */
export const DECORATIVE_FIGURES: CacheTimings = {
    ttlMs: 10 * 60 * 1_000,
    retryMs: 60 * 1_000,
    coldWaitMs: 1_000,
    staleWaitMs: 0
};

/**
 * trace's figures are what the usage pages are about, so a page waits a while
 * for the newest. trace's summary has been seen taking 17–20 s, so it does not
 * wait for as long as a request may take.
 */
export const USAGE_FIGURES: CacheTimings = {
    ttlMs: 10 * 60 * 1_000,
    retryMs: 60 * 1_000,
    coldWaitMs: 3_000,
    staleWaitMs: 3_000
};
