// @vitest-environment node
import { readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { footfallOptions } from '../utils/footfall-options';

// Every page route under pages/, without the framework files, the error pages
// and generated files such as robots.txt.
function routesFromPagesDirectory(): string[] {
    const pagesDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'pages');
    const routes: string[] = [];
    const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
            const full = join(dir, name);
            if (statSync(full).isDirectory()) {
                walk(full);
                continue;
            }
            if (!/\.(tsx|ts|jsx|js)$/.test(name)) continue;
            const route = '/' + relative(pagesDir, full).replace(/\\/g, '/').replace(/\.(tsx|ts|jsx|js)$/, '');
            if (route.startsWith('/api/') || /^\/(_app|_document|_error|404|500)$/.test(route)) continue;
            if (/\.[A-Za-z0-9]+$/.test(route)) continue;
            routes.push(route.replace(/\/index$/, '') || '/');
        }
    };
    walk(pagesDir);
    return routes.sort();
}

describe('footfallOptions', () => {
    it('names the site and the build', () => {
        expect(footfallOptions.site).toBe('dansplugins');
        expect(footfallOptions.build).toBe(pkg.version);
    });

    it('lists exactly the page routes under pages/', () => {
        expect([...footfallOptions.routes].sort()).toEqual(routesFromPagesDirectory());
    });

    it('normalises only routes it lists', () => {
        for (const route of footfallOptions.normalised) {
            expect(footfallOptions.routes).toContain(route);
        }
    });

    it('has at most five action names, well formed and not the recorder\'s own', () => {
        const actions: readonly string[] = footfallOptions.actions;
        expect(actions.length).toBeLessThanOrEqual(5);
        expect(new Set(actions).size).toBe(actions.length);
        for (const name of actions) {
            expect(name).toMatch(/^[a-z0-9-]{1,40}$/);
            expect(['outbound', 'download']).not.toContain(name);
        }
    });
});
