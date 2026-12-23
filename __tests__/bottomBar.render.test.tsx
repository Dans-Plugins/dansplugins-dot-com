// @vitest-environment jsdom
//
// Renders the site footer to pin its off-site links: the knowledge base, Dan's
// Server Hosting, and the row of sister sites.
import {afterEach, describe, expect, it} from 'vitest';
import {cleanup, render, screen, within} from '@testing-library/react';

import BottomBar from '../components/BottomBar';
import {FAMILY_LABEL, SITE_FAMILY} from '../utils/siteFamily';

afterEach(cleanup);

describe('BottomBar links', () => {
    it('links the knowledge base in a new tab', () => {
        render(<BottomBar version="1.0.0"/>);

        const kb = screen.getByRole('link', {name: /Knowledge Base/});
        expect(kb.getAttribute('href')).toBe('https://zettel.dansplugins.com');
        expect(kb.getAttribute('target')).toBe('_blank');
    });

    it('links the rest of the site family in the same tab and marks this site', () => {
        render(<BottomBar version="1.0.0"/>);
        const family = screen.getByRole('navigation', {name: FAMILY_LABEL});
        expect(within(family).getByText('Dan’s Plugins').closest('a')).toBeNull();
        const links = within(family).getAllByRole('link');
        expect(links).toHaveLength(SITE_FAMILY.length - 1);
        for (const link of links) {
            expect(link.getAttribute('target')).toBeNull();
        }
    });
});
