// Which paths on a variable route name a page this site knows. Only those are kept
// as they are; in a page view any other is reported as its route.
// The plugin catalogue lives in dpc-api. The one list of plugins the site is built
// with is the list of those that report to trace, so those are kept by name and
// any other plugin or guide page is recorded as its route.
import { traceReportingSlugs } from './traceNames';

const KNOWN = new Set(traceReportingSlugs().flatMap((slug) => [`/resources/${slug}`, `/guides/${slug}`]));

export const known = (path: string): boolean => KNOWN.has(path);
