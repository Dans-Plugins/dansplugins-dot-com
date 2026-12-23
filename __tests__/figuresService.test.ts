// The Figures service on fakes: no network, no stubbed globals.
import {describe, expect, it} from 'vitest';
import {emptyMemory} from '../figures/core/backgroundCache';
import {Figures, type FiguresSources} from '../figures/service';
import {FakeLatestRelease, FakeProgramUsageSource, FakeResourceListings, FakeServerCounts} from './fixtures/fakeFigures';
import {usageWithInstalls} from './fixtures/traceUsage';

const figuresFrom = (sources: Partial<FiguresSources> = {}) => new Figures({
    serverCounts: new FakeServerCounts(),
    resourceListings: new FakeResourceListings(),
    programUsage: new FakeProgramUsageSource(),
    latestRelease: new FakeLatestRelease(),
    ...sources
});

describe('Figures', () => {
    it('asks once for a figure several pages want', async () => {
        const serverCounts = new FakeServerCounts({a: 1, b: 2});
        const figures = figuresFrom({serverCounts});
        expect(Array.from(await figures.serverCounts(['a', 'b', 'a']))).toEqual([['a', 1], ['b', 2]]);
        expect(await figures.serverCount('a')).toBe(1);
        expect(serverCounts.asked).toEqual(['a', 'b']);
    });

    it('leaves out what no service knows', async () => {
        const figures = figuresFrom();
        expect(await figures.serverCount('a')).toBeUndefined();
        expect(await figures.listing('1')).toBeUndefined();
        expect(await figures.programUsage('X')).toBeUndefined();
        expect(await figures.usageSummary()).toBeUndefined();
        expect(await figures.latestRelease('https://github.com/o/x')).toBeUndefined();
    });

    it('asks for a release by repository, and not at all for a link that is not one', async () => {
        const latestRelease = new FakeLatestRelease({'o/x': 'v2'});
        const figures = figuresFrom({latestRelease});
        expect(await figures.latestRelease('https://github.com/o/x.git')).toBe('v2');
        expect(await figures.latestRelease('https://example.com/o/x')).toBeUndefined();
        expect(latestRelease.asked).toEqual(['o/x']);
    });

    it('shares what it knows of usage through a memory handed to it', async () => {
        const programMemory = emptyMemory<ReturnType<typeof usageWithInstalls>>();
        const first = figuresFrom({programMemory, programUsage: new FakeProgramUsageSource({X: usageWithInstalls()})});
        await first.programUsage('X');
        const second = figuresFrom({programMemory});
        expect(await second.programUsage('X')).toEqual(usageWithInstalls());
        second.clear();
        expect(await second.programUsage('X')).toBeUndefined();
    });
});
