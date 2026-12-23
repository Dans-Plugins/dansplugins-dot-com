import type {Reading} from '../model/Reading';
import type {SpigotListing} from '../model/SpigotListing';

/**
 * What does a plugin's SpigotMC listing say about it?
 *
 * One request per call, bounded in time. Never rejects: a service that is
 * down, or has no usable listing, is a reading that was not answered.
 */
export interface ResourceListings {
    read(resourceId: string): Promise<Reading<SpigotListing>>;
}
