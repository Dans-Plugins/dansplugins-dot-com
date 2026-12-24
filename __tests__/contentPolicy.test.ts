// @vitest-environment node
import {createHash} from 'node:crypto';
import {EXPERIENCE_SCRIPT} from '../utils/experience';
import {describe, expect, it} from 'vitest';
// @ts-expect-error next.config.js is plain JavaScript
import nextConfig from '../next.config.js';

const NAME = 'Content-Security-Policy-Report-Only';
type Rule = {source: string; headers: {key: string; value: string}[]};
const rules = async (): Promise<Rule[]> => nextConfig.headers();
const directives = async (): Promise<Record<string, string>> => {
    const rule = (await rules()).find((r) => r.headers.some((h) => h.key === NAME));
    const value = rule?.headers.find((h) => h.key === NAME)?.value ?? '';
    return Object.fromEntries(value.split('; ').map((d) => [d.split(' ')[0], d.slice(d.indexOf(' ') + 1)]));
};

describe('the content policy', () => {
    it('is sent with every page, and only reports', async () => {
        const all = await rules();
        expect(all.filter((r) => r.headers.some((h) => h.key === NAME)).map((r) => r.source)).toEqual(['/:path*']);
        expect(all.flatMap((r) => r.headers).map((h) => h.key)).not.toContain('Content-Security-Policy');
    });

    it('lets no foreign, inline or evaluated script run', async () => {
        const {'script-src': scripts, 'object-src': objects} = await directives();
        expect(scripts).not.toMatch(/unsafe|https?:|\*/);
        expect(objects).toBe("'none'");
    });

    it('sends no report about a visitor anywhere', async () => {
        const policy = await directives();
        expect(Object.keys(policy)).not.toContain('report-uri');
        expect(Object.keys(policy)).not.toContain('report-to');
    });

    it('names the inline script the pages carry', async () => {
        const hash = createHash('sha256').update(EXPERIENCE_SCRIPT).digest('base64');
        expect((await directives())['script-src']).toBe(`'self' 'sha256-${hash}'`);
    });
});
