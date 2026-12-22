import {AppBar, Box, Button, Toolbar, Typography} from '@mui/material';
import React from 'react';
import {SiteFamily} from '@kingdom-community/community-site-kit';
import {FAMILY_LABEL, SITE_FAMILY, THIS_SITE} from '../utils/siteFamily';
import {absoluteDateFrom} from '../utils/relativeTime';
import CodeIcon from '@mui/icons-material/Code';
import BugReportIcon from '@mui/icons-material/BugReport';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import DnsIcon from '@mui/icons-material/Dns';

// Import styles
import {
    toolbarStyle,
    bottomAppBarStyle,
    footerButtonStyle,
    flexContainerStyle
} from '../styles/styles';


const FooterButton: React.FC<{ href: string; icon: React.ReactNode; children: React.ReactNode }> = ({
                                                                                                        href,
                                                                                                        icon,
                                                                                                        children,
                                                                                                    }) => (
    <Button color="inherit" href={href} target="_blank" rel="noopener noreferrer" startIcon={icon} sx={(theme) => footerButtonStyle(theme)}>
        {children}
    </Button>
);

// Small and plain: useful when reporting a problem, not something to read first.
const VersionNumber: React.FC<{ version: string }> = ({version}) => (
    <Typography variant="caption" color="inherit" component="div">
        v{version}
    </Typography>
);

interface BottomBarProps {
    version: string;
    visits?: number | null;
    startDate?: string | null;
}

const BottomBar: React.FC<BottomBarProps> = ({version, visits, startDate}) => {
    // '' for a missing or unparseable start date, which the counter below
    // treats as "don't show the counter at all" — half a sentence ending in
    // "since" reads as a broken template.
    const formattedDate = absoluteDateFrom(startDate ?? '');

    return (
        // A footer, not a second <header>: AppBar renders <header> by default,
        // which gave every page two banner landmarks and no contentinfo.
        <AppBar component="footer" position="static" sx={(theme) => bottomAppBarStyle(theme)}>
            {/* Below lg the footer's rows wrap and centre rather than
                spreading to the edges with ragged gaps. */}
            <Toolbar sx={(theme) => ({
                ...toolbarStyle(theme),
                justifyContent: {xs: 'center', lg: 'space-between'},
                flexWrap: {xs: 'wrap', lg: 'nowrap'},
                rowGap: 1,
            })}>
                <Box sx={(theme) => ({
                    ...flexContainerStyle(theme),
                    justifyContent: {xs: 'center', lg: 'flex-start'},
                    '& > *': {justifyContent: {xs: 'center', lg: 'flex-start'}},
                })}>
                    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5 }}>
                        <VersionNumber version={version}/>
                        {visits != null && formattedDate && (
                            <>
                                <Typography variant="body2" color="inherit">
                                    •
                                </Typography>
                                <Typography variant="body2" color="inherit">
                                    {visits} visits since {formattedDate}
                                </Typography>
                            </>
                        )}
                    </Box>

                    <Box sx={(theme) => flexContainerStyle(theme, {gap: 1})}>
                        <FooterButton
                            href="https://github.com/Dans-Plugins/dpc-website"
                            icon={<CodeIcon/>}
                        >
                            Source Code
                        </FooterButton>
                        <FooterButton
                            href="https://github.com/Dans-Plugins/dpc-website/issues/new/choose"
                            icon={<BugReportIcon/>}
                        >
                            Report a Bug
                        </FooterButton>
                        <FooterButton
                            href="https://zettel.dansplugins.com"
                            icon={<MenuBookIcon/>}
                        >
                            Knowledge Base
                        </FooterButton>
                        <FooterButton
                            href="https://dansserverhosting.com"
                            icon={<DnsIcon/>}
                        >
                            Free Server Hosting
                        </FooterButton>
                    </Box>
                </Box>

            </Toolbar>
            <SiteFamily sites={SITE_FAMILY} current={THIS_SITE} label={FAMILY_LABEL}/>
        </AppBar>
    );
}

export default BottomBar;