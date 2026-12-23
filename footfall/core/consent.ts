// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// The visitor's answer about remembering this browser, as stored text.
import { isBrowserId } from './validate';

export const CONSENT_KEY = 'footfall';
/** Ids withdrawn but not yet confirmed by the server. Only ever sent in a forget. */
export const FORGET_KEY = 'footfall-forget';
const MAX_TO_FORGET = 10;
export const YES_LASTS_MS = 365 * 86400000;

export type Consent =
    | { answer: 'unasked' }
    | { answer: 'no' }
    | { answer: 'yes'; id: string; at: number };

export function readConsent(stored: string | null, now: number): Consent {
    try {
        const value = stored ? JSON.parse(stored) : null;
        if (value && value.answer === 'no') return { answer: 'no' };
        if (value && value.answer === 'yes' && isBrowserId(value.id) && typeof value.at === 'number'
            && now - value.at < YES_LASTS_MS && value.at - now < 86400000) {
            return { answer: 'yes', id: value.id, at: value.at };
        }
    } catch (e) {
        // unreadable is the same as never asked
    }
    return { answer: 'unasked' };
}

/** The id of any stored yes, however old. */
export function storedId(stored: string | null): string | null {
    try {
        const value = stored ? JSON.parse(stored) : null;
        return value && value.answer === 'yes' && isBrowserId(value.id) ? value.id : null;
    } catch (e) {
        return null;
    }
}

export function readToForget(stored: string | null): string[] {
    try {
        const value: unknown = stored ? JSON.parse(stored) : [];
        return Array.isArray(value) ? value.filter(isBrowserId).slice(-MAX_TO_FORGET) : [];
    } catch (e) {
        return [];
    }
}

export function writeConsent(consent: Consent): string {
    return JSON.stringify(consent);
}
