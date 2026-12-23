// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
import type { Device } from './events';

export const DEVICES: readonly Device[] = ['phone', 'tablet', 'desktop'];

/** A touch screen is a phone or a tablet by its shorter side; anything else is a desktop. */
export function deviceOf(touch: boolean, width: number, height: number): Device {
    if (!touch) return 'desktop';
    return Math.min(width, height) < 600 ? 'phone' : 'tablet';
}
