// The rules that turn mirrored releases into news: a
// summary in the author's own words as plain text, one card per plugin, and
// announcements that are never cut.
import {describe, expect, it} from 'vitest';
import {
    groupByPlugin,
    mergeNews,
    parseReleases,
    Release,
    RELEASE_CARDS_IN_ALL,
    RELEASE_CARDS_IN_RELEASES,
    summarizeNotes
} from '../utils/releaseNews';
import type {NewsPost} from '../utils/newsStorage';

const release = (slug: string, tag: string, day: string): Release =>
    ({slug, plugin: slug, tag, publishedAt: `${day}T01:00:00.000Z`, summary: ''});

const post = (id: string, date: string): NewsPost =>
    ({id, date, title: id, body: id, source: 'direct', sourceUrl: null, author: null});

describe('parseReleases', () => {
    const row = {slug: 'a', title: 'Alpha', tag: 'v1', publishedAt: '2026-12-01T00:00:00Z', notes: '**One.**', notesCut: false};

    it('puts the newest first, with its notes summarised', () => {
        const rows = [row, {...row, tag: 'v2', publishedAt: '2026-12-10T00:00:00Z', notes: null}];

        expect(parseReleases(rows)).toEqual([
            {slug: 'a', plugin: 'Alpha', tag: 'v2', publishedAt: '2026-12-10T00:00:00.000Z', summary: ''},
            {slug: 'a', plugin: 'Alpha', tag: 'v1', publishedAt: '2026-12-01T00:00:00.000Z', summary: 'One.'}
        ]);
    });

    it('leaves out rows it cannot name or date, and reads nothing from an answer that is not a list', () => {
        expect(parseReleases([null, {}, {...row, title: null}, {...row, publishedAt: 'not a date'}])).toEqual([]);
        expect(parseReleases({error: 'x'})).toEqual([]);
        expect(parseReleases(undefined)).toEqual([]);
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

describe('merging', () => {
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
