/**
 * Extracts the `owner/repo` slug from a GitHub repository URL.
 * @param githubLink e.g. "https://github.com/Dans-Plugins/Activity-Tracker"
 * @returns "Dans-Plugins/Activity-Tracker" or undefined if the URL doesn't match
 */
export function parseGithubRepo(githubLink: string): string | undefined {
    const match = githubLink.match(/github\.com\/([^/]+)\/([^/#?]+)/i);
    if (!match) {
        return undefined;
    }
    return `${match[1]}/${match[2].replace(/\.git$/, '')}`;
}

/**
 * The repository's releases page, where its downloadable builds live.
 *
 * DPC deliberately does not host plugin files: every plugin publishes its
 * builds as GitHub release assets, so the download path points there rather
 * than at a mirror this site would have to store, scan and defend. See
 * RESOURCE_HUB.md.
 *
 * @param githubLink The repository's GitHub URL
 * @returns The releases URL, or undefined if the link isn't a repository URL
 */
export function releasesUrl(githubLink: string): string | undefined {
    const repo = parseGithubRepo(githubLink);
    return repo ? `https://github.com/${repo}/releases` : undefined;
}
