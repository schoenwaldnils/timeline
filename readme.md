# Timeline

![](https://api.checklyhq.com/v1/badges/checks/f290fe55-fa43-4be3-9b62-03ed2e5b67bf?style=flat\&theme=default)

This project visualizes lifespans and timespans described in the bible.

Built with [Payload CMS](https://payloadcms.com/) (content + admin), [Next.js](https://nextjs.org/)
(framework, App Router, `en`/`de` via [next-intl](https://next-intl.dev/)) and
[Algolia](https://www.algolia.com/) (search). Content lives in PostgreSQL.

## Architecture

Payload CMS is embedded in the Next.js App Router app — one process, one Postgres
DB. The root config `src/payload.config.ts` (alias `@payload-config`) composes the
modular pieces under `src/`: `collections`, `db.ts`, `jobs.ts`, `localization.ts`,
`admin.ts`, `editor.ts`, `plugins.ts`.

- **Route groups** (`src/app/`): `(frontend)` serves the public timeline under
  `[locale]`; `(payload)` serves the admin UI and Payload's REST/GraphQL API.
- **Data flow** is server-side: `(frontend)/[locale]/page.tsx` → `fetchTimelineData(locale)` in `src/lib` (Payload local API) → `<Page>`. The Sequence does the same with `[locale]/sequence/page.tsx` → `fetchSequenceData(locale)` → `<Sequence>`. Only the sidebar and the search load data in the browser. Both pages are static. Their data is cached under one tag (`src/lib/contentCache.ts`), which the collection hooks expire when a person, time or event is saved or deleted, so the next visit shows the change. Scripts and direct database changes run outside of Next.js and do not expire it: redeploy after them.
- **Two views**: the Timeline places entries true to scale, the Sequence (`/[locale]/sequence`) shows only their order. The order logic lives in `src/utils/sequence` as pure functions without Payload or React. `GLOSSARY.md` defines the terms, `docs/tasks/sequence-view.md` the rules.
- **Temporal relations**: persons, times and events share the field `temporalRelations` (before, while, after another entry). Collection hooks in `src/collections/hooks` block saves that contradict the order and remove relations to deleted entries. The admin dashboard lists problems in existing data.
- **Collections**: `media`, `event`, `time`, `person`, `user`. `event`/`time`/`person`
  each relate an `image` to `media`.
- **Two i18n layers**: next-intl for the public site (`en`/`de`, `src/messages/*.json`,
  `src/i18n-config`, `src/utils/i18n.ts`) and Payload's own `localization` for
  localized content fields. They are independent.
- **Search** uses Algolia. Collection hooks in `src/collections/hooks/algolia.ts`
  update the index when an entry is saved or deleted. Each record combines the
  English document with its German name.
- **[MCP](#mcp-access)** gives authenticated clients access to events, persons,
  and times. The plugin configuration lives in `src/plugins.ts`.
- **DB**: `src/db.ts` normalizes the connection string's `sslmode` before the
  postgres adapter. Schema auto-syncs in dev; production runs `payload migrate` in
  the Vercel build.
- **Styling**: CSS Modules (`*.module.css`). Breakpoints are defined once in
  `src/components/GlobalStyles/viewports.css` and work in every CSS file without an
  import, e.g. `@media (--viewport-sm)` (wired up in `postcss.config.mjs`). The
  `@emotion/*` packages are legacy and unused in `src`.

## Scripts

```bash
pnpm dev                       # Next.js + Payload admin, HTTPS on :3002
pnpm build                     # next build
pnpm lint-fix                  # eslint --fix + remark (run before building)
pnpm test                      # test:types + test:int (vitest) + test:e2e + lint
pnpm test:stories              # every Storybook story in Chromium, incl. accessibility
pnpm storybook                 # component workbench on :6006 (see Storybook)
pnpm build-storybook           # static Storybook in storybook-static/
pnpm test:db                   # hooks and reports against a throwaway Postgres (see Testing)
pnpm generate:payload-types    # regenerate src/payload-types.ts after schema changes
pnpm generate:importmap        # regenerate the Payload admin import map
pnpm migrate:create            # create a DB migration from current schema
pnpm reindex:algolia           # rebuild all Algolia indices from the DB
```

Run a single test:

```bash
pnpm exec vitest run path/to/file.test.ts -t "test name"
pnpm exec playwright test tests/e2e/home.spec.ts -g "renders"
```

## Local development

1. **Start the database** (Docker Postgres on port `5434`):

   ```bash
   pnpm db:up
   ```

2. **Configure env** — copy `.env.example` to `.env` and fill in the secrets
   (`PAYLOAD_SECRET`, the `ALGOLIA_*` keys, etc.). `POSTGRES_URL` already points at the
   local Docker Postgres.

3. **Start the dev server** (Next.js + Payload admin, HTTPS on port `3002`):

   ```bash
   pnpm dev
   ```

4. **Open the admin** at `https://localhost:3002/admin` and create the first admin user.
   The timeline frontend is at `https://localhost:3002/en` and `/de`.

Payload auto-syncs the database schema on boot in dev.

### Worktrees

`scripts/setup-worktree.sh` makes a new git worktree ready for `pnpm dev`. It writes `.env` from the committed `.env.worktree`, installs the dependencies, starts PostgreSQL if it is not running, and creates a database with sample entries for this worktree alone (`worktree_<folder name>`). A branch's schema changes therefore never reach another worktree or your `timeline` database. Search is off, so saving an entry never changes the real Algolia index.

- **T3 Code:** the **Setup** action in `t3.json` runs the script when T3 creates a worktree. Import the actions once on every machine: **Settings → Projects → Actions → Import scripts**. T3 does not run it before that.
- **Any other worktree:** run `sh scripts/setup-worktree.sh` in it. Running it again is safe: it keeps an existing `.env` and existing entries.
- **Preview in T3 Code:** the **Dev** action starts the server and opens it in the browser of the T3 desktop app, also when the worktree is on another machine. Press **Reload** if the page opens before the server is ready. T3 stops the server when the thread settles. The action uses plain http, because Next.js cannot install its certificate on every machine; `pnpm dev` uses https and falls back to http there.
- **Admin:** create the first user at `/admin`.
- **Two servers at once:** give the second one another port, for example `pnpm dev -p 3003`.
- **Clean up:** removing a worktree keeps its database. Drop it with `docker exec timeline-postgres-1 psql -U postgres -c 'DROP DATABASE IF EXISTS worktree_<folder name>'`; `.env` has the exact name.

## Search (Algolia)

Person/time/event records are indexed into Algolia via collection `afterChange`/`afterDelete`
hooks. To rebuild every index from the current database content:

```bash
pnpm reindex:algolia
```

Indexing requires `ALGOLIA_APPLICATION_ID` and `ALGOLIA_ADMIN_API_KEY`; without them the hooks
no-op. The browser search client reads the public app id + search key (`ALGOLIA_API_KEY`), which
`next.config.js` exposes as `NEXT_PUBLIC_ALGOLIA_*`.

## Testing

```bash
pnpm test          # test:types + test:int (vitest) + test:e2e (playwright) + lint
pnpm test:e2e      # Playwright only
pnpm test:stories  # Storybook stories, not part of `pnpm test`
pnpm test:db       # database tests, not part of `pnpm test`
```

`test:db` writes to and deletes from the database, so it needs its own one. It only accepts a `TEST_POSTGRES_URL` on localhost whose database is not called `timeline`. Create the database first; the tests set up the tables:

```bash
docker exec timeline-postgres-1 createdb -U postgres timeline_test
TEST_POSTGRES_URL=postgres://postgres:postgres@127.0.0.1:5434/timeline_test pnpm test:db
```

Locally, `test:e2e` runs against the dev server (`pnpm dev`, HTTPS). In CI
(`.github/workflows/test.yml`) it runs against `pnpm start` (`next start`).

The `test` workflow starts its own Postgres and does not use the live database. Before the build it applies the migrations and adds a few sample entries, so the browser tests check pages with content. It also runs `test:stories`, and `test:db` in a second database.

`pnpm db:seed:test` adds the sample entries. It needs a `TEST_POSTGRES_URL` as above, with the migrations applied, and refuses to run if the database already has entries.

A separate **post-deploy smoke gate** (`.github/workflows/smoke.yml`) runs on
Vercel's `deployment_status` for every preview and production deploy: it points
Playwright at the live deployment (`PLAYWRIGHT_BASE_URL` → `tests/smoke/`) and
asserts `/de` and `/en` return HTTP 200. This catches failures that only appear
in Vercel's bundled serverless runtime (e.g. function file-tracing dropping a
native `.so`) — which `next start` cannot reproduce, since it has the full
`node_modules` on disk.

> **Keep `sharp` within Next's range.** Next.js declares `sharp` as an optional dependency (see `optionalDependencies.sharp` in `node_modules/next/package.json`). A direct `sharp` outside that range adds a second copy whose native libvips isn't traced into the Vercel function bundle, 500-ing every page. After bumping `next` or `sharp`, check that `pnpm why sharp` shows one version.

## Storybook

[Storybook](https://storybook.js.org/) shows the components on their own, without Payload, a database or Algolia. Stories live next to their component as `*.stories.tsx`.

```bash
pnpm storybook         # http://localhost:6006
pnpm test:stories      # render every story in Chromium and check accessibility
```

The browser tests need Chromium once: `pnpm exec playwright install chromium`.

- `.storybook/main.ts` holds the build setup. SVGs become React components with the same options as in Next.js (`svgr.config.js`), and `.storybook/mocks/` replaces the two modules that ask the server.
- `.storybook/preview.tsx` loads the global styles and the translations. Language and theme come from the toolbar.
- Accessibility violations fail `pnpm test:stories`. Stories with `a11y: { test: 'todo' }` have a known violation, described in a `TODO` next to it.

### Visual tests

The addon `@fpm/storybook-addon-local-visual-tests` compares each story with a saved image, its baseline. It runs on your machine only: CI does not compare images.

1. Run `pnpm storybook` and start "Visual tests" in the testing panel at the bottom left.
2. Open a changed story and compare the images in its "Visual tests" tab.
3. Accept the change if it is intended, and commit the new image from `.storybook/visual-baselines/`.

The baselines were made on macOS. Other systems render fonts differently and report changes everywhere. By default a story is captured at 320px. `parameters.chromatic` in a story adds sizes (`modes`) or turns the capture off (`disableSnapshot`).

#### Install the addon

The addon comes from a private registry on `forgejo.schoenwald.dev`, which GitHub Actions and Vercel cannot reach. It therefore has its own package in `.storybook/visual-tests/`, and `pnpm install` in the repo root skips it. Without the addon, Storybook works but has no "Visual tests" tab.

1. Connect to the private network (Tailscale) and set the environment variable `FPM_NPM_TOKEN`.

2. Add this line to `~/.npmrc`, exactly as it is. pnpm ignores tokens in the `.npmrc` of a project:

   ```ini
   //forgejo.schoenwald.dev/api/packages/fpm/npm/:_authToken=${FPM_NPM_TOKEN}
   ```

3. Install the addon and its browser:

   ```bash
   pnpm visual-tests:install
   ```

#### Update the addon

```bash
pnpm visual-tests:update
```

This installs the latest addon and the latest `playwright-core`, with its browser. Run the visual tests afterwards: a new browser can draw stories slightly differently, and the addon supports only certain Storybook versions. Then commit `package.json` and `pnpm-lock.yaml` from `.storybook/visual-tests/`, and any new baselines. Dependabot does not update this package.

## Content migration (Contentful → Payload)

The one-time migration from the previous Contentful backend is captured in
`docs/migration-status.md`. The flow is:

```bash
pnpm export:contentful     # official Contentful CLI export → contentful-export/
pnpm migrate:contentful --fresh   # import export.json into Payload (skips Algolia)
pnpm reindex:algolia       # populate the search indices
```

## Production

Deployed on Vercel + Neon. The DB connection (`POSTGRES_URL`, pooled) comes from the
Vercel/Neon integration automatically; add the app secrets (`PAYLOAD_SECRET`, `CRON_SECRET`,
`PREVIEW_SECRET`, the three `ALGOLIA_*` keys) in the Vercel project env. The Vercel build
command runs `payload migrate` (against the unpooled URL) before `next build`. See
`docs/database-setup.md` for the migration workflow.

The post-deploy smoke gate (see [Testing](#testing)) needs no secret while
preview deployments are public. If you enable Vercel Deployment Protection on
previews, add a `VERCEL_AUTOMATION_BYPASS_SECRET` repo secret (Vercel → Project
→ Deployment Protection → Protection Bypass for Automation) so the gate can
reach protected URLs. To block bad builds before they merge, add the `smoke`
job as a required status check on `main`.

### MCP access

The MCP endpoint is `https://timeline.schoen.world/api/mcp`. In Payload admin,
open **MCP** → **API Keys**, then create or edit a key and select the permissions
the client needs for Events, Persons, and Times. Configure the client to use
Streamable HTTP and send the key in the `Authorization: Bearer <key>` header.
