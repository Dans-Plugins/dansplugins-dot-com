import { createBackgroundCache, DECORATIVE_FIGURES } from './backgroundCache';

/**
 * How long one bStats request may take before it is abandoned. bStats sits
 * behind Cloudflare; when its origin is down every request hangs for the
 * full Cloudflare 522 wait (~15 s), and the home page awaits one for every
 * plugin with a bStats project.
 * Without a bound that made `/` take close to a minute, which failed the
 * container health check and took the whole site offline (2026-09-16).
 */
export const BSTATS_TIMEOUT_MS = 3_000;

// Module-level: one cache per server process. Server counts change slowly
// and are decorative, so an old figure is fine while a new one is fetched.
const cache = createBackgroundCache<number>(fetchServerCount, DECORATIVE_FIGURES);

/** Test hook: forget every cached count. */
export function clearServerCountCache(): void {
    cache.clear();
}

/**
 * The server count for a bStats plugin id, or undefined when there is none.
 */
export async function getServerCount(bStatsId: string): Promise<number | undefined> {
    return (await cache.getMany([bStatsId])).get(bStatsId);
}

async function fetchServerCount(bStatsId: string): Promise<number | undefined> {
    try {
        const response = await fetch(
            'https://bstats.org/api/v1/plugins/' + bStatsId + '/charts/servers/data?maxElements=1',
            { signal: AbortSignal.timeout(BSTATS_TIMEOUT_MS) }
        );
        
        if (!response.ok) {
            console.error(
                `Error fetching server count for bStatsId ${bStatsId}: HTTP ${response.status} ${response.statusText}`
            );
            return undefined;
        }
        
        const data = await response.json();
        
        if (!Array.isArray(data) || data.length === 0) {
            return undefined;
        }
        
        const firstElement = data[0];
        if (!Array.isArray(firstElement) || firstElement.length < 2) {
            return undefined;
        }
        
        const serverCount = firstElement[1];
        if (typeof serverCount !== 'number') {
            return undefined;
        }
        
        return serverCount;
    } catch (error) {
        console.error(`Error fetching server count for bStatsId ${bStatsId}:`, error);
        return undefined;
    }
}

/**
 * Server counts for multiple plugins.
 * @param bStatsIds Array of bStats plugin IDs
 * @param concurrentLimit Maximum number of concurrent requests (default: 5)
 * @returns Map of bStatsId to server count
 */
export async function getServerCountsWithRateLimit(
    bStatsIds: string[],
    concurrentLimit: number = 5
): Promise<Map<string, number | undefined>> {
    return cache.getMany(bStatsIds, concurrentLimit);
}
