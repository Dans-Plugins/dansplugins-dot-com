// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// Which clicks matter: a link that leaves the site, or one that fetches a file.
import { bareHost, isHostName } from './referrer';
import { plain } from './page';

export const MAX_FILE_NAME = 100;
export const UNNAMED_FILE = '(file)';
const FILE_EXTENSIONS = /\.(zip|jar|gz|tgz|tar|7z|rar|exe|msi|dmg|pkg|deb|rpm|apk|appimage|iso|pdf|csv|xlsx|docx|mp3|mp4|mcpack|dll|sh|bat|ps1)$/i;

export interface Link {
    protocol: string;
    hostname: string;
    pathname: string;
    download: boolean;
}

export interface Followed {
    name: 'outbound' | 'download';
    target: string;
}

/** The name as it may be written: letters, digits, dot, underscore and hyphen once decoded, else "(file)". */
export function fileName(name: string): string {
    const value = plain(name);
    return value !== null && value.length <= MAX_FILE_NAME && /^[A-Za-z0-9._-]+$/.test(value) ? value : UNNAMED_FILE;
}

/** What a click on this link is, or null. Only http(s): mailto, tel, javascript, blob and data are ignored. */
export function followed(link: Link, ownHost: string): Followed | null {
    if (link.protocol !== 'http:' && link.protocol !== 'https:') return null;
    const last = link.pathname.slice(link.pathname.lastIndexOf('/') + 1);
    // The name comes from the address, never from the download attribute, which a page may build from a person's name.
    if ((link.download || FILE_EXTENSIONS.test(last)) && /\.[A-Za-z0-9]+$/.test(last)) {
        return { name: 'download', target: fileName(last) };
    }
    const host = bareHost(link.hostname);
    return isHostName(host) && host !== bareHost(ownHost) ? { name: 'outbound', target: host } : null;
}
