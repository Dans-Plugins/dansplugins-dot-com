import type {ProgramUsage, SummaryRow} from '../../figures/model/ProgramUsage';
import type {Reading} from '../../figures/model/Reading';
import type {SpigotListing} from '../../figures/model/SpigotListing';
import type {LatestRelease} from '../../figures/ports/LatestRelease';
import type {ProgramUsageSource} from '../../figures/ports/ProgramUsageSource';
import type {ResourceListings} from '../../figures/ports/ResourceListings';
import type {ServerCounts} from '../../figures/ports/ServerCounts';

// In-memory stand-ins for the outside services. Each is built from what it
// knows; anything else reads as the real service's "nothing here".

const known = <T>(value: T | undefined): Reading<T> => ({answered: value !== undefined, value});

export class FakeServerCounts implements ServerCounts {
    readonly asked: string[] = [];
    constructor(private readonly counts: Record<string, number> = {}) {}
    async read(bStatsId: string) {
        this.asked.push(bStatsId);
        return known(this.counts[bStatsId]);
    }
}

export class FakeResourceListings implements ResourceListings {
    constructor(private readonly listings: Record<string, SpigotListing> = {}) {}
    async read(resourceId: string) {
        return known(this.listings[resourceId]);
    }
}

export class FakeProgramUsageSource implements ProgramUsageSource {
    constructor(private readonly programs: Record<string, ProgramUsage> = {}, private readonly summary?: SummaryRow[]) {}
    async readProgram(traceName: string) {
        return {answered: true, value: this.programs[traceName]};
    }
    async readSummary() {
        return known(this.summary);
    }
}

export class FakeLatestRelease implements LatestRelease {
    readonly asked: string[] = [];
    constructor(private readonly tags: Record<string, string> = {}) {}
    async readTag(repo: string) {
        this.asked.push(repo);
        return this.tags[repo];
    }
}
