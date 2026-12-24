// Reads the releases that /news and /feed.xml show, from dpc-api's mirror of
// GitHub: one request for the newest stable releases of every plugin, at most
// every 30 minutes, cached in the server process and refreshed behind the page.
// With the API down the last good answer stays; a process that never had one
// shows the announcements alone.
import {createBackgroundCache} from '../figures/core/backgroundCache';
import {getApiBaseUrl} from '../utils/apiBase';
import {FEED_ITEMS} from '../utils/newsFeed';
import {parseReleases, Release} from '../utils/releaseNews';

export const RECENT_PATH = `/api/v1/plugins/versions/recent?limit=${FEED_ITEMS}`;
export const TTL_MS = 30 * 60 * 1_000;
/** Short: the site can start before the API does, and a page without releases is a poor one. */
export const RETRY_MS = 60 * 1_000;
export const REQUEST_TIMEOUT_MS = 5_000;
/** The longest a page waits for something this process has never had. */
const COLD_WAIT_MS = 3_000;

/** `getJson` gives the JSON at a dpc-api path, or undefined for anything but a success. */
export const createReleaseNews = (getJson: (path: string) => Promise<unknown>) => {
    const recent = createBackgroundCache<Release[]>(async () => {
        const releases = parseReleases(await getJson(RECENT_PATH));
        // The catalogue's releases are never really none, so none is no answer.
        return releases.length > 0 ? {answered: true, value: releases} : {answered: false, value: undefined};
    }, {ttlMs: TTL_MS, retryMs: RETRY_MS, coldWaitMs: COLD_WAIT_MS, staleWaitMs: 0});

    return async (): Promise<Release[]> => (await recent.getMany(['all'])).get('all') ?? [];
};

const getJson = async (path: string): Promise<unknown> => {
    try {
        const res = await fetch(`${getApiBaseUrl()}${path}`, {signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)});
        if (!res.ok) {
            console.error(`Error fetching release news from ${path}: HTTP ${res.status} ${res.statusText}`);
            return undefined;
        }
        return await res.json();
    } catch (error) {
        console.error(`Error fetching release news from ${path}:`, error);
        return undefined;
    }
};

export const getReleaseNews = createReleaseNews(getJson);
