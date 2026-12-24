// Turns the releases dpc-api mirrors into news: a short plain-text summary of
// each release's notes, and how releases sit among the hand-written
// announcements. Pure: the request is in services/releaseNewsService.ts.
import type {NewsPost} from './newsStorage';

/** One stable release of a plugin, with its notes already summarised. */
export interface ReleaseSummary {
    tag: string;
    publishedAt: string;
    // Plain text from the release's own notes; empty when they offer none.
    summary: string;
}

export interface Release extends ReleaseSummary {
    slug: string;
    plugin: string;
}

/** One plugin's recent releases: the newest, and the tags shortly before it. */
export interface ReleaseGroup {
    latest: Release;
    earlier: ReleaseSummary[];
}

export type NewsEntry =
    | {kind: 'announcement'; post: NewsPost}
    | {kind: 'release'; group: ReleaseGroup};

export type NewsFilter = 'all' | 'announcements' | 'releases';

/** Release cards beside the announcements, and on the releases view. */
export const RELEASE_CARDS_IN_ALL = 6;
export const RELEASE_CARDS_IN_RELEASES = 10;
/** Earlier releases named on a card: at most this many, this close to the newest. */
export const EARLIER_PER_CARD = 3;
export const EARLIER_WINDOW_DAYS = 30;
export const SUMMARY_LENGTH = 220;

const asText = (value: unknown): string => typeof value === 'string' ? value : '';

const newestFirst = <T extends {publishedAt: string}>(releases: T[]): T[] =>
    releases.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

/**
 * The rows of `/api/v1/plugins/versions/recent`, newest first. The API leaves
 * out pre-releases; a row this cannot name or date is left out here.
 */
export const parseReleases = (rows: unknown): Release[] =>
    !Array.isArray(rows) ? [] : newestFirst(rows.flatMap((row): Release[] => {
        const [slug, plugin, tag, published] = [row?.slug, row?.title, row?.tag, row?.publishedAt].map(asText);
        if (!slug || !plugin || !tag || Number.isNaN(Date.parse(published))) {
            return [];
        }
        return [{slug, plugin, tag, publishedAt: new Date(published).toISOString(), summary: summarizeNotes(asText(row.notes))}];
    }));

// Sections of release notes that are about the release process, not the change.
const PROCESS_HEADING = /^(version|verification|full changelog|install|checksums?)\b/i;
// GitHub and the fleet's automation write these lines in place of a summary.
const BOILERPLATE = /^(full changelog|changes since|what'?s changed|new contributors)\b/i;
const HTML_TAG = /<\/?(a|abbr|b|blockquote|br|code|del|details|div|em|h[1-6]|hr|i|iframe|img|ins|kbd|li|ol|p|picture|pre|source|span|strong|sub|summary|sup|table|tbody|td|th|thead|tr|ul|video)\b[^<>]*>/gi;

const plainText = (markdown: string): string => markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+by @[\w-]+(\[bot\])? in \S+/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s*\((#\d+[,\s]*)+\)/g, '')
    .replace(/(\*\*|__)(?=\S)(.*?\S)\1/g, '$2')
    .replace(/(^|[\s(])\*(?=\S)([^*]*\S)\*/g, '$1$2')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Clips at the last whole sentence that fits, else at a word, with an ellipsis. */
const clip = (text: string, length: number): string => {
    if (text.length <= length) {
        return text;
    }
    const head = text.slice(0, length + 1);
    // A sentence ends at punctuation before a space and a capital, which keeps
    // version numbers ("v3.6.1, this") and "e.g. this" whole.
    const ends = Array.from(head.matchAll(/[.!?](?= [A-Z])/g));
    const end = ends.length ? (ends[ends.length - 1].index as number) + 1 : 0;
    if (end >= length / 3) {
        return head.slice(0, end);
    }
    const space = head.lastIndexOf(' ');
    return `${head.slice(0, space > 0 ? space : length).replace(/[,;:.]$/, '')}…`;
};

/**
 * A release's notes as a short plain-text summary, in the author's words: the
 * first paragraph of prose, else the first few list items, else nothing.
 */
export const summarizeNotes = (notes: string, length: number = SUMMARY_LENGTH): string => {
    const lines = notes
        .replace(/\r\n?/g, '\n')
        .replace(/<!--[\s\S]*?(-->|$)/g, '')
        .replace(/```[\s\S]*?(```|$)/g, '')
        .replace(/<(script|style)\b[\s\S]*?(<\/\1\s*>|$)/gi, '')
        .replace(HTML_TAG, '')
        .split('\n');

    const paragraphs: string[] = [];
    const items: string[] = [];
    let paragraph: string[] = [];
    let skipping = false;
    const endParagraph = () => {
        const text = plainText(paragraph.join(' '));
        if (text && !text.endsWith(':') && !BOILERPLATE.test(text)) {
            paragraphs.push(text);
        }
        paragraph = [];
    };

    for (const raw of lines) {
        const line = raw.trim();
        const heading = /^#{1,6}\s+(.*)$/.exec(line);
        const item = /^(?:[-*+]|\d+\.)\s+(.*)$/.exec(line);
        if (heading) {
            endParagraph();
            skipping = PROCESS_HEADING.test(plainText(heading[1]));
        } else if (skipping || line === '' || /^([-*_]\s*){3,}$/.test(line) || line.startsWith('|')) {
            endParagraph();
        } else if (item) {
            endParagraph();
            const text = plainText(item[1]).replace(/[.;]$/, '');
            if (text && !BOILERPLATE.test(text)) {
                items.push(text);
            }
        } else {
            paragraph.push(line.replace(/^>\s*/, ''));
        }
    }
    endParagraph();

    return clip(paragraphs[0] ?? items.slice(0, 3).join('; '), length);
};

/** One group per plugin, the plugin released most recently first. */
export const groupByPlugin = (releases: readonly Release[]): ReleaseGroup[] => {
    const groups = new Map<string, ReleaseGroup>();
    for (const release of newestFirst([...releases])) {
        const group = groups.get(release.slug);
        if (!group) {
            groups.set(release.slug, {latest: release, earlier: []});
        } else if (group.earlier.length < EARLIER_PER_CARD
            && Date.parse(group.latest.publishedAt) - Date.parse(release.publishedAt) <= EARLIER_WINDOW_DAYS * 86_400_000) {
            const {tag, publishedAt, summary} = release;
            group.earlier.push({tag, publishedAt, summary});
        }
    }
    return Array.from(groups.values());
};

export const newsFilter = (value: unknown): NewsFilter =>
    value === 'announcements' || value === 'releases' ? value : 'all';

const entryDay = (entry: NewsEntry): string =>
    entry.kind === 'announcement' ? entry.post.date : entry.group.latest.publishedAt.slice(0, 10);

/**
 * Announcements and release cards, newest day first; on a day with both, the
 * announcement leads. Announcements are never cut; release cards are.
 */
export const mergeNews = (
    posts: readonly NewsPost[],
    releases: readonly Release[],
    filter: NewsFilter = 'all'
): NewsEntry[] => {
    const limit = filter === 'releases' ? RELEASE_CARDS_IN_RELEASES : RELEASE_CARDS_IN_ALL;
    const entries: NewsEntry[] = [
        ...(filter === 'releases' ? [] : posts.map((post): NewsEntry => ({kind: 'announcement', post}))),
        ...(filter === 'announcements' ? [] : groupByPlugin(releases).slice(0, limit)
            .map((group): NewsEntry => ({kind: 'release', group})))
    ];
    // A stable sort: entries of one day keep the order above.
    return entries.sort((a, b) => entryDay(b).localeCompare(entryDay(a)));
};
