import type {FamilySite} from '@kingdom-community/community-site-kit';

// The footer row that ties the owner's sites together. The same list is kept in
// danielstephenson-dot-dev, preponderous-dot-org and dansplugins-dot-com; change
// all three together.
export const SITE_FAMILY: readonly FamilySite[] = [
    {label: 'Portfolio', href: 'https://danielstephenson.dev'},
    {label: 'Arcade', href: 'https://danielstephenson.dev/play'},
    {label: 'Preponderous Software', href: 'https://preponderous.org'},
    {label: 'Dan’s Plugins', href: 'https://dansplugins.com'},
    {label: 'Dan’s Server Hosting', href: 'https://dansserverhosting.com'},
    {label: 'Kingdom: First Era', href: 'https://kingdomfirstera.com'},
    {label: 'Viridian Gulf', href: 'https://viridiangulf.danielstephenson.dev'},
];

export const FAMILY_LABEL = 'More from Daniel Stephenson';

/** This site's own entry, shown as text rather than a link. */
export const THIS_SITE = 'https://dansplugins.com';
