// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// Paths and routes: what may be written as `page`, `from` and a not-found `detail`.

import { UNPRINTABLE } from './text';

export const UNKNOWN_PAGE = '(unknown)';
export const MAX_PATH = 200;

export interface Routes {
    routes: readonly string[];
    normalised: readonly string[];
    /** Whether a page with a variable part exists, given its plain path. Without it, none is known. */
    known?: (path: string) => boolean;
}

/** The path and nothing else: no query, fragment or trailing slash. `null` for anything that is not a path. */
export function cleanPath(input: unknown): string | null {
    if (typeof input !== 'string' || input.charAt(0) !== '/') return null;
    let path = input;
    const cut = path.search(/[?#]/);
    if (cut >= 0) path = path.slice(0, cut);
    if (UNPRINTABLE.test(path)) return null;
    path = path.replace(/\/{2,}/g, '/');
    if (path.length > MAX_PATH) path = path.slice(0, MAX_PATH);
    if (path.length > 1 && path.charAt(path.length - 1) === '/') path = path.slice(0, -1);
    return path;
}

function escape(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A route in Next.js syntax as a pattern over cleaned paths. */
export function routePattern(route: string, flags?: string): RegExp {
    if (route === '/') return /^\/$/;
    const segments = route.split('/').filter(Boolean).map((segment) => {
        if (/^\[\[\.\.\.[^\]]+\]\]$/.test(segment)) return '(?:/.*)?';
        if (/^\[\.\.\.[^\]]+\]$/.test(segment)) return '/.+';
        if (/^\[[^\]]+\]$/.test(segment)) return '/[^/]+';
        return '/' + escape(segment);
    });
    return new RegExp('^' + segments.join('') + '$', flags);
}

function first(list: readonly string[], test: (item: string) => boolean): string | undefined {
    return list.filter(test)[0];
}

const SEGMENT = /^[a-z0-9][a-z0-9._-]{0,63}$/i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/** Percent-decoding until nothing changes, then NFKC. `null` when it cannot be read. */
export function plain(text: string): string | null {
    let value = text;
    try {
        for (let i = 0; i < 8; i++) {
            const next = decodeURIComponent(value);
            if (next === value) break;
            value = next;
        }
        return value.normalize('NFKC');
    } catch (e) {
        return null;
    }
}

/** The path with its variable segments spelt plainly, or null if one of them could be about a person. */
function safePath(path: string, route: string): string | null {
    const parts = route.split('/').filter(Boolean);
    const segments = path.split('/').filter(Boolean);
    let variable = false;
    const out: string[] = [];
    for (let i = 0; i < segments.length; i++) {
        const part = parts[Math.min(i, parts.length - 1)];
        // Past a catch-all's place every segment is variable.
        variable = variable || /^\[{1,2}\.\.\./.test(part);
        if (!variable && part.charAt(0) !== '[') {
            out.push(segments[i]);
            continue;
        }
        const value = plain(segments[i]);
        if (value === null || !SEGMENT.test(value) || IPV4.test(value)) return null;
        out.push(value);
    }
    return '/' + out.join('/');
}

/** What is recorded as `page` or `from` for a cleaned path. */
export function pageName(path: string, site: Routes): string {
    // A route with no variable part, spelt exactly, names nobody.
    if (site.routes.indexOf(path) >= 0 && path.indexOf('[') < 0) return path;
    // Without regard to case: erring towards the route is the private direction.
    const normalised = first(site.normalised, (route) => routePattern(route, 'i').test(path));
    if (normalised !== undefined) return normalised;
    const route = first(site.routes, (candidate) => routePattern(candidate).test(path));
    if (route === undefined) return UNKNOWN_PAGE;
    const safe = safePath(path, route);
    // Looking like a plain name is not enough: a name in a made-up address looks like one too.
    return safe !== null && safe.length <= MAX_PATH && isKnown(safe, site) ? safe : route;
}

function isKnown(path: string, site: Routes): boolean {
    try {
        return !!site.known && site.known(path) === true;
    } catch (e) {
        return false;
    }
}

/** The `detail` of a not-found: the first segment, only when the site's own routes begin with it. */
export function notFoundDetail(path: string, site: Routes): string | undefined {
    const segment = path.split('/')[1];
    if (!segment || segment.charAt(0) === '[') return undefined;
    return site.routes.some((route) => route.split('/')[1] === segment) ? '/' + segment : undefined;
}
