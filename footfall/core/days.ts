// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
export const KEEP_DAYS = 60;
/** One day's file. There is no total for the folder, so a full day never touches the next. */
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
/** Room past the daily cap that only a forget may use, so that a flood cannot stop a withdrawal. */
export const FORGET_RESERVE_BYTES = 1024 * 1024;
export const FILE_MODE = 0o640;
export const FOLDER_MODE = 0o750;
const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.jsonl$/;

export function dayOf(now: number): string {
    return new Date(now).toISOString().slice(0, 10);
}

export function timeOf(now: number): string {
    return new Date(now).toISOString().slice(0, 19) + 'Z';
}

/** Whether this is one of our day files and more than KEEP_DAYS days old. Anything else is left alone. */
export function isExpired(fileName: string, today: string): boolean {
    const match = DAY_FILE.exec(fileName);
    if (!match) return false;
    return (Date.parse(today) - Date.parse(match[1])) / 86400000 > KEEP_DAYS;
}
