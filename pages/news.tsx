import {Box, Button, Chip, Container, Link, Paper, Typography} from '@mui/material';
import type {GetServerSidePropsContext, NextPage} from 'next';
import NextLink from 'next/link';
import TopBar from '../components/TopBar';
import Seo from '../components/Seo';
import React from 'react';
import BottomBar from '../components/BottomBar';
import {getNewsPosts, NewsPost, NewsSource} from '../utils/newsStorage';
// A date-only string (YYYY-MM-DD) is parsed as UTC, and this formats in UTC too:
// the displayed day matches the input regardless of timezone and is identical on
// the server and client (no hydration mismatch). Shared with the release dates on
// resource pages so the site prints a date one way.
import {absoluteDateFrom} from '../utils/relativeTime';
import {safeHttpUrl} from '../utils/safeUrl';
import {getReleaseNews} from '../services/releaseNewsService';
import {FEED_PATH} from '../utils/newsFeed';
import {mergeNews, NewsFilter, newsFilter, Release, ReleaseGroup} from '../utils/releaseNews';
import {resourcePath} from '../utils/resources';

// Import styles
import {pageStyle, sectionHeaderStyle, containerPaddingStyle} from '../styles/styles';

// Pull version from package.json
const version = require('../package.json').version;

// How each post source is labelled and coloured in its badge.
const SOURCE_BADGE: Record<NewsSource, { label: string; color: 'primary' | 'info' | 'default' }> = {
    direct: {label: 'Announcement', color: 'primary'},
    discord: {label: 'From Discord', color: 'info'},
    external: {label: 'Reposted', color: 'default'}
};

interface NewsProps {
    posts: NewsPost[];
    releases?: Release[];
    show?: NewsFilter;
}

export const getServerSideProps = async (context?: Pick<GetServerSidePropsContext, 'query'>) => {
    const {releases} = await getReleaseNews();
    return {props: {posts: getNewsPosts(), releases, show: newsFilter(context?.query?.show)}};
};

const FILTERS: { show: NewsFilter; label: string; href: string }[] = [
    {show: 'all', label: 'All', href: '/news'},
    {show: 'announcements', label: 'Announcements', href: '/news?show=announcements'},
    {show: 'releases', label: 'Releases', href: '/news?show=releases'}
];

// "v1.2.0 (Dec 5)", kept on one line: the card's own date gives the year.
const earlierLabel = ({tag, publishedAt}: {tag: string; publishedAt: string}) =>
    `${tag}\u00a0(${new Date(publishedAt).toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'}).replace(' ', '\u00a0')})`;

const cardStyle = {
    p: 2.5,
    mb: 2,
    overflowWrap: 'anywhere',
    scrollMarginTop: 80,
    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
    '&:hover': {transform: 'translateY(-2px)', boxShadow: '0 6px 20px rgba(0,0,0,0.12)'},
} as const;

const CardHeading: React.FC<{ children: React.ReactNode; chip: React.ReactNode }> = ({children, chip}) => (
    <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap'}}>
        <Typography variant="h6" component="h2">{children}</Typography>
        {chip}
    </Box>
);

const ReleaseCard: React.FC<{ group: ReleaseGroup }> = ({group: {latest, earlier}}) => (
    <Paper elevation={0} sx={cardStyle}>
        <CardHeading chip={<Chip label="Release" variant="outlined" size="small"/>}>
            <Link component={NextLink} href={resourcePath(latest.slug)} underline="hover">
                {latest.plugin} {latest.tag}
            </Link>
        </CardHeading>
        <Typography variant="body2" color="text.secondary" gutterBottom={Boolean(latest.summary)}>
            {absoluteDateFrom(latest.publishedAt)}
        </Typography>
        {latest.summary && <Typography variant="body1">{latest.summary}</Typography>}
        {earlier.length > 0 && (
            <Typography variant="body2" color="text.secondary" sx={{mt: 1}}>
                Also recently: {earlier.map(earlierLabel).join(', ')}
            </Typography>
        )}
    </Paper>
);

const NewsCard: React.FC<{ post: NewsPost }> = ({post}) => {
    const badge = SOURCE_BADGE[post.source];
    return (
        <Paper elevation={0} id={`post-${post.id}`} sx={cardStyle}>
            <CardHeading chip={<Chip label={badge.label} color={badge.color} size="small"/>}>{post.title}</CardHeading>
            <Typography variant="body2" color="text.secondary" gutterBottom>
                {absoluteDateFrom(post.date)}{post.author ? ` · ${post.author}` : ''}
            </Typography>
            <Typography variant="body1">{post.body}</Typography>
            {safeHttpUrl(post.sourceUrl) && (
                <Typography variant="body2" sx={{mt: 1}}>
                    <Link href={safeHttpUrl(post.sourceUrl) as string} target="_blank" rel="noopener noreferrer">View source</Link>
                </Typography>
            )}
        </Paper>
    );
};

const emptyText: Record<NewsFilter, string> = {
    all: 'No news yet. Check back soon!',
    announcements: 'No announcements yet.',
    releases: 'Release news is not available just now. Please check back soon.'
};

const News: NextPage<NewsProps> = ({posts, releases = [], show = 'all'}) => {
    const entries = mergeNews(posts, releases, show);
    return (
        <Box sx={(theme) => pageStyle(theme)}>
            <Seo title="News" description="Announcements and plugin releases from Dan's Plugins Community."/>
            <TopBar/>
            <Container component="main" id="main" maxWidth="md" sx={(theme) => containerPaddingStyle(theme)}>
                <Typography variant="h3" component="h1" gutterBottom sx={(theme) => sectionHeaderStyle(theme)}>
                    News
                </Typography>
                <Box sx={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2}}>
                    <Box component="nav" aria-label="Filter news" sx={{display: 'flex', flexWrap: 'wrap', gap: 1}}>
                        {FILTERS.map((filter) => (
                            <Button
                                key={filter.show}
                                component={NextLink}
                                href={filter.href}
                                scroll={false}
                                size="small"
                                variant={filter.show === show ? 'contained' : 'outlined'}
                                aria-current={filter.show === show ? 'page' : undefined}
                            >
                                {filter.label}
                            </Button>
                        ))}
                    </Box>
                    <Link href={FEED_PATH} variant="body2">RSS feed</Link>
                </Box>
                {entries.length > 0 ? (
                    entries.map((entry) => entry.kind === 'announcement'
                        ? <NewsCard key={`post-${entry.post.id}`} post={entry.post}/>
                        : <ReleaseCard key={`release-${entry.group.latest.slug}`} group={entry.group}/>)
                ) : (
                    <Typography variant="body1">{emptyText[show]}</Typography>
                )}
            </Container>
            <BottomBar version={version}/>
        </Box>
    );
};

export default News;
