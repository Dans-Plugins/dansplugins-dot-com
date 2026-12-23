// What footfall records on this site. The route list is the one page-view
// reporting uses (utils/page-view-policy.ts), so there is one list to keep.
import pkg from '../package.json';
import { known } from './known-pages';
import { NORMALISED_ROUTES, PAGE_ROUTES } from './page-view-policy';

/** The site's own action names. `outbound` and `download` are the recorder's own and are not listed. */
export const FOOTFALL_ACTIONS = [
    'download-plugin', // components/PluginVersionList.tsx:97, AssetButtons (the counting link has no file name)
    'copy-server-address', // pages/leaderboard.tsx:81, after writeText succeeds
    'create-api-key', // pages/account.tsx:310, when a key comes back
    'choose-developer', // pages/index.tsx:217, chooseDeveloper
] as const;

export type FootfallAction = typeof FOOTFALL_ACTIONS[number];

export const footfallOptions = {
    site: 'dansplugins',
    build: (typeof pkg.version === 'string' && pkg.version.trim()) || 'unknown',
    routes: PAGE_ROUTES,
    normalised: NORMALISED_ROUTES,
    known,
    actions: FOOTFALL_ACTIONS,
} as const;
