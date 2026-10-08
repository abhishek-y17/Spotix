# Spotix — Setup & Run

Spotix (codename UGIS-M3) is a Bengaluru civic-issue reporting platform:
a Spring Boot API + a Next.js web app + a GPT-vision ML service.
Slogan: "Spot it. Fix it."

This repo ships with **no real secrets**. The `.env` files needed to run are
gitignored — recreate them from `KEYS_TO_CREATE.md` (or copy your own).

## Isolation from the original UGIS-M3 project
This competition copy runs a **separate database** so it never collides with
the original project:

| | Original UGIS-M3 | Spotix (this repo) |
|---|---|---|
| Docker container | `ugis-db` | `spotix-db` |
| Host port | 5432 | **5433** |
| Volume | `ugis-db-data` | `spotix-db-data` |

Both can run at the same time. Auth reuses the same Supabase project, so only
the local Postgres data is fresh.

## Prerequisites
- Java 21 (JDK)
- Node.js 20+ and npm
- Docker + Docker Compose (Docker Desktop running)
- Python 3.11+ (for the ml-service)
- A Supabase project (auth) and an OpenAI API key (vision) — see KEYS_TO_CREATE.md

## 1. Start the database (spotix-db, host port 5433)
    docker compose up -d
    docker ps            # spotix-db should show 0.0.0.0:5433->5432 and (healthy)

## 2. Backend (Spring Boot, port 8080)
    cd backend
    ./mvnw spring-boot:run           # Windows: .\mvnw.cmd spring-boot:run
Connects to localhost:5433 by default; Flyway builds the schema automatically.

## 3. Seed the fresh database (run once — the DB starts empty)
From the repo root:
    node scripts/load-wards.mjs      # Bengaluru ward boundaries
    node scripts/demo-data.mjs       # optional demo reports
Admin account (set the service-role key first):
    # PowerShell:  $env:SUPABASE_SERVICE_ROLE_KEY="<service_role key>"
    # bash:        export SUPABASE_SERVICE_ROLE_KEY="<service_role key>"
    node scripts/create-admin-account.mjs

## 4. Frontend (Next.js, port 3000)
    cd frontend
    cp .env.example .env.local       # fill in Supabase URL + anon key (or reuse your values)
    npm install
    npm run dev
Open http://localhost:3000 (also reachable from a phone on the same Wi-Fi).

## 5. ML service (GPT-vision, port 8000) — the OpenAI-powered core
    cd ml-service
    python -m venv .venv
    source .venv/bin/activate         # Windows: .\.venv\Scripts\Activate.ps1
    pip install -r requirements.txt
    cp .env.example .env              # then set OPENAI_API_KEY in .env
    uvicorn app.main:app --reload --port 8000
See ml-service/README.md for the /classify endpoint. The frontend calls this
service; the browser never calls OpenAI directly.

## Security rules
- Keep every real key in .env files (all gitignored). Never commit them.
- OPENAI_API_KEY lives only in ml-service/.env — server-side, never the browser.
- Use mock/synthetic data only. Never touch live government systems or real
  Aadhaar/PAN/OTP.
- Label the product as an independent prototype; no government logos.

## Committing to GitHub (do this in the Codex terminal for Codex-authored history)
    git init
    git add .
    git status        # VERIFY: no .env, .env.local, CREDENTIALS.md, admin-credentials.txt appear
    git commit -m "Spotix: initial competition build from UGIS-M3 MVP"
Only after git status confirms no secrets are staged:
    git remote add origin https://github.com/<your-username>/spotix.git
    git branch -M main
    git push -u origin main
Make the GitHub repo Private first; go public only when ready for the demo.
For a public deployment, set keys as the host's environment variables
(Vercel/Render), and add the demo domain to Supabase Auth redirect URLs +
Google OAuth authorized redirects.

See COMPETITION.md for the Build What Moves India plan and compliance checklist.
