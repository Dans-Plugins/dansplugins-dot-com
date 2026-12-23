// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
import type { Transport } from '../ports/transport';

export function browserTransport(url: string): Transport {
    /** A keepalive fetch outlives the page and, unlike a beacon, shows the answer while the page is there. */
    function post(body: string): Promise<boolean> {
        try {
            return fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body,
                keepalive: true,
                credentials: 'omit',
            }).then((response) => !!response && response.ok, () => false);
        } catch (e) {
            // recording never gets in the page's way
            return Promise.resolve(false);
        }
    }
    return {
        send(body, leaving) {
            try {
                // A string beacon goes as text/plain; the endpoint reads the raw body.
                if (leaving && navigator.sendBeacon && navigator.sendBeacon(url, body)) return;
            } catch (e) {
                // fall through to fetch
            }
            post(body);
        },
        confirm(body, answered) {
            post(body).then(answered).catch(() => undefined);
        },
    };
}
