// The news as an RSS 2.0 feed: the announcements and the stable releases, one
// item each. Pure: pages/feed.xml.ts only serves it.
import type {NewsPost} from './newsStorage';
import type {Release} from './releaseNews';
import {resourcePath} from './resources';
import {safeHttpUrl} from './safeUrl';
import {absoluteUrl} from './seo';
import {escapeXml} from './sitemap';

/** The feed's address, declared by every page (components/Seo.tsx). */
export const FEED_PATH = '/feed.xml';
export const FEED_TITLE = "Dan's Plugins Community news";
export const FEED_ITEMS = 40;

// A guid must never change once a reader has seen it, so it is built from the
// release or post itself, not from the site's address (which is configuration).
const GUID_PREFIX = 'tag:dansplugins.com,2026:';

interface Item {
    guid: string;
    title: string;
    link: string;
    // Null for a hand-edited date that cannot be read.
    date: Date | null;
    description: string;
}

const validDate = (value: string): Date | null => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

const releaseItem = (baseUrl: string) => (release: Release): Item => ({
    guid: `${GUID_PREFIX}release/${release.slug}/${release.tag}`,
    title: `${release.plugin} ${release.tag}`,
    link: absoluteUrl(baseUrl, resourcePath(release.slug)),
    date: validDate(release.publishedAt),
    description: release.summary || `${release.plugin} ${release.tag} was released.`
});

// Posts carry a day and no time, so noon UTC keeps the day the same in nearly
// every time zone.
const postItem = (baseUrl: string) => (post: NewsPost): Item => ({
    guid: `${GUID_PREFIX}news/${post.id}`,
    title: post.title,
    link: safeHttpUrl(post.sourceUrl) ?? `${absoluteUrl(baseUrl, '/news')}#${encodeURIComponent(`post-${post.id}`)}`,
    date: validDate(/^\d{4}-\d{2}-\d{2}$/.test(post.date) ? `${post.date}T12:00:00Z` : post.date),
    description: post.body
});

// Characters XML 1.0 cannot carry at all, escaped or not.
const xmlText = (value: string): string =>
    escapeXml(value.replace(/[^\t\n\r -\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, ''));

// Feed readers take a description as HTML, so the plain text is escaped once for
// that and again, like everything else, for the XML.
const asHtml = (text: string): string =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const renderItem = ({guid, title, link, date, description}: Item): string =>
    '    <item>\n' +
    `      <title>${xmlText(title)}</title>\n` +
    `      <link>${xmlText(link)}</link>\n` +
    `      <guid isPermaLink="false">${xmlText(guid)}</guid>\n` +
    (date ? `      <pubDate>${date.toUTCString()}</pubDate>\n` : '') +
    `      <description>${xmlText(asHtml(description))}</description>\n` +
    '    </item>\n';

/** An RSS 2.0 feed of the newest announcements and releases. */
export const renderFeed = (baseUrl: string, posts: readonly NewsPost[], releases: readonly Release[]): string => {
    // Releases are many and announcements few: a release never pushes one out.
    const newest = releases.slice(0, Math.max(0, FEED_ITEMS - posts.length));
    const items = [...posts.map(postItem(baseUrl)), ...newest.map(releaseItem(baseUrl))]
        .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))
        .slice(0, FEED_ITEMS);
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n' +
        '  <channel>\n' +
        `    <title>${xmlText(FEED_TITLE)}</title>\n` +
        `    <link>${xmlText(absoluteUrl(baseUrl, '/news'))}</link>\n` +
        `    <atom:link href="${xmlText(absoluteUrl(baseUrl, FEED_PATH))}" rel="self" type="application/rss+xml"/>\n` +
        '    <description>Announcements and stable plugin releases from Dan&apos;s Plugins Community.</description>\n' +
        '    <language>en</language>\n' +
        items.map(renderItem).join('') +
        '  </channel>\n' +
        '</rss>\n';
};
