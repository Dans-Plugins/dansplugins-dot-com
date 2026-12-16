import {
    Alert,
    Avatar,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Container,
    List,
    ListItem,
    ListItemButton,
    ListItemText,
    Typography,
} from '@mui/material'
import type {NextPage} from 'next'
import {useRouter} from 'next/router'
import React, {useEffect, useState} from 'react'
import TopBar from '../../components/TopBar'
import Seo from '../../components/Seo'
import BottomBar from '../../components/BottomBar'
import {NextLinkComposed} from '../../components/NextLinkComposed'
import {pageStyle, sectionHeaderStyle} from '../../styles/styles'
import {getPublicProfile, type PublicProfile} from '../../services/profileService'
import {resolveLikedItems} from '../../utils/likedItems'
import {fetchCatalogueInBrowser, type CataloguePlugin} from '../../services/pluginCatalogueService'
import {badgeLabel} from '../../utils/badges'
import {absoluteDateFrom} from '../../utils/relativeTime'
import {safeHttpUrl} from '../../utils/safeUrl'

const version = require('../../package.json').version

const PublicProfilePage: NextPage = () => {
    const router = useRouter()
    const username = typeof router.query.username === 'string' ? router.query.username : null
    const [profile, setProfile] = useState<PublicProfile | null>(null)
    const [loading, setLoading] = useState(true)
    // True when dpc-api could not answer: shown as "try again", never as
    // "no such user", since the user may well exist.
    const [unavailable, setUnavailable] = useState(false)
    const [attempt, setAttempt] = useState(0)
    // The catalogue names the liked items; see pages/account.tsx.
    const [catalogue, setCatalogue] = useState<CataloguePlugin[]>([])

    useEffect(() => {
        let active = true
        fetchCatalogueInBrowser().then((plugins) => {
            if (active) setCatalogue(plugins)
        })
        return () => {
            active = false
        }
    }, [])

    useEffect(() => {
        if (!username) return
        let active = true
        setLoading(true)
        setUnavailable(false)
        getPublicProfile(username).then((data) => {
            if (active) {
                setProfile(data)
                setLoading(false)
            }
        }, () => {
            if (active) {
                setProfile(null)
                setUnavailable(true)
                setLoading(false)
            }
        })
        return () => {
            active = false
        }
    }, [username, attempt])

    const likedItems = profile ? resolveLikedItems(profile.likes, catalogue) : []
    const heading = profile?.displayName || profile?.username || username || 'Profile'

    return (
        <Box sx={(theme) => pageStyle(theme)}>
            <Seo
                // The page is prerendered once for every username, so until the
                // router supplies one the tags stay generic rather than reading
                // "Profile — Profile".
                title={username ? `${heading} — Profile` : 'Community profile'}
                description={username
                    ? `The public DPC community profile for ${heading}.`
                    : 'A public DPC community profile: badges and the plugins and guides this member likes.'}
                // The username comes from the router on the client (already
                // decoded), so the canonical URL is only emitted once it is known,
                // and the segment is re-encoded to keep the URL well-formed.
                path={username ? `/u/${encodeURIComponent(username)}` : undefined}
            />
            <TopBar/>
            <Container component="main" id="main" maxWidth="md" sx={{py: 4}}>
                {loading ? (
                    <Box role="status" sx={{display: 'flex', justifyContent: 'center', py: 6}}>
                        <CircularProgress aria-label="Loading profile"/>
                    </Box>
                ) : unavailable ? (
                    <Alert
                        severity="warning"
                        data-testid="profile-unavailable"
                        action={
                            <Button color="inherit" size="small" onClick={() => setAttempt((n) => n + 1)}>
                                Try again
                            </Button>
                        }
                    >
                        This profile couldn&apos;t be loaded right now. The site may be having trouble
                        reaching its server; please try again in a moment.
                    </Alert>
                ) : !profile ? (
                    <Alert
                        severity="info"
                        action={
                            <Button color="inherit" size="small" component={NextLinkComposed} to="/leaderboard">
                                Leaderboard
                            </Button>
                        }
                    >
                        No profile found for <strong>{username}</strong>. Check the spelling of the
                        username, or find players on the faction leaderboard.
                    </Alert>
                ) : (
                    <>
                        <Card sx={{mb: 3}}>
                            <CardContent>
                                <Box sx={{display: 'flex', alignItems: 'center', gap: 2, mb: profile.bio ? 2 : 0}}>
                                    <Avatar src={safeHttpUrl(profile.avatarUrl) ?? undefined} sx={{width: 64, height: 64}}>
                                        {heading.charAt(0).toUpperCase()}
                                    </Avatar>
                                    <Box>
                                        <Typography variant="h4" component="h1" sx={(theme) => sectionHeaderStyle(theme)}>
                                            {heading}
                                        </Typography>
                                        {profile.displayName && (
                                            <Typography variant="body2" color="text.secondary">
                                                @{profile.username}
                                            </Typography>
                                        )}
                                        <Typography variant="body2" color="text.secondary">
                                            Member since {absoluteDateFrom(profile.createdAt)}
                                        </Typography>
                                        {profile.badges.length > 0 && (
                                            <Box sx={{display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1}}>
                                                {profile.badges.map((badge) => (
                                                    <Chip
                                                        key={badge}
                                                        label={badgeLabel(badge)}
                                                        size="small"
                                                        color="primary"
                                                    />
                                                ))}
                                            </Box>
                                        )}
                                    </Box>
                                </Box>
                                {profile.bio && (
                                    <Typography variant="body1" sx={{mt: 1}}>
                                        {profile.bio}
                                    </Typography>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardContent>
                                <Typography variant="h6" component="h2" gutterBottom>Likes</Typography>
                                {likedItems.length > 0 ? (
                                    <List disablePadding>
                                        {likedItems.map((item) => (
                                            <ListItem key={item.key} disablePadding>
                                                <ListItemButton component={NextLinkComposed} to={item.href}>
                                                    <ListItemText primary={item.title}/>
                                                    <Chip
                                                        label={item.targetType}
                                                        size="small"
                                                        variant="outlined"
                                                        sx={{textTransform: 'capitalize'}}
                                                    />
                                                </ListItemButton>
                                            </ListItem>
                                        ))}
                                    </List>
                                ) : (
                                    <Typography variant="body2" color="text.secondary">
                                        {heading} hasn&apos;t liked any plugins or guides yet.
                                    </Typography>
                                )}
                            </CardContent>
                        </Card>
                    </>
                )}
            </Container>
            <BottomBar version={version}/>
        </Box>
    )
}

export default PublicProfilePage
