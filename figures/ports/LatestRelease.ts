/**
 * What is a repository's newest release?
 *
 * One request per call. Never rejects: no release yet and a service that is
 * down are both undefined.
 */
export interface LatestRelease {
    /** @param repo The repository as `owner/name`. */
    readTag(repo: string): Promise<string | undefined>;
}
