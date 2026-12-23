// Counts the site's own named actions in trace: the name, the page and the site
// version. `outbound` and `download` are kept in the site's own records only,
// and trace never gets a visit or browser number.
import { FOOTFALL_ACTIONS } from './footfall-options';
import type { TraceClient } from './trace-client';
import { pageViewTags, usageReporting } from './usage-reporting';

export function reportAction(action: { name: string; page: string }, client?: TraceClient): void {
    if (!(FOOTFALL_ACTIONS as readonly string[]).includes(action.name)) return;
    void (client ?? usageReporting()).report(action.name, { tags: pageViewTags(action.page) });
}
