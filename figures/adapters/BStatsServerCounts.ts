import type {Reading} from '../model/Reading';
import type {ServerCounts} from '../ports/ServerCounts';

/**
 * How long one bStats request may take before it is abandoned. bStats sits
 * behind Cloudflare; when its origin is down every request hangs for the
 * full Cloudflare 522 wait (~15 s), and the home page awaits one for every
 * plugin with a bStats project.
 * Without a bound that made `/` take close to a minute, which failed the
 * container health check and took the whole site offline (2026-09-16).
 */
export const BSTATS_TIMEOUT_MS = 3_000;

const NOT_ANSWERED = {answered: false, value: undefined};

/** Server counts from bStats' public charts API. */
export class BStatsServerCounts implements ServerCounts {
    async read(bStatsId: string): Promise<Reading<number>> {
        try {
            const response = await fetch(
                'https://bstats.org/api/v1/plugins/' + bStatsId + '/charts/servers/data?maxElements=1',
                { signal: AbortSignal.timeout(BSTATS_TIMEOUT_MS) }
            );

            if (!response.ok) {
                console.error(
                    `Error fetching server count for bStatsId ${bStatsId}: HTTP ${response.status} ${response.statusText}`
                );
                return NOT_ANSWERED;
            }

            const data = await response.json();

            if (!Array.isArray(data) || data.length === 0) {
                return NOT_ANSWERED;
            }

            const firstElement = data[0];
            if (!Array.isArray(firstElement) || firstElement.length < 2) {
                return NOT_ANSWERED;
            }

            const serverCount = firstElement[1];
            if (typeof serverCount !== 'number') {
                return NOT_ANSWERED;
            }

            return {answered: true, value: serverCount};
        } catch (error) {
            console.error(`Error fetching server count for bStatsId ${bStatsId}:`, error);
            return NOT_ANSWERED;
        }
    }
}
