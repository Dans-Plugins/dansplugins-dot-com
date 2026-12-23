// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createVisitsHandler } from '../footfall/server';
import { footfallOptions } from '../utils/footfall-options';

async function recorded(page: string): Promise<string> {
    const lines: string[] = [];
    const handler = createVisitsHandler(footfallOptions, {
        file: { append: async (_day, added) => { lines.push(...added); } },
    });
    const res = { writableEnded: false, setHeader: () => res, status: () => res, end: () => res };
    await handler({
        method: 'POST',
        headers: { host: 'site.test', origin: 'https://site.test', 'user-agent': 'Mozilla/5.0 Firefox/128.0' },
        socket: { remoteAddress: '127.0.0.1' },
        body: { events: [{ kind: 'view', page }], device: 'desktop' },
    } as never, res as never);
    return JSON.parse(lines[0]).page;
}

describe('known pages', () => {
    it('keeps a page the site knows and records any other as its route', async () => {
        expect(footfallOptions.known('/resources/medieval-factions')).toBe(true);
        expect(footfallOptions.known('/resources/john.smith')).toBe(false);
        expect(await recorded('/resources/medieval-factions')).toBe('/resources/medieval-factions');
        expect(await recorded('/resources/john.smith')).toBe('/resources/[slug]');
    });
});
