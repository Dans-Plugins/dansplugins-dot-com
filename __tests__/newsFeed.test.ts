/**
 * @vitest-environment jsdom
 */
// The RSS feed: parses as XML, escapes whatever it is given, dates in RFC 822,
// absolute links from the configured base, and guids that depend on neither.
import {describe, expect, it} from 'vitest';
import {FEED_ITEMS, renderFeed} from '../utils/newsFeed';
import type {NewsPost} from '../utils/newsStorage';
import type {Release} from '../utils/releaseNews';

const release: Release = {
    slug: 'currencies', plugin: 'Currencies', tag: 'v3.14.0',
    publishedAt: '2026-12-19T01:35:44.000Z', summary: 'Coins & "crashes" <now> ]]> \u0007safe.'
};
const post: NewsPost = {
    id: 'hello world', title: '<b>Hello</b>', date: '2026-06-06', body: 'A & B',
    source: 'direct', sourceUrl: null, author: null
};

const parse = (xml: string): Document => {
    const document = new DOMParser().parseFromString(xml, 'application/xml');
    expect(document.getElementsByTagName('parsererror')).toHaveLength(0);
    return document;
};

const items = (xml: string): Record<string, string>[] =>
    Array.from(parse(xml).querySelectorAll('item')).map((item) =>
        Object.fromEntries(Array.from(item.children).map((child) => [child.tagName, child.textContent ?? ''])));

describe('renderFeed', () => {
    it('lists releases and announcements newest first, escaped, with absolute links', () => {
        const [first, second] = items(renderFeed('https://example.org/', [post], [release]));

        expect(first).toEqual({
            title: 'Currencies v3.14.0',
            link: 'https://example.org/resources/currencies',
            guid: 'tag:dansplugins.com,2026:release/currencies/v3.14.0',
            pubDate: 'Sat, 19 Dec 2026 01:35:44 GMT',
            // What a reader shows as HTML: the text, with no element in it.
            description: 'Coins &amp; "crashes" &lt;now&gt; ]]&gt; safe.'
        });
        expect(second).toEqual({
            title: '<b>Hello</b>',
            link: 'https://example.org/news#post-hello%20world',
            guid: 'tag:dansplugins.com,2026:news/hello world',
            pubDate: 'Sat, 06 Jun 2026 12:00:00 GMT',
            description: 'A &amp; B'
        });
    });

    it('keeps the same guid whatever the site address and notes are', () => {
        const guid = (base: string, summary: string) => items(renderFeed(base, [], [{...release, summary}]))[0].guid;

        expect(guid('https://one.example', 'x')).toBe(guid('http://localhost:3000', ''));
    });

    it('still says something for a release without notes, and survives a bad post date', () => {
        const listed = items(renderFeed('https://example.org', [{...post, date: 'soon'}], [{...release, summary: ''}]));

        expect(listed[0].description).toBe('Currencies v3.14.0 was released.');
        expect(listed[1].pubDate).toBeUndefined();
    });

    it('never lets releases push an announcement out', () => {
        const many = Array.from({length: FEED_ITEMS}, (_, i) => ({...release, tag: `v${i}`}));
        const titles = items(renderFeed('https://example.org', [post], many))
            .map((item) => item.title);

        expect(titles).toHaveLength(FEED_ITEMS);
        expect(titles[titles.length - 1]).toBe(post.title);
    });

    it('is bounded, and valid with nothing to list', () => {
        const many = Array.from({length: FEED_ITEMS + 5}, (_, i) => ({...release, tag: `v${i}`}));

        expect(items(renderFeed('https://example.org', [], many))).toHaveLength(FEED_ITEMS);
        const empty = parse(renderFeed('https://example.org', [], []));
        expect(empty.querySelector('channel > link')?.textContent).toBe('https://example.org/news');
    });
});
