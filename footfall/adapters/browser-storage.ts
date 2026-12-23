// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// localStorage or sessionStorage, either of which may be blocked entirely.
import type { Storage } from '../ports/storage';

export function browserStorage(kind: 'localStorage' | 'sessionStorage'): Storage {
    function store(): globalThis.Storage | null {
        try {
            return window[kind];
        } catch (e) {
            return null;
        }
    }
    return {
        works() {
            try {
                const s = store();
                if (!s) return false;
                s.setItem('footfall-probe', '1');
                s.removeItem('footfall-probe');
                return true;
            } catch (e) {
                return false;
            }
        },
        get(key) {
            try {
                const s = store();
                return s ? s.getItem(key) : null;
            } catch (e) {
                return null;
            }
        },
        set(key, value) {
            try {
                const s = store();
                if (s) s.setItem(key, value);
            } catch (e) {
                // full or blocked
            }
        },
    };
}
