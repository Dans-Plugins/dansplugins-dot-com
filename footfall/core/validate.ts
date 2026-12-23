// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// The table in docs/events.md, applied to what a browser sent. Only the fields
// a kind has are copied; an event with a field that breaks the table is dropped.
import { SCROLLS, SECS } from './buckets';
import { DEVICES } from './device';
import type { Device, SentEvent } from './events';
import { fileName } from './links';
import { cleanPath, notFoundDetail, pageName, UNKNOWN_PAGE, type Routes } from './page';
import { isErrorDetail, SLOW_LOADS } from './problems';
import { bareHost, isHostName } from './referrer';

export const MAX_EVENTS = 20;
const ACTION_NAME = /^[a-z0-9-]{1,40}$/;
const VIEW_ID = /^[0-9a-f]{8}$/;
const BROWSER_ID = /^[0-9a-f]{32}$/;

export interface Site extends Routes {
    actions: readonly string[];
    host: string;
}

export interface Accepted {
    events: SentEvent[];
    device?: Device;
    signedIn?: boolean;
    browser?: string;
}

type Raw = Record<string, unknown>;

function isObject(value: unknown): value is Raw {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function has<T>(list: readonly T[], value: unknown): value is T {
    return list.indexOf(value as T) >= 0;
}

function page(value: unknown, site: Site): string | undefined {
    if (value === UNKNOWN_PAGE) return UNKNOWN_PAGE;
    const path = cleanPath(value);
    return path === null ? undefined : pageName(path, site);
}

export function isBrowserId(value: unknown): value is string {
    return typeof value === 'string' && BROWSER_ID.test(value);
}

function acceptEvent(raw: unknown, site: Site): SentEvent | null {
    if (!isObject(raw)) return null;
    const kind = raw.kind;
    if (kind === 'forget') return { kind };
    if (kind !== 'view' && kind !== 'leave' && kind !== 'action' && kind !== 'problem') return null;
    const name = page(raw.page, site);
    if (name === undefined) return null;
    const event: SentEvent = { kind, page: name };
    if (kind === 'view') {
        if (raw.from !== undefined) {
            const from = page(raw.from, site);
            if (from === undefined) return null;
            event.from = from;
        }
        if (raw.ref !== undefined) {
            const ref = raw.ref;
            if (typeof ref !== 'string' || !isHostName(ref) || bareHost(ref) !== ref) return null;
            if (ref !== bareHost(site.host)) event.ref = ref;
        }
    } else if (kind === 'leave') {
        if (!has(SECS, raw.secs) || !has(SCROLLS, raw.scroll)) return null;
        if (raw.view !== undefined) {
            if (typeof raw.view !== 'string' || !VIEW_ID.test(raw.view)) return null;
            event.view = raw.view;
        }
        event.secs = raw.secs;
        event.scroll = raw.scroll;
    } else if (kind === 'action') {
        const action = raw.name;
        if (typeof action !== 'string' || !ACTION_NAME.test(action)) return null;
        event.name = action;
        if (action === 'outbound' || action === 'download') {
            const target = raw.target;
            if (typeof target !== 'string') return null;
            if (action === 'outbound' && !isHostName(target)) return null;
            event.target = action === 'outbound' ? target : fileName(target);
        } else if (site.actions.indexOf(action) < 0) {
            return null;
        }
    } else {
        const detail = raw.detail;
        if (detail !== undefined && typeof detail !== 'string') return null;
        if (raw.problem === 'not-found') {
            const path = cleanPath(detail);
            const safe = path === null ? undefined : notFoundDetail(path, site);
            if (safe !== undefined) event.detail = safe;
        } else if (raw.problem === 'script-error') {
            if (detail !== undefined) {
                if (!isErrorDetail(detail)) return null;
                event.detail = detail;
            }
        } else if (raw.problem === 'slow-load') {
            if (detail !== undefined) {
                if (SLOW_LOADS.indexOf(detail) < 0) return null;
                event.detail = detail;
            }
        } else {
            return null;
        }
        event.problem = raw.problem;
        if (raw.problem === 'not-found') event.page = UNKNOWN_PAGE;
    }
    return event;
}

/** A request body as text, reduced to what may be written. */
export function accept(text: string, site: Site): Accepted {
    let body: unknown;
    try {
        body = JSON.parse(text);
    } catch (e) {
        return { events: [] };
    }
    if (!isObject(body) || !Array.isArray(body.events)) return { events: [] };
    const device = has(DEVICES, body.device) ? body.device : undefined;
    const browser = isBrowserId(body.browser) ? body.browser : undefined;
    const events: SentEvent[] = [];
    body.events.slice(0, MAX_EVENTS).forEach((raw) => {
        const event = acceptEvent(raw, site);
        if (!event) return;
        // One forget says all there is to say.
        if (event.kind === 'forget' ? browser !== undefined && !events.some((e) => e.kind === 'forget') : device !== undefined) {
            events.push(event);
        }
    });
    const accepted: Accepted = { events, device, browser };
    if (typeof body.signedIn === 'boolean') accepted.signedIn = body.signedIn;
    return accepted;
}
