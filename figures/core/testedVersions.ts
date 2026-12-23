type ParsedVersion = { raw: string; major: number; minor: number };

const parseVersion = (raw: string): ParsedVersion | undefined => {
    const match = /^(\d+)\.(\d+)$/.exec(raw.trim());
    return match ? { raw: raw.trim(), major: Number(match[1]), minor: Number(match[2]) } : undefined;
};

/**
 * Collapses a tested-versions list into the short label a chip can carry:
 * `["1.18", "1.19", "1.20"]` becomes "1.18–1.20", a lone entry stays as it
 * is, and a gap keeps the sides apart — `["1.16", "1.21"]` is "1.16, 1.21",
 * never "1.16–1.21", which would claim versions nobody tested. Only an
 * unbroken run of minor versions under one major collapses, so the rule
 * holds for the year-numbered releases (26.1, 26.2 …) as it does for 1.x.
 * Anything that is not major.minor is passed through untouched, in the
 * order given, so an unfamiliar spelling is shown rather than dropped.
 */
export function formatTestedVersions(versions: string[]): string {
    const parsed: ParsedVersion[] = [];
    const other: string[] = [];
    for (const raw of versions) {
        const p = parseVersion(raw);
        if (p) {
            parsed.push(p);
        } else if (raw.trim()) {
            other.push(raw.trim());
        }
    }
    parsed.sort((a, b) => a.major - b.major || a.minor - b.minor);

    const runs: string[] = [];
    let start: ParsedVersion | undefined;
    let end: ParsedVersion | undefined;
    const flush = () => {
        if (!start || !end) {
            return;
        }
        runs.push(start === end ? start.raw : `${start.raw}–${end.raw}`);
    };
    for (const v of parsed) {
        if (end && v.major === end.major && v.minor === end.minor) {
            continue; // duplicate
        }
        if (end && v.major === end.major && v.minor === end.minor + 1) {
            end = v;
            continue;
        }
        flush();
        start = v;
        end = v;
    }
    flush();

    return [...runs, ...other].join(', ');
}
