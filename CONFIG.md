# Configuration Guide

This document describes the configuration options for the Dan's Plugins Community Website.

## Environment Variables

The application is configured via environment variables. Which file to put them in depends on how the project is being run, because the two paths do not read the same set of files:

| Running with | Files read | Notes |
| --- | --- | --- |
| `npm run dev` / `npm run build` | `.env`, then `.env.local` | Next.js loads both automatically; `.env.local` takes precedence where they overlap. |
| `docker compose` | `.env` only | Compose substitutes `${VAR}` in `compose.yml` from the shell environment or from a `.env` file in the project root. It does **not** read `.env.local`, and no env file is copied into the website image. See [Docker Compose Configuration](#docker-compose-configuration). |

So `.env` is the file both paths honour, and the one to use when a value should apply to either. Note that a `NEXT_PUBLIC_*` value left in `.env` is picked up by a later `npm run build` as well — for example a `.env` written for local Compose use will inline `http://localhost:3000` into a production bundle built on the same machine.

Variables can also be set directly in the environment, which works for both.

### `NEXT_PUBLIC_API_URL`

**Type:** string  
**Default:** `http://localhost:45345`  
**Description:** The base URL of the DPC API backend, as a **visitor's browser** reaches it. The frontend uses this for all API calls (account management, factions leaderboard, etc.). Change this when deploying to a different host or port. Note that some of those calls are made during **server-side rendering** rather than from the browser — a resource page reads its version history from the API while rendering, and the home page reads every card's release tag from it — so this URL has to be reachable from the Next.js server too, unless [`DPC_API_INTERNAL_URL`](#dpc_api_internal_url) names a separate address for that. Where the server cannot reach the API, a version list and the "Latest" chips are simply absent: each of those reads swallows its own error so the page degrades rather than breaks.

**Example:**

```env
NEXT_PUBLIC_API_URL=https://api.dansplugins.com
```

### `DPC_API_INTERNAL_URL`

**Type:** string  
**Default:** *unset — falls back to `NEXT_PUBLIC_API_URL`*  
**Description:** The base URL of the DPC API backend, as the **Next.js server** reaches it while rendering. Set this only where the server and the browser reach `dpc-api` at different addresses; when it is unset, server-side calls use `NEXT_PUBLIC_API_URL` like everything else, which is the right answer wherever the API answers at one public origin from both sides.

The Docker Compose stack is the case that needs it. `NEXT_PUBLIC_API_URL` there is the API's published host port (`http://localhost:45345`), which is what a visitor's browser needs — but from inside the `dpc-website` container that is the container's own loopback, where nothing listens. On the Compose network the API is `http://dpc-api:8080`, and no single value can name both. `compose.yml` therefore defaults this variable to `http://dpc-api:8080`; override it in the shell or `.env` if the API service is renamed or moved.

Unlike the `NEXT_PUBLIC_*` variables it is never exposed to the browser and is **not** inlined at build time — it is read from the environment at runtime, so changing it needs a container restart rather than an image rebuild.

**Example:**

```env
DPC_API_INTERNAL_URL=http://dpc-api:8080
```

### `NEXT_PUBLIC_BASE_URL`

**Type:** string  
**Default:** `http://localhost:3000`  
**Description:** The site's own base URL. It is used for two things: the absolute URLs each page advertises to search engines and link scrapers — the canonical URL (`<link rel="canonical">` and `og:url`) and the social preview image (`og:image`/`twitter:image`, served from `public/social-card.png`); and the URLs listed in `/sitemap.xml` and `/robots.txt` (see [Crawler Documents](#crawler-documents)). Set this to the site's public origin when deploying — otherwise shared links will advertise `localhost` URLs whose preview image no one outside your machine can load, and the sitemap will hand search engines a list of `localhost` pages. It is also the only origin `POST /api/visits` accepts (`@kingdom-community/web-guards`): the route answers 403 to a POST whose `Origin` (or, when `Origin` is absent, `Referer`) does not match it, scheme included. The route reads the variable itself, without the `http://localhost:3000` fallback the pages use, so when it is truly unset (for example `npm run dev` with no `.env`) every POST is answered 503 and a line naming the variable is logged. The Dockerfile and `compose.yml` do fill in `http://localhost:3000`, so a container built without it accepts POSTs only from `http://localhost:3000` and answers 403 to the deployed origin. No page on the site POSTs to the route (the home page counts its visit in-process), so this matters only to outside callers. Distinct from `NEXT_PUBLIC_API_URL`, which points at the separate DPC API backend. Like all `NEXT_PUBLIC_*` variables, it is inlined at **build time**, not read at runtime — with Docker Compose it must be set when running `docker compose up --build` (see [Docker Compose Configuration](#docker-compose-configuration)), not just on the running container.

**Example:**

```env
NEXT_PUBLIC_BASE_URL=https://dansplugins.com
```

### `JWT_SECRET`

**Type:** string  
**Default:** *none — required*  
**Description:** The signing secret for the bundled [UserAuth](https://github.com/Preponderous-Software/UserAuth) service that `dpc-api` delegates authentication to. It must be at least 32 bytes. Unlike the `NEXT_PUBLIC_*` variables it is a runtime secret, not a build-time inline, and it is never exposed to the browser.

It is **required** by the Docker Compose stack: `compose.yml` declares it as `${JWT_SECRET:?...}`, so `docker compose up` — and therefore `./up.sh` — aborts with an error rather than starting when it is unset. It is read by UserAuth rather than by this site, so running the front end alone with `npm run dev` does not need it, while a UserAuth instance started outside Compose does (see [`dpc-api/README.md`](dpc-api/README.md)).

Treat it as a secret: keep it out of version control, and use a distinct value in each environment. Changing it invalidates every token UserAuth has already issued, so everyone signed in is signed out.

**Example:**

```bash
JWT_SECRET="your-secret-key-at-least-32-bytes-long" docker compose up --build
```

### `USAGE_REPORTING_KEY`

**Type:** string  
**Default:** *unset — no usage is reported*  
**Description:** The [trace](https://trace.danielstephenson.dev) write key for the `dansplugins-dot-com` program. With it set, the Next.js server reports one `page-view` event per HTML page served, carrying the path, the site version and a random installation ID for the server (see [Usage reporting](README.md#usage-reporting)). It is read at runtime by `middleware.ts` only: never inlined at build time, never exposed to the browser, and never committed — keep it in the deployment's environment. Without it, nothing is sent and nothing is logged.

### `USAGE_REPORTING_ENABLED`

**Type:** boolean  
**Default:** `true`  
**Description:** Set to `false` to stop reporting page views even when a key is set. Unset leaves the decision to the key and the two variables below; `true`, `on`, `yes` or `1` (case and surrounding space do not matter) does the same; **any other value**, empty included (`false`, `0`, `no`, `off`, `disabled`, a typo), turns reporting off, so an attempt to turn it off is never read as on. `TRACE_USAGE_REPORTING` and `DO_NOT_TRACK` win over it: `TRACE_USAGE_REPORTING` set to anything but empty, `true`, `on`, `yes` or `1` turns reporting off, and so does `DO_NOT_TRACK` set to anything but empty, `0`, `false`, `off` or `no`.

### `USAGE_REPORTING_ENDPOINT`

**Type:** string  
**Default:** `https://trace.danielstephenson.dev`  
**Description:** The trace server page views are sent to.

### `TRACE_INSTALL_ID`

**Type:** string  
**Default:** *unset — a random ID per server process*  
**Description:** The installation ID every page view carries as the tag `install`, so trace can count installations rather than events. Unset, the trace client is pointed at `$XDG_DATA_HOME/dansplugins-dot-com/trace-install-id` (or `$HOME/.local/share/...`), but the report runs in the Edge runtime, which has no file system, so the client makes a random ID that lasts until the server restarts. Set it to keep one ID across restarts and redeploys. Ignored when reporting is off. Read at runtime by `middleware.ts`.

### `TRACE_PUBLIC_URL`

**Type:** string  
**Default:** `https://trace.danielstephenson.dev`  
**Description:** The trace server plugin usage is read from, server side, for the Usage panel on each plugin page and the `/usage` page (`figures/adapters/TraceProgramUsage.ts`). Only trace's public, unauthenticated endpoints are read, so no key is needed. Point it at a local stub to try the pages against made-up figures. When trace can't be reached, or has no figures for a plugin yet, the panel is left out and `/usage` says the figures are unavailable; neither page fails.

A new page under `pages/` must also be added to `PAGE_ROUTES` in [`utils/page-view-policy.ts`](utils/page-view-policy.ts) to be counted; a test fails until it is.

## Docker Compose Configuration

When running the stack with Docker Compose, variables can be set in the shell or placed in a **`.env`** file in the project root. Compose reads `.env` for `${VAR}` substitution in `compose.yml`; it does not read `.env.local`, and no env file is copied into the website image (see the `COPY` lines in `Dockerfile`), so `.env.local` has no effect on a Compose run.

`.env` holds `JWT_SECRET` and is therefore ignored by git, alongside the `.env*.local` pattern.

Because the `NEXT_PUBLIC_*` values are inlined when the image is built, rebuild after changing them: `docker compose up --build`, or `./up.sh`, which always rebuilds. A plain `docker compose up` reuses the cached image, so neither a changed variable nor a changed source file appears. [`DPC_API_INTERNAL_URL`](#dpc_api_internal_url) is the exception — being server-only it is read at runtime, so a restart is enough.

`compose.yml` sets `DPC_API_INTERNAL_URL` to `http://dpc-api:8080` by default, which is how the website container reaches the API on the Compose network. Leave it alone unless the API service is renamed or moved; it does not belong in a `.env` written for `npm run dev`, where the server and the browser are the same machine and `NEXT_PUBLIC_API_URL` already answers for both.

Compose hands the website container only the variables its `environment:` block names, so `compose.yml` also passes through the usage-reporting variables — [`USAGE_REPORTING_KEY`](#usage_reporting_key), [`USAGE_REPORTING_ENABLED`](#usage_reporting_enabled), [`USAGE_REPORTING_ENDPOINT`](#usage_reporting_endpoint), `TRACE_USAGE_REPORTING`, `DO_NOT_TRACK` and [`TRACE_INSTALL_ID`](#trace_install_id) — from the shell or `.env`. Each defaults to empty except `USAGE_REPORTING_ENABLED`, which is `true` when unset (`${USAGE_REPORTING_ENABLED-true}`; a blank value is passed through blank and turns reporting off); with no key, reporting stays off. Like `DPC_API_INTERNAL_URL` they are read at runtime, so setting the key needs a restart rather than a rebuild.

**Example `.env`:**

```env
NEXT_PUBLIC_API_URL=http://localhost:45345
NEXT_PUBLIC_BASE_URL=http://localhost:3000
JWT_SECRET=your-secret-key-at-least-32-bytes-long
```

`compose.yml` starts five services: the Next.js site (published on port 3000), `dpc-api` (45345, see [API Port](#api-port)), its PostgreSQL database (5432), and — reachable only from inside the Compose network — UserAuth and its own database. The faction-sync guards `dpc-api` reads (`DPC_SYNC_MIN_INCOMING`, `DPC_SYNC_MAX_DEACTIVATION_RATIO`, `DPC_SYNC_MAX_DEACTIVATIONS`) can be overridden the same way, and are documented in [`dpc-api/README.md`](dpc-api/README.md).

### API Port

The Docker Compose published port for the API can be changed via `API_PORT`:

```bash
API_PORT=9090 JWT_SECRET="your-secret-key-at-least-32-bytes-long" docker compose up --build
```

When changing the API port, set `NEXT_PUBLIC_API_URL` to match. This is passed to the frontend as a Docker build arg and environment variable automatically via `compose.yml`:

```bash
API_PORT=9090 NEXT_PUBLIC_API_URL=http://localhost:9090 JWT_SECRET="your-secret-key-at-least-32-bytes-long" docker compose up --build
```

`API_PORT` is the *published* port only; inside the Compose network the API still listens on 8080, so [`DPC_API_INTERNAL_URL`](#dpc_api_internal_url) does not change with it.

## Social Preview Image

Every page advertises a preview image for shared links (`og:image`, `twitter:image`, with `twitter:card` set to `summary_large_image`), so a dansplugins.com link posted in Discord or on social media renders as a branded card rather than plain text.

- The site-wide card is `public/social-card.png` (1200×630, the size Open Graph consumers expect): a blocky landscape divided into invented faction claims, rendered in 3D with [Strata](https://github.com/Preponderous-Software/strata), with the name, tagline and address over it. It is drawn from `og-card/card.json` by community-site-kit's `tools/og-card`, and [`og-card/README.md`](og-card/README.md) says how to redraw it. Keep the dimensions, since `components/Seo.tsx` declares them as `og:image:width`/`og:image:height`. `DEFAULT_SOCIAL_IMAGE_ALT` in `components/Seo.tsx` is the `og:image:alt` text describing the card; it must match the spec's `alt`, and a test checks that it does.
- The URL is made absolute using `NEXT_PUBLIC_BASE_URL`, so that variable must be set to the site's public origin for previews to work anywhere but your own machine.
- A page can override the image by passing an `image` prop to `Seo` — either a path under `public/` or an absolute URL — or suppress it entirely with `image={null}`. Overrides omit the width/height hints, since only the site card's dimensions are known.

## Site Icons and Structured Data

- The favicon (`public/favicon.ico`, 16/32/48 px), `public/icon.svg`, the iOS `public/apple-touch-icon.png` and the web manifest's icons (`public/site.webmanifest`, 192, 512 and a maskable 512) are drawn by `scripts/site-icons/make_icons.py` (needs Pillow): run `python3 scripts/site-icons/make_icons.py public` and keep the hand-written SVG in step. `pages/_document.tsx` links them and sets a `theme-color` per colour scheme. `__tests__/siteIcons.test.ts` checks every linked file exists at the size declared.
- Pages may pass schema.org JSON-LD to `Seo` through its `jsonLd` prop, built with `utils/structuredData.ts`: the home page describes the `WebSite`, each resource page a `SoftwareApplication` plus a `BreadcrumbList`, and each guide page a `TechArticle` plus a `BreadcrumbList`. SpigotMC ratings are deliberately not marked up as an `aggregateRating`, since they are not collected by this site.

## Crawler Documents

The site serves `/robots.txt` and `/sitemap.xml` so search engines know which pages exist and which routes to leave alone. Both are **routes** (`pages/robots.txt.ts` and `pages/sitemap.xml.ts`), not static files under `public/`, because both need absolute URLs built from `NEXT_PUBLIC_BASE_URL` — a static file would have to hard-code an origin.

- **Set `NEXT_PUBLIC_BASE_URL` before deploying.** Otherwise the sitemap advertises `http://localhost:3000` pages and `robots.txt` points at a `localhost` sitemap, both of which are useless to a crawler.
- The page list lives in `STATIC_SITEMAP_PATHS` in `utils/sitemap.ts`. Add a new top-level page there when you add one — a test in `__tests__/sitemap.test.ts` walks `pages/` and fails if an addressable page is not listed in the sitemap, disallowed, or marked noindex (below). The per-plugin resource pages (`/resources/[slug]`) and guide pages (`/guides/[id]`) are generated from the plugin catalogue `dpc-api` serves (`services/pluginCatalogueService.ts`), so a plugin added at `/admin/plugins` appears in the sitemap with no maintenance.
- `robots.txt` disallows only `/api/` (JSON, not pages) — the `DISALLOWED_CRAWL_PATHS` list in the same file. `/account` (signed-in only), `/admin` (the catalogue editor, admins only) and `/dev` (the developer console) are kept out of search results with a `<meta name="robots" content="noindex">` tag instead (the `noindex` prop on `components/Seo.tsx`, listed as `NOINDEX_PATHS`). They stay crawlable on purpose: they are linked from every page, and a disallowed URL can still be listed, URL only, because the crawler never sees the tag. A test fails if a page under one of those prefixes stops passing `noindex`. Public profiles (`/u/[username]`) stay crawlable but are not listed in the sitemap.
- Neither document is a substitute for indexing controls on individual pages; `robots.txt` is a request, not an access control. Do not rely on it to keep anything private.

## Plugin Preview Clips

Some plugins have a short preview clip, listed in `PLUGIN_TRAILERS` in `utils/pluginTrailers.ts` and keyed by the plugin's catalogue slug. The clip's files live in `public/trailers/` and are part of the site, not the catalogue, so a clip is added with a commit, never with a dpc-api migration or an admin edit. Each entry supports:

| Field | Required | Description |
| --- | --- | --- |
| `poster` | yes | `/trailers/<slug>.jpg`, a still from the clip. The only part the server renders, and all a visitor who prefers reduced motion sees. |
| `webm`, `mp4` | at least one | `/trailers/<slug>.webm` (VP9) and `/trailers/<slug>.mp4` (H.264, for Safari). |
| `alt` | yes | What the clip shows, for screen readers. A chat clip must say it is a recreation. |
| `aspect` | no | `16:10`, `16:9` or `1:1` (the default). Every preview clip is `16:10`; `16:9` is what the world renders below use. |
| `caption` | yes | Shown under the clip on the plugin's page: how it was made. A **chat clip is a recreation** of the chat window drawn from captured server output, and its caption must say so ("A recreated chat panel: …"); a **world clip** (the test server's world rendered in 3D, currently Wild Pets and Dan's Spawn System) must say it is rendered in 3D and that its chat lines are recreated, in both caption and `alt`. A test fails otherwise. |

Where a clip shows: in the plugin's desktop details panel on the home page while the panel is open (hover or keyboard focus), and on the plugin's page (`/resources/<slug>`) under the buttons. The touch bottom sheet shows none. Each clip is muted, looping and inline, with a pause button. `__tests__/pluginTrailers.test.tsx` checks names, shapes and sizes (WebM < 450 KB, MP4 < 650 KB, still < 120 KB), that no unused file sits in `public/trailers/`, and that each chat and world clip (every clip but BlueMap's, which is recorded from its web map) keeps its capture in `scripts/previews/captures/`. Clips are recorded with `scripts/previews/` (see its README).

### World renders

A plugin page can also show **world renders** under its clip: renders drawn from example data with [Strata](https://github.com/Preponderous-Software/strata) rather than recorded from a server. They are listed in `PLUGIN_WORLD_RENDERS` in the same file, as a list per plugin slug (`worldRendersFor`) shown in list order, with the same fields as a clip. Only Medieval Factions has any (its claims and its archipelago). They appear on the plugin's page only, never in the home page's details panel, and their stills load lazily.

- Files live in `public/renders/`, named `/renders/<slug>-<name>.{jpg,webm,mp4}`. Each render has all three files and is `16:9`.
- A render loads on a page that already has a clip, so its budget is tighter: WebM and MP4 < 300 KB each, still < 100 KB.
- The caption and `alt` must say the data is example factions (the caption also says no real server's data), and the caption names the Strata release the render was made with. The test pins that release (`Strata 0.6.0`), so a render made with a newer one needs the test updated with it.
- A test fails if a file in `public/renders/` is not used by any render.

Renders are made with `scripts/previews/strata/` (see its README for how to reproduce each one).

## Editing News Posts

The News page (`/news`) reads its posts at request time from `data/news.json`. In a Docker Compose deployment this lives on the mounted `./data` volume, so **posts can be edited on the server without rebuilding or redeploying the site** — changes appear on the next page load.

- The file is **seeded with default posts on first run** if it does not exist.
- If the file is present but contains invalid JSON, the page serves the default posts and **does not overwrite your file**, so an editing typo never destroys content. Fix the JSON and reload.
- Posts are displayed newest-first (by `date`).

Each entry in the `posts` array supports these fields:

| Field | Required | Description |
|---|---|---|
| `id` | yes | Unique identifier for the post (used as the React key). |
| `title` | yes | Post heading. |
| `date` | yes | Post date, `YYYY-MM-DD` (formatted in UTC for display). |
| `body` | yes | Post text. |
| `source` | no | Provenance badge: `direct` (default, "Announcement"), `discord` ("From Discord"), or `external` ("Reposted"). |
| `sourceUrl` | no | Link to the original source; rendered as a "View source" link when present. |
| `author` | no | Optional attribution shown next to the date. |

**Example `data/news.json`:**

```json
{
  "posts": [
    {
      "id": "welcome",
      "title": "Welcome to the new site",
      "date": "2026-06-10",
      "body": "We launched a refreshed community website.",
      "source": "direct"
    },
    {
      "id": "announcement-123",
      "title": "Server event this weekend",
      "date": "2026-06-09",
      "body": "Join us for a community build event.",
      "source": "discord",
      "sourceUrl": "https://discord.gg/xXtuAQ2"
    }
  ]
}
```

## Release News and the Feed

`/news` and the RSS feed at `/feed.xml` add stable plugin releases to the announcements. They need no configuration beyond the [API URL](#next_public_api_url) and [`NEXT_PUBLIC_BASE_URL`](#next_public_base_url), which the feed's links are built from.

The releases come from `dpc-api`'s mirror of GitHub and are cached in the website's process:

- one request lists every plugin's latest release, at most every 30 minutes;
- the release list of each of the ten most recently released plugins is read for the notes, one request at a time, and again only when that plugin releases or a day has passed.

Requests are made behind the page where there is something to show already; only a freshly started process makes a visitor wait, for a few seconds at most. If the API cannot be reached the last good releases stay, and a process that has never reached it shows the announcements alone. Pre-releases and the rolling `dev` build are never listed. The feed goes back only as far as every release is known, to the oldest of those ten plugins' latest releases.

## next.config.js

Additional Next.js configuration is found in `next.config.js` in the project root. The options actually set there are documented below; refer to the [Next.js documentation](https://nextjs.org/docs/api-reference/next.config.js/introduction) for everything else.

| Option | Value | Why |
| --- | --- | --- |
| `reactStrictMode` | `true` | Opts into React's additional development-mode checks (double-invoked effects, deprecated API warnings) to catch issues early. |
| `rewrites` | `/version.json` → `/api/version` | Serves `GET /version.json` from `pages/api/version.ts`, which answers `{"version": "<version>"}` with the `package.json` version the build was made from (never cached), so a deploy can be verified by the version it reports. |

`swcMinify` used to be set here to restate Next 12's default. Next.js made the SWC minifier the default in v13 and removed the option in v15, so on `next` 14 the line said nothing and has been dropped.

## Visit records (footfall)

`FOOTFALL_DIR` (server, read at run time): the folder visit records are written to. Unset, nothing is recorded and
no question is asked. See the README.
