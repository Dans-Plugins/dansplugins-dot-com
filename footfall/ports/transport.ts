// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
export interface Transport {
    /** Posts a body to the site's own endpoint. `leaving`: the page is going away. Never throws. */
    send(body: string, leaving: boolean): void;
    /** As send, but reports whether the server answered 2xx. Not for a page that is going away. */
    confirm(body: string, answered: (ok: boolean) => void): void;
}
