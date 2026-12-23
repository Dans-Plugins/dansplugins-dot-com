// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// The browser script, the consent banner and the privacy page's control.
import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { browserHere, optedOutBrowser, watchPage, type Watch } from './adapters/browser-page';
import { browserRandom } from './adapters/browser-random';
import { browserStorage } from './adapters/browser-storage';
import { browserTransport } from './adapters/browser-transport';
import { systemClock } from './adapters/system-clock';
import { ENDPOINT } from './core/endpoint';
import { createTracker, type Answer, type Tracker } from './core/tracker';

let tracker: Tracker | null = null;
/** Actions recorded before the recorder was on the page. */
const early: string[] = [];

function theTracker(): Tracker {
    if (!tracker) {
        tracker = createTracker({
            clock: systemClock,
            random: browserRandom,
            storage: browserStorage('localStorage'),
            session: browserStorage('sessionStorage'),
            transport: browserTransport(ENDPOINT),
        }, browserHere(), optedOutBrowser());
        const made = tracker;
        made.resend();
        early.splice(0).forEach((name) => made.action(name));
    }
    return tracker;
}

/** Records one of the site's own actions. Does nothing on the server or when recording is off. */
export function recordAction(name: string): void {
    try {
        if (typeof window === 'undefined') return;
        if (tracker) tracker.action(name);
        else if (early.length < 20) early.push(name);
    } catch (e) {
        // never in the page's way
    }
}

/** The visitor's answer, followed as it changes. `null` on the server and on the first render. */
function useAnswer(): Answer | null {
    const [answer, setAnswer] = useState<Answer | null>(null);
    useEffect(() => {
        const t = theTracker();
        const read = () => setAnswer(t.answer());
        const stop = t.subscribe(read);
        // Another tab may change the answer.
        window.addEventListener('storage', read);
        read();
        return () => {
            stop();
            window.removeEventListener('storage', read);
        };
    }, []);
    return answer;
}

// A site may set --footfall-bg, --footfall-fg and --footfall-border to its own colours.
const LIGHT = '.footfall{--ff-bg:#ffffff;--ff-fg:#1a1d21;--ff-border:#767c85}';
const DARK = '.footfall{--ff-bg:#1b1f27;--ff-fg:#eef1f5;--ff-border:#8b929d}';
/** The site's own mode when it says, the system's otherwise. */
const shades = (dark?: boolean) => (dark === undefined ? LIGHT + '@media (prefers-color-scheme:dark){' + DARK + '}' : dark ? DARK : LIGHT);

const colours: React.CSSProperties = {
    background: 'var(--footfall-bg, var(--ff-bg))',
    color: 'var(--footfall-fg, var(--ff-fg))',
    fontSize: 15,
    lineHeight: 1.45,
};

/** Yes and No are drawn alike: same size, same weight, neither chosen in advance. */
const button: React.CSSProperties = {
    flex: '1 1 0',
    minWidth: 96,
    minHeight: 44,
    padding: '8px 16px',
    font: 'inherit',
    fontWeight: 600,
    color: 'inherit',
    background: 'transparent',
    border: '1px solid var(--footfall-border, var(--ff-border))',
    borderRadius: 8,
    cursor: 'pointer',
};

function Banner({ privacyHref, dark }: { privacyHref: string; dark?: boolean }) {
    const box = useRef<HTMLElement>(null);
    // Room under the page for the banner, so that it never hides the end of it.
    useEffect(() => {
        const element = box.current;
        if (!element) return;
        const body = document.body.style;
        const root = document.documentElement.style;
        const before = { padding: body.paddingBottom, scroll: root.scrollPaddingBottom };
        const own = parseFloat(window.getComputedStyle(document.body).paddingBottom) || 0;
        const fit = () => {
            const height = element.offsetHeight;
            body.paddingBottom = own + height + 'px';
            root.scrollPaddingBottom = height + 'px';
        };
        fit();
        window.addEventListener('resize', fit);
        return () => {
            window.removeEventListener('resize', fit);
            body.paddingBottom = before.padding;
            root.scrollPaddingBottom = before.scroll;
        };
    }, []);
    return (
        <section
            ref={box}
            className="footfall"
            aria-label="Remembering this browser"
            onKeyDown={(event) => {
                if (event.key === 'Escape') theTracker().dismiss();
            }}
            style={{
                ...colours,
                position: 'fixed',
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 1250,
                boxSizing: 'border-box',
                borderTop: '1px solid var(--footfall-border, var(--ff-border))',
                padding: '8px 16px calc(8px + env(safe-area-inset-bottom, 0px))',
            }}
        >
            <style>{shades(dark)}</style>
            <div style={{ maxWidth: 960, margin: '0 auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 24px' }}>
                <p style={{ margin: 0, flex: '1 1 320px' }}>
                    May this site remember this browser, so it can tell how often people come back? No name or address
                    is kept.
                </p>
                <div style={{ display: 'flex', flex: '1 1 260px', alignItems: 'center', gap: 8 }}>
                    <button type="button" style={button} onClick={() => theTracker().choose(true)}>Yes</button>
                    <button type="button" style={button} onClick={() => theTracker().choose(false)}>No</button>
                    <a
                        href={privacyHref}
                        style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, minWidth: 44, padding: '0 4px', color: 'inherit', textDecoration: 'underline' }}
                    >
                        Privacy
                    </a>
                </div>
            </div>
        </section>
    );
}

/** Once, in _app. Renders nothing until it has something to ask. */
export function Footfall(props: { signedIn?: boolean; ask?: boolean; privacyHref?: string; dark?: boolean }): JSX.Element | null {
    const router = useRouter();
    const watch = useRef<Watch | null>(null);
    const answer = useAnswer();

    useEffect(() => {
        const t = theTracker();
        t.setSignedIn(props.signedIn);
    }, [props.signedIn]);

    useEffect(() => {
        const t = theTracker();
        if (t.off) return;
        const watching = watchPage(t);
        watch.current = watching;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const start = () => {
            clearTimeout(timer);
            watching.measure();
            watching.freeze(true);
        };
        // The new page's own effect runs after it is drawn; this only catches the navigations that draw nothing.
        const end = () => {
            clearTimeout(timer);
            timer = setTimeout(() => watching.freeze(false), 100);
        };
        const events = router.events;
        events.on('routeChangeStart', start);
        events.on('routeChangeComplete', end);
        events.on('routeChangeError', end);
        return () => {
            clearTimeout(timer);
            events.off('routeChangeStart', start);
            events.off('routeChangeComplete', end);
            events.off('routeChangeError', end);
            watching.stop();
            watch.current = null;
        };
    }, [router.events]);

    // location, not asPath: before hydration finishes, asPath can still be the route.
    useEffect(() => {
        const t = theTracker();
        if (t.off) return;
        const status = (window as unknown as { __NEXT_DATA__?: { props?: { pageProps?: { statusCode?: number } } } })
            .__NEXT_DATA__?.props?.pageProps?.statusCode;
        const notFound = router.pathname === '/404' || (router.pathname === '/_error' && status === 404);
        if (router.pathname !== '/500' && (router.pathname !== '/_error' || notFound)) {
            t.show(window.location.pathname, notFound);
        }
        if (watch.current) watch.current.freeze(false);
    }, [router.pathname, router.asPath]);

    if (!answer || !answer.ask || props.ask === false) return null;
    return <Banner privacyHref={props.privacyHref || '/privacy'} dark={props.dark} />;
}

const ANSWERS: Record<Answer['state'], string> = {
    off: 'Your browser asks not to be tracked, so nothing about your visits is recorded.',
    unavailable: 'Your browser is not keeping anything for this site, so it cannot be remembered.',
    unasked: 'You have not said whether this site may remember this browser.',
    yes: 'This site remembers this browser, for up to a year from when you said yes.',
    no: 'This site does not remember this browser.',
};

/** For the privacy page: the current answer and a way to change it. */
export function PrivacyChoices({ dark }: { dark?: boolean }): JSX.Element {
    const answer = useAnswer();
    const state = answer ? answer.state : null;
    const choosable = state === 'unasked' || state === 'yes' || state === 'no';
    return (
        <div className="footfall" style={{ marginBottom: 32 }}>
            <style>{shades(dark)}</style>
            <p role="status">{state ? ANSWERS[state] : 'Checking your choice.'}</p>
            {choosable ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, maxWidth: 420 }}>
                    <button type="button" style={button} onClick={() => theTracker().choose(true)}>Yes, remember it</button>
                    <button type="button" style={button} onClick={() => theTracker().choose(false)}>No, do not</button>
                </div>
            ) : null}
            {answer && answer.withdrawable ? (
                <>
                    <p>This browser said yes earlier. You can still withdraw that, and have what was kept removed.</p>
                    <div style={{ display: 'flex', maxWidth: 420 }}>
                        <button type="button" style={button} onClick={() => theTracker().choose(false)}>No, do not</button>
                    </div>
                </>
            ) : null}
        </div>
    );
}
