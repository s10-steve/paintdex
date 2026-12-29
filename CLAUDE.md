# CLAUDE.md

Guidance for AI agents (and humans) working in this repo.

## What Paintdex is

A **static** Next.js (App Router) site: a searchable database of ~4,900
miniature paints with hex colours, perceptual (CIEDE2000) colour matching, and a
paint scheme visualiser. Paint data is plain JSON in the repo and pages are
statically generated. Per-user state (visualiser schemes) lives in
`localStorage` by default. Live at [paintdex.app](https://paintdex.app) on
Vercel; every push to `main` deploys.

**Accounts (optional).** Sign-in and saved schemes are powered by **Supabase**,
called **directly from the browser** — there are still **no Next.js API routes
and no server components that read request-time data**, so the site stays
static; the backend lives entirely outside Vercel. Access is enforced by Row-
Level Security (see `supabase/schema.sql`), which is why the public
`NEXT_PUBLIC_SUPABASE_*` anon key is safe to ship (see `.env.example`). Sign-in
uses **Google Identity Services** in the browser (the `signInWithIdToken` flow),
so Google's consent screen is branded to our own domain rather than the Supabase
callback domain. If those env vars are unset the site runs exactly as before —
account features hide themselves and the visualiser falls back to `localStorage`
only.

**"Keep everything static" is a cost-driven convention, not a hard limit.**
`output: 'export'` is **not** set in `next.config.ts`, so Next.js server
features (API routes, server components, server actions) *are* available on
Vercel — we deliberately avoid them to keep the site free to host and
maintenance-free (there's no revenue model), not because the build forbids them.
A future contributor can revisit this on purpose.

**The one deliberate exception is `/scheme/[slug]`** — the public shared-scheme
viewer — which *is* server-rendered so it can emit per-scheme OpenGraph title,
description and a generated colour-bar preview image (`opengraph-image.tsx`),
giving shared links a rich preview on Reddit/Instagram/etc. It reads the scheme
anonymously through the slug-scoped `get_public_scheme` RPC with a server anon
client (`src/lib/supabase/server.ts`). This was a considered call: it's free within
Vercel's Hobby allowance and the rich preview is the whole point of the feature.
Everything else stays static/client-rendered — don't add more server routes
without the same kind of deliberate reason.

## Commands

```bash
npm ci                 # install (reproducible; use over `npm install`)
npm run dev            # dev server on :3000 (predev builds the indexes first)
npm run build          # production build (prebuild builds the indexes first)
npm run lint           # ESLint
npm run test           # Vitest (colour maths, filtering, scatter layout, URL
                       # codec, scheme io + sync, and a few components)
npm run validate:data  # validate data/paints/*.json against the Zod schema
```

CI (`.github/workflows/ci.yml`, Node 24) runs lint → validate:data → test →
build → `npm audit --audit-level=high` on every PR. Run these before pushing.

### Dependencies

Six things here have each cost a red CI run or a week of stalled PRs.

- **Never regenerate the lock file with `npm install --package-lock-only`.** It
  resolves against the current machine's platform and drops the bundled wasm
  optional dependencies of `sharp` and `@tailwindcss/oxide`, producing a tree
  `npm ci` **rejects** — `Missing: @emnapi/runtime … from lock file`, eight
  seconds in, before lint, tests or the audit run. Either regenerate properly
  (`rm package-lock.json node_modules && npm install`) or edit the file by hand
  for something as small as a version bump. There is nothing safe in between.
- **`npm audit` is not the whole picture.** It missed two *critical* Next.js
  advisories that GitHub had open, so check both:
  `gh api repos/s10-steve/paintdex/dependabot/alerts --paginate -q '.[]|select(.state=="open")'`.
- **Dependabot PRs can only go green together.** The audit gate fails the build,
  so while `main` carries N advisories every PR that fixes one of them still
  fails on the other N−1 — eight PRs sat red for weeks for exactly this reason.
  Land them as one branch, resolved cleanly, rather than merging them in turn.
- **`jsdom` is pinned exactly (no caret), deliberately.** 30.1.0 broke
  `URL.createObjectURL`: a `File` from the jsdom environment's own global, handed
  to jsdom's own `createObjectURL`, threw `Cannot read properties of undefined
  (reading '_buffer')`, failing six `use-poster` tests. 31.3.0 fails the same six
  another way ("Vitest cannot read the bytes of a jsdom Blob", a Vitest bug as of
  5.1.2), so the pin is 31.2.0 and `dependabot.yml` ignores 31.3.0. Keep it exact:
  a caret is what let a clean resolve pick up the broken release, and the
  `use-poster` suite is what to watch when Dependabot offers the next one.
- **TypeScript stays on 6.0.x until typescript-eslint supports 7.** Its peer range
  is `<6.1.0`, and on 7 `npm run lint` stops at "typescript-eslint does not support
  TS 7.0". `dependabot.yml` ignores 6.1 and up; check with
  `npm view typescript-eslint peerDependencies`, and drop the ignore once it allows 7.
- **`eslint.config.mjs` names the React version instead of letting the plugin
  detect it.** ESLint 10 removed the rule-context API that `eslint-plugin-react`'s
  version sniffer calls, so `detect` — what `eslint-config-next` leaves in place —
  dies in `resolveBasedir` before a single file is linted. Naming the version
  skips the sniffer; it's read from `package.json` so a React bump can't leave it
  stale. Drop the block once the bundled plugin supports ESLint 10, and when you
  do, check the rules still fire (lint a file with an unkeyed `.map()` and an
  unused variable) — a config change that silences the crash could as easily be
  silencing the plugin.

## Build-time index generation (important)

`npm run build:index` runs automatically via the `predev`/`prebuild` hooks. It
produces two **gitignored, generated** files the app depends on:

- `public/browse-index.json` — the browse dataset, fetched client-side by the
  `/paints` and `/visualiser` pages (kept out of the JS bundle).
- `.cache/similar-index.json` — precomputed CIEDE2000 similar-colour lists, read
  at build time when statically generating each `/paints/[id]` page.

If these are missing, `next build`/`next dev` regenerate them. Don't commit them.

## Layout

- `src/app/` — routes: `/` (home), `/paints` (browse), `/paints/[id]` (paint
  detail, SSG with `dynamicParams = false`), `/brands`, `/brands/[brand]` and
  `/brands/[brand]/[range]` (SSG the same way), `/visualiser`, `/my-schemes`
  (static shell → client scheme manager) and `/my-paints` (static shell → client
  collection manager — see "My paints" below), `/scheme/[slug]`
  (**server-rendered** public shared-scheme viewer + `opengraph-image.tsx`), plus
  `robots.ts` and `sitemap.ts`. Root `layout.tsx` holds metadata (incl.
  OpenGraph/Twitter), wraps the app in `ThemeProvider` + `AuthProvider` +
  `CollectionProvider`, and mounts the header and Vercel Analytics/Speed
  Insights.
- `src/components/` — client components (`paints-browser`, `similar-colours`
  (the shell: filters + the List/Plot toggle), `similar-list` (the ΔE-ranked
  cards; `match-card` is one of them, and the plot's detail panel), `similar-plot` (the hue/lightness plot — see "The alternatives plot"
  below), `paint-facets` (the facet sidebar both paint pages render),
  `active-filters` (the removable chips summarising what's applied, rendered once
  above the results on both pages — see "The applied-filter chips" below),
  `alert-banner` (the app's one notice format — see "Notices" below),
  `paint-search-box` + `paint-suggestions` (the combobox and its listbox, on
  browse and the homepage alike — they were two copies once, which is why one
  ARIA defect had to be fixed twice),
  `back-to-browse` (the paint page's "back" link, which carries the live filters),
  `scheme-visualiser`, `scheme-bars` (the shared bar visualisation + hover/
  tooltip, used by the editor and the read-only `scheme-view`), `site-header`,
  `mobile-nav`, `site-nav` (the header's links, and the one list both navs read),
  `controls` and `reveal` (shared class strings: the control row above a list,
  and actions that wait for hover or focus),
  `home-scheme-carousel` (the homepage's auto-rotating example schemes — renders
  the real `Bar`, not a mock), etc.), plus `auth/`
  (`auth-provider` with the `useAuth` hook + Google Identity Services init;
  `sign-in-button`; `google-button`, Google's own button, which the signed-out
  profile pages show too), `profile/` (`schemes-manager` for `/my-schemes`,
  `paints-manager` for `/my-paints`, and the shared `signed-in-gate`),
  `collection/` (`collection-provider`, the app-wide owned/wishlist state, and
  `collection-toggle`, the two add controls — see "My paints" below), and
  `scheme/` (the visualiser's presentational pieces: `element-card`, `layer-row`,
  `add-paint`, `icon-btn`, `role-tag` (the share page's; the editor's role is a
  select), the scheme bar's `scheme-picker`, `share-menu` and `more-menu` with
  their shared `menu` classes and `icons`, `scheme-starter` (what an empty
  scheme shows), `colour-wheel`, `segmented`, plus the share-image studio —
  `poster-studio` (the modal) and `poster-canvas` (the interactive preview)).
  The theme follows the system setting (no manual toggle).
- `src/hooks/` — stateful React logic shared between components or lifted out of
  one: `use-browse-index` (loads the catalogue; used by all four views that need
  it — memoized at module scope in `lib/paints/browse-index.ts`, and seeded from
  that cache **synchronously** via `peekBrowseIndex()`, because awaiting an
  already-resolved promise still costs a render and that render is a loading
  skeleton; successes only, so a failed load stays retryable). Its consumers must
  memoize derived work at module scope too, not in a `useMemo` — see
  `paints/lab-index.ts`: re-deriving Lab for 4,961 records on each mount cost ~10ms,
  more than the JSON parse the fetch cache saves, because a `useMemo` dies with the
  component and a paint-to-paint navigation remounts. Also `use-similar-candidates`
  (the alternatives panel's three derivations of "which paints count" — sidebar
  availability, the re-ranked ΔE list, and the plot's own candidate set — in one
  place with the reasons they differ), `use-scheme-editor` (the visualiser's
  seventeen immutable document updates), `use-share-actions` (publish / unpublish /
  copy link, shared by the visualiser's Share menu and
  `/my-schemes`), `use-collection-filter` (what `?mine=` comes to on either paint
  page: the *effective* facets and the id set), `use-modal-dialog` (scroll lock, focus trap, Escape, focus restore —
  used by `PosterStudio` and browse's filter drawer), `use-disclosure` (the
  header's two drop-downs and the visualiser's three — they are disclosures, not ARIA menus: they claimed
  `role="menu"` without the menu keyboard model, so what they keep now is
  outside-click, Escape-returns-focus and close-on-focus-out),
  `use-suggestions-open` (the three search boxes' open state and its *cancellable*
  close-on-blur timer — a bare `setTimeout` there outlives the component, and
  failed CI at random with every test green),
  and `use-element-width` (a `ResizeObserver` wrapper; the alternatives plot lays
  out in real pixels, so it needs a measured width), and the visualiser's state
  layers — `use-local-scheme` (`localStorage`), `use-scheme-sync` (accounts,
  reconciliation, autosave, tab-focus refetch),
  `use-scheme-preset` (loads an example scheme from `?preset=<slug>`) and
  `use-scheme-new` (`?new=1`, a blank scheme). `use-initial-search` snapshots the
  query string at mount, which is what lets those three deep links agree on
  precedence — each strips its own param, so the live URL can't be asked who else
  was there. See "Which saved scheme is this?" below. `use-poster` holds
  the share-image state — deliberately *not* in the scheme document, which has to
  stay portable. Framing, anchors and options live in its own `localStorage` key;
  the photo goes to Supabase Storage when signed in on a saved scheme and to
  `localStorage` otherwise (see "Share images" below).
- `src/lib/` — pure logic, node-testable: `color/` (hex↔Lab **and back** —
  `labToHex` plus `blendHexLab`, the parts-weighted mean the paint mixes need;
  forward and inverse share a white point and a matrix, so they stay in one file
  — CIEDE2000, LCh,
  contrast, colour families), `paints/` (load, filter, types, `ranges.ts` —
  `data/ranges.json`'s reader and `withRangeInfo`, which gives every loaded
  paint its range's format and binder — plus `scatter.ts` —
  the alternatives plot's layout maths — `filter-params.ts`, the URL vocabulary
  shared by both paint pages, `facet-availability.ts`, which owns the
  shared facet-pruning pass, `matchesFacets` — **the** facet predicate, used by
  `filterPaints`, the availability pass and the alternatives panel alike (there
  were three implementations of it) — and `facetLabel`, which cases a facet value
  for display so the visible text and the accessible name can't diverge;
  `active-filters.ts`, which turns either page's param state into the
  removable chip list, `catalogue-match.ts`, which recovers a catalogue id from
  a scheme paint, by its code or its name and maker (the visualiser's problem — see
  "My paints" below), `collection-filter.ts` (the id set "only paints I own"
  narrows to — see `mine` below), and `lab-index.ts`, a module-scope memo
  attaching Lab to the browse index), `scheme/` (bar maths, JSON import/export, types, plus `mix.ts`
  — mixed entries and `displayHex`, the one thing a renderer may read for a
  colour, see "Mixes and notes" below — and `local-store.ts`,
  the sole owner of the visualiser's `localStorage` document and its **binding**
  — see "Which saved scheme is this?" below — and `sync.ts`, the pure
  reconciliation decisions `planReload`/`planSignInScheme`). Also `supabase/` (browser client +
  hand-written row types) and `data/` (per-table CRUD, e.g. `schemes.ts`) — these
  touch the network, so keep them thin and keep the logic in the pure modules.
  `supabase/server.ts` is the anon server-read client used only by the
  `/scheme/[slug]` route; `scheme/share.ts` holds the pure share-slug helpers.
  `data/scheme-photos.ts` is the `scheme-photos` bucket — upload, owner download,
  delete, and the signed URL the share page needs.
  `scheme/poster.ts` is the pure layout maths for the share image (callout
  packing, photo framing, anchor projection, and `POSTER_FORMATS`);
  `scheme/poster-draw.ts` is its Canvas 2D renderer — see "Share images" below. `scheme/presets.ts` holds the
  curated example schemes — see "Example schemes" below.
  `scheme/wheel.ts` places a scheme on the colour wheel (see "The scheme's colour
  wheel" below).
  `scheme/shopping-list.ts` is the pure half of the visualiser's "Your
  paints" card (`components/scheme/shopping-list-card.tsx`) — see "My
  paints" below.
- `supabase/` — the database. `schema.sql` is the bootstrap for a **fresh**
  project (tables, RLS, the `scheme-photos` bucket); `migrations/` holds the
  deltas to apply to an existing one, in order, by hand — never re-paste
  `schema.sql` at a live project. **`supabase/README.md` is the runbook**: the
  two projects, how a change reaches production, and the dashboard setup that
  isn't in any file.
- `data/paints/*.json` — the paint catalogue, one file per brand. **Adding one
  means adding its `import` to `src/lib/paints/load.ts` too**: that file
  hardcodes the list while the build scripts and the validator `readdirSync` the
  directory, so a new brand would reach the browse grid but not
  `generateStaticParams`, and with `dynamicParams = false` every one of its cards
  would be a hard 404. `test/catalogue-sources.test.ts` is the drift guard.
  **A new range also needs an entry in `data/ranges.json`** (format, binder,
  line, default type) — `validate:data` fails until it has one, on purpose: a
  silent default would file it as brush-on acrylic. See "Paint categories".
  `data/sources.json` records which official chart each range was checked
  against and what's still open; update it with any data fix that came from a
  chart. The PDFs stay out of the repo (it's public and they're copyrighted).
  **Citadel is brand `Warhammer` (in `warhammer.json`) but its ids are still
  `citadel-*`, on purpose** — URLs, `paint_collection.paint_id` rows and preset
  ids all point at them; only new paints (Tone Pro) get `warhammer-*`. The old
  name lives on in what the catalogue doesn't own, so `lib/paints/brand-aliases.ts`
  maps it back for the four readers that meet it: `catalogue-match` (saved
  schemes still store `brand: "Citadel"`), `sanitiseSharedFacets` (old
  `?brand=Citadel` links), `filterPaints`' search haystack, and the paint page's
  meta description ("formerly Citadel"). **Don't migrate scheme documents to the
  new name**: changing `brand` in `importSchemeObject` would make every such
  document unequal to its `syncedCanon` and start an autosave for every
  signed-in user who has one.
- `scripts/` — `build-browse-index.ts`, `build-similar-index.ts`,
  `validate-data.ts`, `import-source.mjs`, and `categorise/` (the one-off
  migration that wrote `data/ranges.json` and the new types — kept as the
  record of every decision, and idempotent). The importer **rewrites each file
  wholesale** and knows nothing of hand-added paints or the migration's fixes,
  so diff before committing a re-import; it deduplicates within a product line
  (never across) and carries each existing id's `type`, `metallic` and primary
  range forward. A source's `idPrefix` overrides the brand slug in ids, which
  is what stops a re-import minting `warhammer-*` ids for the Citadel paints.
- `test/` — Vitest suites for the `src/lib` logic (including `scatter.test.ts`,
  which is where the alternatives plot's behaviour is pinned, and
  `filter-params.test.ts`, which pins the URL codec, guards the comma
  assumption and fails if a `PAINT_TYPES` value has no paint behind it, and
  `facet-availability.test.ts`, and `active-filters.test.ts`, which pins what does
  and doesn't count as a chip, and `browse-index.test.ts` and
  `lab-index.test.ts`, which pin the two module-scope caches — including that a
  failed load stays retryable), plus `paints-browser.test.tsx` (browse's
  URL-derived state: the grid is a function of the params, and the controls write
  the params) and `paint-filters-travel.test.tsx`
  (the two fiddly halves of the filter round trip) and
  `scheme-visualiser.test.tsx`, `scheme-preset.test.tsx` and
  `scheme-new.test.tsx`, which cover the places a bug loses user data
  (reconciliation, including every multi-device case; `?preset=` seeding; `?new=1`),
  plus `local-store.test.ts` and `schemes-manager.test.tsx` (a delete has to
  stick), and `home-scheme-carousel.test.tsx`. Also `use-poster.test.tsx` (the
  poster's storage, both modes: per-scheme scoping, the legacy-key migration, a
  `localStorage` that throws on every access — Safari with cookies blocked — and
  the Storage path, including that an upload isn't re-downloaded and a download
  isn't echoed back up), `scheme-view.test.tsx` (the share page renders no
  `<img>` when there's no photo), `site-metadata.test.ts` (robots + sitemap — `/scheme/` was disallowed
  and nothing noticed), `mix.test.ts` (the Lab blend and the mix labels) and
  `scheme-editor.test.tsx` (the first coverage of paint editing at all — mixes,
  ratios, the medium tick and notes, plus the deletions that keep a de-mixed
  entry canonically identical to a plain paint),
  `collection-io.test.ts`, `paint-collection-provider.test.tsx` (the optimistic
  write's rollback, and that a token refresh doesn't refetch),
  `paints-manager.test.tsx` (moving between lists, and that a stale id and a
  discontinued paint both still show), `catalogue-match.test.ts` (the
  code- and name-to-id lookup, and the three ways it must answer `null`) and
  `layer-row-collection.test.tsx` (the visualiser's toggle, split out because
  it needs the provider mocked where `scheme-editor.test.tsx` needs no auth at
  all) — see "My paints" below,
  `catalogue-sources.test.ts` (the `load.ts` drift guard),
  `check-release.test.ts` (the changelog check's version rule — see "The
  changelog and releasing")
  `shopping-list.test.ts` and `shopping-list-card.test.tsx`,
  `paints-browser-collection.test.tsx` and `similar-colours-collection.test.tsx`
  (the `mine` filter on each page: off/loading/ready/failed, and that a
  signed-out visit never heals it out of the URL), `collection-filter.test.ts`,
  `header-disclosure.test.tsx`, `add-paint.test.tsx` (the visualiser's search
  is a combobox with the `paint-suggestions` invariants),
  `suggestions-open.test.tsx` (the blur timer, through all three search boxes) and
  `poster-studio.test.tsx` (the shape radios' roving tab stop),
  and `migrations.test.ts` (the migration-bookkeeping drift guard, plus the
  "no RLS-protected table inline in a storage policy" guard — see "Deploying"
  and "Share images"), `share-menu.test.tsx`,
  `drag-reorder.test.tsx`, and
  `wheel.test.ts` with `colour-wheel.test.tsx` (placement, the average, and that
  the legend shows what the disc shows).
  The environment is `node` by default;
  component tests opt into jsdom with a per-file `@vitest-environment jsdom`
  docblock, so the pure suites stay fast.
  - **`test/setup.ts` borrows a real `localStorage` from a throwaway iframe**,
    because Node ships an experimental `globalThis.localStorage` from 25 onwards
    that shadows jsdom's and that Vitest's environment then refuses to overwrite.
    Six suites — the visualiser's document, the poster, the deep links — depend
    on it. Read its docblock before touching it; the short version is that the
    guard must test for a **working** `Storage`, not a missing one. Node 26
    evaluates the property to `undefined`, but Node 25 hands back a truthy object
    with no methods, so a `!globalThis.localStorage` guard skips the donor and 93
    tests die on `localStorage.clear is not a function`. CI (Node 24) has no such
    global and never sees any of this, which is exactly how it went unnoticed.
- `src/types/gis.d.ts` — minimal typings for the Google Identity Services lib.
- `.env.example` — the three `NEXT_PUBLIC_*` vars accounts need (Supabase URL +
  anon key, Google client id).
- Import alias: `@/*` → `src/*`.

## Conventions & gotchas

- **URL is the source of truth** for filters/search (shareable views) — on
  `/paints` *and* for the alternatives panel on `/paints/[id]`. On these
  statically-generated pages, update the URL with `window.history.replaceState`,
  **not** `router.replace` — `router.replace` is a no-op when the page was
  hard-loaded with query params (e.g. arriving from the homepage search), which
  silently freezes the results. See `src/components/paints-browser.tsx`.
  - `src/lib/paints/filter-params.ts` owns the **whole** vocabulary for both pages
    — `brand`, `range`, `type`, `format`, `binder`, `metal`, `disc`, `mine`,
    `family`, `q`, `sort`, `match`, `view` — plus `TRAVEL_PARAMS`, the
    allow-list an internal link may copy, and `LEGACY_TYPES`, which reads the
    old `type` vocabulary (see "Paint categories").
  - **Filters travel between the two pages, in both directions**, and the rule for
    what goes where generalises the one already stated for the plot's `axisChoice`
    below: **a param that says *which paints you want* is shared and travels; a
    param that says *how to present this page* stays local.**
    - `brand`/`range`/`type`/`format`/`binder`/`metal`/`disc`/`mine` are `SharedFacets`: applied by both
      pages, and rendered by one component (`paint-facets.tsx`) so the sidebars
      can't drift apart again — they previously disagreed on the heading, on the
      wording of the metallic option, and on which groups existed.
    - `sort` (browse) and `view` (paint page) are presentation and stay put.
    - `q` and `family` (browse-only) and `match` (panel-only) are filters with a
      control on one page: **carried in the URL, never applied by the other.**
  - **`mine` ("only paints I own") is the one per-user param**, and the first
    time a shared URL has carried a value whose meaning depends on who opens it:
    a shared `?mine=owned` link shows the *opener's* paints, which is coherent
    and is what the chip says. It is a URL param rather than local state
    (the `/my-paints` precedent) because it has to survive the flow it exists
    for — paint → paint → Back — and the panel remounts on every navigation.
    - **Applied only through `effectiveFacets(state, phase !== "off")`.** With
      the collection off it is carried but not applied: no filter, no chip, no
      count, and the precomputed first render is kept. It is **not healed away**
      — auth can change within a session, and signing in from the header should
      put it into effect, not have lost it. So this carried-but-not-applied
      case depends on the session, where `q`/`family` depend on the page.
    - **Reads use the effective state; writes use the raw one.** Chips,
      `Filters N`, Clear all, availability and the predicate all read
      `applied`; `commit`, the heal effect and `similarLinkQuery` read
      `filters`. Mixing them either strips `mine` from a signed-out URL or
      applies a filter nobody can see.
    - **Applied vs. shown are different gates.** Applied when `phase !== "off"`
      (so `loading` counts, and a signed-in arrival never flashes every paint);
      the control is rendered only when `enabled`. While `loading` the page shows
      its skeleton, never "No paints found"; on `failed` it says so with a
      retry.
    - **It takes `disc` out of effect**: your own discontinued paints are shown
      regardless (a collection is a record of what you have), the checkbox is
      hidden, and `disc` comes back when `mine` is cleared. That's also why
      `matchesFacets` lifts the discontinued exclusion for members of
      `inCollection`.
    - `hasSharedFacet` counts it, which is what forces the panel's client
      re-rank — the precomputed sixteen can't know whose paints are whose.
    - `matchesFacets` never learns what a collection is: it takes
      `inCollection`, a set from `paints/collection-filter.ts`, memoized on the
      provider map's identity (the `lab-index.ts` rule).
    - Both pages' `Filters N` badge and Clear-all gate are now
      `chips.length`, so the three can't disagree by construction.
  - **`family` is carried but not applied on `/paints/[id]`, deliberately.** Matches
    all cluster around the reference colour, so applying it would be a no-op most of
    the time and would silently empty the list at a family boundary, with no
    checkbox to explain it. Keeping it out of `SimilarParamState` also means an
    arrival from a family-filtered browse still counts as
    `isDefaultSimilarParams`, so the panel skips its restore and keeps the
    fetch-free precomputed first render.
  - **The two pages read the URL differently on purpose.** Browse uses
    `useSearchParams()` inside the `<Suspense>` in `src/app/paints/page.tsx`: it
    never remounts, so a mount-effect read would leave Back/Forward changing the
    URL with nothing re-reading it — and it has already paid the prerender cost.
    The panel reads `window.location` in a mount effect and must keep doing so (see
    "The alternatives plot"). Both write with `history.replaceState`. **The shared
    module is the codec, not the transport.**
  - **"Clear all" clears the controls in front of you** and preserves everything
    else — so browse no longer wipes `sort` (it never counted it as a filter), and
    the panel never destroys an inbound `q`/`family` the user has no way to restore.
  - **`?disc=1` on a paint page forces the client re-rank**, because the precomputed
    `.cache/similar-index.json` is itself built discontinued-free and can't be
    un-filtered client-side. That's why `hasSharedFacet` counts
    `includeDiscontinued` — but only when `true`, or every paint page would lose its
    instant first render.
  - Two sidebar copies can be in the DOM at once (the desktop one is `hidden
    md:block`, not unmounted), so anything with an `id` or a radio-group `name`
    needs to differ per copy. That's browse only, whose phone drawer mounts a
    second one; the panel and `/my-paints` have one copy that their Filters
    button shows in place. `PaintFacets` has no radios any more: its two
    either/or choices are `Segmented` buttons.
  - Comma-joining is only safe because no brand or range name contains a comma —
    `test/filter-params.test.ts` has a drift guard that fails if one ever does.
  - Closed vocabularies are validated on read (`type` against `PAINT_TYPES`,
    `format`/`binder` against `PAINT_FORMATS`/`PAINT_BINDERS`, `match` against
    `MATCH_VALUES`, `metal` against `1`/`0`) and unknown values
    dropped. `match` especially: it used to be `Number()`d straight from state,
    and `?match=abc` would have produced `distance < NaN` — an empty list with no
    error. Brands and ranges can't be validated in the pure module (it must not
    import the catalogue), so the component runs `sanitiseSharedFacets` against
    its facet props and heals the URL, otherwise a brand that has left the
    catalogue is an invisible active filter with no checkbox to untick.
- Keep everything **static** — no server components that read request-time data,
  no API routes — **except the one deliberate `/scheme/[slug]` server route**
  (rich share previews; see "What Paintdex is" above). `getAllPaints()` and
  friends run at build time. This is a cost-driven convention, not a technical
  constraint (`output: 'export'` is not set); see "What Paintdex is" above before
  relaxing it further. Account features follow it: Supabase is called from the
  browser (and, for that one server route, from an anon server client that can
  only read public rows).
- Colour and scheme logic in `src/lib` is pure (no React/DOM) so it stays
  unit-testable; add tests in `test/` when changing it.
- **RLS is the security boundary, not the query.** Permissive SELECT policies are
  OR-combined, so a second one widens access rather than narrowing it.
  `listSchemes(userId)` filters on `user_id` for that reason; don't drop it on
  the grounds that RLS "already scopes it". Anything reconciling against that
  list (see the binding, below) would otherwise treat a stranger's row as one of
  the user's own.
- **Published schemes are *unlisted*, not public.** `schemes` has exactly one
  SELECT policy — "select own". There used to be a second, `using (is_public =
  true)`, so the share viewer could read anonymously; because permissive policies
  OR together, that did not mean "readable via its link", it meant **readable by
  anyone who asks** — `select('*')` with the shipped anon key returned every
  published scheme in the database, title, full `data` and `user_id`, no slug
  required. The 40-bit token in `share.ts` is pointless if enumeration isn't
  needed. The only anonymous read is now `public.get_public_scheme(p_slug)`, a
  `security definer` function whose body *is* the security boundary: an equality
  match on `share_slug` plus `is_public`, no pattern match, no ordering, no
  offset, and `user_id` left out of the result. Keep it that narrow.
- **`supabase/schema.sql` is not applied automatically**, and on an existing
  project you do **not** paste the whole file. Write a delta in
  `supabase/migrations/` and run that. The SQL editor wraps a pasted script in
  one transaction, so an unrelated statement failing rolls your change back with
  it, silently — v0.12.0 shipped that way, leaving every share link on
  production broken *and* the policy it was removing still in place. Schema
  changes the code depends on must also run **before** the deploy that needs
  them.
- The canonical site URL (`https://paintdex.app`) is hardcoded in
  `layout.tsx` (`metadataBase`), `robots.ts`, and `sitemap.ts` — update all
  three together if it ever changes.
- Paint hex values are best-effort; treat data edits as data, and run
  `npm run validate:data`.
- The visualiser has **three** deep links, all read from `window.location` in an
  effect (never `useSearchParams`, so the page stays static and needs no Suspense
  boundary), and all strip their param with `history.replaceState` once handled:
  `?scheme=<uuid>` selects one of the signed-in user's saved rows
  (`use-scheme-sync`), `?new=1` starts a blank one (`use-scheme-new`), and
  `?preset=<slug>` loads a curated example (`use-scheme-preset`). See "Example
  schemes" below for why the last one is the most dangerous.
  - **Precedence is `?scheme=` > `?new=1` > `?preset=`**, and each hook checks it
    against `useInitialSearch()` — the query string as it arrived — not the live
    URL. Higher-precedence hooks run first and delete their own param, so by the
    time the next one looks, the evidence is gone: `?new=1&preset=x` loaded the
    preset and `?new=1&scheme=y` created a stray blank row.
  - `+ New scheme` on `/my-schemes` **must** carry `?new=1`. A bare link to
    `/visualiser` opens whatever the editor last held — nothing in the load path
    asks for a blank document — so the button reopened your last scheme.

## Which saved scheme is this? (the binding, and who may overwrite what)

**Every overwrite bug this feature has had was the same bug**: a writer that
hadn't seen the latest copy of a scheme, and nothing between it and the row to
say so. A scheme renamed or deleted on another device and re-created; two tabs
ping-ponging one row; unflushed edits from a reopened tab pushed over another
device's save; and v0.17.1's, where a second tab re-pointed the first at *its*
scheme and the first tab's autosave wrote "Raptors" over a published "Death
Guard 30k" — share link and all. Each was patched where it surfaced, and the
next turned up somewhere else. v0.18.0 replaced the patches with three rules.
**Don't fix a sync bug without asking which of them it broke.**

1. **Every content save names the version it was edited from, and the server
   refuses it if that isn't current.** `schemes.version` is bumped by the
   `schemes_version` trigger on any change to `data` or `title` — server-owned,
   so a client can't set it, and not on publish/photo writes, which aren't
   content. `updateScheme` sends `where id = $1 and version = $2`. This is the
   rule that holds for writers this repo never sees: another tab, another
   device, a tab left open across a deploy. A refused save is ambiguous
   (moved on, deleted, or a lapsed session where RLS hides every row), so the
   autosave asks `hasLiveSession()` first, and only then reads `fetchScheme()`
   — `null` is "deleted elsewhere", a row is something to merge with.
2. **A tab's binding is its own.** The stored document (`paintdex-scheme-v1`,
   owned by `scheme/local-store.ts`) is `{ scheme, blend, binding }`, and the
   binding is `{ id, userId, syncedCanon, version }`: which row, and the copy
   and version both sides last agreed on. Every tab writes that one key, so it
   is a **snapshot for the next page load, never shared state**: read once at
   mount, written whole by `useLocalScheme` (scheme and binding in one write, so
   a reload can't pair one tab's scheme with another's binding), and otherwise
   held in the tab's memory (`bindingRef`). Another tab's write is a *hint* —
   the `storage` listener refetches from the server when it names our row at a
   newer version — never an answer.
3. **Reconciliation is a three-way merge, and only a real clash asks.**
   `planReload` in `scheme/sync.ts` (pure, unit-tested) compares the editor and
   the server's row against the base, part by part — `title` and `elements`.
   One side moved: take it (`load-row` / `keep-local`). Both moved different
   parts: combine (`merged` — a rename on `/my-schemes` plus element edits
   here keeps both). Both moved the same part differently: `conflict`, and
   **nothing is written** until the user picks Keep mine / Use the other / Keep
   both from the banner. The edits stay in the editor and its snapshot, so a
   reload asks again rather than losing them; switching schemes while in
   conflict asks first. Merging is deliberately not per element: two copies
   have no stable element ids, and a wrong guess writes a blend nobody made.
   The same function runs on load, on refetch, and after a refused save.

Things that hold those together, each of which has been a bug:

- **One save in flight per tab.** Two out at once would both name the same
  base version, and the second would be refused by the first: a conflict with
  yourself. A save that comes due while one is out waits (`resaveRef`) and runs
  when it lands. Refusals are capped (`MAX_REFUSALS`) rather than retried
  forever.
- **A successful save moves the base only if the binding is still the one it
  was based on.** If the user reopened the row from the picker meanwhile, the
  editor's content didn't descend from that save.
  Compare the binding by *identity*: the reopened one carries the same id and
  version.
- **An unanswered save is remembered** (`binding.sentCanon`). A dropped response
  looks like a dropped request, so the next save fetches first, and `planReload`
  treats a row holding exactly that content as the base, not a rival's edit.
- **Edits outlive a switch.** `stashEdits` keeps what the server hasn't
  confirmed in `draftsRef` and saves it in the background; what can't be saved
  is announced, and comes back when the scheme is reopened. In memory only.
- **The picker's cached row is updated with the saved `data` and `version`,
  not just the title.** It used to keep the data from the first list, so
  switching away and back opened the pre-save copy.
- **A row known to be gone clears the document, not just the binding.**
  Clearing the binding alone leaves the content for the unbound path to adopt —
  the resurrection bug, one step further along. The user is told, and the most
  recent survivor is opened; nothing is ever re-created. `/my-schemes`
  deliberately does **not** blank the local document when a rename reports zero
  rows — same session ambiguity, and dropping a card is reversible where
  blanking a document isn't.
- **The binding is dropped on sign-out, but only once `authLoading` is false.**
  `user` is null during every cold load too, and clearing there would take every
  signed-in visitor back to guessing from content. The document itself stays, so
  signed-out editing is unchanged; the accepted trade-off is that sign out → edit
  → sign back in adopts a new row rather than clobbering the old one.
- **Identity is never inferred from content once there's a binding.**
  `planSignInScheme`'s content match is only for an unbound document (signed-out
  work), and its answer there is always a *new* row.
- The autosave waits for `ready`, and for any conflict to be resolved.

**The backstop: `scheme_revisions`.** The rules above stop the overwrites we
can describe. For the ones we can't, the `schemes_keep_revision` trigger keeps
the copy a content change replaced — on every title change (one scheme written
over another nearly always changes it) and otherwise at most once per ten
minutes, newest 20 per scheme. No client can read it (RLS on, no policies);
restoring is a SQL-editor job, and the query is in migration `0006`'s Verify
block. A restore UI would add a "select own" policy.

`test/scheme-visualiser.test.tsx`'s "across tabs and devices" block drives each
case end to end, and each of its safeguards has been checked by breaking it and
watching that test fail. `test/scheme.test.ts` pins the merge table.

## Mixes and notes

A layer entry can hold more than one paint — "1:1 Agrax Earthshade + Lahmian
Medium" is one wash, not two stacked ones — and can carry a short free-text
instruction ("airbrush over the upper 75%").

- **`paint.hex` means the primary paint's own colour. `displayHex()` from
  `scheme/mix.ts` is the one thing a renderer may read.** Nineteen call sites go
  through it — `rampGradient`, the poster's gradient stops and overlay fills,
  the bar tooltip, both card swatch strips, the share-page recipe and the Satori
  OG route. `paint.hex` survives only in serialisation, `presets.ts` and the
  browse-index paths. `displayHex` short-circuits to `p.hex` when there is no
  mix, so every pre-existing scheme renders bit-identically and no slower.
- **`parts` and `medium` are never written without a non-empty `mix`**, and
  removing the last component drops all three (`removeMixComponent`), as
  clearing a note drops `note`. A lone paint's "share" is meaningless, but the
  real reason is canonical form: a de-mixed entry has to serialise back to
  exactly the bytes a plain paint does, or its document is permanently unequal
  to its stored `syncedCanon` and every load looks like unflushed edits. Same
  instinct as `photo_path` being a column rather than a `data` field.
- **`parts` rejects zero where the old `weight` clamped it.** Shares are
  normalised by their total, so an all-zero mix divides by zero and every Lab
  channel comes out `NaN` — the `addColorStop`-throws / Satori-500 chain the
  removed `weight()` docblock used to narrate. `test/scheme.test.ts` pins a
  **frozen canonical-JSON literal** for a mix-free scheme, because one
  unconditional key in `toExportShape` would dirty every saved document at once
  and start a 1s-debounce autosave for every signed-in user.
- **The "thins" flag is manual, and has to be.** A medium counts in the ratio
  but is left out of the blend, which is the only reason 1:1 Agrax + Lahmian
  stays brown — Lahmian Medium is `#F9F9F9`, so blending it as a pigment gives
  pale beige. The catalogue now has a `medium` type, but it still can't decide
  this: a custom colour has no type, a scheme paint carries no catalogue id
  (`catalogue-match` is a name lookup that can miss), and whether a component
  *thins* is about how it's used in this mix. "Medium" in a name is usually a
  real colour ("Medium Sea Grey"), so no name rule either. An all-medium mix
  blends everything rather than returning grey.
- **The blend is additive, not subtractive** — blue and yellow average to grey,
  not green. Lab is the honest cheap approximation and reuses the transforms
  already in `color/`; Kubelka–Munk is the real answer and is far more work. A
  known limitation, not a bug.
- **The `displayHex` memo is module-scope and bounded** (512, clear on
  overflow), for the `lab-index.ts` reason above plus the OG route running on a
  warm lambda. Keyed on the colours and shares, not `paint.id`, so a re-imported
  scheme with fresh ids still hits.
- **Notes are deliberately absent from the poster and the OG image.** A note
  wraps, so its height is not a constant, and `calloutHeight` is documented
  "no text metrics" precisely so the packer and the renderer cannot disagree. A
  third line takes a four-paint callout from 276px to ~332px; two of those want
  692px of a band that is 1134 on 4:5 but only 864 on 1:1, and the degradation
  ladder's answer is to **drop whole elements** with `no-space`. Trading an
  element off the poster for an application note is the wrong trade. Mixes do
  reach the poster, as `mixTitle` and `mixBrandLabel` through the existing
  `ellipsize` — one line either way, so the height budget is untouched. If
  notes are ever wanted there, the shape is the one `showBrands` already uses: a
  flag on `PosterOptions` folded into `paintRowHeight`.
- **`brandLabel`/`paintMeta` in `types.ts` stay primary-only.** Making them
  mix-aware there needs `types.ts` to import `mix.ts`, which imports `types.ts`
  — and that cycle drags `@/lib/color` into `bars.ts`, `io.ts` and `presets.ts`,
  the last of which is under a standing "must not import" rule.
- `/my-schemes`' thumbnails **are** mix-aware: `scheme/thumbnail.ts` draws from
  the parsed document (`importSchemeObject` per row, memoized on the row's
  data), through the same `barModel`/`rampGradient` as every bar. It shows the
  first five painted elements and gives three-quarters of the width to the first
  three, which are what people know a scheme by; every element made a barcode.
- `MixComponent` has no id, so the list keys on the array index. Fine while it
  is append/remove only; if reordering is ever offered, give them ids **and**
  strip them in `toExportShape`, the way `SchemePaint.id` is stripped.

## The scheme's colour wheel

`scheme/wheel.ts` is the placement and `components/scheme/colour-wheel.tsx` the
card under the visualiser's bars.

- **Two views, on purpose.** By element reads best; by paint is the only one
  that shows a small contrasting colour, because an average swallows it. The
  choice is `wheel` in the local document beside `blend`: a view preference,
  never in `toExportShape`.
- **The legend shows only what the disc shows**, before the name: merged dots by
  element, the breakdown by paint. Both views use the same row height, and the
  switch is pinned to the corner, so toggling moves nothing.
- **An element's average is weighted by `barModel`'s shares**, so it's the
  average of its bar, and washes and glazes are left out as they are there.
- **Chroma is square-rooted.** Linear, most miniature schemes are a knot in the
  middle. It's an ordering, not a scale, so don't put numbers on it.
- **The disc is `aria-hidden`; the legend's buttons are the accessible route.**
  Focusing one does what pointing at a dot does.

## Example schemes (the homepage carousel)

`src/lib/scheme/presets.ts` holds a handful of curated schemes, shown by
`home-scheme-carousel` on the homepage and loadable into the visualiser via
`/visualiser?preset=<slug>`.

- **Presets store catalogue ids and a hand-picked `SchemeRole`, never hexes.** The
  role has to be by hand — the catalogue's `range`/`type` vocabulary is a
  different thing entirely ("Shade" is a product line; `wash` is how a paint reads
  in a bar). Hexes come from a `PaintLookup` passed in by the caller, so a hex
  correction in `data/paints/` reaches the homepage for free.
- `presets.ts` **must not import `@/lib/paints/load`** — that's the whole reason
  the lookup is a parameter. `page.tsx` passes `getPaintById` at build time and
  hands plain resolved props to the client; the visualiser passes a map over the
  browse index it already fetched. Import the loader from a client component and
  the ~4,900-paint catalogue lands in the browser bundle.
- Element/paint ids are derived from `slug` + position, **not `uid()`** — that's a
  session counter, so server and client would disagree and React keys would
  collide between slides.
- `test/presets.test.ts` is a **drift guard**: it fails if any preset id has left
  the catalogue. That's what makes storing ids instead of hexes safe. It
  deliberately does *not* assert the `fallback` hexes match the catalogue, or
  every legitimate data correction would go red.
- **`?preset=` can destroy work, so it's gated.** `use-scheme-preset` waits for
  `mounted` (past the `localStorage` restore) **and** `ready` from
  `use-scheme-sync` (past sign-in reconciliation) before it touches the scheme.
  Then it branches on sign-in state, and the branch is the point:
  - **Signed in** → `adoptScheme`, which saves the example as a **new** row. The
    scheme they were on stays saved and selectable, so nothing is lost and
    **there is no confirm prompt** — one would be asking permission for something
    that isn't happening. (It also stops the account autosave writing the example
    over the active row.)
  - **Signed out** → `localStorage` is the only copy, so loading an example really
    does destroy the editor's contents. `window.confirm` first, whenever
    `schemeHasContent`.

  Remove any one of those and `test/scheme-preset.test.tsx` goes red. Two of its
  cases are deliberately awkward to keep honest: the `ready` gate is covered by a
  test that holds `listSchemes` open to force the losing ordering, and the
  signed-in path asserts `confirm` is *never* called.
- The share-image section on the homepage uses `public/sample-poster.jpg`, a real
  export from the studio (not a re-render), so it can't drift from what the
  feature actually produces. **It is paired with the `death-guard-30k` preset** —
  the scheme that painted the model in that photo — and its caption and CTA both
  say so. There is a separate, unrelated `death-guard` (40K) preset, so if you
  repoint that CTA, check you aren't captioning the photo with a recipe that
  didn't paint it. **Known drift, worth fixing when someone next has the source
  photo to hand:** it was exported while presets could still carry per-paint
  weight overrides, so its ramps are slightly finer than what the studio
  produces now that role alone sizes a band.
- **Presets no longer carry bar-share overrides**, and neither does anything
  else — there was a per-paint `weight` on `SchemePaint` with a slider behind
  it, and it said what the role already said (base thick, highlight thin) at the
  cost of a line in every editor row. `weightOf` is now just `roleOf(p).weight`.
  Don't reintroduce it: the importer deliberately drops a legacy `weight`
  instead of carrying the key through, so the round trip stays clean, and role
  being the only input is what removed the whole non-finite-number hazard that
  `io.ts` used to guard against.
- `Bar`'s `min-w-[56px]` floor is sized so a one-word element name fits on one
  line ("Tentacles" needs 54px). Lower it and long names split mid-word, because
  `break-words` is the only thing stopping them overflowing into the next bar and
  `hyphens: auto` can't help — hyphenation doesn't apply to an emergency break.

## Paint categories (type, format, binder, line)

A paint's `type` says **what it does**, comparably across brands: `opaque`,
`contrast`, `wash`, `glaze`, `ink`, `primer`, `varnish`, `medium`,
`technical`. Nothing else lives there. The old vocabulary mixed four things —
Citadel's product lines (`base`/`layer`/`dry`/`tone`), delivery
(`air`/`spray`), binder (`enamel`/`oil`) and the metallic finish — because the
importer used Citadel's words, and so filed 60% of the catalogue as `other`.

- **Format and binder are properties of the range**, in `data/ranges.json`,
  resolved onto every paint by `withRangeInfo` (`lib/paints/ranges.ts`) in
  `load.ts` and the browse-index build. A range holds what's true of every
  bottle in it, so 235 Model Air records don't each say "airbrush". The four
  paints that break their range's rule (Scale 75 Soil Works' oil washes) are
  listed under `exceptions` there, not on the paint record.
- **`line` is what a bottle *is*; `range` is a heading it's listed under.** AK
  prints one Real Colors bottle under both "Air" and "WWII", and that is the
  only thing a paint's `ranges[]` may mean. **Ask "is it in this range?" through
  `rangesOf()` (`paints/types.ts`), never `p.range`**, which is only the heading
  to show: the filter read it alone and hid 89 of Real Colors - Air's 137.
  `validate:data` rejects a record whose ranges span two lines. The importer used to merge any two rows with the
  same name and hex, which made Game Color and Game Air one paint — so "I own
  the pot" and "I own the airbrush version" were indistinguishable in *My
  paints*, and codes landed on whichever record the importer met first. 90
  such records were split; the id stayed with the range its page showed,
  because that's what someone who saved it was reading.
- **Vallejo's "Game Air" heading is two products.** The source files the
  original formula (72.7xx) and the 2024 reformulation (76.xxx, colours
  identical to Game Color) under one name; the old one is `Game Air (old
  formula)`, discontinued.
- **`metallic` is the only metallic marker** — it stopped being a type. Scale
  75's Metal N Alchemy is the reason it's per paint: its "Alchemy" colours
  aren't metallic.
- **Old `?type=` links still filter** through `LEGACY_TYPES` in
  `filter-params.ts`, read-side only, so the heal both pages already do writes
  the new form. The product-line values map to ranges and keep their result sets
  exactly (`test/filter-params.test.ts` pins `layer` → 93 and `base` → 143 —
  `base` also needs `type: opaque`, because the old Foundation range holds inks).
  Don't add a legacy key that equals a current type; the test forbids it.
- `ranges.json` also carries each range's `slug` (its page's URL, see "Brand and
  range pages"),
  a `defaultType` (the importer's for new paints) and range-level
  `discontinued`, which `validate:data` requires every paint in it to match.
- **Name rules only ever propose a type.** "Medium Blue", "Basic Skin Tone",
  "Bronze Green" and "Blood Red" are all ordinary opaque colours. The migration
  (`scripts/categorise/`) records the research behind each range's call and each
  per-paint override; read it before re-litigating one.

## Brand and range pages

`lib/paints/brand-pages.ts` (build-time only, it reads the catalogue) is what
the `/brands` routes, the sitemap and the homepage's brand links share.

- **The URLs are permanent.** A range's is its `slug` in `data/ranges.json`, a
  brand's comes from its name. They're indexed, so changing either needs a
  redirect in `next.config.ts`. Don't re-derive slugs from range names: some were
  set by hand because the source's name has a typo or repeats the brand.
- **Each page is its own canonical**, unlike `/paints?brand=…&range=…`, which
  canonicalises to `/paints`. That's the reason these pages exist.
- **Use `pageMetadata()` for a public page's metadata.** Next.js replaces the
  layout's `openGraph` and `twitter` whole, so setting a title alone loses the
  preview image and leaves the homepage's Twitter title.
- Cards here pass `prefetch={false}`: there are up to 235 on a page.

## The alternatives plot

The paint detail page's second view of its matches: the same candidates as the
ΔE list, placed by hue shift (across) and lightness (up), with the paint you're
on at the origin. `src/lib/paints/scatter.ts` is the pure layout maths;
`src/components/similar-plot.tsx` renders it. The list is still the default.

- **x is relative to the reference paint, y is relative lightness.** Both are
  signed differences, so the reference sits on the zero lines and switching axes
  never moves it. An absolute 0–360 hue axis was rejected: a paint's ΔE<10
  neighbourhood spans ±10–35°, which would compress into a ~5% sliver.
- **Only the hue domain is symmetric.** Hue can shift either way with no bound.
  Lightness and chroma both have hard limits, and forcing symmetry on them wasted
  half the plot on the paints that need it most — nothing is *less* saturated than
  Abaddon Black (C\* = 0) and nothing is darker, so a symmetric domain handed the
  entire left and bottom halves to values that cannot exist.
- **Near-neutral targets get a saturation axis, not a hue axis.** Below
  `NEUTRAL_CHROMA` (10) a Lab hue angle is noise, not merely small — Administratum
  Grey's near matches span −180…+161° of "hue shift". That's about a quarter of
  the catalogue, including heavily-visited pages, so `pickScatterAxis` is v1
  scope, not a refinement. Both axes stay offered; the label says "Saturation"
  because "chroma" isn't a word miniature painters use. Individual near-neutral
  candidates in hue mode are flagged `hueUncertain` and drawn with a dashed ring —
  never hidden, and never damped toward 0, which would be a different lie.
- **The plot recomputes its candidates; it does not use the precomputed index.**
  `.cache/similar-index.json` holds 16 per paint, which spans about ±5° of hue —
  a vertical smear, not a scatter. Don't "fix" that by raising its `LIMIT`: the
  client never reads that file (the page inlines those records into the RSC
  payload), so 120 would add ~18KB to each of 4,961 static pages to serve a
  non-default view. The list's own data path is deliberately left untouched, both
  because its instant fetch-free first render is a real feature and because the
  cached distances are rounded to 3dp, so a client recompute reorders ties and
  visibly reshuffles the default view.
- **Two caps, and both are reported.** `MAX_POINTS` (120) is the compute ceiling;
  `capForArea` is the readability one and is what binds on a phone, where 120
  touch-sized marks tile the plot into a solid block. Whatever is dropped shows up
  in `layout.omittedCount` and in the caption, like the poster's `layout.omitted`.
  **Don't cap the candidate list before handing it to `layoutScatter`** — doing so
  made `omittedCount` count only what that earlier call dropped, so a phone claimed
  "60 of 120" for a paint with ~350 matches. `findSimilar` sorts everything
  regardless of its `limit`, so passing the whole list costs no extra sort.
- **Overlap is bounded, not eliminated.** `MAX_DISPLACEMENT_R` caps how far a mark
  may sit from the truth, and it deliberately outranks clickability: inside 3
  radii only ~7 marks fit a diameter apart, so dense piles stay partly stacked and
  `layout.overlapping` says how many. Vallejo White is the case that forces this —
  203 near matches share only 113 distinct hexes, so ~90 marks start life exactly
  coincident, which is also why there's a deterministic golden-angle pre-spread
  (a zero-length separation vector has no gradient to follow). There is no spring
  pulling marks home: it silently balanced the separation force, so piles settled
  overlapped while still reporting `converged: true`.
- Marks may cross x = 0 under relaxation. Clamping the sign would fight the packer
  exactly where it's needed; the bounded displacement plus a tether line on
  `displaced` marks is the honest signal instead.
- `layout.inset` is published for the renderer to read back, for the same reason
  as `PosterLayout.rowHeight` — a renderer that insets by its own number puts
  every gridline slightly off its own marks, and nothing looks broken enough to
  notice.
- **Marks are 24px (`markR` 12) at every width**, so WCAG 2.5.8 is met on pointer
  as well as touch without leaning on its "equivalent control" exception (which the
  List view would otherwise supply). The packer's `minSep` of `2r + 1` is the
  spacing it *aims* for — best-effort, not a guarantee: `relax` can exit at
  `MAX_ITERATIONS`, and `MAX_DISPLACEMENT_R` deliberately leaves dense piles
  overlapped (see the bullet below). What is guaranteed is that the remainder is
  counted and reported in `layout.overlapping`. It costs nothing: `capForArea` still allows
  ~140–170 marks at real desktop widths, above `MAX_POINTS`. And `sizeFor` must
  never floor the width above what it measured — the plot is `overflow-visible`, so
  a floor would push the page into sideways scrolling with nothing to clip it back.
- **The renderer reads the data, not the domain, for anything it says in words.**
  `fitAroundZero` pads *both* ends to the floor when candidates are tightly
  clustered, so a padded bound can describe a range containing no candidates at
  all: three slightly-more-saturated paints give `x.min = -2.5` with nothing muted
  anywhere. Hence `ends` in `similar-plot`, which asks the points whether any is
  darker, lighter, more muted or more saturated before naming that end.
- **SVG for the chrome, HTML anchors for the marks.** An `<a>` inside `<svg>` is
  an `SVGAElement`, which gives up real focus rings, `border-radius` and Tailwind
  classes for nothing. `prefetch={false}` on those links is load-bearing: App
  Router prefetches static routes on viewport intersection, so leaving it on fires
  ~120 RSC requests the moment the plot scrolls into view.
- **DOM order is the ΔE ranking**, so reading order, link order and keyboard order
  all match the list. Closest-on-top is done with `z-index`; reversing the DOM to
  paint it would read the ranking out backwards to a screen reader. Marks are a
  roving-tabindex group (one tab stop, arrows walk the ranking) and each carries
  its position in its `aria-label`, so the axes aren't a visual-only channel —
  this is deliberately *not* the poster's pointer-only anchor problem repeated.
- **The filters live in the URL and ride the links.** `?view=plot` and every
  filter param are read from `window.location` in one mount effect (never
  `useSearchParams` — this page has no Suspense boundary) and written through one
  writer with `history.replaceState`, never `router.replace`. List rows and plot
  marks append the current filter query to their `/paints/<id>` hrefs, which is
  what makes a filter survive clicking swatch → swatch → swatch — and they carry
  the browse-only params too, so a later "Back to all paints" restores them. `replaceState`
  rather than `pushState`, because the `<Link>` navigation already creates the
  history entry — so Back lands on the previous paint *with its filters* — and
  ticking four facets shouldn't cost four Back presses.
- Two consequences worth knowing. The page is prerendered with default state, so
  the static HTML always has clean hrefs and nothing query-bearing is crawlable.
  And the filters can only land on the *second* client render, so there is one
  frame of the unfiltered list. **Do not "fix" that with a `<Suspense>` boundary
  plus `useSearchParams`**: it works, but it pushes the whole alternatives section
  out of the prerendered HTML on all 4,961 pages, costing every visitor the
  instant fetch-free first render and the crawlable ΔE list, to spare one frame
  for the few arriving with params. The synchronous browse-index cache is what
  keeps that one frame from becoming a skeleton.
- **`axisChoice` deliberately does not persist.** It's derived per paint from the
  reference paint's chroma, so carrying an override to the next paint would force
  a decision made about one colour onto another — and with a quarter of the
  catalogue near-neutral, `axis=hue` on the next paint is exactly the meaningless
  axis `pickScatterAxis` exists to prevent. A filter says *which paints you want*
  and travels; the axis says *how to read one paint* and doesn't.

## The applied-filter chips

`src/lib/paints/active-filters.ts` turns either page's param state into a flat
list of removable chips, rendered by `components/active-filters.tsx` above the
results on both pages, with "Clear all" as the last item. They exist because filters persist and travel:
you can arrive with four applied and no way to see them — several groups down a
scrolling sidebar, or behind a closed drawer on a phone.

- **A chip is a second *view* of the filter state, never a second writer.** `withoutChip`
  returns the state with one chip undone, and the page hands that to the
  `commit` it already owns, so the URL stays the single source of truth and there's one write
  path to audit.
- **What counts as a chip is what counts as a filter**, so the chips, the
  `Filters N` badge and "Clear all" can't disagree: `sort` and `view` never
  chip (presentation, and absent from the `*_CLEARABLE` lists), and neither does a
  default — `includeDiscontinued: false` or `minMatch === DEFAULT_MATCH` — or the
  summary would announce filters on an unfiltered page.
- **The panel emits no `q`/`family` chip.** It carries both in the URL but applies
  neither and has no control to restore them, so a chip would offer to remove a
  filter that isn't doing anything.
- **Labels arrive display-ready from the pure module**, not cased by CSS. The
  visible text and the `aria-label` have to be the same string, and CSS can't
  reach an attribute — `first-letter:uppercase` gave "Remove filter: oil" beside a
  chip reading "Oil". `type`, `format` and `binder` take written-out words from
  `VALUE_LABELS` ("Texture & effect", "Brush-on"); `family` is cased; brands and
  ranges carry their own. The chip's `value` keeps the raw
  catalogue string, which is what goes back to the toggle. The facet checkboxes
  had the opposite defect on the same page — a CSS `capitalize`, so the control
  announced "oil" while showing "Oil" — and both now go through the one
  `facetLabel`.
- **One ordered pass, not a splice.** `families` is gated by a flag rather than
  spliced in at `brands.size`, which was correct only while brands happened to be
  emitted first.
- **There is one copy, above the results.** They used to be in the sidebar and
  again above the grid on a phone, with a guard so the drawer didn't add a third
  set of identical "Remove filter: X" buttons to the Tab order. Drawing them once
  is what makes the guard unnecessary; don't put a copy back in the sidebar.

## Notices

`components/alert-banner.tsx` is the app's one notice format: a red box fixed to
the bottom-centre of the viewport, `role="alert"` for `error` and `role="status"`
for `warning`.

- **It's presentational, deliberately not a toast provider.** Every caller already
  owns the state (`use-scheme-sync` has `notice`, `schemes-manager` has `error`),
  so a context would add runtime plumbing to a static site and buy nothing. The
  accepted trade-off: two banners from two owners would stack. One page can:
  `/my-paints`, where the collection provider's banner (a failed toggle or
  load) and the page's own (a failed import) are separate owners.
- **Anything the user must act on goes through `notice`, not `syncState`.** The
  sync indicator is a small `aria-live` span that the next keystroke overwrites
  with "Saving…" a second later. The scheme cap used to live there, so a capped
  user clicking "Open in the designer" saw the only explanation flash past —
  with `?preset=` already stripped and no example loaded. `SyncState` has no
  "limit" member any more; use `notice`, which stays until dismissed.
- **Fixed positioning is the point.** The deleted-elsewhere notice used to render
  inside the signed-in-only "My schemes" card — set by a hook that runs whether or
  not that card is on screen, so on a scrolled page it was announced to nobody.
  Where a message is *owned* and where it is *seen* are now separate questions.
- **`tone` buys announcement semantics, not appearance.** Both tones are red on
  purpose; that's the format that was asked for, including for the
  deleted-elsewhere notice. A lower-key look should be a new tone with its own
  colours rather than a reinterpretation of `warning`.
- **Suppress it while a modal is open.** `PosterStudio` is `fixed inset-0 z-50`
  and traps Tab within its own subtree, so a banner rendered after it painted over
  the modal *and* put Dismiss on screen with no keyboard route to it. Raising the
  modal's z-index is not enough — that leaves a tabbable button behind an opaque
  backdrop. `notice` is state, so it reappears on close.
- `test/scheme-visualiser.test.tsx` and `test/schemes-manager.test.tsx` query these
  messages by role (`status` and `alert` respectively), so changing a tone changes
  what those suites find.

## My paints (owned + wishlist)

The paints you own and the ones you want to buy. Added from the browse grid, a
paint's own page, and the alternatives list; managed on `/my-paints`.

- **Accounts-only, deliberately.** There is no `localStorage` fallback and no
  sign-in migration, unlike the visualiser. That layering is where every
  multi-device scheme bug came from (see "Which saved scheme is this?"), and the
  thing it protects — a list of catalogue ids — is worth much less than a scheme
  document. Signed out, the controls render nothing at all rather than
  prompting: they appear hundreds at a time in the browse grid.
- **One row per paint with a `status` column, not two booleans.** A paint is in
  exactly one list, so "I bought it" is a single upsert and there's no
  owned-and-wishlisted state to explain. `paint_collection_user_paint_key` is
  both that rule and the upsert's conflict target, which is what lets
  `setPaintStatus` be add, move *and* the whole of what a toggle needs.
- **One provider, not per-component fetching** (`collection/collection-provider`,
  mounted inside `AuthProvider`). Four views can show a toggle for the same
  paint, and the browse grid renders hundreds of them — per-component fetching
  is impossible and per-page fetching lets two mounted views disagree after a
  toggle. This is the opposite call to `alert-banner`, and for the opposite
  reason: that's presentation whose state the caller already owns, this *is*
  shared state with nowhere else to live.
  - It follows the sync-layer rules: the load effect keys on `user?.id` and never
    `user` (a token refresh hands back a fresh object hourly), `!user` means
    *unknown* until `authLoading` is false, and every fetch has the cancelled
    guard.
  - **`phase` (`off`/`loading`/`ready`/`failed`) is what to gate on**, not
    `ready`: a failed load leaves `ready` false for good, and `/my-paints` sat
    on "Loading your paints…" with nothing to retry. `loading` covers resolving
    auth too, so a signed-in visitor never sees an `off` frame first.
  - **A replace-mode import writes first and deletes second** (`importCollection`,
    then `removePaints` for what the file doesn't list). The reverse — empty,
    then import — lost the whole collection to a dropped connection between the
    two, which is why there is no "clear everything" helper any more.
  - **`setStatusMany` is the one bulk write** (the shopping list's "Add n to
    wishlist"): it skips ids already at the status, makes one optimistic
    update and one `importCollection` upsert, and on failure rolls back *only
    its own ids* through a functional update, with one banner. Caveat:
    `importCollection` chunks at 500, so past that a failure can leave earlier
    chunks written; a scheme can't get near it, and the next load corrects it.
  - **Writes are optimistic with rollback**, and the rollback is the point — a
    toggle that flipped, failed silently and reverted on the next load is the
    one failure this feature can't afford. Failures go through `AlertBanner`
    from the provider, so they're announced once wherever the user is scrolled
    to, whichever of the four views triggered it.
- **`PaintCard` takes an `action` slot rather than importing the toggle.** The
  card is one big `<Link>` with no `"use client"`, rendered in server trees
  (`paint-suggestions`, `back-to-browse`); importing a client component would
  make those client trees, and a `<button>` inside an `<a>` is invalid HTML with
  browser-dependent click behaviour. The caller injects it and it renders as a
  sibling, overlaid on the swatch — dead space, so nothing can collide.
- **Overlays stack with CSS grid.** Both `paint-card` and `similar-list` put the
  toggle in the *same grid cell* as the card's anchor (`col-start-1 row-start-1`,
  plus `self-start justify-self-end` for the corner). It needs no containing
  block and no percentage height, which is reason enough to keep it.
- **Three "Safari bugs" were reported against this one overlay. All three were a
  stale dev stylesheet, and none was a WebKit bug.** This file used to assert, as
  fact, that WebKit ignores `position: relative` on a list item and drops `right`
  while honouring `top`. Both claims were wrong — invented to explain a
  screenshot, then written down as established. The two fixes they motivated
  (`relative` off the `<li>`, then abandoning `position` entirely) were churn
  against a phantom, and neither made the symptom go away. What settled it:
  - A fresh `npm run build` emits all four placement utilities correctly
    (`grid-column-start:1`, `grid-row-start:1`), and both Chromium **and Safari**
    lay the shipped markup out correctly with them.
  - Every class in the third report — unprefixed `col-start-1`, `row-start-1`,
    `self-start`, `justify-self-end` — was **new to the generated stylesheet** in
    the commit that introduced it. Earlier uses were all variant-prefixed
    (`lg:col-start-1`, `md:self-start`), which emit different selectors, so they
    did not put the bare rules in the CSS. With those four rules missing, both
    children auto-place: the anchor into implicit row 1, the toggle into row 2,
    stretched to full width with its icons at the left — exactly the reported
    symptom. A rendering bug cannot correlate with which class names are new to
    this repo; **a stale stylesheet correlates with it exactly.**
  - Reinstalling and restarting `npm run dev` fixed it, with no markup change.
- **So a Safari-only styling report starts with the stylesheet, not the markup.**
  Restart `npm run dev` and hard-reload (Cmd-Opt-R, or Develop → Empty Caches)
  before believing a screenshot — Tailwind v4 regenerates CSS over HMR, and a
  newly-used utility is the kind that goes missing. Three reports and two commits
  went the other way round.
- **Reproduce it in isolation before believing it.** The way to settle one of
  these in seconds is a standalone HTML file: the built stylesheet in a `<style>`
  tag (inline, so `cssRules` is readable and staleness is impossible), the card
  markup copied verbatim, and a script that measures the toggle's box against the
  anchor's and prints the computed `grid-row-start`/`justify-self` alongside
  whether the rules are in the sheet at all. No React, no auth, no dev server —
  the sign-in gate only decides whether the toggle renders, so the layout
  question needs none of it. Add a control block with the same declarations
  inlined as `style` attributes: if the control is right and the class version is
  wrong, the problem is stylesheet delivery, not the engine.
- One thing worth knowing if a real WebKit difference ever does turn up here:
  Tailwind v4 compiles `justify-self-end`/`self-start` to `justify-self:flex-end`
  and `align-self:flex-start`. Those are legal on a grid item (Box Alignment says
  `flex-*` behaves as `start`/`end` outside flex), but they are the only values
  in this stack whose grid behaviour is an alias rather than the plain keyword —
  so they are the first thing to probe, via `[justify-self:end]
  [align-self:start]`.
- **`match-card` overlays too, and pads only the name.** As a flex *sibling* of
  the anchor the toggle took ~64px out of the card's own width, enough to wrap
  "Blood For The Blood God" and truncate its brand to "Cit…". The padding is only
  for what's on screen at rest: one button when the paint is in a list, both
  where nothing can hover, none when signed out.
- **On cards the toggle waits for hover or focus (`reveal`), but state never
  does.** A paint that's in a list always shows which one; only the offer to add
  is hidden. Same rule as the visualiser's rows, and always shown on touch.
- **The plot's marks get nothing; its detail panel gets the toggle.** Marks are
  24px and WCAG 2.5.8 spacing already caps how many fit. The panel is driven by
  hover, focus and touch alike, so it's reachable by every route the marks are.
  Pointing at a mark makes it the active one, so the panel stays on it when the
  pointer leaves the plot. Without that it reverted on the way to the toggle, and
  a mouse could never add the paint it had just been looking at.
- **In the search suggestions the toggle is pointer-only, and that is not an
  oversight.** Those rows are `role="option"` inside a combobox listbox: ARIA
  forbids focusable descendants *and* makes an option's children presentational,
  so an AT ignores the buttons' roles whatever we mark them. The variant
  (`interactive="pointer"`) therefore takes `tabIndex={-1}` and `aria-hidden`
  rather than claiming a semantic it can't honour, and acts on `onMouseDown`
  with `stopPropagation` — the row's own mousedown picks the paint and closes
  the list, so a click handler would fire too late, on an element that has gone,
  and an un-stopped one would add the paint *and* navigate away. Nothing is
  lost: the same paint is one keyboard-operable toggle away on the browse grid,
  its own page, the alternatives list and the visualiser.
- **Every button's `title` is the same string as its `aria-label`**, from one
  `actionLabel()` call. The `facetLabel` rule again — built separately they
  drift, and a control that announces something other than what it shows is
  worse than either alone.
- **The visualiser looks a catalogue id up — by the maker's code, then by name —
  because a `SchemePaint` hasn't got one.** Its `id` is an ephemeral React key:
  `toExportShape` strips it and `importSchemeObject` mints a fresh one.
  `paints/catalogue-match.ts` tries `brand|code`, then `brand|range|name`, then
  `brand|name`, with the index memoized at module scope on the array's identity
  (the `lab-index.ts` rule: a `useMemo` would rebuild a 5,000-entry map per row
  per mount). `null` is a normal answer — custom colour, unloaded catalogue, a
  codeless paint that was renamed — and the caller renders no toggle.
  - **`code` is persisted; our own id still shouldn't be.** The code is printed
    on the bottle, so it outlives a rename by the maker, a change to our ids and
    an exported file. It's written on presence only (`toExportShape`), and
    **existing schemes are never backfilled**: that would make every document
    unequal to its `syncedCanon` and autosave it. So the name lookup is
    permanent, not transitional — five brands, Warhammer included, have no codes
    at all.
  - **Every place that copies a paint has to copy `code`**: `add-paint`, the
    mix picker in `layer-row`, `resolvePreset`, `components()`, and both
    directions of `io.ts`. Miss one and it silently falls back to the name.
  - **Showing a code is `makerLabel` ("Vallejo 70.867"), straight after the
    maker**, because these lines truncate and the range is the part to lose. The
    editor shows `paintCode()`, the matched record's code, so old schemes get
    one without being backfilled; never write that value back. The share page
    has no catalogue loaded, so it shows only saved codes.
  - **Codes aren't quite unique** (Army Painter WP1405 and Vallejo 72.483 are
    each on two records), so among several the name decides, then the colour. An
    unknown code falls through to the name, because codes get corrected too. A
    code whose records all have another name is either a rename or a code we
    moved, so the colour picks between those records and the name's.
  - **Hex is never part of a key, only the tie-break.** Catalogue hexes get
    corrected, and keying on colour would break every older scheme the day one
    landed. But Vallejo Model Color has two paints called "Dark Blue Grey"
    (70.904 and 70.867), and first-wins wishlisted the wrong one. Nearest, not
    equal, for the same correction reason; `catalogue-match.test.ts` checks every
    catalogue paint resolves to itself, with and without its code.
- **A plain layer row's toggle sits right, before the role; a mix puts
  one on each ingredient instead.** The mix case is the interesting one: beside
  the title one toggle shared a row with the paint name and truncated it —
  "Nuln Oil + Lahmian …" — and it was never clear *which* paint it meant. The
  ingredient lines answer both at once, and `components()` lists the primary as
  slot 0, so they cover it. Hence `mixed ? null : …` on the right-hand one, or
  the primary would be offered twice. Mediums get a toggle too: you still have
  to buy Lahmian Medium.
- **It's `plain` there: no chip.** The chip lifts the pair off a swatch; on a row
  it was one more box in a dense line.
- **The visualiser uses `size="sm"` throughout** — 24px, which is the WCAG
  2.5.8 minimum target and the same number the plot's marks use. It's a floor,
  not a preference; don't shrink it further to win space in a dense row.
- **Not among the row's actions** (Mix, Note, ✕), wherever it lands: those are
  hidden until the row is hovered or focused, which is right for actions and
  wrong for state — a hidden ✓ would hide whether you already own the paint.
  They're always shown where nothing can hover (`hover: none`).
- **Paints and elements are reordered by dragging** — the swatch, or the grip
  beside the element's name (`use-drag-reorder`, with the arithmetic in
  `scheme/reorder.ts`). Pointer events, not HTML drag and drop, which touch
  screens don't have. The document changes once, on the drop, so a drag is one
  autosave and Escape has nothing to undo. The live drag is a **ref**; state only
  draws it, because a fast drag can release before React has rendered its moves.
  **Arrow keys on the handle are the keyboard route**: they replaced the ↑↓
  buttons, so don't drop them.
- **A mix's ingredients start folded** and open when one is added. The row
  already names the mix and its ratio.
- **The shopping list sits under the visualisation, in the sticky right
  column, collapsed.** That column is capped to the window and scrolls itself
  (`lg:max-h` + `lg:overflow-y-auto`): opened, the list is often taller than the
  screen, and the end of a too-tall sticky box can't be reached until the whole
  editor has been scrolled past.
- **The shopping list walks `components()`, not the entry.** Every ingredient
  of a mix is a pot you need, mediums included — the blend leaves Lahmian
  Medium out of the colour, but you still have to buy it. Ids come from
  `cataloguePaintId` (a scheme paint has none of its own), deduplicated in
  first-appearance order with the elements each is used on; anything that
  doesn't resolve is `unmatched` with a reason, never dropped, so the counts add
  up. It waits for the catalogue as well as the collection — with the index
  still loading every paint would resolve to nothing and be listed, wrongly and
  confidently, as "not in the catalogue". "Closest colour you own" is ΔE over
  *owned* paints only (a wishlisted pot isn't one you can reach for), memoized
  on the collection map's identity so typing the title doesn't redo it, and
  worded as a colour match rather than a substitute on purpose. It is also
  **like-for-like**: same `paintGroup`, same `binder`, same metallic finish,
  technical paints (textures, mediums, varnishes) never on either side, and
  nothing past `MAX_SUGGESTION` (ΔE 20) — by colour alone it offered Nuln Oil
  for Macragge Blue. `paintGroup` is now a direct read of `type`, coarser on
  purpose: wash, glaze and ink are one group, because painters thin an ink into
  a wash. **Format is deliberately not matched** — owning the airbrush Macragge
  Blue means owning the colour — while "do I own this paint" still means this
  exact record, which is why pot and air versions are separate records.
- **`/my-paints` shows one list at a time**, opening on Owned unless only the
  wishlist has anything in it. Both counts are always on the switch, and include
  the stranded ids below.
- **`/my-paints` filters in local state, not the URL.** The URL-as-truth rule
  exists for shareability, and this page is `noindex` and per-user — a link to
  it means nothing to anyone else. It also hard-wires `includeDiscontinued: true`
  and hides that facet: the catalogue-wide default is right for browsing and
  wrong for a record of what you have, and it would hide paints you own with no
  visible control to explain it.
- **An id with no paint behind it gets a row, not silence.** `paint_id` is a
  catalogue slug with no foreign key, so a rename or a dropped brand leaves one
  stranded. It renders as the raw id with "No longer in the catalogue" and a
  Remove button — dropping it silently makes the section count disagree with
  what's on screen and leaves no way to clear it. `parseCollectionJSON` doesn't
  validate ids against the catalogue for the same reason, and because that
  module must not import the paint data (the `presets.ts` rule).

### Importing a list or CSV

`paints/delimited.ts` turns text into rows, `paints/collection-csv.ts` turns rows
into paints, and `profile/import-list-dialog.tsx` is the paste box and the check
before saving. The JSON backup keeps its own path (`collection-io.ts`).

- **A wrong paint is worse than a missing one.** A row is `matched` only when
  exactly one paint fits; otherwise it's `check` (the user picks) or `missing`.
  Misspellings are suggested, never picked, and a maker we don't stock never
  falls back to another maker's paint of the same name.
  `test/collection-csv.test.ts` runs the whole catalogue through it four ways and
  fails if any paint comes back as a different one; keep that when loosening a
  rule.
- **Not `catalogue-match.ts`**: that reads names our own picker wrote and breaks
  ties on colour. Here the spelling is anybody's and there's no colour.
- **Spreadsheets damage codes**: "70.950" becomes "70.95", so `squashCode` puts
  the zeros back. Excel's plain CSV isn't UTF-8 either, hence `decodeText`.
- **In a sheet with an Owned or Wishlist column, blank means no.** Checklists of
  every paint with some ticked are common, and importing all of it would be wrong.
- **The template's example rows start with "Example: ", and the reader skips
  those**, or leaving them in would import them.
- **It only adds, or moves wishlist to owned** (`planImport`). Replacing a
  collection stays with the JSON backup, which can't misread anything.

## Share images (the poster)

The visualiser's **Share image** button opens a studio that renders the scheme
over a photo of the model as a PNG for social media: one callout per element,
each with the element's banded ramp and its paint names, joined by a leader line
to a point on the model.

Three aspects, in `POSTER_FORMATS` — 4:5 feed (1080×1350), 1:1 square and 9:16
story — all **1080 logical px wide**, exported at 2×. The width is fixed on
purpose: `COLUMN_W` and `MARGIN` are horizontal constants, so a narrower poster
would push the two callout columns onto the model rather than beside it. Only the
height varies, which is only a change to how tall the packing band is, and
`layoutPoster` already degrades against that.

Things to know before changing it:

- **Canvas 2D, hand-rolled, no dependencies.** `next/og` (Satori) was rejected:
  it supports neither CSS gradients nor blend modes, which is why
  `opengraph-image.tsx` already draws banded solids and drops overlays entirely.
  Canvas does both, and running client-side means **the composite is never built
  on a server** — there is no render route, and for a signed-out editor the photo
  never leaves the browser at all.
- **One renderer for preview and export.** `drawPoster()` takes a `scale`; the
  preview passes `devicePixelRatio`, the export passes 2. Don't add a second
  drawing path. Editor-only chrome (grab handles) is drawn by `poster-canvas`
  *after* `drawPoster`, so it can never reach the PNG.
- **Anchors are normalised against the source photo, not the poster**, so they
  stay on the model when the user zooms or pans. `photoRect()` is shared by the
  renderer and by `projectAnchor`/`unprojectAnchor` — keep it that way.
- Anchors persist by element **index plus name** (`reconcileAnchors`), because
  `SchemeElement.id` comes from `uid.ts` and is regenerated every session.
- Poster state is **not** part of `ExportShape` — schemes stay portable and
  `canonicalScheme` comparison is unaffected. Neither is the photo reference:
  `photo_path` is a **column on `schemes`**, for the same reason. Put it inside
  `data` and every existing `syncedCanon` stops matching at once, so every
  document looks dirty on its next load — and `duplicateScheme` copies the whole
  of `data`, so "save a copy" would point at the original owner's photo.
- **The photo has two homes, and `usePoster`'s `remote` argument picks which.**
  Signed out, or on a document not yet bound to a row: `localStorage`, with the
  quota ladder (smaller re-encode, then no-photo-at-all rather than losing the
  anchors). Signed in on a saved scheme: the `scheme-photos` bucket. The
  *settings* — framing, anchors, options — stay local under either mode; they're
  a few hundred bytes that change on every pointermove.
  - The bucket is **private**, and access is a `storage.objects` policy, not an
    unguessable URL. Owners read their own folder (`<user_id>/<scheme_id>.jpg`)
    with their session; the share page gets a short-lived **signed URL**, and
    signing is gated on a second policy that passes only while some scheme points
    at the object *and* that scheme is published. Unpublishing revokes it with
    nothing to invalidate. A public bucket would have left the photo readable
    forever, which is the hole v0.12.0 closed for scheme rows.
  - **That policy asks via `is_published_scheme_photo()`, a `security definer`
    function, and it has to.** A subquery inside a policy runs with the *calling*
    role's privileges, so `select … from public.schemes` inline is filtered by
    `schemes`'s own RLS — "select own", which for `anon` matches nothing. The
    check is then false for every object, forever: shipped that way in `0003`,
    fixed in `0004`, and invisible until a real database refused to sign a URL.
    `test/migrations.test.ts` now fails if a `storage.objects` policy names the
    table directly. Note it also depends on `schemes` never getting
    `force row level security`, which would apply RLS to the owner too.
  - **Three refs, three different questions, and merging any two reopens a bug.**
    `savedPhotoRef` is "the `localStorage` key holds this"; `remoteUrlRef` is
    "the bucket holds this"; `loadedPathRef` is "these bytes came from that
    object path". Sharing the first two made the migration a no-op — a photo read
    out of `localStorage` looked already-saved and was never uploaded — and
    dropping the third makes a freshly *downloaded* photo get echoed straight
    back up, and the upload get re-downloaded.
  - A scheme's photo object is deleted by the `schemes_delete_photo` trigger, not
    by the client. A scheme deleted on another device, or cascaded away with the
    account, never runs any of our code.
  - Displaying it needed the Supabase origin adding to `img-src` in
    `next.config.ts` — it's the first remote image the site loads.
- Layout degrades deterministically when callouts don't fit (tighten the gap →
  truncate paint lists with `+N more` → drop from the end of scheme order) and
  **always reports what it left out** in `layout.omitted`. Keep it that way; the
  studio surfaces those reasons to the user.
- `layoutPoster` takes the whole `PosterOptions` and derives from it both the
  paint-row pitch (`paintRowHeight`, published as `layout.rowHeight`) and the
  poster's `width`/`height` (from `format`). Don't pass either alongside the
  options: showing manufacturers makes rows two lines tall, and a caller that
  sets `showBrands` but reserves one-line space gets text crushed into the next
  paint, silently — a caller that picks a format but forgets to resize packs into
  the wrong band and reports phantom `no-space` omissions the same way.
- `ctx.font` can't take a CSS variable — use `resolveFontFamily()` and
  `await document.fonts.ready`, or the export silently ships in system sans.
- Two renderer caveats worth knowing: `ctx.letterSpacing` is unsupported in
  older Safari/Firefox, where the tracked text (element names, the credit line)
  simply renders untracked rather than breaking; and `setShadow` is ambient
  state, so anything drawn between a `setShadow(ctx, …)` and its reset inherits
  the blur — `drawRampStrip` clears it deliberately for exactly that reason.
- **Placing an anchor works from the keyboard.** The canvas is focusable (and
  deliberately not `role="img"` — it's an editing surface): with an element
  armed, Enter drops its marker mid-frame and the arrows walk it, Shift for a
  coarser step. Arming from the Labels list moves focus to the canvas so the
  sequence flows. This was pointer-only, a WCAG 2.1.1 failure on the feature's
  central interaction; don't regress it by making the canvas inert again.
- **Poster state is per scheme.** `paintdex-poster-v1:<scope>` and
  `paintdex-poster-photo-v1:<scope>`, where the scope is the saved row's id, or
  `local` for a document with no row. Two fixed keys meant every scheme shared
  one photo, and `reconcileAnchors` then name-matched the old anchors onto any
  element of the new scheme with a matching name — "Armour" and "Lenses" being
  exactly what people reuse. The unscoped keys are still read for the `local`
  scope, so existing state migrates.
- The photo is split from the settings key so panning doesn't re-serialise a
  megabyte per pointer event. On a shared device the last photo survives a
  reload; **Remove** clears it. A photo too big to store says so rather than
  vanishing at the next reload.
- **Read `layout.width`/`layout.height`, never `POSTER_SIZE`.** That constant is
  just the 4:5 entry, and a renderer or hit-test that reaches for it pins itself
  to one aspect while everything else moves — `poster-canvas` had seven such
  reads, which is every coordinate the pointer and keyboard paths use.

## The changelog and releasing

**Every push to `main` deploys, so every user-facing PR is a release, and it
names itself.** The PR writes its entries under its own `## [X.Y.Z] -
YYYY-MM-DD` heading (the day it merges), bumps `package.json`, and its merge
commit is tagged. `## [Unreleased]` stays as an empty heading at the top.

This replaced "write under `[Unreleased]`, cut a version later", which let the
file drift behind production twice: v0.13.0's work shipped across three PRs
still called `[Unreleased]`, and v0.16.0 was cut after eight PRs had been live
for up to nine days — one of whose entries had meanwhile been filed under the
*previous*, already-tagged version, where the tag says it never was. A
deferred step is a step that waits for someone to remember it.

- **A PR that touches `src/` writes its own entries and versions itself, in
  that PR.** `.github/workflows/changelog.yml` fails the PR otherwise; the
  escape hatch for a genuine non-user-facing change is the `no changelog` label
  (which also means no version bump). The release half is
  `scripts/check-release.mjs`, pure and pinned in `test/check-release.test.ts`:
  `package.json` above the base branch's, both root `package-lock.json`
  versions matching, the newest heading `## [<that version>] - <a real date>`
  directly under an **empty** `[Unreleased]`, not already on the base branch,
  and not dated before the release it follows. A date other than today is only
  a warning — a PR can wait for review — and the fix is re-dating on merge day.
  The check runs on push, not on merge: two PRs racing for one number are
  caught because both edit the top of `CHANGELOG.md`, and the resulting
  conflict forces a rebase, which re-runs it. The check is deliberately narrow — `src/` only — so data
  corrections and dependency bumps don't train people to reach for that label
  by reflex. A data-only PR that painters would notice (a new range) may still
  release; it just isn't forced to.
- **The version and the date go in the PR, not after it.** Minor for anything
  new, patch for fixes only (pre-1.0 SemVer). Bump `version` in `package.json`
  and the two root `"version"` fields of `package-lock.json` **by hand** — never
  `npm install --package-lock-only` (see Dependencies). The date is the day it
  merges: if a PR sits, fix the date before merging rather than after.
- **Two PRs in flight both claim the next number** and both edit the top of
  `CHANGELOG.md`, so the second to merge gets a conflict. That's wanted: it is
  the moment to renumber, re-date and rebase. Stacked PRs each take their own
  version.
- **Tag the merge commit straight after merging** (below). Tagging is the one
  step that can't happen inside the PR, since the commit doesn't exist yet.
- **The README's Roadmap moves in the same PR as the work.** A PR that ships a
  roadmap item ticks it (and adds its line to Features); a PR that decides
  something is worth doing later adds it as an open item. Left to memory, the
  roadmap drifted the way the changelog did — a shipped item still open, and
  the Features list quoting a paint count two brands out of date.
- **Entries are written for painters, not reviewers.** What changed, why it's
  better, what it costs. Naming the trade-off is the house style ("the photo is
  all that travels for now"), and it's the reason this file must not be
  generated from commit messages — Conventional Commits tooling would produce a
  terser, developer-flavoured changelog and lose exactly what makes this one
  worth reading. Automating the *version and tag* bookkeeping is fine; automating
  the prose is not.
- **A version records what shipped; it is not how you ship.** A merge already
  shipped it. Announcing is a separate choice, and nothing stops a release from
  going unannounced.
- **Stacked PRs: retarget, then push.** `main` requires the `build` check on
  a PR's exact head. When the PR underneath is squash-merged, retarget the
  next one to `main` *first* and only then force-push its rebase. Pushed the
  other way round — while its old base is being merged away — GitHub Actions
  never starts, the only check that appears is Vercel's, and the merge is
  refused ("Required status check `build` is expected") until another push.
  It happened twice landing #93–#95; an empty commit is not the fix.
- **The migration ordering is a merge gate, not a changelog gate.** A release
  needing schema changes has them applied and verified against production
  *before* the merge that deploys the code. Leaving the changelog unversioned
  holds nothing back; it just leaves production running code no version names.
- Tag every release (`git tag -a vX.Y.Z`, then `git push origin vX.Y.Z`), and
  tag the **merge commit**, not the branch you cut the version on.
  Tagging here has been sporadic rather than absent. On the remote:
  `v0.3.0`, `v0.5.0`, `v0.7.0`, `v0.9.0`, `v0.13.0`, `v0.14.0`, `v0.15.0`,
  `v0.16.0`.
  Missing: 0.1.0, 0.2.0, 0.4.0, 0.6.0, 0.8.0, 0.10.0, 0.10.1, 0.11.0, 0.12.0 —
  nine of the sixteen releases in `CHANGELOG.md` have no commit behind their
  version, which is a large part of why the file was able to drift without
  anyone noticing. Tagging resumed at v0.13.0; don't let it lapse again.
  - **`git tag` in a fresh clone of this repo prints nothing**, because the
    clone is made without tags. That is not evidence the repo is untagged; ask
    the remote with `git ls-remote --tags origin` before concluding anything
    about release history.

## Deploying

Vercel builds `main` for production and gives every PR a preview URL — it's a
zero-config static Next.js app. **The database is not part of that**, and there
are **two Supabase projects**, one per environment: production is wired to
Vercel's Production scope only, staging to Preview and to your `.env.local`, so
local work and PR previews cannot reach a real user's scheme.
Rehearse every migration against staging first. Full runbook in
`supabase/README.md`. As for applying them:
schema changes are applied by hand in the Supabase SQL editor — as a delta from
`supabase/migrations/`, never by re-pasting `schema.sql`, which is the bootstrap
for a fresh project and will take your change down with it if any of its other
statements fails. A change the code depends on (the `get_public_scheme` RPC, or
the `scheme-photos` bucket and its policies) has to be run *before* the deploy
that needs it, and confirmed rather than assumed — the storage migration also
changes the RPC's return columns, so the two move together. Each migration ends
in a `-- Verify` block; run it, and end every new migration with one.

Which migrations a project has had is recorded in `public.schema_migrations` —
each file's **last** statement inserts its own filename, so a half-failed run
doesn't claim success, and `select filename from public.schema_migrations order
by filename` compared against `ls supabase/migrations/` answers "is prod up to
date?" without relying on memory. A new migration must also be added to the
block at the bottom of `schema.sql`, or a freshly bootstrapped project looks like
it is missing everything. The database can't enforce either habit, so
`test/migrations.test.ts` does — it fails on a migration that doesn't record
itself, records itself anywhere but last, or is absent from `schema.sql`. What
nothing can check is whether you actually ran the file. Enforcing *that* means
adopting the Supabase CLI's migration system, which would own the whole workflow
in exchange — deliberately not taken on.

The **core site needs no configuration**;
**accounts** additionally need the three `NEXT_PUBLIC_*` env vars (see
`.env.example`) set in Vercel, production's values scoped to Production and
staging's to Preview — they're inlined at build time, so add them and redeploy.
(Vercel's Development scope is unused: `npm run dev` reads `.env.local`.) Google
sign-in also requires the site's origins in the OAuth client's Authorized
JavaScript origins — no redirect URIs, since it's the `signInWithIdToken` flow —
and the client id listed under Supabase → Auth → Providers → Google, which is
per-project. With the env vars absent, the
build still succeeds and ships the site without accounts.
