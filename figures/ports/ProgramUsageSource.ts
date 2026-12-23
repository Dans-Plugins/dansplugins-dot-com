import type {ProgramUsage, SummaryRow} from '../model/ProgramUsage';
import type {Reading} from '../model/Reading';

/**
 * How much are the plugins used?
 *
 * One request per call, bounded in time, though the bound may be far longer
 * than a page can wait. Never rejects: "never heard of it" is an answer with
 * no value, and a failure is a reading that was not answered.
 */
export interface ProgramUsageSource {
    /** One program's last 30 days. */
    readProgram(traceName: string): Promise<Reading<ProgramUsage>>;
    /** Every program known, with its last-seen time and server count. */
    readSummary(): Promise<Reading<SummaryRow[]>>;
}
