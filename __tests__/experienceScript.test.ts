// @vitest-environment jsdom
//
// The script that runs in <head>, before React: it has to agree with
// hasChosenExperience about what counts as having chosen.
import {beforeEach, describe, expect, it} from 'vitest';
import {
    EXPERIENCE_CHOSEN_ATTRIBUTE,
    EXPERIENCE_CHOSEN_KEY,
    EXPERIENCE_SCRIPT,
    hasChosenExperience,
} from '../utils/experience';

describe('EXPERIENCE_SCRIPT', () => {
    beforeEach(() => {
        window.localStorage.clear();
        document.documentElement.removeAttribute(EXPERIENCE_CHOSEN_ATTRIBUTE);
    });

    it.each([[null], ['true'], ['false'], ['']])('agrees with hasChosenExperience about %j', (stored) => {
        if (stored !== null) {
            window.localStorage.setItem(EXPERIENCE_CHOSEN_KEY, stored);
        }
        new Function(EXPERIENCE_SCRIPT)();
        expect(document.documentElement.hasAttribute(EXPERIENCE_CHOSEN_ATTRIBUTE)).toBe(hasChosenExperience(stored));
    });
});
