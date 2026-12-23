// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// Errors and slow loads. A message or a stack is never part of either.

export const MAX_SCRIPT_ERRORS = 5;

const ERROR_NAME = /^[A-Za-z]{0,40}(Error|Exception)$/;
const DETAIL = /^[A-Za-z]{0,40}(Error|Exception) [A-Za-z0-9._\[\]-]{1,80}\.(js|mjs|cjs):\d{1,7}$/;

/** `ErrorName file.js:line`, or undefined for anything but a script file of this site. */
export function errorDetail(name: unknown, file: unknown, line: unknown, origin: string): string | undefined {
    // A page address as the file (an inline script) or an extension's script is left out.
    if (typeof file !== 'string' || file.indexOf(origin + '/') !== 0) return undefined;
    const path = file.split(/[?#]/)[0];
    let base = path.slice(path.lastIndexOf('/') + 1);
    try {
        base = decodeURIComponent(base);
    } catch (e) {
        return undefined;
    }
    const kind = typeof name === 'string' && ERROR_NAME.test(name) ? name : 'Error';
    const detail = kind + ' ' + base + ':' + String(line);
    return isErrorDetail(detail) ? detail : undefined;
}

export function isErrorDetail(detail: string): boolean {
    return DETAIL.test(detail);
}

export const SLOW_LOADS: readonly string[] = ['4-8', '8-15', '15+'];

/** The slow-load bucket for a load time in milliseconds; undefined when it was not slow. */
export function slowBucket(ms: number): string | undefined {
    if (!(ms >= 4000)) return undefined;
    if (ms < 8000) return '4-8';
    return ms < 15000 ? '8-15' : '15+';
}
