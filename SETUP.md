# Set up Spotix

This runs the whole project on your own computer: database, backend, frontend and
photo classifier. Commands start from the repository root unless they say
otherwise.

## You need

- JDK 21
- Node.js 22.13 or later, with npm
- Python 3.11 or later
- Docker, with the engine running

Two optional accounts unlock the rest:

| Account | Needed for |
|---|---|
| [Supabase](https://supabase.com) project (free) | Signing in, filing reports, cleanups |
| [OpenAI API](https://platform.openai.com/api-keys) key | "Fill with AI" photo classification |

Without them, the public pages still work.

## 1. Start the database

```bash
docker compose up -d
docker ps        # spotix-db should become (healthy)
```

This starts PostgreSQL with PostGIS on `localhost:5433`. The local database name,
user and password are all `ugis`, a leftover from the project's first codename.

## 2. Start the backend (port 8080)

```bash
cd backend
./mvnw spring-boot:run        # Windows: .\mvnw.cmd spring-boot:run
```

Flyway creates the tables on first start. Check it with
`curl http://localhost:8080/api/health`.

To turn on sign-in, copy `backend/.env.example` to `backend/.env`, set
`SUPABASE_URL` and `SUPABASE_JWKS_URL`, and restart.

## 3. Load data (optional)

The database starts empty, which is fine for a first look.

**Ward boundaries.** The loader expects a GeoJSON file of the 369 Greater
Bengaluru Authority wards. That file is not in this repository, so you need your
own copy with the property names used in `scripts/load-wards.mjs`:

```bash
node scripts/load-wards.mjs path/to/wards.geojson
```

**Demo reports.** Once wards are loaded, this adds 300 made-up reports with
citizens and points. The second command removes exactly what the first one added.

```bash
node scripts/demo-data.mjs
node scripts/demo-data.mjs --clear
```

**Admin account.** Needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in
`backend/.env`. The generated password is written to a file that git ignores.

```bash
node scripts/create-admin-account.mjs
```

> These scripts read `backend/.env`. If it points at a hosted database, they will
> change that database, not your local one.

## 4. Start the photo classifier (port 8000)

```bash
cd ml-service
python -m venv .venv
source .venv/bin/activate     # Windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env          # then set OPENAI_API_KEY in .env
uvicorn app.main:app --reload --port 8000
```

Without a key, it answers "manual review needed" and the form can be filled in by
hand. OpenAI bills classifications to your key.

## 5. Start the frontend (port 3000)

```bash
cd frontend
cp .env.example .env.local    # add your Supabase URL and anon key to enable sign-in
npm install
npm run dev
```

Open <http://localhost:3000>.

## Run the checks

```bash
cd frontend && npm run lint && npx tsc --noEmit && npm run build
cd backend && ./mvnw test          # needs the database, with wards loaded
cd frontend && npm run test:e2e    # needs everything running, plus Supabase keys
```

## If something goes wrong

- **A 500 when submitting a report** usually means the backend has stopped. Check
  its terminal first.
- **Location does not work on your phone.** Browsers only allow location on
  `localhost` or HTTPS. Use `npm run dev:https`; see the
  [technical reference](docs/TECHNICAL_REFERENCE.md#opening-the-app-from-another-device).
- **Port 5433 is taken.** `docker-compose.yml` and `docker-compose.local.yml` both
  use it by default. Run only one of them.

## Keep it safe

- Real keys belong only in the git-ignored `.env` and `.env.local` files.
- `OPENAI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` must never reach the browser.
- Use made-up data only. Never connect to live government systems.

Every setting is described in [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md).
