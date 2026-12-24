// What the release news asks dpc-api, and how often: one list, then the release
// lists of the most recently released plugins one at a time, cached; and what
// survives the API going away.
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createReleaseNews, HISTORY_TTL_MS, LATEST_TTL_MS} from '../services/releaseNewsService';
import {RELEASE_CARDS_IN_RELEASES} from '../utils/releaseNews';

const LATEST = '/api/v1/plugins/versions/latest';
const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}T00:00:00Z`;

// Fourteen plugins, p14 released most recently.
const slugs = Array.from({length: 14}, (_, i) => `p${14 - i}`);
const titles = new Map(slugs.map((slug) => [slug, slug.toUpperCase()]));

const upstream = () => {
    const state = {down: false, tag: 'v1', asked: [] as string[], running: 0, most: 0};
    const getJson = async (path: string): Promise<unknown> => {
        state.asked.push(path);
        state.most = Math.max(state.most, ++state.running);
        await Promise.resolve();
        state.running--;
        if (state.down) {
            return undefined;
        }
        if (path === LATEST) {
            return slugs.map((slug) => ({
                slug, tag: slug === 'p14' ? state.tag : 'v1', prerelease: false, publishedAt: day(Number(slug.slice(1)))
            }));
        }
        const slug = path.split('/')[4];
        return [{
            tag: slug === 'p14' ? state.tag : 'v1', prerelease: false,
            publishedAt: day(Number(slug.slice(1))), changelog: `Notes of ${slug}.`
        }];
    };
    return {state, getNews: createReleaseNews({getJson, getTitles: async () => titles, requestGapMs: 0})};
};

describe('release news', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    const settle = async <T>(work: Promise<T>): Promise<T> => {
        await vi.advanceTimersByTimeAsync(100);
        return work;
    };

    it('asks for the list and then only the newest plugins, one at a time, once', async () => {
        const {state, getNews} = upstream();

        const {releases} = await settle(getNews());
        await settle(getNews());

        expect(state.asked).toHaveLength(1 + RELEASE_CARDS_IN_RELEASES);
        expect(state.asked[0]).toBe(LATEST);
        expect(state.most).toBe(1);
        expect(releases.map((r) => r.slug)).toEqual(slugs.slice(0, RELEASE_CARDS_IN_RELEASES));
        expect(releases[0]).toMatchObject({plugin: 'P14', summary: 'Notes of p14.'});
    });

    it('re-reads only the list, and the plugin that released', async () => {
        const {state, getNews} = upstream();
        await settle(getNews());
        state.asked.length = 0;
        state.tag = 'v2';
        vi.advanceTimersByTime(LATEST_TTL_MS);

        await settle(getNews());
        const {releases} = await settle(getNews());

        expect(state.asked).toEqual([LATEST, '/api/v1/plugins/p14/versions']);
        expect(releases[0].tag).toBe('v2');
    });

    it('keeps the last good releases while the API is down', async () => {
        const {state, getNews} = upstream();
        const good = await settle(getNews());
        state.down = true;
        vi.advanceTimersByTime(HISTORY_TTL_MS);

        await settle(getNews());

        expect(await settle(getNews())).toEqual(good);
    });

    it('answers with nothing, not an error, when the API has never answered', async () => {
        const {state, getNews} = upstream();
        state.down = true;

        expect(await settle(getNews())).toEqual({releases: [], complete: []});
    });

    it('lists for the feed only as far back as every plugin was read', async () => {
        const {getNews} = upstream();

        const {complete} = await settle(getNews());

        expect(complete.every((r) => r.publishedAt >= '2026-12-05')).toBe(true);
        expect(complete).toHaveLength(RELEASE_CARDS_IN_RELEASES);
    });
});
