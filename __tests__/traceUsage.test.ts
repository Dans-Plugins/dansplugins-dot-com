import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {TRACE_REFRESH_TIMEOUT_MS} from '../figures/adapters/TraceProgramUsage';
import {parseProgramUsage} from '../figures/core/traceAnswers';
import {figures} from '../figures/service';
import {USAGE_FIGURES} from '../figures/service/timings';
import {liveProgramBody, summaryWithInstalls, usageWithDailyServers, usageWithInstalls, usageWithoutInstalls} from './fixtures/traceUsage';

const {ttlMs: TRACE_CACHE_TTL_MS, retryMs: TRACE_RETRY_MS, staleWaitMs: TRACE_TIMEOUT_MS} = USAGE_FIGURES;

const ok = (body: unknown) => ({ok: true, json: async () => body} as unknown as Response);
const status = (code: number, text: string) => ({ok: false, status: code, statusText: text} as Response);
const fetchMock = () => fetch as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
    figures.clear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

describe('getProgramUsage', () => {
    it('reads the public per-program endpoint and returns its figures', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(usageWithInstalls())));
        expect(await figures.programUsage('MedievalFactions')).toEqual(usageWithInstalls());
        expect(fetchMock().mock.calls[0][0]).toBe('https://trace.danielstephenson.dev/api/public/programs/MedievalFactions');
    });

    it('keeps null installs as null rather than turning them into zeros', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(usageWithoutInstalls())));
        const usage = await figures.programUsage('MedievalFactions');
        expect(usage?.activeInstalls30d).toBeNull();
        expect(usage?.versions.map((v) => v.installs)).toEqual([null, null, null]);
    });

    it('can be pointed at another trace server', async () => {
        vi.stubEnv('TRACE_PUBLIC_URL', 'http://localhost:4010/');
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(usageWithInstalls())));
        await figures.programUsage('Conquest-Recipes');
        expect(fetchMock().mock.calls[0][0]).toBe('http://localhost:4010/api/public/programs/Conquest-Recipes');
    });

    it('bounds the request with an abort signal', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(usageWithInstalls())));
        await figures.programUsage('MedievalFactions');
        expect(fetchMock().mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    });

    it('resolves a 404 (endpoint not deployed yet) to undefined, quietly', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(status(404, 'Not Found')));
        expect(await figures.programUsage('MedievalFactions')).toBeUndefined();
        expect(console.error).not.toHaveBeenCalled();
    });

    it('resolves a server error, a timeout and a malformed body to undefined', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(status(502, 'Bad Gateway')));
        expect(await figures.programUsage('A')).toBeUndefined();
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError')));
        expect(await figures.programUsage('B')).toBeUndefined();
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({application: 'C', startups30d: 'lots'})));
        expect(await figures.programUsage('C')).toBeUndefined();
    });

    it('serves a cached answer inside the TTL without asking trace again', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(usageWithInstalls())));
        await figures.programUsage('MedievalFactions');
        await figures.programUsage('MedievalFactions');
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('caches a miss too, so a down or not-yet-deployed trace is not asked on every render', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(status(404, 'Not Found')));
        expect(await figures.programUsage('MedievalFactions')).toBeUndefined();
        expect(await figures.programUsage('MedievalFactions')).toBeUndefined();
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('keeps the last good answer when trace fails after the TTL, then re-fetches once it is back', async () => {
        vi.useFakeTimers();
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(usageWithInstalls())));
        expect((await figures.programUsage('MedievalFactions'))?.activeInstalls30d).toBe(57);

        vi.advanceTimersByTime(TRACE_CACHE_TTL_MS + 1);
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
        expect((await figures.programUsage('MedievalFactions'))?.activeInstalls30d).toBe(57);

        vi.advanceTimersByTime(TRACE_CACHE_TTL_MS + 1);
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({...usageWithInstalls(), activeInstalls30d: 60})));
        expect((await figures.programUsage('MedievalFactions'))?.activeInstalls30d).toBe(60);
    });
});

describe('parseProgramUsage', () => {
    it('rejects non-objects and missing arrays', () => {
        expect(parseProgramUsage(null)).toBeUndefined();
        expect(parseProgramUsage([])).toBeUndefined();
        expect(parseProgramUsage({...usageWithInstalls(), days: undefined})).toBeUndefined();
    });

    it('rejects a negative or non-numeric count anywhere', () => {
        expect(parseProgramUsage({...usageWithInstalls(), activeInstalls30d: -1})).toBeUndefined();
        expect(parseProgramUsage({...usageWithInstalls(), versions: [{version: '1', installs: null, startups: 'x'}]})).toBeUndefined();
        expect(parseProgramUsage({...usageWithInstalls(), days: [{day: '2026-10-01'}]})).toBeUndefined();
    });

    it('treats an absent activeInstalls30d as null', () => {
        const {activeInstalls30d: _omitted, ...rest} = usageWithInstalls();
        expect(parseProgramUsage(rest)?.activeInstalls30d).toBeNull();
    });

    it('keeps the uses trace serves today: startupUses30d and each day\'s startupUses', () => {
        const usage = parseProgramUsage(liveProgramBody());
        expect(usage?.startupUses30d).toBe(1626);
        expect(usage?.days).toEqual([
            {day: '2026-10-27', startups: 50, startupUses: 50},
            {day: '2026-10-28', startups: 48, startupUses: 48},
            {day: '2026-10-29', startups: 40, startupUses: 40},
        ]);
    });

    it('keeps a per-day server count when one is sent, null included', () => {
        expect(parseProgramUsage(usageWithDailyServers())?.days[0].installs).toBe(20);
        const body = {...usageWithInstalls(), days: [{day: '2026-10-01', startups: 2, installs: null}]};
        expect(parseProgramUsage(body)?.days).toEqual([{day: '2026-10-01', startups: 2, installs: null}]);
    });

    it('leaves out (never sets undefined) uses and servers that are absent or not counts', () => {
        const body = {
            ...usageWithInstalls(),
            startupUses30d: 'many',
            days: [{day: '2026-10-01', startups: 2}, {day: '2026-10-02', startups: 3, startupUses: -1, installs: 'x'}],
        };
        const usage = parseProgramUsage(body)!;
        expect('startupUses30d' in usage).toBe(false);
        expect(usage.days).toEqual([{day: '2026-10-01', startups: 2}, {day: '2026-10-02', startups: 3}]);
        expect(usage.days.every((d) => !('startupUses' in d) && !('installs' in d))).toBe(true);
    });
});

describe('getUsageSummary', () => {
    it('keeps each program name and last-seen time, and drops the raw event count', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok([
            {application: 'MedievalFactions', count: 9000, lastSeen: '2026-10-03T00:00:00Z'},
            {nonsense: true},
        ])));
        // A trace from before installs were summarised: no server count, not a zero.
        expect(await figures.usageSummary()).toEqual([{application: 'MedievalFactions', lastSeen: '2026-10-03T00:00:00Z', installs: null}]);
        expect(fetchMock().mock.calls[0][0]).toBe('https://trace.danielstephenson.dev/api/public/summary');
    });

    it('keeps the distinct-server count and drops both raw event counts', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(summaryWithInstalls())));
        expect(await figures.usageSummary()).toEqual([
            {application: 'MedievalFactions', lastSeen: '2026-10-03T14:00:00Z', installs: 31},
            {application: 'Fiefs', lastSeen: '2026-10-03T00:00:00Z', installs: 3},
            {application: 'Currencies', lastSeen: '2026-10-02T00:00:00Z', installs: null},
        ]);
    });

    it('treats a server count that is not a count as absent', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok([
            {application: 'A', installs: -1, lastSeen: null},
            {application: 'B', installs: '12', lastSeen: null},
        ])));
        expect((await figures.usageSummary())?.map((r) => r.installs)).toEqual([null, null]);
    });

    it('resolves to undefined when trace cannot be reached, and caches that', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
        expect(await figures.usageSummary()).toBeUndefined();
        expect(await figures.usageSummary()).toBeUndefined();
        expect(fetch).toHaveBeenCalledTimes(1);
    });
});

describe('a slow trace (stale-while-revalidate)', () => {
    // A fetch that answers only when the test says so, like a summary taking 17 s.
    const deferredFetch = () => {
        const pending: Array<(response: Response) => void> = [];
        vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => pending.push(resolve))));
        return pending;
    };

    it('does not hold a render past the budget, and a later render gets the answer', async () => {
        vi.useFakeTimers();
        const pending = deferredFetch();

        const first = figures.usageSummary();
        await vi.advanceTimersByTimeAsync(TRACE_TIMEOUT_MS);
        expect(await first).toBeUndefined();

        // trace answers 17 s in; the request was never abandoned.
        await vi.advanceTimersByTimeAsync(14_000);
        pending[0](ok(summaryWithInstalls()));
        await vi.advanceTimersByTimeAsync(0);

        expect((await figures.usageSummary())?.map((r) => r.application)).toEqual(['MedievalFactions', 'Fiefs', 'Currencies']);
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('gives the background request the long timeout, not the render budget', async () => {
        vi.useFakeTimers();
        const timeout = vi.spyOn(AbortSignal, 'timeout');
        deferredFetch();
        void figures.usageSummary();
        expect(timeout).toHaveBeenCalledWith(TRACE_REFRESH_TIMEOUT_MS);
        await vi.advanceTimersByTimeAsync(TRACE_TIMEOUT_MS);
    });

    it('uses an answer that arrives within the budget in the same render', async () => {
        vi.useFakeTimers();
        const pending = deferredFetch();
        const render = figures.programUsage('MedievalFactions');
        await vi.advanceTimersByTimeAsync(1_000);
        pending[0](ok(usageWithInstalls()));
        expect((await render)?.activeInstalls30d).toBe(57);
    });

    it('keeps one request in flight per endpoint, however many renders wait on it', async () => {
        vi.useFakeTimers();
        const pending = deferredFetch();
        const renders = [figures.usageSummary(), figures.usageSummary(), figures.programUsage('A'), figures.programUsage('A')];
        await vi.advanceTimersByTimeAsync(TRACE_TIMEOUT_MS);
        expect(await Promise.all(renders)).toEqual([undefined, undefined, undefined, undefined]);
        // Renders after the budget join the same request rather than starting another.
        void figures.usageSummary();
        await vi.advanceTimersByTimeAsync(TRACE_TIMEOUT_MS);
        expect(fetch).toHaveBeenCalledTimes(2);
        expect(pending).toHaveLength(2);
    });

    it('serves the stale answer while a slow refresh runs, then the fresh one', async () => {
        vi.useFakeTimers();
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(usageWithInstalls())));
        expect((await figures.programUsage('MedievalFactions'))?.activeInstalls30d).toBe(57);

        vi.advanceTimersByTime(TRACE_CACHE_TTL_MS + 1);
        const pending = deferredFetch();
        const render = figures.programUsage('MedievalFactions');
        await vi.advanceTimersByTimeAsync(TRACE_TIMEOUT_MS);
        expect((await render)?.activeInstalls30d).toBe(57);

        pending[0](ok({...usageWithInstalls(), activeInstalls30d: 60}));
        await vi.advanceTimersByTimeAsync(0);
        expect((await figures.programUsage('MedievalFactions'))?.activeInstalls30d).toBe(60);
    });

    it('keeps the last good answer when the background refresh fails', async () => {
        vi.useFakeTimers();
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(usageWithInstalls())));
        await figures.programUsage('MedievalFactions');

        vi.advanceTimersByTime(TRACE_CACHE_TTL_MS + 1);
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('The operation timed out.', 'TimeoutError')));
        expect((await figures.programUsage('MedievalFactions'))?.activeInstalls30d).toBe(57);
        expect((await figures.programUsage('MedievalFactions'))?.activeInstalls30d).toBe(57);
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('retries a failure after a minute rather than ten, but an answered 404 only after the TTL', async () => {
        vi.useFakeTimers();
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
        expect(await figures.usageSummary()).toBeUndefined();
        vi.advanceTimersByTime(TRACE_RETRY_MS - 1);
        await figures.usageSummary();
        expect(fetch).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(2);
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(summaryWithInstalls())));
        expect(await figures.usageSummary()).toHaveLength(3);

        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(status(404, 'Not Found')));
        expect(await figures.programUsage('NeverReported')).toBeUndefined();
        vi.advanceTimersByTime(TRACE_RETRY_MS + 1);
        await figures.programUsage('NeverReported');
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('shares one cache across copies of the module, as separately bundled pages get', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok(usageWithInstalls())));
        await figures.programUsage('MedievalFactions');
        vi.resetModules();
        const copy = await import('../figures/service');
        expect((await copy.figures.programUsage('MedievalFactions'))?.activeInstalls30d).toBe(57);
        expect(fetch).toHaveBeenCalledTimes(1);
    });
});
