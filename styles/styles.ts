import {alpha, Theme} from '@mui/material/styles';

/**
 * Standard animation transition for interactive elements
 */
const commonTransition = {
    transition: 'all 0.3s ease',
};

/**
 * Creates a subtle hover background effect that adapts to light/dark theme
 * Light mode: 5% black overlay
 * Dark mode: 10% white overlay
 */
const commonHoverBg = (theme: Theme) => ({
    backgroundColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
});

/**
 * Section headers: heading text in the standard text colour with a short
 * primary-coloured accent bar underneath (replaces the former full-width blue
 * underline).
 */
export const sectionHeaderStyle = (theme: Theme) => ({
    fontWeight: 700,
    letterSpacing: '-0.01em',
    display: 'inline-block',
    marginBottom: theme.spacing(3),
    '&::after': {
        content: '""',
        display: 'block',
        width: '44px',
        height: '3px',
        marginTop: theme.spacing(1),
        borderRadius: '2px',
        backgroundColor: theme.palette.primary.main,
    },
});

/**
 * Clean hairline section divider (replaces the former gradient-fade line).
 */
export const sectionDividerStyle = (theme: Theme) => ({
    height: '1px',
    border: 0,
    backgroundColor: theme.palette.divider,
    marginY: theme.spacing(6),
});

/**
 * Main page layout. Uses a clean themed background (the former 20px grid
 * overlay was removed as part of the UI refresh).
 */
export const pageStyle = (theme: Theme) => ({
    flexGrow: 1,
    backgroundColor: theme.palette.background.default,
    minHeight: '100vh',
});

/**
 * Plugins container layout configuration
 */
export const pluginsBoxStyle = {
    flexGrow: 1,
    marginBottom: 2,
    // The four sort buttons share one row. On the narrowest phones their usual text and
    // side padding make that row, and so the whole page, wider than the screen.
    '@media (max-width: 359.95px)': {'& .MuiToggleButton-root': {paddingX: '3px', fontSize: '0.7rem', letterSpacing: 0}},
};

/**
 * Standard vertical padding for containers
 */
export const containerPaddingStyle = (theme: Theme) => ({
    paddingY: theme.spacing(4),
});

/**
 * App bar surface. Solid colour instead of the former indigo gradient (kept in
 * sync with the MuiAppBar theme override in _app.tsx).
 */
export const appBarStyle = (theme: Theme) => ({
    backgroundImage: 'none',
    backgroundColor: theme.palette.mode === 'dark' ? '#161b22' : theme.palette.primary.main,
});

/**
 * Navigation button with hover lift and background effect
 */
export const navButtonStyle = (theme: Theme) => ({
    color: 'inherit',
    marginX: theme.spacing(0.5),
    ...commonTransition,
    '&:hover': {
        transform: 'translateY(-2px)',
        ...commonHoverBg(theme),
    },
});

/**
 * Brand name with gradient text effect and hover scale
 */
export const brandNameStyle = (theme: Theme) => ({
    display: 'inline',
    marginRight: theme.spacing(2),
    fontWeight: 700,
    letterSpacing: '-0.01em',
    color: 'inherit',
});

/**
 * Brand name text: smaller on phones, and smaller again on the narrowest ones, where
 * the light/dark switch would otherwise cover its end
 */
export const brandTextStyle = {
    fontSize: {xs: '1.05rem', sm: '1.25rem'},
    whiteSpace: 'nowrap',
    '@media (max-width: 359.95px)': {fontSize: '0.875rem'},
};

/**
 * Flexible toolbar layout with customizable alignment
 */
export const toolbarStyle = (theme: Theme, options?: { justifyContent?: string; flexWrap?: string }) => ({
    paddingY: theme.spacing(0.5),
    display: 'flex',
    justifyContent: options?.justifyContent || 'space-between',
    flexWrap: options?.flexWrap || 'wrap',
});

/**
 * Toggle switch container with hover scale effect
 */
export const toggleSwitchBoxStyle = {
    flexGrow: 0,
    ...commonTransition,
    '&:hover': {transform: 'scale(1.1)'},
};

/**
 * Bottom app bar with border and positioning
 */
export const bottomAppBarStyle = (theme: Theme) => ({
    ...appBarStyle(theme),
    top: 'auto',
    bottom: 0,
    borderTop: `1px solid ${theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'}`,
});

/**
 * Footer button extending nav button styles
 */
export const footerButtonStyle = (theme: Theme) => ({
    ...navButtonStyle(theme),
    marginX: theme.spacing(1),
});

/**
 * Version number display with monospace font and hover effects
 */
export const versionNumberStyle = (theme: Theme) => ({
    display: 'inline-flex',
    alignItems: 'center',
    padding: `${theme.spacing(0.5)} ${theme.spacing(2)}`,
    borderRadius: theme.shape.borderRadius,
    ...commonHoverBg(theme),
    fontFamily: 'monospace',
    fontWeight: theme.typography.fontWeightMedium,
    ...commonTransition,
    '&:hover': {
        backgroundColor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.08)',
        transform: 'scale(1.05)',
    },
});

/**
 * Flexible container with customizable alignment and spacing
 */
export const flexContainerStyle = (theme: Theme, options?: {
    gap?: number;
    alignItems?: string;
    flexWrap?: string;
}) => ({
    display: 'flex',
    alignItems: options?.alignItems || 'center',
    gap: theme.spacing(options?.gap || 2),
    flexWrap: options?.flexWrap || 'wrap',
});

/**
 * Blurb section container layout
 */
export const blurbBoxStyle = (theme: Theme) => ({
    flexGrow: 1,
    paddingY: theme.spacing(4),
});

/**
 * Gradient title style for blurb sections
 */
export const blurbTitleStyle = (theme: Theme) => ({
    fontWeight: 700,
    letterSpacing: '-0.02em',
    marginBottom: theme.spacing(4),
    textAlign: 'center',
    // At full size the longest word is wider than the narrowest phones.
    '@media (max-width: 359.95px)': {fontSize: '2.75rem'},
});

/**
 * Spacing for blurb grid container
 */
export const blurbGridContainerStyle = (theme: Theme) => ({
    marginTop: theme.spacing(2),
});

/**
 * Info card with centered content and hover lift effect
 */
export const infoCardStyle = (theme: Theme) => ({
    padding: theme.spacing(3),
    height: '100%',
    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
    '&:hover': {
        transform: 'translateY(-2px)',
        boxShadow: '0 6px 20px rgba(0,0,0,0.12)',
    },
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
});

/**
 * Icon styling for info cards
 */
export const infoCardIconStyle = (theme: Theme) => ({
    marginBottom: theme.spacing(2),
    color: theme.palette.primary.main,
});

/**
 * Bold title style for info cards
 */
export const infoCardTitleStyle = () => ({
    fontWeight: 'bold',
});

/**
 * Standard icon size for info cards
 */
export const infoCardIconSizeStyle = {
    fontSize: 40,
};

/**
 * Mobile navigation drawer surface, matching the app bar's colour.
 */
export const navDrawerPaperStyle = (theme: Theme) => ({
    width: 260,
    backgroundColor: theme.palette.mode === 'dark' ? '#161b22' : theme.palette.primary.main,
    // White on both surfaces; primary.contrastText is dark in dark mode (the
    // blue there needs dark text) and would vanish on #161b22.
    color: '#fff',
    // The drawer is portalled outside the app bar, so it repeats the bar's
    // rule: a primary focus ring would vanish on the light-mode blue panel.
    '& .MuiButtonBase-root.Mui-focusVisible': {outlineColor: 'currentColor'},
});

/**
 * Section label inside the mobile navigation drawer (e.g. "Community").
 */
export const navDrawerSectionLabelStyle = (theme: Theme) => ({
    paddingX: theme.spacing(2),
    paddingTop: theme.spacing(2),
    // Dimmed only in dark mode: on the light-mode blue any opacity under 1
    // drops this 12px label below AA (0.7 was 3:1).
    opacity: theme.palette.mode === 'dark' ? 0.7 : 1,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    fontSize: '0.75rem',
});

/**
 * Divider between the primary links and the Community section in the mobile
 * navigation drawer. Always a light line since the drawer surface is the
 * app bar colour (dark enough in both palette modes) rather than the
 * default paper background.
 */
export const navDrawerDividerStyle = {
    borderColor: 'rgba(255,255,255,0.12)',
};

/**
 * Hides an element visually while leaving it in the accessibility tree — for
 * headings that give the page an outline without adding chrome to it.
 */
export const visuallyHiddenStyle = {
    border: 0,
    clip: 'rect(0 0 0 0)',
    height: '1px',
    margin: '-1px',
    overflow: 'hidden',
    padding: 0,
    position: 'absolute',
    whiteSpace: 'nowrap',
    width: '1px',
} as const;

/**
 * The home page's plugin grid: icons only, no cards or borders. auto-fill
 * rather than fixed columns, so the grid fills whatever width it is given and
 * a new plugin just takes the next cell.
 */
/**
 * One grid tile: an icon with a short caption, both inside the link to
 * the plugin's page. Hover and keyboard focus grow the icon slightly and bring
 * the caption up to full contrast; neither animates for reduced motion.
 */
/**
 * The details panel that opens under a hovered or focused tile. Capped to the
 * viewport so it never runs off a phone screen.
 */
/**
 * The bottom sheet that stands in for the hover panel on touch screens: full
 * width, rounded top corners, never taller than most of the screen, and clear
 * of the home indicator on phones that have one.
 */
/**
 * The grab handle at the top of the bottom sheet.
 */
/**
 * Action buttons row in the details panel. Wraps rather than overflowing the
 * panel's fixed width.
 */
export const pluginDetailsActionsStyle = {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 1,
    alignItems: 'center',
    mt: 2,
} as const;
/**
 * Links inside server-rendered markdown (utils/markdownHtml.ts). Those are
 * plain <a> elements rather than MUI Links, so this draws what MUI's Link draws
 * for its defaults (colour primary, underline always): the primary colour, an
 * underline at 40% of it, and the full colour under the pointer.
 */
export const markdownLinkStyle = (theme: Theme) => ({
    color: theme.palette.primary.main,
    textDecoration: 'underline',
    textDecorationColor: alpha(theme.palette.primary.main, 0.4),
    '&:hover': {textDecorationColor: 'inherit'},
});
