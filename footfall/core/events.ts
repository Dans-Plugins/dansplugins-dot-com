// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// The shapes of docs/events.md, as types. No I/O.

export type Kind = 'view' | 'leave' | 'action' | 'problem' | 'forget';
export type Device = 'phone' | 'tablet' | 'desktop';
export type Secs = '0-10' | '10-30' | '30-120' | '120-600' | '600+';
export type Scroll = '0-25' | '25-50' | '50-75' | '75-100';
export type Problem = 'not-found' | 'script-error' | 'slow-load';

/** One event as the browser sends it. */
export interface SentEvent {
    kind: Kind;
    page?: string;
    from?: string;
    ref?: string;
    /** On a leave: which view it closes. One view can send several, the longest counts. */
    view?: string;
    secs?: Secs;
    scroll?: Scroll;
    name?: string;
    target?: string;
    problem?: Problem;
    detail?: string;
}

/** The body of POST /api/footfall. */
export interface SentBody {
    events: SentEvent[];
    /** Left out of a request that only asks to be forgotten. */
    device?: Device;
    signedIn?: boolean;
    browser?: string;
}

/** One line of a day file. */
export interface StoredEvent extends SentEvent {
    v: 1;
    id: string;
    t: string;
    site: string;
    build: string;
    visit?: string;
    browser?: string;
    device?: Device;
    signedIn?: boolean;
}
