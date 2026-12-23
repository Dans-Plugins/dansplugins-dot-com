// figures/ keeps its layers apart (figures/README.md): the rules in the middle
// know nothing of the services outside, and no calling code reaches a browser.
import {readdirSync, readFileSync} from 'node:fs';
import {join, posix, relative, resolve} from 'node:path';
import {describe, expect, it} from 'vitest';

const ROOT = resolve(__dirname, '..');

// Which layers each layer may import from, itself included.
const MAY_IMPORT: Record<string, readonly string[]> = {
    model: ['model'],
    core: ['core', 'model'],
    ports: ['ports', 'model'],
    adapters: ['adapters', 'core', 'model', 'ports'],
    service: ['service', 'adapters', 'core', 'model', 'ports'],
    // Pages run on the server; everything else may end up in the browser.
    pages: ['service', 'core', 'model'],
    elsewhere: ['core', 'model']
};

const layerOf = (path: string): string => {
    const [top, second] = path.split('/');
    if (top === 'figures') {
        return second;
    }
    return top === 'pages' ? 'pages' : 'elsewhere';
};

/** The figures/ layers `source`, the file at `path`, imports without being allowed to. */
const forbiddenImports = (path: string, source: string): string[] =>
    Array.from(source.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]*)['"]/g))
        .map(([, target]) => posix.join(posix.dirname(path), target))
        .filter((target) => target.startsWith('figures/'))
        .filter((target) => !MAY_IMPORT[layerOf(path)].includes(layerOf(target)));

/** What `source` does to the world outside, which only adapters (and the service's wiring) may. */
const outsideCalls = (source: string): string[] =>
    source.match(/\bfetch\(|\bprocess\.env\b|\bglobalThis\b/g) ?? [];

const sourceFiles = (folder: string): string[] => readdirSync(join(ROOT, folder), {withFileTypes: true})
    .flatMap((entry) => entry.isDirectory()
        ? sourceFiles(join(folder, entry.name))
        : /\.tsx?$/.test(entry.name) ? [relative(ROOT, join(ROOT, folder, entry.name))] : []);

const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

describe('figures/ layers', () => {
    it('only depends inward, and is entered through the service', () => {
        const files = ['figures', 'pages', 'components', 'services', 'utils'].flatMap(sourceFiles);
        expect(files.length).toBeGreaterThan(50);
        expect(files.flatMap((path) => forbiddenImports(path, read(path)).map((target) => `${path} -> ${target}`))).toEqual([]);
    });

    it('keeps the network, the environment and globals out of the middle', () => {
        const files = ['figures/model', 'figures/core', 'figures/ports'].flatMap(sourceFiles);
        expect(files.flatMap((path) => outsideCalls(read(path)).map((call) => `${path}: ${call}`))).toEqual([]);
    });

    it('declares one interface or class per port and adapter', () => {
        for (const path of ['figures/ports', 'figures/adapters'].flatMap(sourceFiles)) {
            expect(read(path).match(/^export (?:interface|class) \w+/gm), path).toHaveLength(1);
        }
    });

    it('would notice a violation', () => {
        expect(forbiddenImports('figures/core/x.ts', "import {A} from '../adapters/A';")).toEqual(['figures/adapters/A']);
        expect(forbiddenImports('components/X.tsx', "import {figures} from '../figures/service';")).toEqual(['figures/service']);
        expect(forbiddenImports('pages/resources/x.tsx', "import {A} from '../../figures/adapters/A';")).toEqual(['figures/adapters/A']);
        expect(outsideCalls('await fetch(url)')).toEqual(['fetch(']);
    });
});
