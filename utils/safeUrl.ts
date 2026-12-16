/**
 * Links that users (or servers acting for them) can store, such as a faction's
 * Discord invite or a profile picture, end up as an href or an image src. A
 * `javascript:` or `data:` value there runs in the visitor's browser, so every
 * such link goes through this check at render time as well as on the server.
 */

/** The normalised URL if `value` is an absolute http(s) URL with a host; otherwise null. */
export const safeHttpUrl = (value: unknown): string | null => {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = value.trim();
    // Spaces and control characters never belong in a link (and the URL parser would
    // silently strip tabs/newlines, e.g. "java\nscript:").
    if (trimmed === '' || trimmed.length > 2048 || /[\u0000- \u007f]/.test(trimmed)) {
        return null;
    }
    try {
        const url = new URL(trimmed);
        if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.hostname === '') {
            return null;
        }
        return url.href;
    } catch {
        return null;
    }
};
