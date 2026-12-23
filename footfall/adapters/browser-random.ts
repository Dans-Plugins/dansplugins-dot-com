// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
import type { Random } from '../ports/random';

export const browserRandom: Random = {
    hex(bytes) {
        try {
            const values = window.crypto.getRandomValues(new Uint8Array(bytes));
            let out = '';
            for (let i = 0; i < values.length; i++) out += (values[i] < 16 ? '0' : '') + values[i].toString(16);
            return out;
        } catch (e) {
            return '';
        }
    },
};
