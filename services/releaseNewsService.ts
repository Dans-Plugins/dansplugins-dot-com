// Reads the releases that /news and /feed.xml show, from dpc-api's mirror of
// GitHub. A page view never costs one request per plugin:
//
// - one request lists every plugin's latest release, at most every 30 minutes;
// - only the plugins released most recently have their release list read (for
//   the notes), one request at a time, again only when the plugin releases or a
//   day has passed.
//
// Everything is cached in the server process and refreshed behind the page. With
// the API down the last good answers stay; a process that never had one shows
// the announcements alone.
import {createBackgroundCache} from '../figures/core/backgroundCache';
import {getApiBaseUrl} from '../utils/apiBase';
import {
    collectReleases,
    LatestRelease,
    parseHistory,
    parseLatest,
    Release,
    RELEASE_CARDS_IN_RELEASES,
    ReleaseSummary
} from '../utils/releaseNews';
import {getCatalogueIfAvailable} from './pluginCatalogueService';

export const LATEST_TTL_MS = 30 * 60 * 1_000;
export const HISTORY_TTL_MS = 24 * 60 * 60 * 1_000;
export const LATEST_RETRY_MS = 5 * 60 * 1_000;
export const HISTORY_RETRY_MS = 10 * 60 * 1_000;
export const REQUEST_TIMEOUT_MS = 5_000;
/** The pause before each release list is asked for: the API limits request rates. */
export const REQUEST_GAP_MS = 200;
/** The longest a page waits for something this process has never had. */
const COLD_WAIT_MS = 3_000;

export interface ReleaseNews {
    releases: Release[];
    /**
     * The releases no older than the oldest of the plugins read, which is as
     * far back as "every release since then" is true: what the feed lists.
     */
    complete: Release[];
}

export interface ReleaseNewsSources {
    /** The JSON at a dpc-api path, or undefined for anything but a success. */
    getJson(path: string): Promise<unknown>;
    /** Slug to title of the catalogued plugins, or null when there is no catalogue. */
    getTitles(): Promise<ReadonlyMap<string, string> | null>;
    requestGapMs: number;
}

export const createReleaseNews = ({getJson, getTitles, requestGapMs}: ReleaseNewsSources) => {
    const latest = createBackgroundCache<LatestRelease[]>(async () => {
        const rows = parseLatest(await getJson('/api/v1/plugins/versions/latest'));
        // The catalogue's releases are never really none, so none is no answer.
        return rows.length > 0 ? {answered: true, value: rows} : {answered: false, value: undefined};
    }, {ttlMs: LATEST_TTL_MS, retryMs: LATEST_RETRY_MS, coldWaitMs: COLD_WAIT_MS, staleWaitMs: 0});

    // Keyed by slug and newest tag, so a new release is read at once.
    const histories = createBackgroundCache<ReleaseSummary[]>(async (key) => {
        await new Promise((resolve) => setTimeout(resolve, requestGapMs));
        const slug = key.slice(0, key.indexOf('@'));
        const rows = await getJson(`/api/v1/plugins/${encodeURIComponent(slug)}/versions`);
        return Array.isArray(rows)
            ? {answered: true, value: parseHistory(rows)}
            : {answered: false, value: undefined};
    }, {ttlMs: HISTORY_TTL_MS, retryMs: HISTORY_RETRY_MS, coldWaitMs: COLD_WAIT_MS, staleWaitMs: 0});

    // Outlives a new tag whose list cannot be read, so earlier releases stay.
    const lastGood = new Map<string, ReleaseSummary[]>();

    return async (): Promise<ReleaseNews> => {
        const [listed, titles] = await Promise.all([latest.getMany(['all']), getTitles()]);
        const rows = (listed.get('all') ?? []).filter((row) => titles?.has(row.slug));
        const read = rows.slice(0, RELEASE_CARDS_IN_RELEASES);
        if (!titles || read.length === 0) {
            return {releases: [], complete: []};
        }
        const keys = read.map((row) => `${row.slug}@${row.tag}`);
        const answers = await histories.getMany(keys, 1);
        read.forEach((row, i) => {
            const history = answers.get(keys[i]);
            if (history) {
                lastGood.set(row.slug, history);
            }
        });
        const releases = collectReleases(read, titles, lastGood);
        const floor = rows.length > read.length ? read[read.length - 1].publishedAt : '';
        return {releases, complete: releases.filter((release) => release.publishedAt >= floor)};
    };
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

const getTitles = async (): Promise<ReadonlyMap<string, string> | null> => {
    const catalogue = await getCatalogueIfAvailable();
    return catalogue && new Map(catalogue.map((plugin) => [plugin.id, plugin.title]));
};

export const getReleaseNews = createReleaseNews({getJson, getTitles, requestGapMs: REQUEST_GAP_MS});
