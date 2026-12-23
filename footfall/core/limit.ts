// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
export const EVENTS_PER_MINUTE = 120;
export const ADDRESS_EVENTS_PER_MINUTE = 600;
export const ADDRESS_FORGETS_PER_HOUR = 10;
export const ADDRESS_EVENTS_PER_DAY = 5000;
export const ADDRESS_VISITS_PER_DAY = 200;
export const MINUTE = 60000;
export const HOUR = 3600000;

export interface Window {
    windowStart: number;
    count: number;
}

/** What is held, in memory only, about one address for one day. */
export interface AddressRecord {
    newVisits: number;
    events: Window;
    /** Events over the whole day: the record itself lasts no longer. */
    day: Window;
    forgets: Window;
}

/** How many of `wanted` may still be recorded in this window, counting them. */
export function take(window: Window, wanted: number, now: number, limit = EVENTS_PER_MINUTE, length = MINUTE): number {
    if (now - window.windowStart >= length || now < window.windowStart) {
        window.windowStart = now;
        window.count = 0;
    }
    const allowed = Math.max(0, Math.min(wanted, limit - window.count));
    window.count += allowed;
    return allowed;
}
