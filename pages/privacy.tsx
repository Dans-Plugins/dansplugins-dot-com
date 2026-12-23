import {Box, Container, Typography} from '@mui/material';
import type {NextPage} from 'next';
import React from 'react';
import BottomBar from '../components/BottomBar';
import Seo from '../components/Seo';
import TopBar from '../components/TopBar';
import {containerPaddingStyle, pageStyle, sectionHeaderStyle} from '../styles/styles';
import {SitePrivacyChoices} from '../components/SiteFootfall';

const version = require('../package.json').version;

const INTRO = "This site keeps its own statistics about how the site is used. They are not shared with advertisers or third-party analytics services, and no cookies are set for them. This page covers those statistics, not what an account holds.";

const BEFORE_CHOICES: ReadonlyArray<{title: string; text: readonly string[]}> = [
    {title: "What is recorded", text: [
        "The pages opened and the moves between them, the host name of the site that linked here (never the full address), how long a page was on screen and how far it was scrolled (both as ranges), and whether the device is a phone, tablet or desktop.",
        "Links followed to other sites (host name only), files downloaded, and a few named actions, such as downloading a plugin or copying a server address.",
        "Problems: a page that was not found, a script error (its type, file and line, never its message) and a slow load. For a page that was not found, only the section of the site and the page that linked there are recorded, not the address typed. Where part of an address varies, it is kept only when it names a page the site knows; otherwise only the kind of page is recorded.",
        "Whether someone is signed in, yes or no. Visits are never linked to an account, and a page whose address would name a person is recorded without the name.",
    ]},
    {title: "Telling visits apart", text: [
        "To group one browser’s pages over a day, the server makes codes from the IP address and browser details, to tell visits apart and to limit floods. The codes are held in memory only, are thrown away at midnight UTC and are never written down; what is recorded is a random number. The address and browser details are not stored in these statistics.",
    ]},
    {title: "Recognising a returning visitor", text: [
        "A lasting ID is used only if Yes is pressed when the site asks. It is random, is kept in this browser for up to 12 months from that yes, and is sent with the statistics. Saying No is just as easy, and is remembered. Changing a Yes to No stops the ID being used at once, and deletes it from this browser as soon as the site has confirmed the request to forget it. It is removed from the reports and from the private copy within about a day. The server’s own daily files keep it until they are deleted, after at most 60 days.",
    ]},
];

const AFTER_CHOICES: ReadonlyArray<{title: string; text: readonly string[]}> = [
    {title: "Do Not Track", text: [
        "With Do Not Track or Global Privacy Control turned on, nothing is sent for these statistics, except a request to forget an earlier yes, and no question is asked.",
    ]},
    {title: "Never in these statistics", text: [
        "IP addresses, browser identification strings, usernames, account IDs, email addresses, query strings, anything typed into the site and error messages are not kept in these statistics.",
    ]},
    {title: "Where it is kept, and for how long", text: [
        "Records are held on the site’s own server for 60 days. A private copy is kept off that server for 12 months. Totals, which hold no visit or browser number, are kept for good.",
    ]},
    {title: "Counts sent to trace", text: [
        "When usage reporting is switched on, trace, the usage service run by the site’s developer, receives counts only: that a page was served or a named action happened, which page, and the site’s version, with a random ID for the server. It never receives a visit or browser number. Page counts are made by the server and say nothing about who asked, so the browser’s Do Not Track setting does not change them.",
    ]},
    {title: "The web server’s own log", text: [
        "The web server in front of this site also keeps a technical log of requests: the time, the page or file asked for, and the answer. It holds no visitor addresses and no browser details. It is separate from these statistics and is used to run and protect the server.",
    ]},
];

const Sections = ({sections}: {sections: typeof BEFORE_CHOICES}) => (
    <>
        {sections.map(({title, text}) => (
            <Box component="section" key={title} sx={{mb: 4}}>
                <Typography variant="h5" component="h2" gutterBottom>{title}</Typography>
                {text.map((paragraph) => (
                    <Typography key={paragraph} sx={{mb: 2}}>{paragraph}</Typography>
                ))}
            </Box>
        ))}
    </>
);

const Privacy: NextPage = () => (
    <Box sx={(theme) => pageStyle(theme)}>
        <Seo title="Privacy" description="What this site records about visits, and what it never records."/>
        <TopBar/>
        <Container component="main" id="main" maxWidth="md" sx={(theme) => containerPaddingStyle(theme)}>
            <Typography variant="h3" component="h1" gutterBottom sx={(theme) => sectionHeaderStyle(theme)}>
                Privacy
            </Typography>
            <Typography sx={{mb: 4}}>{INTRO}</Typography>
            <Sections sections={BEFORE_CHOICES}/>
            <SitePrivacyChoices/>
            <Sections sections={AFTER_CHOICES}/>
            <Typography sx={{mb: 2}}>
                Separately, the footer’s visit counter keeps an address in memory for 30 minutes, so that a reload is
                not counted twice. The counter stores only the total.
            </Typography>
        </Container>
        <BottomBar version={version}/>
    </Box>
);

export default Privacy;
