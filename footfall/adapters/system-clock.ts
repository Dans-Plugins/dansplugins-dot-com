// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
import type { Clock } from '../ports/clock';

export const systemClock: Clock = { now: () => Date.now() };
