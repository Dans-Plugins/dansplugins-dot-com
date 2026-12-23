// localStorage key marking that the visitor has already dismissed (or acted on)
// the first-visit "I run a server" / "I build plugins" banner, so it doesn't
// reappear on later visits. Kept pure (no window access) so the check is
// unit-testable.
export const EXPERIENCE_CHOSEN_KEY = 'dpc-experience-chosen';

/** Set on <html> before the first paint when the banner has been dismissed. */
export const EXPERIENCE_CHOSEN_ATTRIBUTE = 'data-experience-chosen';

/**
 * Run in <head>, ahead of the page's own scripts: marks a returning visitor's
 * document so CSS hides the banner the server rendered.
 */
export const EXPERIENCE_SCRIPT =
    `try{if(localStorage.getItem('${EXPERIENCE_CHOSEN_KEY}')==='true')` +
    `document.documentElement.setAttribute('${EXPERIENCE_CHOSEN_ATTRIBUTE}','')}catch(e){}`;

/** Without JavaScript the banner's buttons do nothing, so it is not shown. */
export const EXPERIENCE_BANNER_ID = 'experience-banner';
export const EXPERIENCE_NOSCRIPT_CSS = `#${EXPERIENCE_BANNER_ID}{display:none}`;

export const hasChosenExperience = (stored: string | null): boolean => stored === 'true';
