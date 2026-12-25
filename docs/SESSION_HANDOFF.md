# Spotix — Session handoff (August 2026)

> **Historical record.** Working notes from the first build. "UGIS-M³" was the
> project's first codename. For the current state see the
> [roadmap](roadmap.md) and the [technical reference](TECHNICAL_REFERENCE.md).


Paste (or adapt) this at the start of a new coding session. Fill in `HEAD` and "Today's task" before running.

---

Continuing work on **UGIS-M³**, a citizen civic-issue reporting platform for Bengaluru / Greater Bengaluru Authority (GBA).

**Project root:** `C:\PROJECTS\spotix` (monorepo: `backend/` Spring Boot, `frontend/` Next.js, `ml-service/` FastAPI OpenAI classifier, `docs/`).
**Stack:** Java 21 / Spring Boot · PostgreSQL + PostGIS (via Docker) · Next.js 16 / React 19 / Tailwind / MapLibre · Supabase Auth (asymmetric JWT) · local disk photo storage for dev · FastAPI OpenAI classifier.
**HEAD:** `<fill in — git rev-parse --short HEAD>` on `main`. **Confirm clean + pushed before starting.**

## FIRST — read these, in this order (they are the source of truth, not this file)
1. `docs/PROCESS.md` — the decision log (D-01…D-75+), the "Where the build actually is" status table, verified-evidence table, and debt list. **This is authoritative for current state.**
2. `docs/roadmap.md` — phase plan with ✅ markers on completed subtasks.
3. `docs/ENVIRONMENT.md` — every env var (backend + frontend), purpose, source, public-vs-secret. No real values.
4. `docs/auth-design.md` — the approved auth spec (Phase 7).
5. `docs/BUGS_AND_FIXES.md` — known bugs, fixes, and deferred items.
6. `README.md` — API tables, routes, testing, status.
7. `frontend/AGENTS.md` — **required:** read `node_modules/next/dist/docs/` before writing Next.js code; this version has breaking changes vs training data (e.g. `middleware.ts` → `proxy.ts`).

Do not restate or duplicate those files' content into new files — point to them and keep them current.

## How to run / verify
```
cd backend  && ./mvnw -o spring-boot:run     (wait ~7s)
cd frontend && npm run dev
```
- Verify backend is up with: `curl http://localhost:8080/api/wards/extent`  (NOT `/actuator/health` — actuator isn't on the classpath).
- If a report submit returns 500, check the backend process is actually alive first: Next proxies `/api/*` and surfaces a refused upstream connection as a generic 500.
- Docker Desktop must be running (Postgres + PostGIS live in the `ugis-m3_ugis-db-data` named volume).

## STANDING RULES — do not violate
- **NO dummy or seeded data anywhere.** The DB ships empty. The 369 rows in `wards` are real GBA reference data (loaded from the committed GeoJSON) and must be kept. Permanent seeded accounts: `admin@ugis.local`, `e2e-tester@ugis.local` — leave them.
- **NEVER blanket-delete.** No `DELETE` without an explicit `WHERE` on a specific id/uid/tracking-id. **NEVER use `TRUNCATE`** in migrations, tests, or anywhere — `TRUNCATE ... CASCADE` ignores `ON DELETE` actions and wipes every FK-linked table (this happened once, V5, and destroyed real reports — see D-74). Before any destructive operation: list the exact rows first, save a restore statement, then delete by id, then verify counts.
- **Back up before destructive migrations** (`pg_dump`) — there is no automatic snapshot/PITR on the local Docker volume.
- **Do not touch the user's real reports** by blanket operations. Delete only rows you created, by exact id.
- **Report findings and let the user choose** on anything ambiguous or destructive. Don't make UI/interaction changes that weren't asked for.
- **Secrets:** real keys live only in gitignored `backend/.env`, `frontend/.env.local`, and `CREDENTIALS.md` (repo root, gitignored). `service_role`/secret key is BACKEND-ONLY, never in frontend, never `NEXT_PUBLIC_`. `.env.example` files hold names only, blank values. Never commit a real secret; if one is ever found committed, it must be rotated in Supabase.
- **Auth:** verify Supabase JWTs via the **asymmetric JWKS** approach (`SUPABASE_JWKS_URL`), RS256/ES256 only. The legacy HS256 shared-secret path is deprecated — do NOT wire it.
- **Admin role** is read from the `role` column in Postgres (keyed off verified `supabase_uid`), NEVER from a JWT claim. Enforce all gating on the BACKEND — frontend role checks are cosmetic only.
- **Test discipline:** extend `AbstractIntegrationTest` (`@SpringBootTest` + class-level `@Transactional` rollback) so tests leave zero residue. Tests making real HTTP calls (which rollback can't reach) must clean up by exact id/uid. Do NOT write tests that assert fragile absolute positions/counts against live-accumulating data.
- Dev DB credentials `ugis/ugis/ugis` are local-only and must not survive to deployment.

## CURRENT STATE (authoritative detail in PROCESS.md — this is the summary)
**Done and working end-to-end:**
- **Phase 0–1:** environment, monorepo, report→track loop, tracking IDs, photo pipeline (capture → compress → local-disk store → serve → display), PWA, responsive.
- **Phase 2:** MapLibre map with markers/popups, supercluster clustering, heatmap; **369 GBA wards** loaded (axis-fix + geometry repair + ward_id-not-unique handled); `ST_Contains` complaint→ward routing with ward_match enum; DBSCAN hotspots (projected to UTM 43N so radius is metric); ward/zone complaint filter (2.3.5); zone/ward boundary overlays + fit-bounds viewport.
- **Location picker:** GPS + map-pin fallback + Nominatim street name (backend-proxied) + ward label; addressText persists geocoded name when landmark blank.
- **Leaderboard (Phase 6 foundation):** `points_ledger` (append-only), report = +10 (live), cleanup verification points, Overall/Zone/Ward boards with tiers (Rookie/Contributor/Guardian/Champion). No Redis (Postgres SQL aggregation).
- **Community cleanup (Phase 5 v1):** accept (one owner lock) → planned time (announced to others) → proof photo → admin verify/reject → points on verification only (owner +30, reporter +5, never free-text participant names). Participant count derived from names.
- **Auth (Phase 7 v1):** email+password + Google (Supabase); phone/OTP is a designed-but-disabled v2 slot. JWKS verification, accounts linked by supabase_uid, role column. Backend-enforced gating: public (map/hotspots/browse/track/leaderboard) / authenticated (report, cleanup accept, profile) / admin-only (cleanup verify). X-Admin-Key removed. **Admin is verify-only:** cannot report (403), cannot accept cleanups (403), excluded from leaderboards.
- **Profile:** "my activity" — reports filed + cleanups owned (self-scoped from JWT).

**Not started / blocked:**
- **OpenAI classifier integration:** current hackathon focus. This is the only AI layer for Spotix; separate CV model training/fraud verification is out of scope.
- **Deployment:** not started. Secrets are documented as env vars; production photo storage remains a deployment task.
- **Cleanup v2:** formal in-app participant accounts and approval flow are optional and should follow `username.md` if adopted.
## Known debt / watch-items (see PROCESS.md debt list for full)
- sharp: 3 high-severity advisories in the prod dependency tree.
- Node 22.12.0 below what some packages request (works fine).
- Geocode rate limiter is per-process (Nominatim ~1 req/s per app) — two backend instances = policy violation.
- No service worker yet (manifest only).
- Two test reports (BLR-QM82P5, BLR-XD5MM3) were lost in the V5 incident; recreate if needed.

## Today's task
<describe here>
