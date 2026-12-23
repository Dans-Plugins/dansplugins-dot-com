import type {LatestRelease} from '../ports/LatestRelease';

/**
 * The latest release tag from the GitHub API.
 *
 * The last direct call this site makes to the GitHub API while rendering, and
 * deliberately a single-plugin one: it is the resource page's fallback for when
 * dpc-api's release mirror has nothing for that plugin. Anything wanting tags
 * for the whole catalogue reads the mirror instead — see
 * `getLatestVersionsBySlug` in `services/pluginVersionService.ts` — because a
 * call per plugin per render does not fit GitHub's unauthenticated rate limit.
 */
export class GitHubLatestRelease implements LatestRelease {
    async readTag(repo: string): Promise<string | undefined> {
        try {
            const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
                headers: {Accept: 'application/vnd.github+json'}
            });

            if (!response.ok) {
                // 404 just means the repo has no releases yet; not an error worth logging.
                if (response.status !== 404) {
                    console.error(
                        `Error fetching latest release for ${repo}: HTTP ${response.status} ${response.statusText}`
                    );
                }
                return undefined;
            }

            const data = await response.json();

            if (typeof data?.tag_name !== 'string' || data.tag_name.length === 0) {
                return undefined;
            }

            return data.tag_name;
        } catch (error) {
            console.error(`Error fetching latest release for ${repo}:`, error);
            return undefined;
        }
    }
}
