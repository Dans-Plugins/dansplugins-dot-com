// What the release news asks dpc-api, and how often: one list, cached; and what
// survives the API going away.
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createReleaseNews, RECENT_PATH, RETRY_MS, TTL_MS} from '../services/releaseNewsService';

const upstream = () => {
    const state = {down: false, tag: 'v1', asked: [] as string[]};
    const getNews = createReleaseNews(async (path) => {
        state.asked.push(path);
        await new Promise((resolve) => setTimeout(resolve, 50));
        return state.down ? undefined : [{
            slug: 'p', title: 'P', tag: state.tag, publishedAt: '2026-12-01T00:00:00Z', notes: 'Notes.', notesCut: false
        }];
    });
    return {state, getNews};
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

    it('asks once, for as many releases as the feed lists', async () => {
        const {state, getNews} = upstream();

        const releases = await settle(getNews());
        await settle(getNews());

        expect(RECENT_PATH).toBe('/api/v1/plugins/versions/recent?limit=40');
        expect(state.asked).toEqual([RECENT_PATH]);
        expect(releases).toEqual([
            {slug: 'p', plugin: 'P', tag: 'v1', publishedAt: '2026-12-01T00:00:00.000Z', summary: 'Notes.'}
        ]);
    });

    it('serves the old list while a new one is fetched', async () => {
        const {state, getNews} = upstream();
        await settle(getNews());
        state.tag = 'v2';
        vi.advanceTimersByTime(TTL_MS);

        expect((await settle(getNews()))[0].tag).toBe('v1');
        expect((await settle(getNews()))[0].tag).toBe('v2');
    });

    it('keeps the last good releases while the API is down', async () => {
        const {state, getNews} = upstream();
        const good = await settle(getNews());
        state.down = true;
        vi.advanceTimersByTime(TTL_MS);
        await settle(getNews());

        expect(await settle(getNews())).toEqual(good);
    });

    it('answers with nothing when the API has never answered, and soon asks again', async () => {
        const {state, getNews} = upstream();
        state.down = true;
        expect(await settle(getNews())).toEqual([]);

        state.down = false;
        vi.advanceTimersByTime(RETRY_MS);
        await settle(getNews());
        expect(await settle(getNews())).toHaveLength(1);
    });
});
