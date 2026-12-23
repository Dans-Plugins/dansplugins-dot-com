// What every implementation of a port promises, held to by the fake and by the
// real adapter alike, so a test written against a fake means something.
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {BStatsServerCounts} from '../figures/adapters/BStatsServerCounts';
import {GitHubLatestRelease} from '../figures/adapters/GitHubLatestRelease';
import {SpigetResourceListings} from '../figures/adapters/SpigetResourceListings';
import {TraceProgramUsage} from '../figures/adapters/TraceProgramUsage';
import {FakeLatestRelease, FakeProgramUsageSource, FakeResourceListings, FakeServerCounts} from './fixtures/fakeFigures';
import {usageWithInstalls} from './fixtures/traceUsage';

const LISTING = {testedVersions: ['1.20'], rating: {average: 4.5, count: 9}, downloads: 120};
const SUMMARY = [{application: 'Known', lastSeen: null, installs: 3}];

// The services as they answer for something known; anything else is a 404.
const BODIES: Record<string, unknown> = {
    'https://bstats.org/api/v1/plugins/known/charts/servers/data?maxElements=1': [[0, 7]],
    'https://api.spiget.org/v2/resources/known?fields=testedVersions,rating,downloads': LISTING,
    'https://trace.danielstephenson.dev/api/public/programs/known': usageWithInstalls(),
    'https://trace.danielstephenson.dev/api/public/summary': SUMMARY,
    'https://api.github.com/repos/o/known/releases/latest': {tag_name: 'v1'}
};

beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url in BODIES
        ? {ok: true, json: async () => BODIES[url]}
        : {ok: false, status: 404, statusText: 'Not Found'}));
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const unreachable = () => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
const NOT_ANSWERED = {answered: false, value: undefined};

describe.each([
    ['FakeServerCounts', () => new FakeServerCounts({known: 7})],
    ['BStatsServerCounts', () => new BStatsServerCounts()]
])('ServerCounts: %s', (_name, create) => {
    it('answers with the count, and does not answer without one', async () => {
        expect(await create().read('known')).toEqual({answered: true, value: 7});
        expect(await create().read('other')).toEqual(NOT_ANSWERED);
    });
});

describe.each([
    ['FakeResourceListings', () => new FakeResourceListings({known: LISTING})],
    ['SpigetResourceListings', () => new SpigetResourceListings()]
])('ResourceListings: %s', (_name, create) => {
    it('answers with the listing, and does not answer without one', async () => {
        expect(await create().read('known')).toEqual({answered: true, value: LISTING});
        expect(await create().read('other')).toEqual(NOT_ANSWERED);
    });
});

describe.each([
    ['FakeProgramUsageSource', () => new FakeProgramUsageSource({known: usageWithInstalls()}, SUMMARY)],
    ['TraceProgramUsage', () => new TraceProgramUsage()]
])('ProgramUsageSource: %s', (_name, create) => {
    it('answers for a known program and for an unknown one, which has no value', async () => {
        expect(await create().readProgram('known')).toEqual({answered: true, value: usageWithInstalls()});
        expect(await create().readProgram('other')).toEqual({answered: true, value: undefined});
    });

    it('answers with every program it knows', async () => {
        expect(await create().readSummary()).toEqual({answered: true, value: SUMMARY});
    });
});

describe.each([
    ['FakeLatestRelease', () => new FakeLatestRelease({'o/known': 'v1'})],
    ['GitHubLatestRelease', () => new GitHubLatestRelease()]
])('LatestRelease: %s', (_name, create) => {
    it('gives the tag, or undefined when there is no release', async () => {
        expect(await create().readTag('o/known')).toBe('v1');
        expect(await create().readTag('o/other')).toBeUndefined();
    });
});

describe('a service that cannot be reached', () => {
    it('is a reading that was not answered, never a rejection', async () => {
        unreachable();
        expect(await new BStatsServerCounts().read('known')).toEqual(NOT_ANSWERED);
        expect(await new SpigetResourceListings().read('known')).toEqual(NOT_ANSWERED);
        expect(await new TraceProgramUsage().readProgram('known')).toEqual(NOT_ANSWERED);
        expect(await new TraceProgramUsage().readSummary()).toEqual(NOT_ANSWERED);
        expect(await new GitHubLatestRelease().readTag('o/known')).toBeUndefined();
    });
});
