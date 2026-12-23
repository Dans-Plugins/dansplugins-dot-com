// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
export interface EventFile {
    /**
     * Appends whole lines to the day's file. Never rejects: resolves to whether they were written.
     * `forgets`: the lines are all forgets, which may go past the size caps.
     */
    append(day: string, lines: readonly string[], forgets?: boolean): Promise<boolean>;
}
