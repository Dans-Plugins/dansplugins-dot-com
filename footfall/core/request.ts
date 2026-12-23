// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// Whether a request to the endpoint may be listened to, from its headers alone.

export type Headers = Readonly<Record<string, string | string[] | undefined>>;

export function header(headers: Headers, name: string): string {
    const value = headers[name];
    return Array.isArray(value) ? value.join(',') : value || '';
}

export function optedOut(headers: Headers): boolean {
    return header(headers, 'dnt') === '1' || header(headers, 'sec-gpc') === '1';
}

/** A post from a page of this site. With neither header to say so, the answer is no. */
export function sameOrigin(headers: Headers): boolean {
    const fetchSite = header(headers, 'sec-fetch-site');
    const origin = header(headers, 'origin');
    const host = header(headers, 'host').toLowerCase();
    if (fetchSite && fetchSite !== 'same-origin') return false;
    // `null` is what a no-referrer policy makes a beacon send; Sec-Fetch-Site then has to vouch for it.
    if (!origin || origin === 'null') return fetchSite === 'same-origin';
    return !!host && origin.toLowerCase().replace(/^https?:\/\//, '') === host;
}

/**
 * X-Real-Ip, then the last X-Forwarded-For entry (both set by the proxy in
 * front), then the socket. Only for the daily hash: never stored or logged.
 */
export function clientAddress(headers: Headers, socketAddress: string | undefined): string {
    const real = header(headers, 'x-real-ip').trim();
    const hops = header(headers, 'x-forwarded-for').split(',');
    return real || hops[hops.length - 1].trim() || socketAddress || '';
}

/** What the flood limits count by: an IPv4 address, or the /64 an IPv6 address is in. */
export function addressGroup(address: string): string {
    const bare = address.split('%')[0].toLowerCase();
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(bare);
    if (mapped) return mapped[1];
    if (bare.indexOf(':') < 0) return bare;
    const halves = bare.split('::');
    const head = halves[0] ? halves[0].split(':') : [];
    const tail = halves[1] ? halves[1].split(':') : [];
    while (halves.length > 1 && head.length + tail.length < 8) head.push('0');
    return head.concat(tail).slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
