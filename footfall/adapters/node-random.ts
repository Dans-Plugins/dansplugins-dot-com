// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
import { randomBytes } from 'crypto';
import type { Random } from '../ports/random';

export const nodeRandom: Random = { hex: (bytes) => randomBytes(bytes).toString('hex') };
