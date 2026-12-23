import type {Reading} from '../model/Reading';
import type {SpigotListing} from '../model/SpigotListing';
import type {ResourceListings} from '../ports/ResourceListings';

/**
 * How long one Spiget request may take before it is abandoned — the same
 * bound bStats gets, for the same reason: the home page asks once per
 * plugin, and an unbounded hang there once took the whole site offline.
 */
export const SPIGOT_TIMEOUT_MS = 3_000;

const NOT_ANSWERED = {answered: false, value: undefined};

/**
 * What a plugin's SpigotMC listing says about it, read through Spiget
 * (https://spiget.org), the public JSON mirror of SpigotMC's resource data:
 * the Minecraft versions it has been tested on, its rating, and its
 * SpigotMC download count.
 *
 * SpigotMC's "Tested Minecraft Versions" field is the one the author already
 * keeps up to date, so the site mirrors it the way it mirrors bStats server
 * counts rather than carrying a second, hand-maintained copy that would
 * drift. Nothing else records the range: a GitHub release payload has no
 * such field, and plugin.yml's api-version is a floor, not a tested set.
 *
 * The rating is a bridge: until the site has reviews of its own, SpigotMC's
 * is the one people already trust, and it is shown as SpigotMC's — labelled
 * and linked there — never as this site's. What happens to it once on-site
 * reviews exist is that phase's decision.
 */
export class SpigetResourceListings implements ResourceListings {
    async read(resourceId: string): Promise<Reading<SpigotListing>> {
        try {
            const response = await fetch(
                'https://api.spiget.org/v2/resources/' + resourceId + '?fields=testedVersions,rating,downloads',
                { signal: AbortSignal.timeout(SPIGOT_TIMEOUT_MS) }
            );

            if (!response.ok) {
                console.error(
                    `Error fetching SpigotMC resource ${resourceId}: HTTP ${response.status} ${response.statusText}`
                );
                return NOT_ANSWERED;
            }

            const data = await response.json();
            if (!data || typeof data !== 'object') {
                return NOT_ANSWERED;
            }
            const versions = Array.isArray(data.testedVersions)
                ? data.testedVersions.filter((v: unknown): v is string => typeof v === 'string' && v.trim() !== '')
                : [];
            const rating = data.rating && typeof data.rating.average === 'number' && typeof data.rating.count === 'number'
                ? { average: data.rating.average, count: data.rating.count }
                : null;
            const downloads = typeof data.downloads === 'number' ? data.downloads : null;
            return {answered: true, value: { testedVersions: versions, rating, downloads }};
        } catch (error) {
            console.error(`Error fetching SpigotMC resource ${resourceId}:`, error);
            return NOT_ANSWERED;
        }
    }
}
