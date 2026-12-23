/** A SpigotMC listing, as far as the site reads it. */
export interface SpigotListing {
    testedVersions: string[];
    // SpigotMC's star rating; null when the listing has no rating figures at
    // all. A count of 0 is a listing nobody has reviewed yet.
    rating: { average: number; count: number } | null;
    // SpigotMC's own download count; null when the listing does not carry one.
    downloads: number | null;
}
