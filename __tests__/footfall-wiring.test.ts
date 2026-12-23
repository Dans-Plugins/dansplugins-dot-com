// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { config } from '../pages/api/footfall';
import footfallOn from '../pages/api/footfall-on';
import { FOOTFALL_ACTIONS } from '../utils/footfall-options';
import { reportAction } from '../utils/footfall-trace';

afterEach(() => {
    vi.unstubAllEnvs();
});

function answer() {
    let body: unknown;
    const res = { setHeader: () => res, status: () => res, json: (value: unknown) => { body = value; } };
    footfallOn({} as never, res as never);
    return body;
}

describe('footfall wiring', () => {
    it('leaves the body to the recorder', () => {
        expect(config.api.bodyParser).toBe(false);
    });

    it('is off without FOOTFALL_DIR', () => {
        vi.stubEnv('FOOTFALL_DIR', '');
        expect(answer()).toEqual({ on: false });
        vi.stubEnv('FOOTFALL_DIR', '/footfall');
        expect(answer()).toEqual({ on: true });
    });

    it("counts the site's own actions in trace, and no others", () => {
        const report = vi.fn(() => Promise.resolve());
        for (const name of [...FOOTFALL_ACTIONS, 'outbound', 'download', 'something-else']) {
            reportAction({ name, page: '/' }, { report } as never);
        }
        expect(report.mock.calls).toEqual(FOOTFALL_ACTIONS.map((name) => [name, { tags: { page: '/' } }]));
    });
});
