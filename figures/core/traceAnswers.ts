import type {DailyStarts, ProgramUsage, SummaryRow, VersionUsage} from '../model/ProgramUsage';

const isCount = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isCountOrNull = (value: unknown): value is number | null => value === null || isCount(value);

const isDateOrNull = (value: unknown): value is string | null =>
    value === null || (typeof value === 'string' && !Number.isNaN(new Date(value).getTime()));

/** Validates a per-program payload; undefined for anything that is not the documented shape. */
export function parseProgramUsage(body: unknown): ProgramUsage | undefined {
    if (!body || typeof body !== 'object') {
        return undefined;
    }
    const b = body as Record<string, unknown>;
    if (typeof b.application !== 'string' || !isDateOrNull(b.lastSeen ?? null) || !isCount(b.startups30d)
        || !isCountOrNull(b.activeInstalls30d ?? null) || !Array.isArray(b.versions) || !Array.isArray(b.days)) {
        return undefined;
    }
    const versions: VersionUsage[] = [];
    for (const row of b.versions) {
        if (!row || typeof row !== 'object') {
            return undefined;
        }
        const r = row as Record<string, unknown>;
        const version = r.version ?? null;
        if ((version !== null && typeof version !== 'string') || !isCountOrNull(r.installs ?? null) || !isCount(r.startups)) {
            return undefined;
        }
        versions.push({version, installs: (r.installs ?? null) as number | null, startups: r.startups});
    }
    const days: DailyStarts[] = [];
    for (const row of b.days) {
        if (!row || typeof row !== 'object') {
            return undefined;
        }
        const r = row as Record<string, unknown>;
        if (typeof r.day !== 'string' || !isCount(r.startups)) {
            return undefined;
        }
        // The optional fields are only copied when they are counts, and are
        // left out (never set to undefined, which Next cannot serialize) when not.
        const day: DailyStarts = {day: r.day, startups: r.startups};
        if (isCount(r.startupUses)) {
            day.startupUses = r.startupUses;
        }
        if (r.installs !== undefined && isCountOrNull(r.installs)) {
            day.installs = r.installs;
        }
        days.push(day);
    }
    return {
        application: b.application,
        lastSeen: (b.lastSeen ?? null) as string | null,
        window: typeof b.window === 'string' ? b.window : 'P30D',
        startups30d: b.startups30d,
        ...(isCount(b.startupUses30d) ? {startupUses30d: b.startupUses30d} : {}),
        activeInstalls30d: (b.activeInstalls30d ?? null) as number | null,
        versions,
        days,
    };
}

/**
 * Validates the summary payload, keeping the name, last-seen time and server
 * count. The raw event counts (`count`, `uninstalled`) are dropped: they
 * include restarts and, before trace filtered it, one server's command spam.
 */
export function parseSummary(body: unknown): SummaryRow[] | undefined {
    if (!Array.isArray(body)) {
        return undefined;
    }
    return body
        .filter((row): row is Record<string, unknown> =>
            !!row && typeof row === 'object' && typeof (row as Record<string, unknown>).application === 'string')
        .map((row) => ({
            application: row.application as string,
            lastSeen: isDateOrNull(row.lastSeen ?? null) ? (row.lastSeen ?? null) as string | null : null,
            installs: isCount(row.installs) ? row.installs : null,
        }));
}
