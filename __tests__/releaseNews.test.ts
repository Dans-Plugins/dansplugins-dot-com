// The rules that turn mirrored releases into news: stable releases only, a
// summary in the author's own words as plain text, one card per plugin, and
// announcements that are never cut.
import {describe, expect, it} from 'vitest';
import {
    collectReleases,
    groupByPlugin,
    mergeNews,
    parseHistory,
    parseLatest,
    Release,
    RELEASE_CARDS_IN_ALL,
    RELEASE_CARDS_IN_RELEASES,
    summarizeNotes
} from '../utils/releaseNews';
import type {NewsPost} from '../utils/newsStorage';

const row = (tag: string, publishedAt: string, extra: object = {}) => ({tag, publishedAt, prerelease: false, ...extra});

const release = (slug: string, tag: string, day: string): Release =>
    ({slug, plugin: slug, tag, publishedAt: `${day}T01:00:00.000Z`, summary: ''});

const post = (id: string, date: string): NewsPost =>
    ({id, date, title: id, body: id, source: 'direct', sourceUrl: null, author: null});

describe('stable releases only', () => {
    it('leaves out pre-releases, the dev build and rows it cannot read', () => {
        const rows = [
            row('dev', '2026-12-23T00:00:00Z', {prerelease: true}),
            row('dev', '2026-12-23T00:00:00Z'),
            row('v2.0.0-rc1', '2026-12-22T00:00:00Z', {prerelease: true}),
            {tag: 'v9', publishedAt: '2026-12-22T00:00:00Z'},
            row('v1.0.0', '2026-12-01T00:00:00Z'),
            row('v1.1.0', '2026-12-10T00:00:00Z'),
            row('v0', 'not a date'),
            null,
        ];

        expect(parseHistory(rows).map((r) => r.tag)).toEqual(['v1.1.0', 'v1.0.0']);
        expect(parseLatest(rows.map((r) => r && {...r, slug: 'p'})).map((r) => r.tag)).toEqual(['v1.1.0', 'v1.0.0']);
    });

    it('reads nothing from an answer that is not a list', () => {
        expect(parseLatest({error: 'x'})).toEqual([]);
        expect(parseHistory(undefined)).toEqual([]);
    });
});

describe('summarizeNotes', () => {
    it('takes the first paragraph of prose, as plain text', () => {
        const notes = '## 3.6.1\r\n\r\nFor a server running v3.6.0, **nothing** changes about `/dpm get` ' +
            '([docs](https://example.com)) (#12).\r\n\r\n### Changes\r\n\r\n- Other.';

        expect(summarizeNotes(notes)).toBe('For a server running v3.6.0, nothing changes about /dpm get (docs).');
    });

    it('falls back to the first list items, without authors or links', () => {
        const notes = "## What's Changed\n* Fix homes by @someone in https://github.com/a/b/pull/1\n" +
            '* Add maps (#3)\n\n**Full Changelog**: https://github.com/a/b/compare/v1...v2';

        expect(summarizeNotes(notes)).toBe('Fix homes; Add maps');
        expect(summarizeNotes('Changes since v11.2.0:\n\n- Tighten a check.\n- Add tests')).toBe('Tighten a check; Add tests');
    });

    it('drops markup but keeps command placeholders', () => {
        const notes = '<!-- hidden -->\n<script>alert(1)</script>\n<p>Use `/f claim <radius>` to claim.</p>';

        expect(summarizeNotes(notes)).toBe('Use /f claim <radius> to claim.');
    });

    it('says nothing when the notes offer nothing', () => {
        expect(summarizeNotes('')).toBe('');
        expect(summarizeNotes('## 1.0.0\n\n### Verification\n\nBooted on a server.')).toBe('');
    });

    it('clips at a whole sentence, or else a word', () => {
        const first = 'This release, for a server on v1.2.3, fixes a thing that mattered a lot.';

        expect(summarizeNotes(`${first} It also does much more besides that.`, 90)).toBe(first);
        expect(summarizeNotes('word '.repeat(50), 22)).toBe('word word word word…');
    });
});

describe('collecting and merging', () => {
    const latest = [{slug: 'a', tag: 'v2', publishedAt: '2026-12-19T01:00:00.000Z'}];
    const titles = new Map([['a', 'Alpha']]);

    it('lists each release once, and the newest even when its list is old or unread', () => {
        const stale = new Map([['a', [{tag: 'v1', publishedAt: '2026-12-01T01:00:00.000Z', summary: 'One.'}]]]);

        expect(collectReleases(latest, titles, stale).map((r) => r.tag)).toEqual(['v2', 'v1']);
        expect(collectReleases(latest, titles, new Map()).map((r) => [r.plugin, r.tag, r.summary]))
            .toEqual([['Alpha', 'v2', '']]);
        const both = new Map([['a', [{tag: 'v2', publishedAt: latest[0].publishedAt, summary: 'Two.'}]]]);
        expect(collectReleases(latest, titles, both)).toHaveLength(1);
        expect(collectReleases(latest, titles, both)[0].summary).toBe('Two.');
    });

    it('leaves out a plugin that is not in the catalogue', () => {
        expect(collectReleases(latest, new Map(), new Map())).toEqual([]);
    });

    it('groups a plugin\'s close releases under its newest', () => {
        const groups = groupByPlugin([
            release('a', 'v1', '2026-10-01'),
            release('a', 'v3', '2026-12-19'),
            release('b', 'v9', '2026-12-10'),
            release('a', 'v2', '2026-12-05'),
        ]);

        expect(groups.map((g) => [g.latest.slug, g.latest.tag, g.earlier.map((e) => e.tag)]))
            .toEqual([['a', 'v3', ['v2']], ['b', 'v9', []]]);
    });

    it('orders by day, the announcement first on a shared day', () => {
        const entries = mergeNews(
            [post('june', '2026-06-06'), post('same', '2026-12-19')],
            [release('a', 'v1', '2026-12-19'), release('b', 'v1', '2026-12-20')]
        );

        expect(entries.map((e) => e.kind === 'release' ? e.group.latest.slug : e.post.id))
            .toEqual(['b', 'same', 'a', 'june']);
    });

    it('limits release cards and never announcements', () => {
        const releases = Array.from({length: 20}, (_, i) => release(`p${i}`, 'v1', '2026-12-19'));
        const posts = [post('june', '2026-06-06')];
        const kinds = (filter: 'all' | 'releases' | 'announcements') =>
            mergeNews(posts, releases, filter).map((e) => e.kind);

        expect(kinds('all').filter((k) => k === 'release')).toHaveLength(RELEASE_CARDS_IN_ALL);
        expect(kinds('all')).toContain('announcement');
        expect(kinds('releases')).toEqual(Array(RELEASE_CARDS_IN_RELEASES).fill('release'));
        expect(kinds('announcements')).toEqual(['announcement']);
    });
});
