# Run locally with Docker (offline database)

A full copy of the Spotix data in a local PostgreSQL 17 + PostGIS container, so
the app can run on your laptop without Supabase. Nothing here contains secrets:
the database password is generated into `docker/.env.local`, which git ignores.

What you get: the same tables, indexes and 12 Flyway migrations as Supabase,
300 reports, 369 wards, 59 users, and the 15 login records, stored in a local
`auth` stub schema.

What you do not get: working sign-in. Logins are checked by Supabase, so the
login and demo-login buttons need internet. The map, reports, leaderboard and
statistics work offline.

## One-time setup

1. Docker Desktop must be running.
2. Put the two dump files in `docker/seed/` (the folder is gitignored because the
   auth dump contains password hashes):
   - `public-schema-and-data.sql`
   - `auth-data.sql`

   They live in your Supabase backup, e.g.
   `C:\PROJECTS\_backups\supabase-backup-2026-10-08\`.

## Start and seed

From the repo root, in PowerShell:

```powershell
.\scripts\make-local-seed.ps1
```

or in Git Bash / Linux / macOS:

```bash
bash scripts/make-local-seed.sh
```

The script creates `docker/.env.local` with a random password if it is missing,
starts the `spotix-db-local` container, waits until it is healthy, then drops and
recreates **only the local** database and restores everything in one transaction.
It is safe to re-run any time to reset the local data. It never connects to Supabase.

It ends by printing row counts (expect `complaints = 300`, `wards = 369`,
`users = 59`, `auth.users = 15`, `flyway migrations = 12`).

## Stop, start, wipe

```bash
# stop (data is kept in the Docker volume)
docker compose --env-file docker/.env.local -f docker-compose.local.yml stop

# start again, no re-seed needed
docker compose --env-file docker/.env.local -f docker-compose.local.yml up -d --wait

# wipe everything: container AND the data volume (then run the seed script again)
docker compose --env-file docker/.env.local -f docker-compose.local.yml down -v
```

## Port

The database listens on `127.0.0.1:5433` by default (this computer only, not the
network). The older `db` service in `docker-compose.yml` also uses 5433, so do not
run both at once. If 5433 is taken, set `LOCAL_DB_PORT=5434` (or any free port) in
`docker/.env.local` and use that port below.

## Backend settings

Set these as environment variables for the backend process (or in `backend/.env`).
The password is the `LOCAL_DB_PASSWORD` value in `docker/.env.local`.

| Variable | Value |
|---|---|
| `DB_URL` | `jdbc:postgresql://127.0.0.1:5433/spotix` (use your `LOCAL_DB_PORT`) |
| `DB_USERNAME` | `spotix` (`LOCAL_DB_USER`) |
| `DB_PASSWORD` | the `LOCAL_DB_PASSWORD` value from `docker/.env.local` |
| `SUPABASE_URL` | leave blank for fully offline use |
| `SUPABASE_JWKS_URL` | leave blank for fully offline use |
| `SUPABASE_SERVICE_ROLE_KEY` | leave blank |

With the Supabase values blank the backend still starts and serves all public
endpoints; anything that needs a signed-in user answers 401.

PowerShell example (set for this window only, then start the backend):

```powershell
cd backend
$env:DB_URL = "jdbc:postgresql://127.0.0.1:5433/spotix"
$env:DB_USERNAME = "spotix"
$env:DB_PASSWORD = "<value from docker/.env.local>"
.\mvnw.cmd spring-boot:run
```

On startup, Flyway should log that it validated 12 migrations and that the schema
is up to date, with no migration applied.

## Frontend settings

For offline use, these two values in `frontend/.env.local` can be left blank
(`frontend/src/lib/supabase.ts` is written so a blank value only fails at the
moment someone tries to sign in). This blank-frontend setup has not been tested yet:
if a page errors, put the real values back and use the app online.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Keep `INTERNAL_API_URL=http://127.0.0.1:8080` and `INTERNAL_ML_URL` pointing at your
ml-service. The "Fill with AI" step still needs internet, because the ml-service calls OpenAI.

## What the seed script does (for reference)

1. Creates the PostGIS extension (version 3.5 here; Supabase has 3.3.7).
2. Creates a stub of `auth.users` and `auth.identities` (`docker/local-auth-stub.sql`).
3. Loads `auth-data.sql`, then `public-schema-and-data.sql`, removing only the
   `CREATE SCHEMA public;` line and the `spatial_ref_sys` data block on the fly.
   The seed files are never edited.
4. Stops at the first error and rolls everything back (`ON_ERROR_STOP`, single transaction).
