import type {Reading} from '../model/Reading';

/**
 * How many servers run a plugin?
 *
 * One request per call, bounded in time. Never rejects: a service that is
 * down, or has no usable figure, is a reading that was not answered.
 */
export interface ServerCounts {
    read(bStatsId: string): Promise<Reading<number>>;
}
