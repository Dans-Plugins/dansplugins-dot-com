import React from 'react';
import {
    Accordion,
    AccordionDetails,
    AccordionSummary,
    Box,
    Button,
    Chip,
    Link,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import ScienceIcon from '@mui/icons-material/Science';
import {downloadsLabel, latestStableTag, siteDownloadUrl, type PluginVersion} from '../services/pluginVersionService';
import {formatFileSize} from '../utils/fileSize';
import {markdownLinkStyle} from '../styles/styles';
import {headingFontFamily} from '../styles/fontFamilies';
import type {RenderedPluginVersion} from '../utils/markdownHtml';
import {absoluteDateFrom} from '../utils/relativeTime';
import {recordAction} from '../footfall/client';

interface PluginVersionListProps {
    // Each release's notes are rendered on the server (withChangelogHtml in
    // utils/markdownHtml.ts) so markdown-to-jsx stays out of the browser bundle.
    versions: RenderedPluginVersion[];
    releasesUrl?: string;
}

// Changelogs are release bodies written by the plugin authors, so they are
// markdown in the same house style as a user guide — but rendered smaller,
// since a version's notes sit inside a list of versions rather than being the
// page. Headings in particular are flattened towards body size: a release note
// beginning "# 1.4.0" must not outrank the page's own headings.
const changelogStyle = {
    fontSize: '0.9rem',
    // A commit SHA or a `/dpm get` command has nowhere to wrap and would widen
    // the page past a phone's screen; see GuideMarkdown for the same rule.
    overflowWrap: 'anywhere',
    '& table': {display: 'block', maxWidth: '100%', overflowX: 'auto'},
    '& h1, & h2, & h3, & h4': {
        fontFamily: headingFontFamily,
        fontSize: '1rem',
        fontWeight: 600,
        mt: 2,
        mb: 1,
    },
    '& p': {mb: 1.5, lineHeight: 1.7},
    '& ul, & ol': {pl: 3, mb: 1.5},
    '& li': {mb: 0.5},
    '& code': {
        bgcolor: 'action.hover',
        px: 0.6,
        py: 0.2,
        borderRadius: 0.5,
        fontFamily: 'monospace',
        fontSize: '0.9em',
    },
    '& pre': {bgcolor: 'action.hover', p: 1.5, borderRadius: 1, overflow: 'auto'},
    '& img': {maxWidth: '100%'},
};

// The notes arrive as HTML, rendered from the release body on the server by
// withChangelogHtml (utils/markdownHtml.ts). Raw HTML in a body is not parsed
// there: these are the first markdown on a resource page that this site does
// not fetch from a repository file it controls — a mirrored release note is
// whatever GitHub returned — and the guide renderer disables it for the same
// reason.
//
// Links are resolved there the way guides' are: a note saying "see
// [COMMANDS.md](COMMANDS.md)" is written against the repository, and rendered
// at /resources/<slug> it would otherwise resolve to /resources/COMMANDS.md and
// 404. The repository is read off the release's own GitHub URL, so every
// plugin's notes resolve against their own repository without the page having
// to pass it down.
const Changelog: React.FC<{html: string}> = ({html}) => (
    <Box
        sx={(theme) => ({...changelogStyle, '& a': markdownLinkStyle(theme)})}
        dangerouslySetInnerHTML={{__html: html}}
    />
);

// Each file links through dpc-api's counting redirect (siteDownloadUrl), so a
// download from here shows up in the figures the page presents; nofollow keeps
// a crawler's visit from being one of them.
const AssetButtons: React.FC<{version: PluginVersion}> = ({version}) => (
    <Stack direction="row" sx={{flexWrap: 'wrap', gap: 1, mt: 2}}>
        {version.assets.map((asset) => (
            <Button
                key={asset.downloadUrl}
                size="small"
                variant="outlined"
                startIcon={<DownloadIcon/>}
                component={Link}
                href={siteDownloadUrl(asset)}
                onClick={() => recordAction('download-plugin')}
                target="_blank"
                rel="noopener noreferrer nofollow"
            >
                {asset.name} ({formatFileSize(asset.sizeBytes)})
            </Button>
        ))}
    </Stack>
);

const VersionHeading: React.FC<{version: PluginVersion; isLatest?: boolean}> = ({version, isLatest}) => (
    <Stack direction="row" alignItems="center" sx={{flexWrap: 'wrap', gap: 1}}>
        {isLatest ? <Chip size="small" color="primary" label="Latest" data-testid="latest-version-chip"/> : null}
        <Typography component="span" sx={{fontWeight: 600}}>
            {version.name || version.tag}
        </Typography>
        {version.prerelease ? (
            <Chip size="small" variant="outlined" color="warning" icon={<ScienceIcon/>} label="Pre-release"/>
        ) : null}
        <Typography component="span" variant="body2" color="text.secondary">
            {absoluteDateFrom(version.publishedAt)}
        </Typography>
        {/* Downloads through this site, the way each SpigotMC update lists its own. */}
        <Typography
            component="span"
            variant="body2"
            color="text.secondary"
            title="Downloads through dansplugins.com"
            data-testid="version-download-count"
        >
            · {downloadsLabel(version.siteDownloadCount ?? 0)}
        </Typography>
    </Stack>
);

/**
 * A plugin's release history, mirrored from GitHub by dpc-api. The newest
 * release is shown expanded — it is the one almost every visitor came for —
 * and the rest collapse into accordions so the page stays a page rather than a
 * changelog archive.
 *
 * Renders nothing at all when there is nothing mirrored: a plugin that has
 * never cut a release should show no section, not an empty one, because an
 * empty version list reads as a broken feature rather than as an absence.
 */
const PluginVersionList: React.FC<PluginVersionListProps> = ({versions, releasesUrl}) => {
    if (versions.length === 0) {
        return null;
    }
    const [latest, ...older] = versions;
    // "Latest" means the newest stable release, as it does in the header chip
    // and on GitHub — not simply the newest entry, which is often a
    // development build that should not be the one a server owner reaches for.
    const latestTag = latestStableTag(versions);

    return (
        <Box component="section" sx={{mb: 4}}>
            <Stack
                direction="row"
                alignItems="baseline"
                justifyContent="space-between"
                sx={{flexWrap: 'wrap', columnGap: 2, rowGap: 1, mb: 2}}
            >
                <Typography variant="h5" component="h2" sx={{fontWeight: 700}}>
                    Versions
                </Typography>
                {releasesUrl ? (
                    <Button
                        size="small"
                        endIcon={<OpenInNewIcon/>}
                        component={Link}
                        href={releasesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        All releases on GitHub
                    </Button>
                ) : null}
            </Stack>

            <Paper variant="outlined" sx={{p: 2.5, mb: older.length > 0 ? 2 : 0}}>
                <Stack direction="row" alignItems="center" sx={{flexWrap: 'wrap', gap: 1, mb: 1}}>
                    <VersionHeading version={latest} isLatest={latest.tag === latestTag}/>
                </Stack>
                {latest.changelogHtml ? <Changelog html={latest.changelogHtml}/> : (
                    <Typography variant="body2" color="text.secondary">
                        No release notes were published for this version.
                    </Typography>
                )}
                <AssetButtons version={latest}/>
            </Paper>

            {older.map((version) => (
                <Accordion key={version.tag} disableGutters variant="outlined">
                    <AccordionSummary expandIcon={<ExpandMoreIcon/>}>
                        <VersionHeading version={version} isLatest={version.tag === latestTag}/>
                    </AccordionSummary>
                    <AccordionDetails>
                        {version.changelogHtml ? <Changelog html={version.changelogHtml}/> : (
                            <Typography variant="body2" color="text.secondary">
                                No release notes were published for this version.
                            </Typography>
                        )}
                        <AssetButtons version={version}/>
                    </AccordionDetails>
                </Accordion>
            ))}
        </Box>
    );
};

export default PluginVersionList;
