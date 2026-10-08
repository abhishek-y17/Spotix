# Spotix deploy steps: switch to the new Supabase project

This is a checklist for pointing the live Spotix deployment at the **new** Supabase
project (`kidlzxjopgeplsfduqla`). It contains no secret values. Every value is
copied from a dashboard or from your local, gitignored env files.

Where the values come from on your computer:

- `NEW_SUPABASE.env` (repo root, gitignored) has the new project's URL, anon key,
  service-role key and database login.
- `backend/.env` and `frontend/.env.local` already hold the new values and were
  tested locally.
- The previous (old-project) values are saved in
  `C:\PROJECTS\_backups\env-before-new-supabase\` (outside git). That folder is also
  your rollback source.

The old project (`gfakqqhhxdatxzuwauhh`) is **not** changed by any step below.
UGIS-M3 still uses it.

## Before you start

1. New Supabase, **Authentication, URL Configuration**: Site URL and Redirect URLs
   are already set (done by you). Re-check that the Vercel production domain is in
   Redirect URLs.
2. Have these tabs open: Render (`spotix-ml`, `spotix-backend`), Vercel (`spotix`), and
   the new Supabase project.

## Order of work

Do the services in this order: **Render `spotix-ml`, then Render `spotix-backend`, then Vercel.**

> **Expect a few minutes of downtime.** Saving environment variables on Render restarts
> the service, and the free instances then cold-start (about 1 minute or more). The
> backend must finish restarting before the site works again. The site will not show
> data or accept logins until the backend and the Vercel redeploy are both done.

### 1. Render, service `spotix-ml`

URL: `https://spotix-ml.onrender.com`. The classifier needs no Supabase values.

| Variable | Value / where it comes from |
|---|---|
| `OPENAI_API_KEY` | Your OpenAI key. Already set, no change needed. Check it is present. |
| `OPENAI_MODEL` | `gpt-5.4-nano` (same as local). Already set. |

Nothing to change here for the Supabase switch. Check that `/health` returns `ok`:
`https://spotix-ml.onrender.com/health`.

### 2. Render, service `spotix-backend`

URL: `https://spotix-backend-wnzv.onrender.com`. Environment, edit these variables,
then **Save Changes** (Render restarts the service).

| Variable | Where the new value comes from |
|---|---|
| `DB_URL` | Supabase, Connect, **Session pooler**, in JDBC form: `jdbc:postgresql://aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require`. Port 5432 only (not 6543). Same as `NEW_DB_URL` in `NEW_SUPABASE.env`. |
| `DB_USERNAME` | `postgres.kidlzxjopgeplsfduqla`. Same as `NEW_DB_USERNAME`. |
| `DB_PASSWORD` | The new project's database password. Same as `NEW_DB_PASSWORD`. |
| `SUPABASE_URL` | `https://kidlzxjopgeplsfduqla.supabase.co`. Same as `NEW_SUPABASE_URL`. |
| `SUPABASE_JWKS_URL` | `https://kidlzxjopgeplsfduqla.supabase.co/auth/v1/.well-known/jwks.json`. The new project signs with ES256, which the backend accepts. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase, Project Settings, API, `service_role` key. Same as `NEW_SUPABASE_SERVICE_ROLE_KEY`. Server-side only. |
| `CORS_ALLOWED_ORIGINS` | Your Vercel production origin, e.g. `https://<your-vercel-domain>` (comma-separate more than one). No trailing slash. Leave as is if it is already correct. |

After the restart finishes, open
`https://spotix-backend-wnzv.onrender.com/api/health` (should show `"status":"UP"`) and
`https://spotix-backend-wnzv.onrender.com/api/complaints/stats` (should show `"total":300`).
In the Render logs you should see Flyway report **"Schema public is up to date. No migration
necessary."**. If it tries to apply migrations, stop and check `DB_URL`.

### 3. Vercel, project `spotix`

Settings, Environment Variables (Production). Edit these:

| Variable | Value / where it comes from |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://kidlzxjopgeplsfduqla.supabase.co`. Same as `NEW_SUPABASE_URL`. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase, Project Settings, API, `anon` key. Same as `NEW_SUPABASE_ANON_KEY`. Safe for the browser. |
| `INTERNAL_API_URL` | `https://spotix-backend-wnzv.onrender.com`. Unchanged, check it is set. |
| `INTERNAL_ML_URL` | `https://spotix-ml.onrender.com`. Unchanged, check it is set. |
| `NEXT_PUBLIC_API_BASE_URL` | Leave **empty** (the frontend calls its own origin). |
| `NEXT_PUBLIC_DEMO_EMAIL`, `NEXT_PUBLIC_DEMO_PASSWORD` | Optional. Only a fallback if demo sign-up fails. Leave as is, or set to a shared demo account that exists in the new project. |

`NEXT_PUBLIC_*` values are baked in at build time, so **saving them is not enough:
go to Deployments and press Redeploy on the latest production deployment**
(untick "Use existing Build Cache").

### 4. Check the live site

1. Home page numbers: reports 300, resolved 34.
2. Map shows 300 reports; the leaderboard lists citizens.
3. Press **Explore as a demo citizen**. It should sign in (it creates a demo account in the new project).
4. In Report, upload a photo and press **Fill with AI**. It should return a classification.
5. Log in with an existing account. The restored accounts keep their old passwords.

Anyone who was logged in before the switch will be signed out and must log in again,
because old-project sessions are not valid in the new project.

## Notes

- **`INTERNAL_SERVICE_SECRET`:** the current code does not use a shared internal secret
  (nothing reads it, and the ml-service has no auth header check). Do not add it in the
  dashboards. There is nothing to rotate or keep in sync across the three services.
- **Supabase Storage** is not used. Photos are static files under `frontend/public/seed`.
- **GitHub keep-warm workflow** pings the backend and ml-service health URLs and needs no change.

## Roll back

If something fails after the switch, put the old values back, in the same order:

1. Open `C:\PROJECTS\_backups\env-before-new-supabase\` and read the old values from
   `backend\.env` and `frontend\.env.local`. These files are outside git.
2. Render `spotix-backend`: restore `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `SUPABASE_URL`,
   `SUPABASE_JWKS_URL`, `SUPABASE_SERVICE_ROLE_KEY`. Save and wait for the restart.
3. Vercel: restore `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then Redeploy
   (without build cache).

The old project was never modified, so it is intact and works again as soon as the old values are back.
