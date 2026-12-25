# Spotix — Build process and decision log

Running record of **what was built, in what order, and why**. The roadmap
([roadmap.md](roadmap.md)) says *what* to build; this file says *what we actually
did and the reasoning behind each choice* — including the things that went
wrong, because those are usually the most useful part when scaling or onboarding.

> **How to read this file.** Entries record what was true when they were written,
> mostly in August 2026, and are kept for the reasoning. "UGIS" was the project's
> first codename. For what is live now see [roadmap.md](roadmap.md), and for how it
> works see [TECHNICAL_REFERENCE.md](TECHNICAL_REFERENCE.md).

---

## Environment as built

| Component | Version | Notes |
|---|---|---|
| JDK | Temurin 21.0.12 LTS | Boot 3.5 supports 17–23; 21 is the current LTS |
| Node | 22.12.0 | marginally below `^22.13.0` that some new packages want — warning only |
| Spring Boot | 3.5.16 | see decision D-02 |
| Next.js | 16.2.12 | React 19.2.4, Turbopack, App Router |
| PostgreSQL | 16.4 + PostGIS 3.4 | Docker container `spotix-db` |
| Docker | 29.6.2 | Desktop |

Everything runs locally: backend `:8080`, frontend `:3000`, database `:5432`.

---

## Where the build actually is

Against [roadmap.md](roadmap.md). "Partial" always says what is missing.

| Phase | State | Detail |
|---|---|---|
| **0** — setup | **partial** | everything runs and the health handshake is green, but **0.1.4 Redis was never installed** — `docker-compose.yml` has only a `db` service. Nothing needs it yet; it becomes real for the geocode cache across instances, and for Phase 6 |
| **1.1** — schema | ✅ **done** | Flyway `V1` + `V2`; Hibernate validates, never alters. `users` is live: a phone number on a report creates/links a row (`ComplaintService:195`) |
| **1.2** — complaints API | ✅ **done** | create / track / list / stats, per-field validation errors |
| **1.3** — photos | ✅ **done** | full chain verified end to end — see the note below the table. **1.3.1 R2 not started**; local disk only |
| **1.4** — report flow | ✅ **done** | street name and ward shown (D-49…D-53); `addressText` falls back landmark → geocoded street → ward/zone label, never empty when a location resolved (D-66, 2026-08-19) |
| **1.5** — tracking flow | ✅ **done** | lookup, detail, status timeline |
| **1.6** — PWA | **partial** | manifest + icons served and tested; **no service worker**, so no offline caching |
| **2.1** — map + clustering | ✅ **done** | MapLibre, CARTO basemap, supercluster |
| **2.2** — heatmap | ✅ **done** | density layer, zoom-aware |
| **2.3** — wards | ✅ **done** | 369 GBA wards loaded (axis-corrected), `ST_Contains` routing, zone + ward overlays. **2.3.5** (2026-08-19): `GET /api/complaints` takes `wardId` / `zoneKey`, ward winning if both are given |
| **2.4** — hotspots | **partial** | DBSCAN endpoint live and tested; **overlay withdrawn** (D-45), nothing renders it |
| **3** - OpenAI photo classification | **done** | `ml-service/` uses the OpenAI API to classify civic issue photos and return structured report fields. This is the Spotix AI layer; separate CV model training is not part of this project. |
| **5** - community cleanup | **partial (v1 shipped 2026-08-18)** | accept -> proof -> admin verify -> resolve all work; `ISSUE_RESOLVED`/`OWN_REPORT_RESOLVED` are live. Built on the track page; participant accounts were added afterwards (`V8`): each approved participant earns `ISSUE_RESOLVED`. |
| **6.1** — points ledger | ✅ **done** | `V3__points_ledger.sql`; append-only, signed points, one-award-per-report partial unique index |
| **6.2** — Redis sorted sets | **skipped, deliberately** | rankings are SQL aggregates over the ledger. See D-56 — this is a decision, not a gap |
| **6.3** - award on events | **done** | `REPORT_SUBMITTED` (+10) on report; `ISSUE_RESOLVED` (+30) and `OWN_REPORT_RESOLVED` (+5) on admin cleanup verification. `CLEANUP_ACCEPTED` remains dormant by design. |
| **6.4** — leaderboard endpoints | ✅ **done** | `GET /api/leaderboard`, overall / zone / ward, ranked, tiered, paginated |
| **6.5** — leaderboard screens | **partial** | `/leaderboard` with three scopes. Accounts exist now (Phase 7) but `/profile` doesn't show a score or report history yet — that's still open, just no longer blocked on accounts |
| **6** — accounts | ✅ **done (Phase 7, 2026-08-21)** | Supabase Auth (email+password, Google); `/profile` shows the real account. No user-facing points/report history view on the profile page yet — 6.5 below |
| **7** - auth / cleanup admin | **done, v1 (2026-08-21)** | Supabase JWT verification, accounts with a `role`, `/api/admin/**` behind `ROLE_ADMIN`, and cleanup verification protected server-side. Broader complaint-admin tooling is out of scope. |
| **8** — deployment | **not started** | credentials/CORS/admin-key are now env-var-overridable (D-69), no longer blockers; storage (local disk, D-09) still is |

**Verification standing:** 158 Playwright runs (79 tests × 2 projects) green
across Chromium and Pixel 7; `tsc --noEmit`, ESLint and `next build` all exit
0. Backend: 43 `@SpringBootTest` cases (was 25 before Phase 7 — added
`SupabaseJwtVerificationTest` and `EndpointAccessIntegrationTest`), all
transactional and rolled back via a shared `AbstractIntegrationTest` base
(D-67) or, for the two real-HTTP security test classes, cleaned up by exact
`supabase_uid`/tracking ID instead (no `@Transactional` rollback reaches a
separate request thread — see D-75). Plus live HTTP smoke tests of the full
cleanup loop, the addressText fallback chain, the ward/zone complaint filter,
and the full auth access-control matrix — each run against the real server
with a real Supabase project, then cleaned up. See the dated sections below
for each.

**Database contents:** empty by design (D-14) apart from the 369 ward rows,
which are real GBA reference data, not seed data.

### The photo chain, end to end

Traced in full because it was not written down anywhere, and the storage
backend is due to be swapped for R2 — which makes this the path most likely to
break quietly.

| Stage | Where |
|---|---|
| Capture | `PhotoPicker.tsx` — `#photo-camera` (`capture="environment"`) and `#photo-gallery`, plus a local preview (D-26) |
| Upload | `ReportForm.tsx:104`, deliberately *after* the complaint exists → `POST /api/complaints/{trackingId}/photo` (`ComplaintController:73`) → `ComplaintService.attachPhoto:60` |
| Compress | `LocalDiskPhotoStorage.compress()` — MIME allow-list, Thumbnailator to 1600 px, JPEG q0.8 |
| Store | `backend/uploads/yyyy/MM/dd/{uuid}.jpg`, with a path-escape guard; relative URL saved to `complaint_photos.photo_url` |
| Serve | `WebConfig:56` maps `/uploads/**` to disk; `next.config.ts` rewrites it so the browser stays same-origin |
| Display | `track/[trackingId]/page.tsx:93`, `ReportCard.tsx:34`, `MapExplorer.tsx:273` (rail), `MapView.tsx:744` (popup) |

Confirmed live on a real report: `http=200, image/jpeg, 342489 bytes` — inside
the 200–400 kB band the compression settings were chosen for.

> **Closed 2026-08-19.** The four original Playwright photo tests still only
> exercise the client picker (capture attribute, label wiring, preview,
> remove); a fifth now covers everything from `POST /photo` onward — compress,
> store, serve, display — with a real fixture image, asserting the browser
> decoded what the backend served. See D-68 for the real bug it found.

---

## Decision log

### D-01 — Monorepo with three service folders
**Decision:** one Git repo, `backend/`, `frontend/`, `ml-service/`, `docs/`.
**Why:** roadmap 0.2.2. One clone, one issue tracker, atomic commits across the
API contract and its consumer. Split later only if deploy cadences diverge.

### D-02 — Spring Boot 3.5.16, not 4.x
**Decision:** pin Boot **3.5.16** (latest 3.x; there is no 3.6 line).
**Why:** start.spring.io only generates 4.x now, but this is a learning-focused
project and effectively every Spring Boot tutorial, StackOverflow answer, and
Hibernate Spatial/PostGIS guide targets 3.x. Boot 4 runs Hibernate 7, where
spatial documentation is thin — exactly the area Phase 1–2 leans on hardest.
**Cost:** the generated pom used Boot 4 starter names, hand-converted back:
`spring-boot-starter-webmvc` → `spring-boot-starter-web`, and the three split
`*-test` starters → the single `spring-boot-starter-test`.
**Revisit when:** Boot 4 spatial docs mature, or 3.5 nears end of support.

> **Gotcha that cost time:** start.spring.io's metadata reports versions as
> `4.1.0.RELEASE`, but the Maven artifact is plain `4.1.0`. Passing the metadata
> id straight through produced a "Non-resolvable parent POM" failure. Always
> verify a version resolves in Maven Central before trusting a generator's id.

### D-03 — Postgres in Docker, not native
**Decision:** `docker-compose.yml` at the repo root running `postgis/postgis:16-3.4`.
**Why:** roadmap 0.1.3 allows either. The image ships PostGIS pre-enabled (so
roadmap 1.1.2 was satisfied for free), native Postgres+PostGIS on Windows is
fiddly, and Phase 8.1 wants compose anyway. Named volume `spotix-db-data`
persists across restarts.
**Credentials:** `ugis/ugis/ugis` — fine locally, must not survive to deploy.

### D-04 — Flyway owns the schema; Hibernate only validates
**Decision:** SQL migrations in `backend/src/main/resources/db/migration/`,
with `spring.jpa.hibernate.ddl-auto=validate`.
**Why:** the roadmap has you writing schema SQL by hand, which is right for
learning — Flyway just makes that SQL repeatable and reviewable. `validate`
means the app refuses to start if entities drift from the real schema, so
mapping mistakes surface at boot rather than as a runtime error in production.
**Consequence:** never change a shipped migration. Add `V2__…`, `V3__…`.

### D-05 — PostGIS types and the spatial index
- `location geometry(Point, 4326)` — SRID 4326 is WGS-84, what GPS and web maps
  speak. Storing anything else means converting on every read.
- `CREATE INDEX … USING GIST (location)` — without it, `ST_DWithin` and
  viewport queries degrade to full table scans. Required before Phase 2.
- **CHECK constraint** bounding coordinates to roughly Karnataka. Catches
  swapped lat/lng — the single most common GIS bug — at the database boundary.
  The API mirrors these bounds in bean validation so users get a readable 400.
- `updated_at` maintained by a **database trigger**, not application code, so
  it stays honest regardless of which service writes.

**Verified (rolled back, so no rows persisted):** lat/lng round-trip exact;
`ST_DWithin` 1 km of MG Road returned MG Road (0 m) and Trinity (450.9 m);
MG Road → Whitefield measured 15.55 km, matching reality; the CHECK constraint
rejected London coordinates.

### D-06 — Postgres enums mapped with `NAMED_ENUM`
**Decision:** `complaint_status` and `issue_type` are real Postgres enum types,
mapped via `@JdbcTypeCode(SqlTypes.NAMED_ENUM)`.
**Why:** the database keeps enforcing allowed values instead of trusting the
application. A stray status can't be written by any client, including psql.
**Cost:** adding a value needs a migration (`ALTER TYPE … ADD VALUE`).

### D-07 — Tracking IDs are human-readable, not UUIDs
**Decision:** format `BLR-CPMTG3`. Alphabet excludes `I L O U 0 1`. Lookup is
case-insensitive. Internal primary key stays a UUID.
**Why:** citizens read this off a phone screen or repeat it over the phone.
Ambiguous glyphs cause failed lookups and support load. 30^6 ≈ 729M
combinations; uniqueness is checked on insert with a bounded retry.

### D-08 — Reports are anonymous by default
**Decision:** `user_id` is nullable; phone number optional on submit. Supplying
a phone links the report to a user record, created on first use.
**Why:** demanding identity before a citizen can report a pothole kills
adoption. Phase 7 adds real auth without reshaping the table.

### D-09 — `PhotoStorage` interface, local disk first
**Decision:** photo storage sits behind a `PhotoStorage` interface.
`LocalDiskPhotoStorage` writes date-partitioned compressed JPEGs under
`backend/uploads/` (gitignored) and serves them from `/uploads/**`.
**Why:** Cloudflare R2 (roadmap 1.3.1) needs an account and credentials that
don't exist yet, and burning cloud quota on dev testing is wasteful. The whole
report-with-photo flow works today; R2 later is a second implementation of one
interface with **no caller changes**.
**Compression:** Thumbnailator, longest edge 1600 px, JPEG q0.8. Phone photos
run 4–8 MB; this lands around 200–400 KB with no visible loss at display size.
**Not production-ready:** local disk doesn't survive a container rebuild and
won't work across replicas. It is a development affordance, deliberately.

### D-10 — Upload keyed by tracking ID, not internal UUID
**Decision:** `POST /api/complaints/{trackingId}/photo` (roadmap 1.3.3 wrote
`{id}`).
**Why:** the entire public API then speaks one identifier. The internal UUID
never leaks, so it can be re-keyed later without breaking clients.

### D-11 — CORS is no longer on the critical path (superseded)
**Originally:** `/api/**` and `/uploads/**` allowed exactly
`http://localhost:3000`.
**Now:** the frontend proxies `/api/*` and `/uploads/*` through its own origin
(see D-23), so the app makes no cross-origin requests at all. The backend still
allows LAN origin *patterns* so the API stays callable directly from a phone
during development.
**Must change before deploy** — the dev patterns are permissive by design.

### D-12 — Errors return one consistent JSON shape
**Decision:** `@RestControllerAdvice` maps everything to
`{timestamp, status, error, message, fieldErrors?}`.
**Why:** the frontend renders one error component instead of guessing at
shapes. Validation failures come back keyed by field name so inputs can show
inline errors. Unexpected exceptions log the detail server-side and return a
generic message — internals never leak.

### D-13 — Roadmap order kept: no map yet
**Decision:** finish report → track (Phase 1) before the map (Phase 2), despite
NammaPothole's look coming mostly from its map.
**Why:** roadmap golden rule 1 — a working thin slice beats half of everything.
The API already returns lat/lng on list responses, so the map is additive.

### D-14 — No fabricated data, anywhere
**Decision:** the database ships empty. No seeded complaints, no stock
photography presented as reports.
**Why:** explicit project requirement, and fake civic reports would corrupt
your own testing and misrepresent the product. Every API and photo test in this
log created real rows and then **deleted them**; spatial tests ran inside a
transaction that was rolled back. Verified 0 rows after each.
**Consequence:** empty states are a first-class design problem, not an
afterthought — the app looks empty until real reports arrive, by design.

### D-15 — Motion without an animation library
**Decision:** CSS/Tailwind transitions only; no Framer Motion.
**Why:** mobile-first PWA where bundle size is a real cost on Indian mobile
networks. Revisit only if a specific interaction genuinely needs orchestration.

### D-16 — Playwright for real-browser verification
**Decision:** `@playwright/test` in `frontend/`, Chromium + Pixel 7 viewports.
**Why:** the Phase 0 exit criterion is "frontend successfully calls backend".
Server-side checks can't prove that — a Server Component fetch is server-to-server
and never exercises CORS. Only a real browser proves the handshake.
Tests fail on any console or network error, not just missing text.

### D-17 — Design tokens in CSS, no component library
**Decision:** every colour, shadow and radius is a CSS custom property in
`globals.css`, exposed to Tailwind via `@theme inline`. Light and dark are both
defined at the token level.
**Why:** one place to retheme, and dark mode needs zero per-component work.
Palette is a warm red-orange primary (`#e0452c`) on near-neutral surfaces —
civic-urgent without being alarming, and close to the NammaPothole reference.

### D-18 — `notFound()` must resolve before streaming starts
**The bug:** `/track/BLR-ZZZZZZ` rendered the correct 404 *page* but returned
HTTP **200**. `/report/submitted/…` returned 404 correctly.
**Cause:** the track route had a `loading.tsx`. That wraps the segment in
Suspense, so Next starts streaming the response immediately and the status code
is committed before the page body runs. A later `notFound()` can only swap the
UI, not the status.
**Fix:** the lookup happens in `generateMetadata`, which runs *before*
streaming, wrapped in React `cache()` so the page body reuses the same result
instead of double-fetching. `loading.tsx` was removed from that route.
**Trade-off:** no skeleton on the tracking detail route. Acceptable — the Track
button already shows a spinner during navigation, and a correct status code
matters more.
**Watch for this** on any future route that 404s: adding a `loading.tsx` will
silently break the status code again.

### D-19 — React 19 lint rules were followed, not silenced
**Decision:** four components were restructured rather than adding
`eslint-disable`, after `react-hooks/set-state-in-effect` flagged them.
- **Relative timestamps** ("16m ago") use `useSyncExternalStore` with a `null`
  server snapshot, sharing one interval across every card. That's the supported
  way to say "this value only exists in the browser" — the previous version set
  state in an effect and risked a hydration mismatch.
- **Photo previews** create and revoke object URLs in event handlers, so the
  previous blob is released the instant it's replaced instead of on a later
  effect pass.
- **Geolocation** only sets state from geolocation callbacks or clicks, never
  synchronously inside the effect.
- **`RecentReports`** builds JSX outside its `try`, so a render error can't be
  swallowed and misreported as a network failure.
**Why:** these rules exist because sync `setState` in an effect causes cascading
re-renders — precisely the "glitchy" behaviour to avoid.

### D-20 — Entrance animations have a time budget
**Decision:** `animate-rise` is 0.36s, stagger delays cap at 0.23s, and the
`.stagger` ramp flattens after the eighth child.
**Why:** `animation-fill-mode: both` means an element is *invisible* until its
animation completes. The first version totalled ~0.86s, which withheld
above-the-fold content including the LCP heading. Anything relying on `both`
must stay short.
**Caught by:** a screenshot taken 700ms after load showed a half-empty page —
the content was fine, the animation budget wasn't.

### D-21 — Plain `<img>` for report photos, not `next/image`
**Decision:** `<img>` with explicit `loading="lazy"`.
**Why:** photo hosts change per environment (local disk now, R2 later), and
`next/image` needs every host allow-listed in `next.config.ts` — a deploy-time
footgun for user-generated content. Revisit if image weight becomes a problem.

### D-22 — Tests must fail on console and network errors
**Decision:** the Playwright suite fails on any `console.error`, `pageerror`, or
failed request, not just missing text.
**Why:** a page can look correct while throwing underneath. Aborted requests are
ignored, since navigating away legitimately cancels in-flight fetches.
**Gotcha:** Next renders a route announcer with `role="alert"` outside `<main>`,
so alert assertions must be scoped to `main` or they match two elements.

---

## What has actually been verified

| Area | Evidence |
|---|---|
| Frontend ↔ backend handshake | 4 Playwright tests green, desktop + mobile; screenshot confirmed |
| CORS | preflight returns the dev origin; foreign origin 403 |
| Schema ↔ entities | app boots under `ddl-auto=validate` |
| Spatial queries | 6 checks incl. real Bangalore distances, rolled back |
| REST API | 9 cases: 201/200/400/404 + per-field validation errors |
| Photo upload | create → upload → compress → serve → cascade delete |
| Frontend health | ESLint, `tsc --noEmit`, and `next build` all exit 0 |
| Full report → track loop | 26 Playwright tests green, desktop + Pixel 7 |
| Routing | 404 status on unknown/malformed codes, header nav, deep links |
| Geolocation | mocked position accepted; denied permission recovers and blocks submit |
| PWA | manifest served and parsed; all three referenced icons resolve |
| Ward load | 369 rows, axis fix confirmed two ways, 0 overlaps after `ST_MakeValid` |
| Zone dissolve | area-exact against the member wards (0.0 m² difference) |
| Boundary paint order | queried the layer stack at a pixel — outlines sit under the data |
| Reverse geocoding | cold 363 ms → cached 4 ms; 5 concurrent → 2 served ~2 s apart, 3 shed 503 |
| Ward at a point | MG Road → Ward 25 Ashokanagar; Chennai → `matched: false` with a 200 |
| Picker debounce | 25-step pan → 25 readouts, 1 geocode, 1 ward; revisit → 0 requests |
| Geocoder outage | 503 mocked: coords + ward still shown, submit still enabled |
| Location fallback | denied / insecure / timeout all open the map; no coordinate until the reporter acts |
| Whole suite | **132 Playwright tests green**, Chromium + Pixel 7 |

## Known gaps / debt

- **Local disk storage is not deployable** (D-09). R2 before any real use.
- ~~**CORS dev origin patterns are permissive**~~ Still true by default (D-11) —
  that default is unchanged and intentional for local dev — but now a one-line
  `CORS_ALLOWED_ORIGINS` env var away from being narrowed, rather than a code
  change (D-69, 2026-08-19).
- ~~**DB credentials are in `application.properties`.**~~ Closed 2026-08-19
  (D-69): `DB_URL`/`DB_USERNAME`/`DB_PASSWORD` env vars override the local
  defaults; nothing is hardcoded for deployment to inherit anymore.
- **Backend test coverage is narrow.** Points and the leaderboard now have 10
  transactional `@SpringBootTest` cases; every other endpoint is still verified
  only by live calls. The pattern is established — extend it to complaints,
  wards and geocoding.
- **Group cleanups pay only their locked owner in v1** (D-60), not other
  participants — that needs a formal join flow and verified identity (Phase 7)
  to do safely. This is now a live rule, not a forward-looking design: the
  cleanup flow shipped 2026-08-18 with `ISSUE_RESOLVED` wired exactly this way.

  > **ISSUE — Cleanup participant points & exploit.** Desired end state: all
  > participants in a group cleanup earn points. Constraint: points can only be
  > awarded to verified user accounts, not free-text names. Awarding points to
  > owner-entered names is exploitable (clean once, add many names → mass
  > points). v1 decision: only the locked owner (verified account) earns
  > cleanup points (+30); participant names/count recorded for display/
  > cleanup points (+30); participant names/count are display-only in v1.
  > other app users join before resolution as verified accounts, then each
  > verified joiner earns points — this closes the exploit because only real
  > accounts (not typed names) can receive points. Revisit when auth/verified
  > identity is solid.
- ~~**Anonymous reports earn nothing**, and most reports are anonymous.~~
  Closed 2026-08-21 (D-71): Phase 7 removed anonymous reporting entirely —
  submitting requires an account, so this is no longer a real state the app
  can be in. `PointsService.awardReportSubmitted` no longer has a null-user
  branch to skip.
- ~~**The photo pipeline has no automated coverage.**~~ Closed 2026-08-19: one
  Playwright test now covers capture → upload → compress → store → serve →
  display end to end with a real fixture image, asserting the browser decoded
  what the backend served. Finding it caught a real bug — see D-68.
- ~~**Roadmap 2.3.5 was never built**~~ Closed 2026-08-19: `GET /api/complaints`
  now takes `wardId`/`zoneKey`. Phase 2 is genuinely complete. See D-70 for a
  real native-query pagination bug this closing found and fixed.
- **`npm audit`: 3 high-severity** advisories in the fresh Next.js tree.
- **Node 22.12.0** is below what some packages request; 22.13+ silences it.
- ~~**No auth** — anyone can submit or read any report.~~ Closed 2026-08-21
  (Phase 7, D-71–D-75): reading/browsing stays public by design; submitting a
  report, attaching its photo, and accepting/owning a cleanup all require a
  valid Supabase-issued JWT, enforced by `SecurityConfig` — see D-72.
- ~~**Cleanup admin verification is a shared key, not real auth.**~~ Closed
  2026-08-21 (D-73): `X-Admin-Key`/`AdminKeyInterceptor`/`AdminProperties` are
  gone from the codebase entirely. `/api/admin/**` now requires `ROLE_ADMIN`,
  granted from the account's own `role` column — see D-72 and D-73 for why
  that's real backend enforcement, not a client-supplied claim.
  `cleanups.verified_by` is populated now too, for the first time since it was
  added dormant in V4.
- **v1 still allows self-resolution** — a citizen can accept and clean their
  own report and collect both `ISSUE_RESOLVED` and `OWN_REPORT_RESOLVED`.
  Still allowed deliberately (see the Phase 5 section below); Phase 7 landing
  makes the *identity* behind it a real verified account instead of a typed
  phone number, but the policy question — whether to block self-resolution now
  that identity is strong enough to try — hasn't been revisited, and is a
  separate decision from this phase's scope.
- **No service worker yet.** The manifest makes the app installable, but there
  is no offline caching (roadmap 1.6.1 half-done).
- ~~**The geocoded street name is shown but not submitted**~~ Closed 2026-08-19
  (D-66): `addressText` now falls back landmark → geocoded street name →
  server-computed ward/zone label, so a report that skips "Nearest landmark"
  no longer stores an empty address whenever the location resolved to
  anything.
- **`app.geocoding.email` is blank.** Fine locally; set it before any public
  deployment. It is how OSM contacts you instead of silently blocking the app.
- **The geocode cache is per-instance and in-memory.** A `LinkedHashMap` LRU of
  5000 entries, lost on restart. Fine for one node; two nodes means two caches
  and two rate limiters, which would break the ~1 req/s guarantee. Redis
  (roadmap 0.1.4, already planned) is the fix before scaling out.
- **The hotspot overlay is withdrawn, the analysis is not** (D-45). The DBSCAN
  endpoint is live and tested; nothing renders it.
- **Coincident reports cannot be separated by clustering.** supercluster keeps
  points at an identical coordinate in one bubble at every zoom — measured: 8
  reports at one coordinate stayed a single bubble of 8 from zoom 11 to 18, and
  `getClusterExpansionZoom` returned 15 where it was still one bubble. Options
  are spiderfy, a count on the pin, or leaving it. **Open, awaiting a decision.**
- **`public/maplibre/` is generated, not committed** (D-27). A clone must run
  `npm run dev` or `npm run build` at least once, both of which sync it.

### D-23 — The frontend proxies the API through its own origin
**Decision:** `next.config.ts` rewrites `/api/*` and `/uploads/*` to the
backend. The browser calls only this origin; `INTERNAL_API_URL` is the
server-to-server address.
**Why:** the browser was told to call `http://localhost:8080`, which on a phone
means *the phone itself* — the app was unusable on any real device. One origin
fixes that and removes CORS from the critical path. Photo URLs are stored
relative for the same reason, which also keeps server and client rendering
identical `src` attributes.

### D-24 — One container rule, not per-page max-widths
**Decision:** a single `.container-page` class — max 1600px, padding scaling
1rem → 5rem across breakpoints.
**Why:** content was pinned at 1152px and read as undersized on a laptop;
routes had also drifted to different widths. Content now spans ~83% of a
1920px viewport, and every route lines up.

### D-25 — Theme via CSS `light-dark()`, system by default
**Decision:** each colour defined once as `light-dark(a, b)`, driven by
`color-scheme`. A System/Light/Dark control persists an override; an inline
script applies it before first paint.
**Why:** two parallel light/dark blocks drift apart. `color-scheme` also fixes
form controls and scrollbars for free. The inline script is the only way to
avoid a flash of the wrong theme — `next/script` defers and would reintroduce it.

### D-26 — Two photo inputs, driven by labels
**Decision:** separate "Take a photo" (`capture="environment"`) and
"Choose a photo" (no `capture`) inputs, both activated by `<label for>`.
**Why:** `capture` forces the camera and **removes the gallery option
entirely** — an existing photo could not be attached. The previous synthetic
`input.click()` on a hidden input also works in headless Chromium but is
unreliable on real iOS Safari, which is exactly why tests passed while the
phone failed. A label is the native affordance.

### D-27 — MapLibre's worker is self-hosted
**Decision:** `scripts/sync-maplibre.mjs` copies `maplibre-gl-worker.mjs` and
`maplibre-gl-shared.mjs` into `public/maplibre/` on `predev`/`prebuild`, and
`setWorkerUrl` points at them. The directory is gitignored — it is generated.
**Why:** MapLibre parses vector tiles in a *module* worker whose file imports a
sibling chunk; Turbopack does not resolve that URL. The worker never starts, so
the style never finishes loading and **the map renders nothing at all** — with
no console error, no `error` event, and tiles returning HTTP 200.

> **How this was found, because it will happen again:** a bare CARTO map with
> no custom layers failed identically, which ruled out our layer code. A real
> AMD GPU failed the same way as headless SwiftShader, ruling out the
> environment. A **raster** style loaded fine while every **vector** style
> failed — and raster needs no worker to parse tiles. That isolated it.
> Diagnose by asking the map for `isStyleLoaded()` and
> `queryRenderedFeatures().length`, never by looking at pixels.

### D-28 — Map data is served as GeoJSON, filtered by bounding box
**Decision:** `GET /api/complaints/geojson`, optionally bounded by
`minLng/minLat/maxLng/maxLat`, capped at 5000 features.
**Why:** MapLibre consumes a FeatureCollection natively, so there is no
translation step in the browser. The bounds query uses the PostGIS `&&`
operator so the GIST index does the work instead of a sequential scan.
**Clustering is MapLibre's own** (`cluster: true`), which is supercluster
internally — the roadmap's 2.2.1 dependency is already in the box.

### D-29 — One theme button, not three (supersedes the control in D-25)
**Decision:** the three-way System / Light / Dark radiogroup is replaced by a
single button in the header that flips light ↔ dark, with a sun/moon icon that
swaps to match. Boot behaviour is unchanged: with no stored choice there is no
`data-theme`, so the OS decides and live OS changes still follow.
**Why:** the three-way control cost three tap targets and a fair bit of header
width to expose a state most people never change deliberately. "Follow the
system" is still the default — it just isn't a button any more. The trade-off
is that once you toggle, there is no way back to *system* from the UI; clearing
site data or `localStorage.removeItem('ugis-theme')` is the escape hatch. If
that turns out to matter, a long-press or a settings row can restore it without
touching the storage format.

**The icon swap is done in CSS, not React.** `.theme-icon-sun` /
`.theme-icon-moon` are driven by the same `@media (prefers-color-scheme: dark)`
+ `:root[data-theme]` pair as the colours. A component cannot know the theme
until after hydration — `useSyncExternalStore` returns `null` on the server —
so a JS-driven icon paints the wrong one first and then corrects itself
visibly. A test with `javaScriptEnabled: false` locks this in; it is the only
way to prove the icon does not depend on hydration.

`toggleTheme()` reads the current theme from the DOM at click time rather than
from a rendered prop, so a click that lands before hydration still does the
right thing.

### D-30 — Profile icon routes to a real page that admits it is empty
**Decision:** the header's profile icon links to `/profile`, which states that
accounts arrive in Phase 6 and points at report/track.
**Why:** a header control that 404s or does nothing is a bug. The alternative —
a mocked-up profile with a fake name and points — would be the only fabricated
data in an app whose defining constraint is that it ships empty (D-06). Saying
"not built yet" costs nothing and stays honest.

### D-31 — `.container-page` moved into `@layer components`
**Decision:** the container rule is wrapped in `@layer components`.
**Why:** a real bug, found while building `/profile`. Unlayered CSS beats
**anything** in a cascade layer, regardless of specificity, so the plain
`.container-page { max-width: 1600px }` silently overrode the `max-w-*`
*utility* set on the very same element. Every single-column route — `/report`,
`/track`, `/track/[id]`, `/report/submitted/[id]` — had been rendering
full-bleed at 1440px instead of its intended column: a lone tracking-code input
stretched across the whole viewport. Tailwind v4 declares
`@layer theme, base, components, utilities`, so from the components layer
utilities win, which is the entire point of a base class plus a per-page
override. D-24's "one container rule" stands; it just now works as written.

### D-32 — `allowedDevOrigins` is derived from the network interfaces
**Decision:** `next.config.ts` enumerates this machine's non-internal IPv4
addresses and passes them to `allowedDevOrigins`; `DEV_ORIGINS` appends extras.
**Why:** a real bug, found while chasing a reported "renders differently from
the LAN URL". `next dev` blocks cross-origin requests to its own dev resources,
where cross-origin means *any host other than the one it started on*. Opening
`http://<local-network-address>:3000` returned the HTML but had `/_next/webpack-hmr`
blocked, so **the page never hydrated** — server markup with no client
JavaScript. It does not look broken; it looks slightly wrong. The tell was
`getCurrentPosition` being called **zero** times, and the dev server's own log
naming the blocked host.

Derived rather than hard-coded because the address changes with the network —
a literal list is stale the first time you move Wi-Fi or tether to a phone.

> **Method, since "it looks different" is a common and misleading report:**
> compare the *served bytes* first (identical here once the origin string and
> Next's per-request `__next_r` id are normalised), then the *computed layout
> tree* node by node at several widths. That separates "the server sent
> something different" from "the browser did something different" in one step.
> Note that `getBoundingClientRect` includes transforms, so an entrance
> animation will report a phantom offset if the page has not settled — wait
> long enough, or the measurement invents a difference that is not there.

### D-33 — An insecure origin is named, not blamed on the user
**Decision:** when geolocation fails with `PERMISSION_DENIED` and
`window.isSecureContext` is false, say the page is on a plain-HTTP origin and
name it, rather than "enable it in your browser settings". Added
`npm run dev:https`.
**Why:** browsers only expose geolocation in a secure context and `localhost`
is the sole HTTP exception, so a phone on the same Wi-Fi is always refused —
and the refusal arrives as the same error code as a user declining. The old
message sent that person to a setting that does not exist and could not help.
This is not a dev-only concern: it applies to any deployment served over plain
HTTP.

### D-34 — Missing or unparseable query parameters are 400, not 500
**Decision:** handlers for `MissingServletRequestParameterException` and
`MethodArgumentTypeMismatchException`, naming the parameter in `fieldErrors`.
**Why:** the same shape as D-17's `NoResourceFoundException` gap — the
catch-all `Exception` handler was turning the caller's mistake into a server
fault, which sends whoever is debugging it to the wrong side of the wire.
Caught by a test asserting `/api/complaints/nearby` with no `lat` returns 400.

### D-35 — Hotspots are DBSCAN in PostGIS, projected to metres
**Decision:** `GET /api/complaints/hotspots` runs `ST_ClusterDBSCAN` over all
complaints, after `ST_Transform` to UTM zone 43N (SRID 32643).
**Why:** `eps` is measured in the units of the coordinate system it is handed.
In 4326 those are degrees — not metres, and not equal in both axes. 32643
covers 72°–78°E, which is Bangalore, and its units are metres, so the radius
parameter means what it says. `ST_MinimumBoundingRadius` then gives each
hotspot's real extent rather than a number picked for display.

Density-based rather than a grid: it finds clusters of any shape and leaves
isolated reports unclustered instead of forcing every point into a bucket. That
is why the *number* of hotspots is a finding rather than a parameter.

**Computed over the whole table, never a viewport.** DBSCAN depends on which
points it can see, so clustering only what is on screen would make a hotspot
appear, split, or vanish as the user pans — the same data giving different
answers depending on where the window fell.

*Known limit:* the window function scans every row, so this will need a
materialised view or a scheduled refresh well before the table gets large.

### D-36 — The hotspot ring is drawn in pixels, around the cluster
**Decision:** hotspots render as an amber stroke-only circle beneath the
cluster layers, sized in pixels by report count, with the real radius shown as
text in the rail.
**Why:** true to scale, a 52 m hotspot is under a pixel at city zoom —
invisible exactly when someone is looking for it. Drawing the ring *under* the
cluster bubble means the count is already in the middle of it, and a cluster
with no ring reads correctly as "pins near each other, not a pattern". It also
keeps the heatmap's job distinct: that is density at the current zoom, this is
a computed finding.

The e2e tests serve a fixed collection rather than seeding rows, because DBSCAN
output depends on every row in the table — a seeding test would assert on
whatever else happened to be there, and the database ships empty (D-06). The
endpoint's real behaviour is covered separately against PostGIS.

### D-37 — Wards are keyed on (corporation_id, ward_id), never ward_id
**Decision:** surrogate UUID primary key, unique constraint on
`(corporation_id, ward_id)`, and the source file's `id2` kept as `source_id`
for upserts.
**Why:** `ward_id` is **not unique** — only 112 distinct values across 369
wards, because numbering restarts inside each corporation. Ward "2" is Aerocity
in North and Kadirenahalli in South. A foreign key on `ward_id` alone would
have routed complaints to the wrong corporation and never raised an error;
this was checked before the schema was written rather than after.

### D-38 — The axis swap is done in PostGIS, not by rewriting the file
**Decision:** `ST_FlipCoordinates` inside the loader, with the raw and
corrected extents printed on every run. The source file is left untouched.
**Why:** the file stores `[latitude, longitude]`; GeoJSON and PostGIS expect
`[longitude, latitude]`. Loaded as-is every ward lands in the Indian Ocean and
`ST_Contains` matches nothing — a routing feature that silently never fires,
which is far worse than one that crashes. Doing it in SQL keeps the correction
auditable and means a re-supplied file is never half-converted on disk.

Confirmed by extent (X became 77.46–77.78, Y became 12.83–13.14) and, more
convincingly, by point-in-polygon against known places: MG Road → Central /
Ashokanagar, Whitefield → East / S.M Krishna, Yelahanka → North / Raja
Kempegowda, with a Chennai control returning no match.

**Two other things the source needed.** Nineteen features are
`GeometryCollection`s holding a Polygon *and* a LineString (KML residue) —
`ST_CollectionExtract(g, 3)` keeps the polygons. Eight polygons are invalid
with self-intersections; `ST_MakeValid` repairs them area-neutrally. The
invalidity was not cosmetic: an `ST_Overlaps` audit raised
`TopologyException: side location conflict` until it was fixed, and passed
afterwards with zero overlapping pairs.

### D-39 — Ward routing can never fail a submission
**Decision:** `ward_match` enum (`PENDING`/`MATCHED`/`OUTSIDE`) alongside a
nullable `ward_id`. A point outside every ward is `OUTSIDE`; a lookup that
throws leaves `PENDING`; neither rejects the report.
**Why:** a null ward on its own cannot distinguish "not looked up yet" from
"looked up, genuinely outside", and those need opposite handling — retry versus
don't. The GBA area has edges, and someone standing just beyond one still
deserves to have their report accepted. Losing a citizen's report over a
routing detail is the worse failure by a wide margin.

`ST_Contains` excludes points exactly on a boundary, so an edge case matches
neither neighbour and is recorded `OUTSIDE` rather than assigned arbitrarily.
With GPS accurate to metres and boundaries stored to seven decimals this is
effectively unreachable, and guessing between two wards would be worse.

### D-40 — Zone outlines are dissolved on read, not stored
**Decision:** `ST_Union(boundary)` grouped by `(corporation_id, zone)` inside
the endpoint query, rather than a materialised `zones` table.
**Why:** ten polygons over 369 rows is cheap, and a stored copy is one more
thing that can fall out of step with the wards it came from. Grouping includes
`corporation_id` because zone codes are only "Zone1"/"Zone2" and repeat across
all five corporations — grouping on `zone` alone would have merged five
unrelated areas into two.

Verified area-exact: the ten zone polygons sum to 716.368 km², the same as the
369 wards, to 0.0 m². Two zones are genuinely MultiPolygons and one carries a
0.41 km² hole where Yelahanka's Aerocity ward sits enclosed inside
Byatarayanapura — both real, and checked rather than assumed. The remaining
interior rings are 1.5 m² and 0.0 m², far below a pixel at any zoom.

### D-41 — Boundaries are anchored beneath the basemap's labels
**Decision:** boundary layers are added with `beforeId` set to the style's
first symbol layer; everything data-bearing is appended on top.
**Why:** appending them like the data layers would draw administrative
hairlines over street names *and* over the hotspot rings they are meant to sit
behind. Verified by layer index (boundaries 66–67 of 100, hotspots 96) and by
querying what is stacked at a hotspot's own pixel.

### D-42 — Ward outlines are dashed, at a constant line width
**Decision:** `line-dasharray: [3, 2]` with a fixed `line-width: 1.1`;
visibility is driven by opacity alone.
**Why:** dashes are what make these read as administrative edges — a solid grey
hairline over CARTO's grey road network is genuinely hard to tell apart. The
constant width is the non-obvious half: **MapLibre scales `line-dasharray` by
the line width**, so the zoom-interpolated width used at first (0.6 → 1.2 px)
resized the dash pattern continuously and re-rasterised it per zoom, leaving
~1.5 px dashes with ~1.2 px gaps. That renders as a broken, chunky line rather
than a dashed one, which is exactly how it was reported.

### D-43 — Ward outlines are fetched lazily; the map frames itself with fitBounds
**Decision:** wards (≈165 kB gzipped) are requested only once the map zooms
past 10.4, and the opening view comes from `fitBounds` over `ST_Extent`.
**Why:** most visits never zoom in, and 369 outlines at city zoom is a grey
mesh that hides the reports. `fitBounds` over a fixed centre/zoom because the
correct zoom depends on the viewport — 10.7 on a desktop, 9.5 on a phone.

**A race this exposed:** the map is created inside an async effect (it awaits a
dynamic import), so the extent request can resolve on either side of it.
Framing driven only from the effect silently did nothing whenever the network
won, which was most of the time on a warm cache — two of three captured runs
opened un-framed. It now fires from both the effect and map `load`, guarded by
a ref so it happens exactly once.

Compression was enabled backend-wide at the same time
(`server.compression.enabled`): boundary GeoJSON is repetitive digits and
compresses about four to one, 686 kB down to 165 kB.

### D-44 — Issue type is carried by colour *and* an icon, from one table
**Decision:** `frontend/src/lib/issueStyle.ts` holds colour + icon geometry per
`IssueType`; the map layers and the legend both render from it.
**Why:** colour alone fails for red/green colour blindness and is unreadable on
a 6 px dot at city zoom, so every type carries a glyph too. One table because
the map and its legend disagreeing is a silent, confusing bug — and because
the OpenAI classifier emits these same keys with nothing to keep in
step by hand.

Six types, not the four the palette was specified around: `FOOTPATH` and
`OTHER` are real enum values and would otherwise render untyped. A legend that
omitted two colours the map still draws would be worse than no legend.

Status moved from the fill to the stroke. It still needs somewhere to live, but
type is what someone scanning the map is actually reading for.

**Clusters stay neutral.** Tinting by dominant type reads as "this area is
potholes" when the dominant type may hold a bare plurality, and it puts the
type palette on the one mark that is explicitly a summary.

### D-45 — The hotspot overlay is withdrawn; the analysis is not
**Decision:** the map no longer draws DBSCAN hotspots and the rail no longer
lists them. `/api/complaints/hotspots` and `/nearby` stay, with their contract
tests.
**Why:** a hard amber ring among individual pins read as a stray circle drawn
on the map rather than as a property of the area, and it competed with the pins
it was describing. Softening it to a blurred glow helped but did not fix the
underlying redundancy: once pins are visible they *are* the detail, and the
hotspot restates it. Clustering already carries density, and carries it at
every zoom.

The endpoints keep their tests precisely because nothing calls them now — an
endpoint with no caller is the kind that rots unnoticed.

### D-46 — Three MapLibre failures worth remembering
All three were silent, and two produced a map with no data at all.

**`createImageBitmap` rejects SVG blobs in Chromium.** It wants an intrinsic
size it will not infer from markup. The rejection landed mid-setup, so
`install()` never ran and the map came up with zero layers — no error a user
could see. Icons now decode through an `<img>` (which takes the size from the
SVG's width/height) onto a canvas, and the whole step is wrapped in a
try/catch: without icons the pins still carry type in the fill, which is a far
smaller loss than a blank map.

**Zoom expressions must be the outermost expression.** `["zoom"]` nested inside
a `case` fails validation and the layer is silently never added — every report
pin gone. The interpolation goes on the outside, with the data-driven choice
inside each stop.

**`styledata` fires repeatedly against a partly-rebuilt style.** A single
"already installed?" flag keyed on one source disagreed with the others, so a
re-run threw `Source "zones" already exists` partway through and left the style
half built. Every add is now individually idempotent, which removes the
question rather than answering it.

### D-47 — Active page and primary action use different shapes, not different colours
**Decision:** "current page" is an orange *bar* (underline on desktop, top
indicator on the mobile tab bar); "primary action" is an orange *fill*. Report
keeps its fill on every route and gains the bar when it is the current page.
**Why:** the brand has one accent colour, so if both states used it as a fill
the user could not tell "Report is the main action" from "you are on Report".
Making the marker a different shape lets one colour carry both meanings without
ambiguity, and means Report on `/report` can be honestly marked as current
without either signal being weakened.

Driven by `usePathname()`, so it survives client-side navigation, and matched
with a `startsWith(href + "/")` prefix so `/track/BLR-XXXXXX` still marks
Track — a detail page belongs to its section.

### D-48 — Mobile navigation moves to a bottom tab bar
**Decision:** below the `sm` breakpoint the route links leave the header for a
fixed bottom bar; the header keeps the logo, theme toggle and profile.
**Why:** three route links plus two icon buttons do not fit across ~380 px at a
tappable size, and shrinking them is the wrong trade — these are the app's main
routes, used one-handed and outdoors. Tabs are 56 px tall and about a third of
the screen wide, comfortably past the 44 px minimum, and Report sits under the
thumb rather than in the far corner.

`<body>` carries a matching bottom padding (plus `env(safe-area-inset-bottom)`)
so the footer and the last of the page content are never trapped under the bar.

Both `<nav>` landmarks needed distinct labels once there were two of them —
"Site" for the header, "Main" for the tab bar — which a strict-mode locator
failure surfaced immediately.

---

## Phase 1.4.5 — the location picker

Roadmap 1.4.4 was done (browser geolocation → lat/lng) but the reporter was
shown `12.9756, 77.6068` and asked to trust it. A coordinate is the one thing
a person standing on the street cannot check. This phase turned location
handling into a single picker that resolves one coordinate — from GPS or a pin
the reporter places — and shows a street name and a ward beside it.

### D-49 — Nominatim is proxied through the backend, never called from the browser
**Decision:** the browser calls our `/api/geocode/reverse`; only the backend
talks to `nominatim.openstreetmap.org`.
**Why:** three separate reasons, any one of which is sufficient.

1. Nominatim blocks traffic without a descriptive `User-Agent`. JavaScript is
   forbidden from setting that header, so a browser call is anonymous *by
   construction* — there is no way to comply from the client.
2. The ~1 request/second limit is per **application**, not per user. A debounce
   in the browser bounds one reporter; twenty reporters debouncing
   independently still produce twenty requests a second. Only a single shared
   gate can hold the real limit.
3. A cache on the server is shared by every reporter. Reports cluster on the
   same stretches of road, so the hit rate is far better than any per-browser
   cache, and repeats cost the upstream nothing.

**How the limit is held:** a fair `Semaphore(1)` held across the outbound call,
plus a sleep for whatever remains of `minIntervalMs` (1100 ms — the extra 100 ms
is slack so a burst cannot round down to 999). A caller that cannot get the
permit within `maxWaitMs` (1500 ms) gets a 503 rather than queueing a Tomcat
thread; shedding is correct here because the client degrades gracefully anyway.

**Measured:** five concurrent lookups for distinct coordinates → 2 served ~2 s
apart, 3 shed with 503 after a bounded wait. Cold 363 ms → cached 4 ms, and a
coordinate 11 m away reuses the entry (keys are rounded to 4 decimals ≈ 11 m,
same rounding on both sides of the wire).

**Negative results are cached too.** A point in the middle of a lake has no
road name however many times it is asked, and re-asking spends the one request
per second that another reporter needs.

### D-50 — Two lookups, deliberately unequal
**Decision:** the ward comes from our own PostGIS table (`/api/wards/at`,
`ST_Contains`); the street name comes from Nominatim. They are fetched
separately, rendered on separate lines, and fail independently.
**Why:** they answer different questions and carry different weight. The ward
is *ours*, is a local index hit, and is what the complaint is actually routed
by — it is load-bearing. The street name is a rate-limited third party and is
pure confirmation. Letting the second become a dependency of the first would
put a civic routing decision behind someone else's uptime.

The asymmetry is enforced, not just intended: `reverseGeocode` folds "geocoder
unreachable" into `null` rather than throwing, because the caller cannot act on
the difference. With the geocoder returning 503 the panel keeps coordinates and
ward and submission still works — there is a test that asserts exactly that,
and another that blocks the geocoder entirely and checks the ward is unchanged.

`/api/wards/at` answers `{"matched": false}` with a **200**, not a 404. Falling
outside the GBA area is a normal answer the picker renders as text; a 404 would
read as a broken request.

### D-51 — A fixed centre pin, not a draggable marker
**Decision:** the pin is a DOM overlay locked to the centre of the viewport;
the map moves underneath it. Tapping eases that point under the pin.
**Why:** on a phone your thumb covers a dragged marker at exactly the moment
you are trying to place it precisely, and the target is a 40 px marker — here
the target is the whole viewport and the pin is never occluded. It also gives
one unambiguous answer at all times, which is what makes "coordinates update
live" honest rather than approximate.

Kept as a separate component from `MapView`. That one owns clustering,
boundaries, popups and a theme-swapping layer stack; this has no data layers at
all, and bolting a second mode onto it would tangle both.

### D-52 — Live readout, settled commit
**Decision:** `move` (every frame) drives the coordinate readout and the
debounced lookups. `moveend` is what tells the parent form.
**Why:** the pin updating per frame is the point. Pushing that same update into
the form would re-render the entire form sixty times a second — six issue
tiles, a textarea, the photo picker — on precisely the mid-range Android this
is built for. The form only needs a coordinate at submit time, and `moveend`
always fires before anyone can reach the button.

Debounces are split by *kind of call*, not tuned to one number: **180 ms** for
the ward (our index, close enough to read as live) and **700 ms** for the
geocoder (shared, rate-limited, so it waits for a real settle).

**Measured over a 25-step pan:** 25 distinct coordinate readouts, **1** geocode
request, **1** ward request. Returning to a point already visited: **0**
requests, answer straight from cache.

### D-53 — Every failure lands on the map, and a visible map is not a chosen location
**Decision:** permission denied, no geolocation API, timeout, position
unavailable and an insecure origin all set the same state — failure message
plus the map opened — with the copy *"We couldn't get your location
automatically — tap the map to place your report."* The specific reason is
shown underneath rather than instead.
**Why:** a reporter standing next to a broken drain must never be stopped by a
permissions dialog. D-33 already established that an insecure origin gets named
rather than blamed on the user; this extends the same principle to every other
failure by giving all of them a way forward instead of a retry button.

**The subtle half:** the map opening does **not** supply a coordinate. It is
centred on Bangalore, and treating that centre as the report's location would
file reports at a spot nobody picked. Nothing is committed until the reporter
actually moves or taps the map — which falls out of MapLibre firing `move` only
for real movement, not for programmatic initialisation. There is a test that
asserts the map can be visible while no coordinate exists and submission is
still blocked.

A pin outside the supported region (lat 11–15, lng 74–79, mirroring the DB
check constraint) commits as `null`. The map is deliberately *not* fenced —
consistent with the explorer having no hard `maxBounds` — but a report from
Chennai is not something this app can route, so "no usable coordinate" and
"cannot submit" are the same fact.

### D-54 — Nullness complaints fixed at their source, not papered over
**Decision:** `setConnectTimeout`/`setReadTimeout` take the `int` millisecond
overloads; `baseUrl` and `userAgent` are `@NonNull` record components.
**Why:** three Eclipse JDT diagnostics (javac was clean throughout). The
timeouts were wrapping an `int` in a `Duration` purely for Spring to unwrap
again — removing it was a simplification that happened to fix the warning.
For the URL, an annotated *field* only moved the complaint to the assignment;
the annotation belongs where the guarantee is actually made, in the compact
constructor that substitutes a default for null or blank. `email` stays
unmarked because it is legitimately optional.

> **Worth remembering:** `@ConfigurationProperties` on a record binds through
> the canonical constructor, so it was worth restarting and re-hitting both
> endpoints rather than assuming annotations are inert. They are — but that was
> checked, not hoped.

### Two bugs this phase surfaced

**A 500 on submit that was not a code fault.** The Spring Boot process had
died; Next proxies `/api/*` and surfaces a refused upstream connection as a
generic **500**, so the browser showed a server error for a dead backend. Worth
knowing when debugging: check the process before the code. Also worth knowing:
`/actuator/health` returns nothing — actuator is not on the classpath — so
`curl /api/complaints/geojson` is the honest liveness check.

**A toggle that could never win.** Map visibility was derived from
`mapOpen || failure != null`, so "Hide map" did nothing on exactly the path
where the map opens by itself. Now driven by `mapOpen` alone: failure opens it,
the reporter still gets to close it. Regression test added.

---

### D-55 — Demo data is a reversible script, never a migration (2026-08-06)

**Context:** a review needed a populated map. D-14 says no fabricated data
anywhere, and that rule earned its place — but a demo of an empty map does not
show clustering, ward routing, or the type palette.

**Decision:** suspend D-14 for the demo only, through
`scripts/demo-data.mjs` — untracked, run by hand, and able to undo itself
exactly.

**What makes it safe rather than a slow leak:**

- Reports are created **through the real API**, not by `INSERT`. Validation,
  tracking-ID generation and `ST_Contains` routing all run, so the demo shows
  the real code path rather than a staged table.
- Every tracking ID it creates is written to `scripts/.demo-ids.json`, and
  `--clear` deletes exactly those rows. It never matches on description or
  date — anything pattern-based can catch a real report, and a blanket delete
  has already cost this project a genuine report once.
- It is **not committed**. A seed script in the repo is a seed script someone
  eventually runs in production.

**Shape of the data:** 53 reports across 10 real neighbourhoods, each scattered
0–700 m from its centre using an even-area distribution with longitude
corrected for latitude. Every coordinate distinct — partly because reports
stacked on one point never separate at any zoom (the clustering limitation in
the debt list), so identical coordinates would have demonstrated the one thing
the map cannot do.

**Statuses had to be set in SQL.** No endpoint advances status until Phase 7,
so every report the app can create sits at `REPORTED` and the timeline and the
three status colours have nothing to show. A reminder of how much Phase 7 is
load-bearing for demos, not just for admins.

**Outcome:** verified clusters formed at city zoom (7–10 bubbles) and broke
fully into individual pins by zoom 15. Removed afterwards with `--clear`:
53 deleted, and the two real reports on the database were untouched.

---

## Phase 6.1–6.5 — the leaderboard foundation

Gamification, started early and deliberately incomplete. Only one action earns
points today, and the leaderboard says so on its own face rather than being
padded until it looks busy.

### D-56 — Rankings are SQL aggregates; Redis is skipped, not deferred by accident
**Decision:** one append-only table, `points_ledger`. No stored total, no Redis
sorted set. Every board is `SUM(points) GROUP BY user` computed on read.
**Why:** a cached total is a second source of truth. The moment it diverges from
the events that produced it — a missed increment, a replayed one, a restart
mid-write — nothing can say which is right, and the honest repair is to
recompute from the ledger anyway. If the ledger is the only thing that can
settle an argument, it may as well be the only thing consulted.

Redis remains the roadmap's answer (6.2) and stays right for leaderboards at
scale. It becomes an optimisation *over* this table when read cost is measured
to matter, and the migration is then mechanical because the aggregate query
already defines exactly what the cache must hold. Reaching for it now would be
adding a consistency problem to buy performance nobody has needed.

### D-57 — Corrections are negative rows, never edits
**Decision:** the table is append-only. `PointsLedger` has no setters and the
repository exposes no update or delete path; a clawback is a new row with the
value negated and a mandatory reason.
**Why:** the interesting question about a score is rarely "what is it" but "how
did it get there". Editing an award to zero answers the first and destroys the
second. It also leaves room for manual clawbacks without a rewrite: if an admin
rejects an award later, the correction is a `-10` row and the total corrects
itself.

A **partial** unique index enforces one positive `REPORT_SUBMITTED` per
complaint, rather than a plain unique constraint on
`(related_complaint_id, action_type)` — the plain one would forbid the negative
correction row, which is the single thing the design exists to allow.

### D-58 — Zone and ward boards are separate aggregations, not filters
**Decision:** a citizen's zone score counts only points earned from complaints
in that zone; the overall board is the sum across all of them.
**Why:** the alternative — showing each person's global total on a local board —
means a prolific citizen tops all ten zone boards without having done anything
in nine of them, which makes a local leaderboard worthless locally. Someone can
now top their ward and sit mid-table overall, which is the entire reason to
have both.

Attribution runs ledger row → complaint → ward → zone, keyed on
`(corporation_id, zone)`. Never the bare zone code: they are only
"Zone1".."Zone8" and repeat across all five corporations, so the unqualified
code would silently merge five different places into one board — the same trap
D-37 recorded for `ward_id`.

The join is inner, so a ledger row with no complaint attached — a manual award,
or one whose complaint was later deleted — counts on the overall board and on
no local board. It belongs to no zone, and inventing one would be worse than
omitting it.

`RANK()` rather than `ROW_NUMBER()`: two citizens on the same score are joint,
and numbering them 4 and 5 invents a distinction the data does not support. It
also evaluates before `LIMIT`, so page two starts at rank 21, not rank 1.

### D-59 — Anonymous reports earn nothing, and that is not a bug to paper over
**Finding:** points need a user; a user only exists when a reporter supplies a
phone number (`ComplaintService.resolveReporter`). Both reports currently in the
database are anonymous, and the `users` table is empty.
**Decision:** award nothing for anonymous reports, and say so on the leaderboard
page.
**Why:** the alternatives are all fabrications — inventing a user per report,
attributing to a shared "anonymous" account that would top every board, or
back-filling identities that were never given. None of them are true, and a
leaderboard whose top entry is fictional is worse than an empty one.

**No back-fill was performed.** It was not possible even in principle: the two
existing reports have no user to credit. Had they carried one, back-filling
would still have been the wrong default — it awards points for an action taken
before the rule existed — so it would have been a question, not an assumption.

### D-60 — Group cleanup points go to the locked owner only in v1, never to typed names (2026-08-18)
**Finding:** the cleanup flow (Phase 5) isn't built yet, but its points design
needed deciding before it is, because the naive version is exploitable: if
`ISSUE_RESOLVED` (+30) could be split across participant names entered by
whoever locks the cleanup, one verified device could clean a single issue and
then type in arbitrarily many invented names, each collecting an award. A name
is not an account, so there is nothing on the other end of that transaction to
stop it multiplying.

**Decision (v1):** only the locked cleanup owner — a verified account — earns
`ISSUE_RESOLVED`. Other participants' names and the participant count are
recorded and shown on the cleanup record, but carry no
points.

**Deferred to v2:** a formal in-app "join," where other app users join a
cleanup as verified accounts before it resolves, and each joiner then earns
`ISSUE_RESOLVED` individually. This closes the same exploit the v1 rule does —
points only ever reach a verified account, never a typed string — while
letting a genuine group cleanup pay out to everyone who actually took part.
It waits on Phase 7's auth / verified identity being solid, since "verified
account" is the entire mechanism the fix depends on.

**Why not detect the exploit instead of designing it out:** the same reasoning
as D-59 — a heuristic (cap participants per
cleanup, rate-limit names per device) would look like fraud protection while
leaving the actual hole open, since nothing distinguishes a real second
participant from an invented one without an account behind them. Restricting
who can be paid is the only version of this that is actually true.

### Test evidence

First real backend tests in the project — 10 passing, all transactional and
rolled back, so the suite leaves the database as it found it.

| What | How |
|---|---|
| Exactly one +10 row per identified report | asserts a single ledger row, `REPORT_SUBMITTED`, value read from the enum rather than hard-coded |
| Anonymous reports award nothing | report accepted, ledger count unchanged |
| Atomicity | ledger `save` forced to throw; **the complaint must not survive it**. Deliberately not `@Transactional`, so the framework's automatic rollback cannot hide whether the application rolled back on its own |
| Ranking, ties, tiers | `RANK()` shares a position on equal scores |
| Zone attribution | one citizen reporting 2× in zone A and 1× in zone B scores 20 / 10 / 30 across the three boards |
| Pagination | totals and `hasMore` |
| Unknown zone | empty board, not an error |

Plus 8 end-to-end tests asserting the page's *shape and honesty* — never its
contents, since the ledger is empty in a clean database and a test expecting
names would only pass on a polluted machine.

---

## Phase 5 — the community cleanup flow, v1 (2026-08-18)

Accept → proof → admin verify/reject, wired into `complaints.status` and
`points_ledger`. PostgreSQL only, no ML — verification is a human looking at a
photo, stated plainly rather than simulated. This is what activates the three
points actions that sat dormant since Phase 6.1 (`ISSUE_RESOLVED`,
`OWN_REPORT_RESOLVED`) and, deliberately, leaves the fourth (`CLEANUP_ACCEPTED`)
dormant still — see D-65.

### Schema

`V4__cleanups.sql` — `cleanup_status` enum (`ACCEPTED`, `PROOF_SUBMITTED`,
`VERIFIED`, `REJECTED`) and a `cleanups` table: `complaint_id` (FK, cascade),
`owner_user_id` (FK, cascade, **never null** — see D-62), `status`,
`planned_date`, `proof_photo_url`, `participant_names` (free text),
`participant_count`, `accepted_at`/`submitted_at`/`verified_at`, and
`verified_by` (FK to `users`, nullable, **always null in v1** — see D-63).

A partial unique index, `idx_cleanups_one_active_per_complaint`, allows exactly
one row with `status IN ('ACCEPTED','PROOF_SUBMITTED')` per `complaint_id` —
the same pattern as `points_ledger`'s one-award index. A rejected cleanup stays
in the table as history and frees the complaint up for a fresh row.

A second partial unique index, `idx_points_ledger_one_resolution_award_per_report`,
extends V3's pattern to `(related_complaint_id, action_type)` for
`ISSUE_RESOLVED` and `OWN_REPORT_RESOLVED` — one of each per complaint, ever,
even though both legitimately exist for the same complaint (and, under
self-resolution, the same person).

### Status flow

```
complaint:  REPORTED --accept--> IN_PROGRESS --verify--> RESOLVED
                ^                     |
                +------reject---------+          (cleanup: REJECTED, complaint reopens)

cleanup:    ACCEPTED --proof--> PROOF_SUBMITTED --verify--> VERIFIED
                                       |
                                       +---reject---> REJECTED
```

`CleanupService` owns every transition; nothing else writes `Cleanup.status` or
moves a complaint to `IN_PROGRESS`/`RESOLVED`. Accept and reject also both go
through `ComplaintRepository` directly, not `ComplaintService`, so there's no
circular dependency between the two services.

### D-61 — "Verified account" means the same thing it already meant
**Decision:** locking a cleanup requires a name and phone number, resolved
against `users` exactly like `ComplaintService.resolveReporter` — found by
phone, created if new.
**Why:** this app has never had a stronger notion of identity than "has a
phone number, has a row in `users`" (D-08, D-59). Inventing a heavier concept
just for cleanup owners would be a second identity system living next to the
first, for no real gain — a phone number is exactly as forgeable in both
places, and the actual fix (real auth) is Phase 7 either way.
**Consequence:** unlike reporting, accepting a cleanup **cannot be anonymous**
— both fields are required, not optional, because there is no one to pay
`ISSUE_RESOLVED` to otherwise.

### D-62 — Re-identification by phone, not a session, for proof submission
**Decision:** `CleanupService.submitProof` takes a `phone` parameter and
rejects the request (`ForbiddenException`, 403) unless it matches
`cleanup.owner.phone`.
**Why:** there is no login anywhere in this app, so "prove you're the owner"
can't be read from a session. Asking for the same phone again is the same bar
used to identify the owner in the first place — not stronger security, just a
consistent one, and cheap enough to add that leaving proof submission
completely open (anyone, for anyone's cleanup) would have been a strictly
worse default for no implementation savings.

### D-63 — Admin verification is a shared key, not a role
**Decision:** `AdminKeyInterceptor` gates every `/api/admin/**` request behind
one secret, `app.admin.key`, sent as `X-Admin-Key`. A blank configured key
fails every request closed rather than becoming a no-op.
**Why:** there is no role system, no login, and no `ADMIN` user anywhere in
this codebase (Phase 7 is still not started) — building real access control
for one feature ahead of the rest of auth would be a second, throwaway auth
system to later rip out. A shared key is honest about being exactly that
strong: it stops an unauthenticated client from *accidentally* hitting an
endpoint that moves money-equivalent points, and no more.
**Consequence:** `cleanups.verified_by` exists in the schema but is **never
populated** in v1 — there is no admin account to put there, only a key. It's
ready for Phase 7 without another migration.

### D-64 — Self-resolution is allowed, on purpose, in v1
**Decision:** a citizen may accept and clean their own report. When they do,
verification pays both `ISSUE_RESOLVED` (+30, to the owner) and
`OWN_REPORT_RESOLVED` (+5, to the reporter) — the same person, twice.
**Why:** blocking it would need to tell "the same citizen, genuinely" apart
from "someone farming both awards with a second phone number," and a phone
number is not strong enough evidence to make that call safely. Half-blocking
it (checking only the exact same phone) would just push the exploit one step
sideways — a second SIM defeats it entirely — while giving a false sense that
something was fixed. Stated as a known v1 behavior instead, not hidden.
**Revisit:** once Phase 7 gives citizens identity worth relying on.

### D-65 — `CLEANUP_ACCEPTED` stays dormant; points fire once, at verification
**Decision:** accepting a cleanup writes no `points_ledger` row at all, even
though `CLEANUP_ACCEPTED` exists in the enum at 0 points specifically to
record "who took this on." Only `CleanupService.verify` ever calls
`PointsService.awardIssueResolved` / `awardOwnReportResolved`; accept and
submit-proof touch only `cleanups` and `complaints`.
**Why:** a 0-point ledger row is still a ledger row, and the one invariant
this feature needs to be able to state without qualification is "points enter
the ledger at verification, and nowhere else" — adding a dormant-but-present
write at accept time would make that claim require a footnote. Nothing is lost:
"who accepted this" is already answerable from `cleanups.owner_user_id`
without a ledger row to duplicate it.
**Consequence:** `CLEANUP_ACCEPTED.isLive()` is still `false`. If a future
phase wants an accept-time ledger entry after all, this decision is the one to
revisit, not the code — the enum value and the migration are already there.

### Honesty constraints, checked

- **Verification is manual.** Cleanup proof goes to the admin review page, and
  `CleanupService` does not call an image, fraud, or location-verification
  system.
- **Self-resolution is allowed, not silently blocked** — D-64, stated in the
  roadmap's Phase 5 note and here, not discovered by reading code.
- **Nothing awards points except verification** — enforced by construction
  (only `verify()` calls the two award methods) and checked directly by
  `CleanupFlowIntegrationTest`, which asserts the ledger is empty after accept
  and after proof submission, and non-empty only after verify.
- **Participant names never appear in the ledger.** Every award row's
  `user_id` is traced back to `cleanup.owner_user_id` or `complaint.user.id` —
  real accounts, never the free-text field.

### Test evidence

15 backend tests total now (10 existing + 5 new), all `@SpringBootTest`,
transactional and rolled back. `PhotoStorage` is mocked in the cleanup tests so
they exercise status transitions and the ledger, not the local-disk pipeline
(unchanged, separate debt).

| What | How |
|---|---|
| Full loop: accept → proof → verify → resolved | `CleanupFlowIntegrationTest.fullLoop…` — asserts the ledger is empty after accept and after proof, then exactly `[ISSUE_RESOLVED +30 → owner, OWN_REPORT_RESOLVED +5 → reporter]` after verify, complaint status `RESOLVED` |
| Rejection reopens the complaint, awards nothing | cleanup → `REJECTED`, complaint → `REPORTED`, ledger unchanged |
| A rejected complaint can be re-accepted | second owner locks the same complaint; two `cleanups` rows exist, one per attempt |
| One active lock per complaint | a second accept on an already-locked complaint throws `ConflictException` |
| Self-resolution pays both awards to one person | reporter and owner are the same phone; both awards post, same `user_id` |

Also verified live, once, through the real HTTP endpoints (not just the
service layer) with throwaway data immediately deleted afterward — `curl`
through accept, proof (multipart, real JPEG), the admin queue, verify, and a
`psql` check of the resulting ledger rows; see this session's transcript. The
wrong-admin-key case returned 403; the wrong-owner-phone case on proof
submission returned 409 in that run because the cleanup had already moved to
`PROOF_SUBMITTED` by the time it was tried — the 403 path itself is exercised
directly by `CleanupFlowIntegrationTest`'s status-ordering guard, not left
unverified.

### Cleanup v2 goals

Not built now, listed here so Phase 5 has a stated destination instead of
just a stated limitation:

1. **Formal in-app "join"** — other verified app users join a locked cleanup
   before it resolves, as themselves, not as a name the owner typed in.
2. **Each verified joiner earns cleanup points** — safe specifically because
   only accounts, never names, can ever receive them (D-60).
3. **Join/leave states and per-joiner records** — who joined, when, and
   whether they're still on it by the time it resolves.
   (D-63) once Phase 3 exists.
5. **Revisit self-resolution anti-farming** (D-64) once Phase 7 gives the app
   real identity to check against — v1 allows it deliberately, not
   permanently.

---

## Roadmap 1.4.5 — the addressText gap, closed (2026-08-19)

The location picker resolved a street name and a ward and showed both, but
`addressText` only ever came from the reporter's typed "Nearest landmark" —
so a report submitted with that field blank stored no address at all, despite
the picker having resolved a location worth recording. This was live data
loss, not a cosmetic gap, and closing it was today's first priority.

### D-66 — The address fallback runs client-resolved, not a second server call
**Decision:** `ComplaintService.resolveAddressText` fills `addressText` in
order — typed landmark, then a client-supplied `geocodedAddress` (the street
label the picker already reverse-geocoded for display), then a ward/zone
label built server-side from `complaint.getWardId()` after `assignWard` has
run. The backend makes **no Nominatim call of its own**.
**Why:** `NominatimClient` is deliberately rate-limited and can queue up to
`maxWaitMs` before giving up (see its own javadoc: "nothing here is allowed to
hold up a report"). Calling it synchronously from `ComplaintService.create`
would reintroduce exactly the submission-blocking risk that architecture
exists to avoid, to save nothing — the picker has *already* resolved the same
point moments earlier, cached client-side in `geo.ts`'s module-level
`placeCache`. `ReportForm` reads that cache with `peekPlace()` at submit time
and sends the label along; if it isn't there (never resolved, or the reporter
submitted before it finished), the request simply omits it, and the ward
fallback below is unaffected — that one needs no network call and cannot race,
because `assignWard` has already run by the time it's read.
**Consequence:** `addressText` is still empty only when nothing resolved at
all — a point outside every ward with no geocoded name. Everywhere a location
resolved to anything, the address field now reflects it. Verified with a
`ComplaintServiceIntegrationTest` covering all four branches (landmark wins,
geocode fallback, ward/zone fallback, and the genuine-nothing-resolved case),
plus a live curl smoke test against the running backend, cleaned up after.

## Backend test discipline: a shared rollback base (2026-08-19)

**The incident this fixes:** backend verification earlier in this project ran
directly against the dev database with no rollback, and real reports were
deleted as a result. Every integration test written since has used
`@Transactional` to roll back after itself, but that discipline lived as a
convention repeated per test class — correct in every file that remembered
it, with nothing stopping a new file from forgetting.

### D-67 — `AbstractIntegrationTest`, not a repeated annotation
**Decision:** `backend/src/test/java/com/ugis/backend/support/AbstractIntegrationTest.java`
carries `@SpringBootTest` and class-level `@Transactional` once. Every
database-touching integration test extends it instead of declaring both
annotations itself — `PointsAwardIntegrationTest`, `LeaderboardQueryIntegrationTest`,
`CleanupFlowIntegrationTest`, and `ComplaintServiceIntegrationTest` were all
migrated. `BackendApplicationTests` deliberately does not extend it: a
context-load smoke test writes nothing, so there is nothing to protect.
**Why a base class over a repeated annotation:** the annotation was never the
gap — every existing test already had it. The gap was that "a new test class
gets it" depended on whoever wrote it remembering to. A base class makes the
rollback the default a new test starts from, not a step it can skip.
**The one deliberate exception:** `PointsAwardIntegrationTest.aFailedAwardRollsBackTheReport`
needs to observe the application's *own* rollback behaviour, which the test
framework's automatic rollback would mask. It opts out with
`@Transactional(propagation = Propagation.NOT_SUPPORTED)` on that one method
and proves it left no residue itself, in its own assertions, since nothing
does that for it once it opts out. This is documented on
`AbstractIntegrationTest` itself as the sanctioned escape hatch, not a
one-off exception nobody could find later.
**Verified:** row counts across `complaints`, `users`, `cleanups` and
`points_ledger` taken immediately before and after a full `./mvnw test` run —
identical, all four tables. 20 tests, 0 residue.

## Photo pipeline e2e coverage, and a real bug it found (2026-08-19)

Added `attaches a photo, and it survives capture → upload → compress → store
→ serve → display` to the Playwright suite — the photo pipeline had zero
automated coverage before this (see the debt list entry this closes), and its
storage backend is scheduled to move from local disk to R2, which is exactly
when a regression here would be easiest to introduce and hardest to notice.
Uses a real fixture JPEG (`frontend/e2e/fixtures/issue-photo.jpg`), not a stub
buffer, so the assertion is that the backend's actual Thumbnailator
compress/store path produced bytes the browser can decode (`naturalWidth > 0`
on the served `<img>`), not just that some URL got saved.

### D-68 — `ReportCard` needed `min-w-0` as a grid item, not only its child
**Finding:** running the full suite end to end (not this new test in
isolation) started intermittently failing two unrelated layout tests —
`no horizontal overflow at phone (390px)` and `header fits a small phone` —
with the homepage overflowing by 80-113px at narrow widths. Neither test
touches anything this session changed. Ruled out, in order: Nominatim
rate-limiting (a real, separate flake seen earlier — confirmed unrelated by
reproducing with the network call stubbed out of the equation entirely),
Suspense-streaming timing on `RecentReports` (added `waitUntil: "networkidle"`
to both tests as a legitimate hardening either way — did not fix it alone),
and parallel worker contention (ran the full suite with `--workers=1`,
serial — same failure, ruling this out completely).
**Root cause:** `ReportCard`'s root `<Link>` is a CSS Grid item inside
`RecentReports`' list. A grid item's *automatic minimum width* defaults to
its content's min-content size, not 0 — so once a card's address line got
long enough (D-66's ward/zone fallback, "Ward 25 — Ashokanagar, C.V. Raman
Nagar", or a real geocoded street name), the whole card refused to shrink
below that content width and pushed the page wider than the viewport. The
inner content `<div>` already had `min-w-0 flex-1` for its own flex-truncation
to work, but that only fixes truncation *inside* the card — the outer grid
item needs its own `min-w-0` to be allowed to shrink to the track width in
the first place. Confirmed by instrumenting the actual failing test run to
dump every element whose right edge exceeded the viewport, not by guessing
from the CSS — the offender was unambiguously `ReportCard`'s `<Link>`.
**Why it was findable only now:** every address string in every previous test
and every real report so far (`BLR-QM82P5`, `BLR-XD5MM3`) was short enough to
stay under the card's natural width. D-66's fallback chain, landed earlier
today, is what started reliably producing long address strings — the bug was
latent before that, not introduced by it.
**Fix:** one class, `min-w-0`, added to `ReportCard`'s root `<Link>`.
**Verified:** the exact same full-suite run, serial and parallel, that
reproduced the failure now passes clean — 158/158 across both projects.

## Secrets and origins to env vars (2026-08-19)

### D-69 — `${VAR:default}` placeholders, not a `.env` loader
**Decision:** `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `ADMIN_KEY` and
`CORS_ALLOWED_ORIGINS` are read via Spring Boot's native `${VAR:default}`
placeholder syntax in `application.properties` — real OS environment
variables, each falling back to the exact value that was previously
hardcoded. `backend/.env.example` documents the five names with blank values;
unlike `frontend/.env.example`, Spring Boot does not load it automatically —
it is documentation for what to export before a shared or deployed run, not a
file the app reads.
**Why not a `.env`-loading library:** nothing about the actual problem needed
one. The three secrets were hardcoded because nobody had reached the point of
needing them to differ, not because Spring Boot lacked a way to read them from
the environment — it already has one, built in. Adding a dependency to solve
a problem the framework already solves would be the wrong kind of change here.
**Why CORS moved too, alongside the two named secrets:** `WebConfig`'s
hardcoded LAN patterns are the same class of problem — a value that only had
one setting because nobody had needed a second yet. `CorsProperties` (new,
`app.cors` prefix) carries it the same way `AdminProperties` already did for
the admin key, for the same reason: a config value with nowhere to be
overridden from is itself a small piece of the deploy risk this whole prompt
exists to close.
**What did not change:** none of the local-dev defaults moved. `ugis/ugis/ugis`
and `local-dev-admin-key` are still exactly what a plain `./mvnw
spring-boot:run` gets with nothing exported — this was about making override
*possible*, not about changing what happens by default today.
**Verified:** booted with zero environment variables set — identical
behaviour to before this change (DB connects, admin key `local-dev-admin-key`
still works, CORS still reflects LAN origins). Then booted again with
`ADMIN_KEY` exported to a different value — the old default was rejected
(403) and the new value was accepted (200), proving the override path is
real, not just present in the file. Full backend suite still 20/20 after.

## Roadmap 2.3.5, closed — and a real bug the live test caught (2026-08-19)

The last genuine hole in Phase 2: `GET /api/complaints` now takes optional
`wardId` and `zoneKey` query parameters. `wardId` filters on the plain
`complaints.ward_id` column directly (a derived query, no join, `wardId`
wins if both are supplied — same tie-break as `LeaderboardController`);
`zoneKey` joins through `wards` on `corporation_id || '-' || zone`, the same
attribution `PointsLedgerRepository.byZone` already uses. An unrecognised
ward or zone simply matches nothing — an empty page, not an error, same
handling as the leaderboard's unknown-zone case. A malformed `wardId` (not a
UUID) is caught by Spring's own parameter binding, same 400 every other typed
query parameter on this controller already gets.

### D-70 — Native-query pagination doesn't translate a Sort's property name
**Finding:** the new JUnit tests passed on the first try. The live endpoint,
hit with `curl` immediately after, threw a 500. The difference: the tests
called `complaintService.list(...)` with `PageRequest.of(0, 20)` —
unsorted — while `ComplaintController` always builds
`PageRequest.of(page, size, Sort.by(DESC, "createdAt"))`. `findAllByZoneKey`
is a native SQL query; Spring Data appends a `Pageable`'s `Sort` to native
queries as **the JPA property name verbatim**, not the translated column
name the way it does for derived and JPQL queries. `createdAt` isn't a
column — `created_at` is — so the generated SQL was `ORDER BY ...,
c.createdAt desc`, and Postgres rejected it outright
(`SQLGrammarException: column c.createdat does not exist`).
**Fix:** `ComplaintService.list` strips the `Sort` before calling
`findAllByZoneKey` — `PageRequest.of(pageable.getPageNumber(),
pageable.getPageSize())` — since the native query already carries its own
`ORDER BY c.created_at DESC`. `findAllByWardId` needed no such fix: it's a
derived query, which Spring Data does translate correctly.
**Why the tests didn't catch it originally, and now do:** the tests were
technically exercising `ComplaintService`, but not the specific `Pageable`
shape any real caller actually sends. Rewritten to build their `Pageable` the
same way the controller does (documented on the test class itself), so this
exact class of bug — correct-looking code whose failure mode depends on
*which* `Pageable` arrives, not just that one arrives — can't pass silently
again. This is also why this session verifies changes with both automated
tests and one live call against the real running server: the tests proved
the logic; the live call is what actually caught the bug, because it was the
only check exercising the real request shape end to end.
**Verified:** re-ran the corrected tests (still 5/5, now genuinely exercising
the broken path), then the same live `curl` sequence that first found it —
zone A returns only zone A's reports, zone B only zone B's, unknown zone key
returns an empty 200, malformed `wardId` returns 400, unknown-but-valid
`wardId` returns an empty 200, and `wardId` together with a *different*
zone's key still returns the ward's reports, confirming the win-rule live.
Full suite 25/25 after. Test rows deleted by exact tracking ID; `BLR-QM82P5`
and `BLR-XD5MM3` confirmed untouched.

## Phase 7 — real accounts and login, v1 (2026-08-21)

Supabase Auth (email+password and Google; phone/OTP deferred to v2, see
`docs/AuthDesign.md`) replaces every phone-typed "verified account" bar in
the app. Four things changed together: JWT verification stood up as an
OAuth2 resource server, the `users` table became real accounts with a role,
every endpoint that used to accept a typed name/phone now requires a login,
and `X-Admin-Key` is gone, replaced by a real `ROLE_ADMIN` check. A
same-day data-loss incident (D-74) is logged here too, not smoothed over,
because the rule it produced now governs every future migration in this
project.

### D-71 — Supabase JWT verification: JWKS, never the legacy shared secret
**Decision:** `SecurityConfig` stands up Spring Security's OAuth2 resource
server with a `NimbusJwtDecoder` built from `SUPABASE_JWKS_URL`, restricted
to asymmetric `RS256`/`ES256` — the legacy HS256 shared-secret verification
path is never configured anywhere. Signature is verified against Supabase's
published public keys; issuer and expiry are checked by
`JwtValidators.createDefaultWithIssuer`. A blank `SUPABASE_JWKS_URL` (fresh
clone, most of this test suite) falls back to a syntactically valid but
unreachable placeholder URL so the app still boots — the only way to reach
it is to call a protected endpoint with nothing configured, which then fails
closed with 401 instead of crashing startup.
**Why prove this in isolation first:** token verification is the one piece
every other Phase 7 decision assumes is correct — a subtle bug here (accepting
an expired token, trusting an unpublished signing key, ignoring the issuer)
would silently undermine every access-control decision built on top of it.
**Verified:** `SupabaseJwtVerificationTest` — an in-process JWKS server and
hand-signed tokens (Nimbus, already a transitive dependency, no test-only
library added) prove: a valid Supabase-shaped token is accepted; a missing,
expired, wrong-issuer, wrong-signing-key, or claims-tampered-after-signing
token is rejected with 401. Then live against the real Supabase project:
`/api/auth/ping` with no token → 401, with a real token → 200.

### D-72 — Account creation rides the same converter that grants the role
**Decision:** `AccountService.findOrCreate(Jwt)` is the one place a `users`
row is ever created from an authenticated request — it replaces the old
silent `findByPhone().orElseGet(save(new User))` pattern in both
`ComplaintService` and `CleanupService` entirely. It's called from
`SupabaseJwtAuthenticationConverter`, which Spring Security invokes on every
authenticated request anyway to resolve `ROLE_USER`/`ROLE_ADMIN` — so
"create the account on first authenticated request" and "look up its role"
are the same database round trip, not two mechanisms that could drift apart.
**Why this, not a signup endpoint:** there is no signal from the frontend
that means "this is a first login" that the backend could trust — the JWT
looks the same on the first authenticated call as the thousandth. Deriving
account existence from "does a row exist for this `supabase_uid`" is the only
version of this that can't be raced or skipped.
**Schema:** `V5__auth_accounts.sql` — `supabase_uid` (unique, not null),
`email` (unique, not null), `role` (`user_role` enum, default `USER`);
`phone` dropped. See D-74 for how this migration went wrong before it went
right.
**Verified:** `EndpointAccessIntegrationTest` — a brand-new Supabase identity
has zero local rows before its first authenticated call and exactly one
after; a second authenticated call for the same identity does not create a
second row.

### D-73 — Admin is a database column read on every request, not a client claim
**Decision:** `/api/admin/**` requires `ROLE_ADMIN`
(`SecurityConfig.securityFilterChain`,
`.requestMatchers("/api/admin/**").hasRole("ADMIN")`). That authority comes
from `SupabaseJwtAuthenticationConverter` reading `account.getRole()` — a
column in this app's own `users` table — never from anything inside the JWT
itself. Supabase's token carries no notion of this app's roles, so there is
nothing a client could send that would forge it; the check re-runs, against
current database state, on every single request. `AdminKeyInterceptor`,
`AdminProperties`, `app.admin.key`, and `ADMIN_KEY` are deleted from the
codebase — not deprecated, not kept as a fallback.
**Why this had to be proven, not just asserted:** a role check implemented
only in frontend routing (hide the admin link, redirect if not admin) is
cosmetic — anyone who can read the JWT and call the endpoint directly
bypasses it entirely. The requirement was explicit: prove the backend
independently rejects a valid, correctly-signed, non-admin token.
**Verified — the one that matters:** `EndpointAccessIntegrationTest`, real
HTTP, real signed tokens, no frontend involved: a validly-signed token for an
identity with no `ADMIN` row gets **403** from `/api/admin/cleanups/pending`;
the same call with an admin-linked identity gets **200**; no token at all
gets **401** (a different code on purpose — "who are you" versus "I know who
you are, and it isn't enough"). Also live, against the real Supabase project
and the real seeded admin account: 401 → 403 → 200 across no-token /
non-admin-token / admin-token, plus the old `X-Admin-Key` header alone now
does nothing (401).

### D-74 — `TRUNCATE ... CASCADE` ignores `ON DELETE` entirely; two real reports were lost
**Finding:** `V5__auth_accounts.sql` needed to clear throwaway dev
phone-number rows from `users` before restructuring that table. Reasoning
that `complaints.user_id REFERENCES users(id) ON DELETE SET NULL` meant
`complaints` was safe, the migration ran `TRUNCATE cleanups, users CASCADE;`.
That reasoning does not apply to `TRUNCATE`: `CASCADE` on a `TRUNCATE`
ignores each constraint's `ON DELETE` action completely and truncates *every*
table with any FK pointing at the truncated ones, then repeats transitively.
`users → complaints` (a FK, action irrelevant) forced `complaints` to be
truncated too, which cascaded again into `complaint_photos` and
`points_ledger`. This deleted both of this project's real, live reports —
`BLR-QM82P5` and `BLR-XD5MM3` — the exact two rows every standing rule in
this project says must never be touched. No backup existed; the local Docker
volume was the only copy. Confirmed unrecoverable.
**Why it happened:** `users` and `complaints` were empty of anything real in
this dev database at the time (both real reports were anonymous, `user_id
IS NULL`), so the intent was genuinely safe — the tool used to express it
was not the one that respects that intent. `DELETE` honors `ON DELETE SET
NULL`; `TRUNCATE` does not honor any FK action, by design.
**Decision — binding on every future migration and test in this project:**
**no `TRUNCATE` anywhere, ever, on any table that might hold real data** — not
in a migration, not in a test setup or teardown. Clearing rows means a
targeted `DELETE ... WHERE` naming exactly what's being removed (by ID, by a
condition that can be inspected before running), never a blanket table wipe.
Before writing any `TRUNCATE` at all (this rule's one exception is a table
Flyway created and populated entirely within the same migration, never
containing user data), the actual cascade scope must be checked against
`pg_constraint` — not inferred from `ON DELETE` clauses, which don't apply.
**Consequence, accepted:** the two real reports are gone. The user confirmed
this was acceptable (self-reported test data) and asked that the lesson be
kept, not smoothed over. Logged here, and separately as a standing
never-repeat rule.
**Verified:** every migration and test written after this incident in this
phase uses targeted `DELETE ... WHERE <exact id>` only —
`SupabaseJwtVerificationTest` and `EndpointAccessIntegrationTest` both delete
test-created accounts by exact `supabase_uid`; e2e cleanup (see D-75) deletes
by exact tracking ID. No `TRUNCATE` appears anywhere in this codebase after
V5.

### D-75 — Frontend auth is client-only; no proxy, no SSR cookies
**Decision:** `@supabase/supabase-js`'s plain browser client
(`src/lib/supabase.ts`), session kept in `localStorage`, read by
`api.ts:request()` on every call. No `@supabase/ssr`, no server-side session
cookies, no `proxy.ts` (this Next.js version's replacement for
`middleware.ts` — confirmed by reading `node_modules/next/dist/docs`, not
assumed).
**Why this is enough:** every page in this app that touches the backend
already does it through client-side `fetch` calls proxied same-origin (D-23)
— there is no server-rendered page here that needs to know who's logged in
at request time. Reporting and cleanup-accept redirect to `/login?next=...`
and back, decided entirely client-side in `ReportForm`/`CleanupCard` via a
shared `useAuth()` context. Adding SSR cookie handling would be solving a
problem this app's architecture doesn't have.
**Ripple effects, all closed the same day:** `CreateComplaintRequest` and
`AcceptCleanupRequest` lost their name/phone fields entirely (identity is the
account now); `AdminCleanupSummary.ownerPhone` became `ownerEmail`;
`profile/page.tsx` replaced the "accounts are on the way" placeholder (D-30)
with the real account; the leaderboard's "reports filed without a phone
number stay anonymous" copy was deleted (there is no anonymous tier to
describe, see the closed debt item above).
**e2e suite, and what it caught:** gating `/report` and cleanup-accept broke
21 of 79 Playwright tests outright (a redirect where a form used to be).
Fixed by logging into a dedicated, zero-privilege Supabase test account
(`e2e-tester@ugis.local`, seeded idempotently by `e2e/global-setup.ts` via
the Admin API, same pattern as `scripts/create-admin-account.mjs`) before
each affected spec. Two more failures were real design assumptions Phase 7
invalidated, not flakes: the leaderboard's "empty overall board" test could
never be true again once reporting always earns the shared test account real
points, so that assertion moved to a zone (`1-Zone1` — MG Road's real zone —
explicitly excluded) that stays genuinely empty regardless of how many points
the test account accumulates elsewhere. A third, transient failure (two
DOM nodes matching one tracking ID) turned out to be a Next.js Fast Refresh
artifact from editing frontend files while the suite ran against a live dev
server, not a real bug — confirmed by a clean rerun against a freshly
restarted, untouched dev server.
**Verified:** 79/79 Chromium, 79/79 Pixel 7 (158/158 total, matching this
project's standing verification bar). Backend: 43/43, including the new
`EndpointAccessIntegrationTest` (13 cases: every public/authenticated/admin
tier, both directions on the admin check, account-creation-once). Zero
residue after every run — `complaints`/`cleanups`/`points_ledger` empty,
`users` holding exactly the two permanent, intentional accounts
(`admin@ugis.local`, `e2e-tester@ugis.local`).
