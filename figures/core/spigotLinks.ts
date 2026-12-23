/**
 * The numeric resource id at the end of a SpigotMC resource URL —
 * `https://www.spigotmc.org/resources/medieval-factions.79941/` is 79941 —
 * or undefined for a plugin with no SpigotMC page (the catalogue writes
 * that as an empty string) or a link that does not carry one.
 */
export function spigotResourceId(spigotmcLink: string | undefined | null): string | undefined {
    if (!spigotmcLink) {
        return undefined;
    }
    const match = /\.(\d+)\/?(?:[?#].*)?$/.exec(spigotmcLink.trim());
    return match ? match[1] : undefined;
}

/** The reviews tab of a SpigotMC resource page, where the rating comes from. */
export function spigotReviewsUrl(spigotmcLink: string): string {
    return spigotmcLink.replace(/\/?$/, '/') + 'reviews';
}
