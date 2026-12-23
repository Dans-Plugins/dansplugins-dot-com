// Plugin usage as trace (https://github.com/Stephenson-Software/trace) counts it.

export interface VersionUsage {
    // null for starts that did not say which version they were.
    version: string | null;
    // Distinct servers on this version; null until the plugin sends server IDs.
    installs: number | null;
    startups: number;
}

export interface DailyStarts {
    day: string;
    startups: number;
    // The same starts with a coalesced event counted as the starts it stands
    // for (trace-client 0.7.0+); equal to `startups` until a plugin ships it.
    // Absent from a trace that does not serve it — read it through
    // utils/usageTrends.ts, which falls back to `startups`.
    startupUses?: number;
    // Distinct servers that reported that day. trace does not serve a per-day
    // server count yet; kept if it ever does, so the servers trend can draw.
    // Absent (not null) when not sent; null when sent as "not counted".
    installs?: number | null;
}

export interface ProgramUsage {
    application: string;
    lastSeen: string | null;
    window: string;
    startups30d: number;
    // startups30d with coalesced events expanded; absent from an older trace.
    startupUses30d?: number;
    activeInstalls30d: number | null;
    versions: VersionUsage[];
    days: DailyStarts[];
}

export interface SummaryRow {
    application: string;
    lastSeen: string | null;
    // Distinct servers trace has seen over roughly the last year, counted only
    // from trace clients new enough to send a per-server ID (`install` tag).
    // Null when trace does not send it (before it deployed the field) or when
    // the value is not a count.
    installs: number | null;
}
