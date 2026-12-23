/**
 * The fewest SpigotMC reviews a plugin needs before its rating is shown —
 * RESOURCE_HUB.md's empty-state rule, applied to the bridged figure as it
 * will be to the site's own: a five-star average over one review says
 * nothing, and a row of zeroed stars reads as abandonment.
 */
export const MIN_REVIEWS_FOR_RATING = 3;

/**
 * The rating to show, or null when it should not be: a listing with fewer
 * than MIN_REVIEWS_FOR_RATING reviews is withheld rather than shown as a
 * near-meaningless average, and a listing with no figures has nothing to
 * show. The average is rounded to one decimal, as SpigotMC displays it.
 */
export function shownRating(
    rating: { average: number; count: number } | null | undefined
): { average: number; count: number } | null {
    if (!rating || rating.count < MIN_REVIEWS_FOR_RATING) {
        return null;
    }
    return { average: Math.round(rating.average * 10) / 10, count: rating.count };
}
