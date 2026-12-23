// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// Time and depth are kept as ranges, never as numbers.
import type { Scroll, Secs } from './events';

export const SECS: readonly Secs[] = ['0-10', '10-30', '30-120', '120-600', '600+'];
export const SCROLLS: readonly Scroll[] = ['0-25', '25-50', '50-75', '75-100'];

export function secsBucket(ms: number): Secs {
    const s = ms / 1000;
    if (s < 10) return '0-10';
    if (s < 30) return '10-30';
    if (s < 120) return '30-120';
    return s < 600 ? '120-600' : '600+';
}

/** `depth` is the share of the page's height that has been on screen, 0 to 1. */
export function scrollBucket(depth: number): Scroll {
    if (depth < 0.25) return '0-25';
    if (depth < 0.5) return '25-50';
    return depth < 0.75 ? '50-75' : '75-100';
}
