import React from 'react';
import {Breadcrumbs, type Crumb} from '@kingdom-community/community-site-kit';
import type {Crumb as DataCrumb} from '../utils/structuredData';

// The plugin list is the home page, so a plugin sits directly under it.
const HOME: Crumb = {label: "Dan's Plugins", href: '/'};

/** The visible trail for the same `crumbs` a page gives `breadcrumbJsonLd`. */
const Trail: React.FC<{crumbs: readonly DataCrumb[]}> = ({crumbs}) => (
    <Breadcrumbs crumbs={[HOME, ...crumbs.map(({name, path}) => ({label: name, href: path}))]}/>
);

export default Trail;
