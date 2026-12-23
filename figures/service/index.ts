import {BStatsServerCounts} from '../adapters/BStatsServerCounts';
import {GitHubLatestRelease} from '../adapters/GitHubLatestRelease';
import {SpigetResourceListings} from '../adapters/SpigetResourceListings';
import {TraceProgramUsage} from '../adapters/TraceProgramUsage';
import {createBackgroundCache, type BackgroundCache, type CacheMemory} from '../core/backgroundCache';
import {parseGithubRepo} from '../core/githubLinks';
import type {ProgramUsage, SummaryRow} from '../model/ProgramUsage';
import type {SpigotListing} from '../model/SpigotListing';
import type {LatestRelease} from '../ports/LatestRelease';
import type {ProgramUsageSource} from '../ports/ProgramUsageSource';
import type {ResourceListings} from '../ports/ResourceListings';
import type {ServerCounts} from '../ports/ServerCounts';
import {processMemory} from './processMemory';
import {DECORATIVE_FIGURES, USAGE_FIGURES} from './timings';

/** Where the figures come from, and what is remembered of trace's. */
export interface FiguresSources {
    serverCounts: ServerCounts;
    resourceListings: ResourceListings;
    programUsage: ProgramUsageSource;
    latestRelease: LatestRelease;
    programMemory?: CacheMemory<ProgramUsage>;
    summaryMemory?: CacheMemory<SummaryRow[]>;
}

const SUMMARY_KEY = 'summary';

/**
 * The figures a page shows about plugins, read from outside services. Server
 * side only. Nothing here rejects or holds a page up for long: a figure that
 * cannot be had is undefined, and the page leaves it out.
 */
export class Figures {
    private readonly counts: BackgroundCache<number>;
    private readonly spigotListings: BackgroundCache<SpigotListing>;
    private readonly programs: BackgroundCache<ProgramUsage>;
    private readonly summaries: BackgroundCache<SummaryRow[]>;
    private readonly releases: LatestRelease;

    constructor({serverCounts, resourceListings, programUsage, latestRelease, programMemory, summaryMemory}: FiguresSources) {
        this.counts = createBackgroundCache((id) => serverCounts.read(id), DECORATIVE_FIGURES);
        this.spigotListings = createBackgroundCache((id) => resourceListings.read(id), DECORATIVE_FIGURES);
        this.programs = createBackgroundCache((name) => programUsage.readProgram(name), USAGE_FIGURES, programMemory);
        this.summaries = createBackgroundCache(() => programUsage.readSummary(), USAGE_FIGURES, summaryMemory);
        this.releases = latestRelease;
    }

    /** How many servers run each plugin, by bStats id; at most `concurrency` requests at once. */
    serverCounts(bStatsIds: readonly string[], concurrency?: number): Promise<Map<string, number | undefined>> {
        return this.counts.getMany(bStatsIds, concurrency);
    }

    async serverCount(bStatsId: string): Promise<number | undefined> {
        return (await this.serverCounts([bStatsId])).get(bStatsId);
    }

    /** SpigotMC listings by resource id; at most `concurrency` requests at once. */
    listings(resourceIds: readonly string[], concurrency?: number): Promise<Map<string, SpigotListing | undefined>> {
        return this.spigotListings.getMany(resourceIds, concurrency);
    }

    async listing(resourceId: string): Promise<SpigotListing | undefined> {
        return (await this.listings([resourceId])).get(resourceId);
    }

    /** One program's last 30 days, or undefined when trace has nothing to say (yet). */
    async programUsage(traceName: string): Promise<ProgramUsage | undefined> {
        return (await this.programs.getMany([traceName])).get(traceName);
    }

    /** Every program trace knows, with its last-seen time and server count; undefined when unreachable. */
    async usageSummary(): Promise<SummaryRow[] | undefined> {
        return (await this.summaries.getMany([SUMMARY_KEY])).get(SUMMARY_KEY);
    }

    /** The newest release's tag, or undefined when there is none or the link is not a GitHub repository. */
    async latestRelease(githubLink: string): Promise<string | undefined> {
        const repo = parseGithubRepo(githubLink);
        return repo ? this.releases.readTag(repo) : undefined;
    }

    /** Test hook: forget everything read so far. */
    clear(): void {
        [this.counts, this.spigotListings, this.programs, this.summaries].forEach((cache) => cache.clear());
    }
}

/** The figures as the site's pages read them. */
export const figures = new Figures({
    serverCounts: new BStatsServerCounts(),
    resourceListings: new SpigetResourceListings(),
    programUsage: new TraceProgramUsage(),
    latestRelease: new GitHubLatestRelease(),
    programMemory: processMemory('programUsage'),
    summaryMemory: processMemory('usageSummary')
});
