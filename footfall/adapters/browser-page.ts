// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// Reads the browser and tells the tracker what happens in it.
import { deviceOf } from '../core/device';
import type { Here, Tracker } from '../core/tracker';

export function optedOutBrowser(): boolean {
    try {
        const nav = navigator as Navigator & { globalPrivacyControl?: unknown; msDoNotTrack?: string };
        const dnt = nav.doNotTrack || (window as unknown as { doNotTrack?: string }).doNotTrack || nav.msDoNotTrack;
        return dnt === '1' || dnt === 'yes' || nav.globalPrivacyControl === true;
    } catch (e) {
        return true;
    }
}

export function browserHere(): Here {
    return {
        host: location.host,
        origin: location.origin,
        referrer: document.referrer,
        device() {
            const touch = !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
            return deviceOf(touch, window.screen.width, window.screen.height);
        },
        visible: () => document.visibilityState !== 'hidden',
    };
}

/** How much of the page's height has been on screen. */
export function depthNow(): number {
    const height = document.documentElement.scrollHeight;
    return height > 0 ? Math.min(1, (window.scrollY + window.innerHeight) / height) : 1;
}

export interface Watch {
    /** While a navigation replaces the page, its scrolling belongs to neither view. */
    freeze(frozen: boolean): void;
    measure(): void;
    stop(): void;
}

let loadReported = false;

export function watchPage(tracker: Tracker): Watch {
    let frozen = false;
    const undo: Array<() => void> = [];

    function on(target: EventTarget, type: string, listener: (event: any) => void, capture?: boolean): void {
        const safe = (event: Event) => {
            try {
                listener(event);
            } catch (e) {
                // recording never gets in the page's way
            }
        };
        const options = { capture: !!capture, passive: true };
        target.addEventListener(type, safe, options);
        undo.push(() => target.removeEventListener(type, safe, options));
    }

    function measure(): void {
        if (!frozen) tracker.depth(depthNow());
    }

    function clicked(event: MouseEvent): void {
        if (event.type === 'auxclick' && event.button !== 1) return;
        const from = event.target as Element | null;
        const anchor = from && from.closest ? (from.closest('a[href], area[href]') as HTMLAnchorElement | null) : null;
        if (!anchor || typeof anchor.href !== 'string') return;
        const url = new URL(anchor.href, location.href);
        tracker.click({
            protocol: url.protocol,
            hostname: url.hostname,
            pathname: url.pathname,
            download: anchor.hasAttribute('download'),
        });
    }

    function timeLoad(): void {
        if (loadReported) return;
        loadReported = true;
        const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
        // A tab loaded in the background is slow for reasons that are not the site's.
        const hidden = performance.getEntriesByType('visibility-state').filter((e) => e.name === 'hidden').length > 0
            || document.visibilityState === 'hidden';
        if (entry && !hidden) tracker.loadTook(entry.loadEventStart || entry.domContentLoadedEventEnd);
    }

    on(window, 'scroll', measure);
    on(document, 'click', clicked, true);
    on(document, 'auxclick', clicked, true);
    on(document, 'visibilitychange', () => {
        measure();
        tracker.visibility(document.visibilityState !== 'hidden');
    });
    on(window, 'pagehide', () => {
        measure();
        tracker.hide();
    });
    on(window, 'pageshow', (event: PageTransitionEvent) => {
        if (event.persisted) tracker.restore();
    });
    on(window, 'error', (event: ErrorEvent) => {
        tracker.scriptError(event.error && event.error.name, event.filename, event.lineno);
    });
    if (document.readyState === 'complete') {
        const timer = setTimeout(timeLoad, 0);
        undo.push(() => clearTimeout(timer));
    } else {
        on(window, 'load', () => setTimeout(timeLoad, 0));
    }

    return {
        freeze(value) {
            frozen = value;
        },
        measure,
        stop() {
            undo.splice(0).forEach((remove) => remove());
        },
    };
}
