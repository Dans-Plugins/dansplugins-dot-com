// Which paths on a variable route name a page this site knows. Only those are kept
// as they are; any other is recorded as its route (footfall's `known`, and the
// page views sent to trace).
// The plugin catalogue lives in dpc-api. The one list of plugins the site is built
// with is the list of those that report to trace, so those are kept by name and
// any other plugin or guide page is recorded as its route.
import { traceReportingSlugs } from './traceNames';

const KNOWN = new Set(traceReportingSlugs().flatMap((slug) => [`/resources/${slug}`, `/guides/${slug}`]));

export const known = (path: string): boolean => KNOWN.has(path);
