import {emptyMemory, type CacheMemory} from '../core/backgroundCache';

/**
 * A cache memory that every copy of this module in the server process shares.
 * `next build` bundles each page separately, each with its own copy, so the
 * memory is kept on globalThis: /usage and the plugin pages share what trace
 * said, and at most one request to it.
 */
export function processMemory<T>(name: string): CacheMemory<T> {
    const key = Symbol.for('dansplugins.figures.' + name);
    const store = globalThis as typeof globalThis & {[key: symbol]: CacheMemory<T> | undefined};
    return store[key] ??= emptyMemory<T>();
}
