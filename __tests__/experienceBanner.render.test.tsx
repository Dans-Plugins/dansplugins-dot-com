// @vitest-environment jsdom
//
// The first-visit banner on the home page: each choice calls its own handler,
// closing it counts as "I run a server", and it never blocks the page.
import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';

import ExperienceBanner from '../components/ExperienceBanner';

afterEach(cleanup);

const renderBanner = (open = true) => {
    const onChoosePlayer = vi.fn();
    const onChooseDeveloper = vi.fn();
    render(<ExperienceBanner open={open} onChoosePlayer={onChoosePlayer} onChooseDeveloper={onChooseDeveloper}/>);
    return {onChoosePlayer, onChooseDeveloper};
};

describe('ExperienceBanner', () => {
    it('renders nothing while closed', () => {
        renderBanner(false);
        expect(screen.queryByText('What brings you here?')).toBeNull();
    });

    it('is a named region of the page, not a dialog over it', () => {
        renderBanner();
        expect(screen.getByRole('region', {name: 'What brings you here?'})).toBeTruthy();
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it.each([['I run a server'], ['Close']])('treats "%s" as choosing the plugin catalogue', (name) => {
        const {onChoosePlayer, onChooseDeveloper} = renderBanner();
        fireEvent.click(screen.getByRole('button', {name}));
        expect(onChoosePlayer).toHaveBeenCalledTimes(1);
        expect(onChooseDeveloper).not.toHaveBeenCalled();
    });

    it('calls only the developer handler for "I build plugins"', () => {
        const {onChoosePlayer, onChooseDeveloper} = renderBanner();
        fireEvent.click(screen.getByRole('button', {name: 'I build plugins'}));
        expect(onChooseDeveloper).toHaveBeenCalledTimes(1);
        expect(onChoosePlayer).not.toHaveBeenCalled();
    });
});
