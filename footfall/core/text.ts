// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
export const MAX_BUILD = 64;

/** Control and invisible format characters, which the compiler refuses. */
export const UNPRINTABLE = /[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u206f\ud800-\udfff\ufeff]/;

/** The site's version as it is written: printable, at most 64 characters, never empty. */
export function buildName(build: unknown): string {
    const text = String(build || '').split(UNPRINTABLE).join('').slice(0, MAX_BUILD);
    return text || 'unknown';
}
