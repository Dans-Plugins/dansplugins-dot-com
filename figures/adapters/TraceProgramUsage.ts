import {parseProgramUsage, parseSummary} from '../core/traceAnswers';
import type {ProgramUsage, SummaryRow} from '../model/ProgramUsage';
import type {Reading} from '../model/Reading';
import type {ProgramUsageSource} from '../ports/ProgramUsageSource';

/** The trace server. Overridable for local testing against a stub (CONFIG.md). */
export const traceBaseUrl = (): string =>
    (process.env.TRACE_PUBLIC_URL || 'https://trace.danielstephenson.dev').replace(/\/+$/, '');

/**
 * How long one trace request may take before it is abandoned. It runs in the
 * background, so it can be far longer than a render's budget: trace's summary
 * has been seen taking 17–20 s.
 */
export const TRACE_REFRESH_TIMEOUT_MS = 30_000;

async function fetchJson<T>(path: string, parse: (body: unknown) => T | undefined): Promise<Reading<T>> {
    const url = traceBaseUrl() + path;
    try {
        const response = await fetch(url, {signal: AbortSignal.timeout(TRACE_REFRESH_TIMEOUT_MS)});
        if (!response.ok) {
            // A 404 is expected until trace deploys the endpoint, and for a
            // program that has never reported; neither is worth a log line.
            if (response.status === 404) {
                return {answered: true, value: undefined};
            }
            console.error(`Error fetching ${url}: HTTP ${response.status} ${response.statusText}`);
            return {answered: false, value: undefined};
        }
        const parsed = parse(await response.json());
        if (parsed === undefined) {
            console.error(`Error fetching ${url}: unexpected response shape`);
        }
        return {answered: parsed !== undefined, value: parsed};
    } catch (error) {
        console.error(`Error fetching ${url}:`, error);
        return {answered: false, value: undefined};
    }
}

/**
 * Plugin usage as trace (https://github.com/Stephenson-Software/trace) reports
 * it, read from trace's public, unauthenticated endpoints:
 *
 *   GET /api/public/programs/{name}  one program's last 30 days, with a
 *                                    per-day series (utils/usageTrends.ts)
 *   GET /api/public/summary          every program's name, last-seen time and,
 *                                    once trace counts them, distinct servers
 *
 * The per-program figures exclude CI, test-server, service and page-view
 * events, so they describe real servers. They are still *starts*, not
 * servers, until a plugin ships a trace client that sends a per-server ID:
 * until then `activeInstalls30d` and each version's `installs` are null, and
 * the display logic in utils/usageDisplay.ts must not present starts as
 * servers.
 */
export class TraceProgramUsage implements ProgramUsageSource {
    readProgram(traceName: string): Promise<Reading<ProgramUsage>> {
        return fetchJson('/api/public/programs/' + encodeURIComponent(traceName), parseProgramUsage);
    }

    readSummary(): Promise<Reading<SummaryRow[]>> {
        return fetchJson('/api/public/summary', parseSummary);
    }
}
