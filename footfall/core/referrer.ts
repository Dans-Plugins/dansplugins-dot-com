// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// A referring address reduced to its host.

/** Lower case, no `www.`, no port, no trailing dot. */
export function bareHost(host: string): string {
    return host.toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '').replace(/^www\./, '');
}

/** A host name that may be written: it has a dot and is not an IP address. */
export function isHostName(host: string): boolean {
    return host.length <= 100
        && /^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/.test(host)
        && !/^\d+(\.\d+){3}$/.test(host);
}

/** The `ref` for a referring address, or undefined: not the web, the site itself, or no usable host. */
export function referrerHost(referrer: string, ownHost: string): string | undefined {
    const match = /^https?:\/\/(?:[^/?#@]*@)?([^/?#]+)/i.exec(referrer || '');
    if (!match) return undefined;
    const host = bareHost(match[1]);
    return isHostName(host) && host !== bareHost(ownHost) ? host : undefined;
}

/** The path of a referring address on this site itself, for `from` on a full page load. */
export function sameSitePath(referrer: string, origin: string): string | undefined {
    if (!referrer || referrer.indexOf(origin + '/') !== 0) return undefined;
    return referrer.slice(origin.length).split(/[?#]/)[0];
}
