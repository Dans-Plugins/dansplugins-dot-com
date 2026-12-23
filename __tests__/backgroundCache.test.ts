import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createBackgroundCache} from '../figures/core/backgroundCache';

const TTL = 1_000;
const RETRY = 200;
const OPTIONS = {ttlMs: TTL, retryMs: RETRY, coldWaitMs: 100, staleWaitMs: 0};

// A load by its value alone: one that brings none was not answered.
const answering = <T,>(load: (key: string) => Promise<T | undefined>) => async (key: string) => {
    const value = await load(key);
    return {answered: value !== undefined, value};
};

describe('createBackgroundCache', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it('never makes a caller wait for a refresh', async () => {
        let answer: (value: string) => void = () => {};
        const load = vi.fn().mockResolvedValueOnce('old').mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
        const cache = createBackgroundCache<string>(answering(load), OPTIONS);
        await cache.getMany(['a']);
        vi.advanceTimersByTime(TTL);

        // The refresh is still running, and both calls share it.
        expect((await cache.getMany(['a'])).get('a')).toBe('old');
        expect((await cache.getMany(['a'])).get('a')).toBe('old');
        expect(load).toHaveBeenCalledTimes(2);

        answer('new');
        await vi.advanceTimersByTimeAsync(0);
        expect((await cache.getMany(['a'])).get('a')).toBe('new');
    });

    it('goes ahead without a first answer that is too slow, and has it next time', async () => {
        const load = vi.fn((key: string) => new Promise<string>((resolve) => { setTimeout(() => resolve(key), key === 'slow' ? 5_000 : 10); }));
        const cache = createBackgroundCache<string>(answering(load), {...OPTIONS, ttlMs: 60_000});
        const first = cache.getMany(['fast', 'slow']);
        await vi.advanceTimersByTimeAsync(100);
        expect(Array.from(await first)).toEqual([['fast', 'fast'], ['slow', undefined]]);
        await vi.advanceTimersByTimeAsync(5_000);
        expect((await cache.getMany(['slow'])).get('slow')).toBe('slow');
        expect(load).toHaveBeenCalledTimes(2);
    });

    it('tries a key that came back empty again soon, but not on every call', async () => {
        const load = vi.fn().mockResolvedValueOnce(undefined).mockResolvedValue('there after all');
        const cache = createBackgroundCache<string>(answering(load), OPTIONS);
        await cache.getMany(['a']);
        expect((await cache.getMany(['a'])).get('a')).toBeUndefined();
        expect(load).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(RETRY);
        await cache.getMany(['a']);
        await vi.advanceTimersByTimeAsync(0);
        expect((await cache.getMany(['a'])).get('a')).toBe('there after all');
        expect(load).toHaveBeenCalledTimes(2);
    });

    it('forgets everything on clear, including what a running load brings back', async () => {
        const load = vi.fn((key: string) => new Promise<string>((resolve) => { setTimeout(() => resolve(key), 500); }));
        const cache = createBackgroundCache<string>(answering(load), OPTIONS);
        const before = cache.getMany(['a']);
        await vi.advanceTimersByTimeAsync(100);
        await before;
        cache.clear();
        await vi.advanceTimersByTimeAsync(400);
        const after = cache.getMany(['a']);
        await vi.advanceTimersByTimeAsync(100);
        expect((await after).get('a')).toBeUndefined();
        expect(load).toHaveBeenCalledTimes(2);
    });

    it('keeps the last good value when a refresh rejects', async () => {
        const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
        const load = vi.fn().mockResolvedValueOnce('good').mockRejectedValue(new Error('down'));
        const cache = createBackgroundCache<string>(answering(load), OPTIONS);
        await cache.getMany(['a']);
        vi.advanceTimersByTime(TTL);
        await cache.getMany(['a']);
        await vi.advanceTimersByTimeAsync(0);
        expect((await cache.getMany(['a'])).get('a')).toBe('good');
        expect(logged).toHaveBeenCalledTimes(1);
        logged.mockRestore();
    });

    it('does not let a load that hangs hold up the keys after it', async () => {
        const load = (key: string) => new Promise<string>((resolve) => { setTimeout(() => resolve(key), key === 'hangs' ? 5_000 : 10); });
        const all = createBackgroundCache<string>(answering(load), OPTIONS).getMany(['hangs', 'b', 'c', 'd', 'e'], 2);
        await vi.advanceTimersByTimeAsync(100);
        expect(Array.from((await all).values())).toEqual([undefined, 'b', 'c', 'd', 'e']);
    });

    it('runs no more requests at once than it is told to', async () => {
        let running = 0;
        let most = 0;
        const load = async (key: string) => {
            running += 1;
            most = Math.max(most, running);
            await new Promise((resolve) => { setTimeout(resolve, 10); });
            running -= 1;
            return key;
        };
        const all = createBackgroundCache<string>(answering(load), OPTIONS).getMany(['a', 'b', 'c', 'd', 'e'], 2);
        await vi.advanceTimersByTimeAsync(50);
        expect((await all).size).toBe(5);
        expect(most).toBe(2);
    });

    it('waits a while for a newer value when told to, then settles for the old one', async () => {
        let delay = 0;
        const load = vi.fn((key: string) => new Promise<string>((resolve) => { setTimeout(() => resolve(`${key}${delay}`), delay); }));
        const cache = createBackgroundCache<string>(answering(load), {...OPTIONS, staleWaitMs: 300});
        const read = async (wait: number) => {
            const values = cache.getMany(['a']);
            await vi.advanceTimersByTimeAsync(wait);
            return (await values).get('a');
        };
        expect(await read(0)).toBe('a0');
        delay = 200;
        vi.advanceTimersByTime(TTL);
        expect(await read(200)).toBe('a200');
        delay = 900;
        vi.advanceTimersByTime(TTL);
        expect(await read(300)).toBe('a200');
        await vi.advanceTimersByTimeAsync(600);
        expect(await read(0)).toBe('a900');
    });

    it('asks again only after the whole TTL when the answer was that there is nothing', async () => {
        const load = vi.fn().mockResolvedValue({answered: true, value: undefined});
        const cache = createBackgroundCache<string>(load, OPTIONS);
        await cache.getMany(['a']);
        vi.advanceTimersByTime(TTL - 1);
        await cache.getMany(['a']);
        expect(load).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1);
        await cache.getMany(['a']);
        expect(load).toHaveBeenCalledTimes(2);
    });
});
