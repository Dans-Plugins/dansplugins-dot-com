# Resource Hub — design

How dansplugins.com grows from a one-page plugin catalogue into a
SpigotMC-style resource hub for Dan's Plugins, without rebuilding the parts of
SpigotMC that are a liability rather than a feature.

This is a design document, not a status report. The
[Roadmap](pages/data/roadmap.json) tracks which phases are done; the
[issue tracker](https://github.com/Dans-Plugins/dansplugins-dot-com/issues)
tracks the day-to-day work.

## Why

SpigotMC is where most people find these plugins today, and it should stay
that way — it is the discovery funnel. What it cannot do is be a *home*:
its resource pages are shallow, its ratings double as an unmoderated support
channel, and nothing on it knows that the person writing a review actually
runs the plugin.

DPC is in a position to know that. Servers already authenticate to `dpc-api`
with API keys and publish data through it, which is a relationship SpigotMC has
no equivalent of — and it is what makes
[verified reviews](#verified-reviews-need-a-signal-that-does-not-exist-yet)
reachable here. Reaching them takes work on the plugin side first; the section
below is honest about how much.

## What already exists

The site is closer to this than it looks; the pieces are just not arranged
as resource pages.

| SpigotMC concept | Where it already lives in DPC |
| --- | --- |
| Resource listing | The `plugins` table, read through `services/pluginCatalogueService.ts` and rendered as an icon grid on `/` (`components/PluginIconGrid.tsx`, details in a hover/focus panel), with search, sort and filters behind a toggle |
| Download / version | Latest release on each card, from `dpc-api`'s release mirror (`services/pluginVersionService.ts`); a resource page with nothing mirrored asks GitHub directly (`figures/adapters/GitHubLatestRelease.ts`) |
| Install count | bStats server counts (`figures/adapters/BStatsServerCounts.ts`), and active servers as reported to trace (`figures/adapters/TraceProgramUsage.ts`) |
| Tested Minecraft versions | SpigotMC's own field, mirrored through Spiget (`figures/adapters/SpigetResourceListings.ts`) |
| Rating | SpigotMC's, bridged through the same Spiget listing and labelled as theirs, until reviews of the site's own exist |
| Tags, categories | Hand-curated `tags` per plugin in `plugin_tags` (`V20`), edited at `/admin/plugins`; filters on `/`, related plugins on a resource page |
| Dependencies | Hand-curated `requires` per plugin in `plugin_requires` (`V25`, #349), edited at `/admin/plugins`; a resource page lists its "Expansions" (plugins requiring it) above related plugins and an add-on says "Requires …" with a link back. Never inferred from tags |
| Likes | `likes(target_type, target_id)` — already polymorphic over `plugin`, `guide`, `issue`, `feature_request` |
| Accounts | UserAuth (external) plus a local `users` mirror holding display name, avatar and bio |
| Member profile | `/u/[username]`, with badges and likes |
| Badges | `BadgeService`, derived from state rather than stored |
| Documentation | `/guides/[id]`, rendered from each plugin repo's `USER_GUIDE.md` |
| Issue tracker / ideas | Backlog sync, claims, and feature requests (`/dev`) |

The polymorphic like table matters most: the "community content is keyed by a
plugin id" decision is already made, and reviews and comments key the same way.

<p>
  <a href="docs/images/plugin-page.jpg"><img src="docs/images/plugin-page.jpg" alt="The Medieval Factions resource page: icon and title with a like button, chips for servers, latest version, GitHub and SpigotMC downloads, tested Minecraft version and SpigotMC rating, a Downloads from this site box, the description, tags and Download, User guide, Source and SpigotMC buttons" width="420"></a>
  <a href="docs/images/plugin-versions.jpg"><img src="docs/images/plugin-versions.jpg" alt="The Versions section of the same page: a Development build card marked Pre-release, then collapsed release rows with dates and download counts" width="420"></a>
</p>

*A resource page as it stands (live site): the figures from the table above, and the mirrored Versions list.*

## Decisions

### Mirror GitHub releases; never host files

Downloads point at GitHub release assets. `dpc-api` syncs release metadata
(tag, body as changelog, published date, per-asset `download_count`) on a
schedule, the same way `BacklogSyncService` already syncs issues, and the site
renders from that mirror.

The site's own download figures — the total and latest-release counts shown the
way SpigotMC shows its own — are counted by `dpc-api`, not copied from GitHub:
a Download button on the site goes through the API's `/download` link, which
adds one to `plugin_download_counts` and redirects to the file on GitHub. The
bytes still never pass through DPC; GitHub's all-sources counter is kept
alongside as a separate number.

The alternative — accepting uploads — buys nothing and costs storage, malware
scanning, takedown handling and the legal exposure that comes with hosting
binaries. Every plugin already publishes releases on GitHub, so the mirror is
strictly less work and strictly more accurate.

### Reviews, discussion and bug reports are three different things

SpigotMC's worst design flaw is that its rating system doubles as a support
queue: authors collect one-star reviews that are really unfiled bug reports,
and can reply but never resolve. Splitting them is the main thing this hub
does better.

* **Reviews** — one per user, one to five stars plus text, editable by the
  author of the review, with a single inline author response. Aggregate rating
  is denormalised onto the plugin row.
* **Discussion** — threaded comments, unlimited per user, no rating attached.
* **Bugs** — not on this site. The button opens the plugin repository's GitHub
  issue template, where the backlog already lives.

### Verified reviews need a signal that does not exist yet

The goal: a review is marked **verified** when the reviewer runs a server that
actually has the plugin installed. "Sort by verified reviews" would then produce
a trust signal no other Minecraft plugin site can produce.

The data to derive that is **not** in `dpc-api` today, and it is worth being
precise about the gap rather than discovering it mid-implementation:

* The only inbound server data is faction sync, from Medieval Factions. It
  carries a faction name, a free-text `serverId`, a member count, and contact
  details — no plugin identity at all. Every other plugin in the catalogue
  reports nothing to `dpc-api`.
* `ApiKeyAuthFilter` only checks that *some* valid key was presented. It does
  not resolve the key's owner, so even the faction rows that do arrive are not
  attributable to a user.
* `api_keys.server_name` is a label its owner typed; `factions.server_id` is an
  id the plugin sends. Nothing joins them.
* bStats gives aggregate server counts and nothing per-server, so it cannot
  identify an individual reviewer either.

So the one thing derivable today is the existing `SERVER_OWNER` badge — "owns an
API key, therefore runs *a* server that syncs with DPC" — which is not the same
claim and should not be dressed up as one.

Closing the gap needs three things, in order:

1. `ApiKeyAuthFilter` resolves the presented key to its owner and puts it in the
   security context, so anything a server reports is attributable.
2. An install report: plugins call `dpc-api` with their API key to say "this
   server is running this plugin, at this version". This is work in the plugin
   repositories, not only here, and it is the long pole.
3. The verified mark itself, derived at read time from those reports the way
   `BadgeService` derives badges — no new stored state, nothing to drift.

Until step 2 has shipped in enough plugins to be meaningful, reviews ship
**without** the verified mark. Building reviews around a badge that only ever
appears on Medieval Factions would be worse than not having it.

### The catalogue moved into the database, in two steps

The catalogue began as `pages/data/plugins.json`, a build-time file, so nothing
on the site could add a tag, a rating aggregate or a version row to a plugin.
It had to become a table, and doing that in one step would have meant changing
the schema, the API, the rendering path and the editing UI at once. Instead:

1. `V15__create_plugins_table.sql` created `plugins` and seeded it from the
   file; `dpc-api` served it read-only while the site kept rendering from the
   file, and a drift guard failed the build if the two disagreed. Later
   migrations (`V19`, `V20`) added rows and tags the same way.
2. `services/pluginCatalogueService.ts` now reads the table through
   `GET /api/v1/plugins` — cached per process and served stale through an
   outage, so an API blip never blanks the home page, and an admin edits the
   catalogue on the site (`POST`/`PUT /api/v1/plugins`, gated on
   `DPC_ADMIN_USERNAMES`) rather than by pull request or migration. The file
   and its drift guard are gone; the table is the one source.

A page that has never reached the API says the catalogue is unavailable rather
than rendering an empty grid — an empty catalogue and an unreachable one must
not look alike. Its `/resources/{slug}` and `/guides/{id}` pages answer 503
with `Retry-After` and `noindex` rather than 404, since whether the plugin
exists is unknown (#612); an empty answer from the API counts as no answer.

Slugs are the plugin ids already in use (`medieval-factions`), so existing
`/guides/[id]` URLs and every `likes.target_id` row stay valid.

### Moderation is about comments, not uploads

There is one resource author, so uploads are trusted and the untrusted content
is entirely user-written text. That needs, at minimum:

* a report action on every review and comment,
* soft delete plus a moderation queue behind the existing `AdminProperties`,
* per-user rate limits on posting,
* raw HTML disabled in `markdown-to-jsx` wherever user text is rendered — it is
  enabled by default, so it has to be turned off deliberately, as the release-notes
  and guide renderers both now do.

### Notifications stay on-site

SpigotMC emails watchers on every update. Running mail is an ops burden and a
deliverability problem. Watched resources appear on `/account`, and an optional
Discord webhook posts updates into the community server people already use.

## Phases

Each phase is a shippable slice; none of them leaves the site in a worse state
than it started.

1. **Resource pages** — `V15` catalogue table and read API, `/resources/[slug]`
   overview pages, cards link to them, sitemap covers them.
2. **Version history** — release mirror, per-version changelogs, download
   counts, download button.
3. **Discovery** — tested Minecraft versions, tags and categories,
   Minecraft-version filters, sort by downloads, first-release and last-update
   dates, faceted search across the catalogue.
4. **Reviews** — ratings, aggregates, author responses, sort-by-rating in the
   catalogue. Not verified marks: those wait on the install signal above.
   Decides what becomes of the bridged SpigotMC rating: retired, or kept as
   a second figure the way "downloads on GitHub" is kept beside the site's.
5. **Discussion** — threaded comments, reporting, moderation queue.
6. **Updates** — per-resource author posts, syndicated into `/news`; watching
   and notification.

Discovery was originally last. It moved ahead of the community phases once
phases 1 and 2 had shipped and a parity check against a SpigotMC resource page
showed that everything about *getting* a plugin was at or above parity while
the listing still could not answer "does this run on my server?". Discovery is
metadata: it closes that practical gap at no moderation cost, and much of it is
a rendering change over data the release mirror already holds. Reviews and
discussion cost ongoing attention from the day they ship, so they come after.

## Risks

**Empty states read as abandonment.** A whole catalogue showing "0 reviews" looks
worse than no review tab at all. Rating summaries stay hidden until a plugin has
at least three reviews, and an empty tab says "No reviews yet" rather than
rendering a zeroed-out star widget.

**Moderation load arrives before the traffic does.** Comments are the phase most
likely to cost ongoing attention for the least return, which is why they come
after reviews rather than before, and why reporting and the moderation queue
ship in the same phase as the comments themselves.

**Splitting the audience.** Delisting from SpigotMC would trade a working
discovery channel for a site nobody can find. SpigotMC pages stay, pointing
here; dansplugins.com is the canonical home because it is deeper, not because
it is the only option.
