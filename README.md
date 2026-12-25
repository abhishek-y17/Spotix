<p align="center">
  <img src="frontend/public/spotix-mark.svg" alt="" width="72" height="72">
</p>

<h1 align="center">Spotix</h1>

<p align="center"><strong>Spot it. Fix it.</strong><br>
Open-source civic issue reporting, starting with Bengaluru.</p>

<p align="center">
  <a href="LICENSE">MIT License</a> ·
  <a href="SETUP.md">Run it</a> ·
  <a href="docs/visionAndRoadmap.md">Vision</a> ·
  <a href="docs/roadmap.md">Roadmap</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

Take a photo of a pothole, garbage pile, open drain or broken footpath. Spotix
uses the **OpenAI API** to classify the photo and draft the report, matches it to
the right ward, puts it on a public map, and gives you a code to follow it with.
Citizens can then take on the cleanup themselves and earn points once the work is
verified.

![Spotix map of Bengaluru with clustered demo reports and a list of recent reports](docs/images/map.png)

> Spotix is an independent project, not a government service. It runs locally on
> demo data: the reports, people and points in these screenshots are made up.

## Why it exists

Ways to report civic problems already exist. What usually goes missing is
everything after "submitted": people cannot see what happened, so they stop
reporting. Spotix is built to close that loop, from report to visible fix, and to
give people a reason to come back.

If it is well maintained and open to the community, the same code could serve a
neighbourhood group, then a city, then other cities, with open data that
residents, researchers and civic bodies can all use. The
[vision](docs/visionAndRoadmap.md) sets out who could benefit and what each step
would need.

## What it does today

- **Fill with AI.** An OpenAI vision model suggests the issue type, severity,
  title and description. You review it before anything is submitted.
- **Live map.** Clustered reports, a heatmap, and ward and zone outlines.
- **Ward matching.** Each report is matched to one of 369 Bengaluru wards.
- **Tracking.** A short code such as `BLR-7F3K2Q` follows a report to resolution.
- **Community cleanups.** Accept an issue, team up by username, upload photo
  proof, and have an admin review it.
- **Hotspots.** Repeated reports in one place turn into a suggested fix, such as a
  community bin or a drainage inspection.
- **Points and leaderboards.** City, zone and ward standings, with points for
  reports filed and work verified.

| Home | Outcomes | Leaderboard |
|---|---|---|
| ![Home page](docs/images/home.png) | ![Hotspots with suggested fixes](docs/images/outcomes.png) | ![Leaderboard of demo citizens](docs/images/leaderboard.png) |

<p align="center">
  <img src="docs/images/mobile-home.png" alt="Home page on a phone" width="240">
  &nbsp;&nbsp;
  <img src="docs/images/mobile-map.png" alt="Map on a phone" width="240">
</p>

## How the OpenAI API is used

Photo classification runs in [`ml-service/`](ml-service/), a small FastAPI
service. It sends the photo to an OpenAI vision model (`gpt-5.4-nano` by default)
through the Responses API and asks for a fixed JSON structure. This is a real
reply for one of the demo photos, a flooded and potholed road:

```json
{
  "issueType": "DRAINAGE",
  "severity": "high",
  "confidence": 0.78,
  "title": "Water pooled on damaged road",
  "description": "There is standing muddy water/overflow on the road near broken patches, creating a drainage problem for vehicles and pedestrians.",
  "suggestedDepartment": "Storm Water Drains",
  "needsManualReview": false
}
```

That photo is filed under potholes in the demo set, and either answer is
defensible. This is why the citizen always has the final say.

- The API key stays on the server. The browser never calls OpenAI.
- If the API is unavailable, the report can still be filled in by hand.

## Architecture

```mermaid
flowchart LR
  U["Citizen's phone or browser"] --> F["frontend<br>Next.js"]
  F -->|"/api, /uploads"| B["backend<br>Spring Boot"]
  F -->|"/ml"| M["ml-service<br>FastAPI"]
  M -->|"photo in, JSON out"| O["OpenAI API<br>vision model"]
  B --> D[("PostgreSQL<br>+ PostGIS")]
  B --> P["Photo storage<br>local disk"]
  B -->|"street names"| N["Nominatim"]
  U -->|"sign in"| S["Supabase Auth"]
  B -->|"verify token"| S
```

| Path | What it is |
|---|---|
| `frontend/` | Mobile-first web app: Next.js 16, React 19, TypeScript, Tailwind, MapLibre |
| `backend/` | REST API: Java 21, Spring Boot 3.5, Flyway |
| `ml-service/` | Photo classifier: Python, FastAPI, OpenAI API |
| `scripts/` | Ward loading, demo data and admin setup |
| `docker/`, `docker-compose*.yml` | Local PostgreSQL and PostGIS |
| `docs/` | Design, decisions and plans |

## Quick start

You need JDK 21, Node.js 22.13 or later, Python 3.11 or later, and Docker. Run
each service in its own terminal, from the repository root.

```bash
# 1. Database, on port 5433
docker compose up -d

# 2. Backend, on port 8080 (Windows: .\mvnw.cmd spring-boot:run)
cd backend && ./mvnw spring-boot:run

# 3. Frontend, on port 3000
cd frontend && cp .env.example .env.local && npm install && npm run dev

# 4. Photo classifier, on port 8000. Set OPENAI_API_KEY in .env first
cd ml-service && cp .env.example .env && pip install -r requirements.txt && uvicorn app.main:app --port 8000
```

Open <http://localhost:3000>. The public pages work straight away, with an empty
database. Signing in needs your own free Supabase project, and the ward and demo
data are loaded separately. [SETUP.md](SETUP.md) covers all of it.

## Roadmap

**Next:** object storage for photos, a location check on cleanup proof, an offline
report queue, notifications, a measured accuracy score for the classifier, and a
Kannada interface.

**Later:** more cities, municipal integrations, an analytics dashboard and open
data exports.

The full list, including what is deliberately not planned, is in
[docs/roadmap.md](docs/roadmap.md).

## Documentation

| Document | Read it for |
|---|---|
| [SETUP.md](SETUP.md) | Running everything on your machine |
| [Technical reference](docs/TECHNICAL_REFERENCE.md) | API, data model, maps, points, testing |
| [Environment variables](docs/ENVIRONMENT.md) | Every setting, and which ones are secret |
| [Authentication design](docs/AuthDesign.md) | Accounts, roles and token checks |
| [Decision log](docs/PROCESS.md) | Why things were built the way they were |
| [Vision](docs/visionAndRoadmap.md) and [roadmap](docs/roadmap.md) | Purpose, social value and plans |

## Contributing

Contributions of every size are welcome, including documentation, translations and
testing on real phones. Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the
[open issues](https://github.com/abhishek-y17/Spotix/issues). Please report
security problems as described in [SECURITY.md](SECURITY.md).

## Licence and credits

The code and documentation are released under the [MIT License](LICENSE).

The MIT License does not cover the street photos in `frontend/public/seed/`. They
are included only to illustrate the demo, and their rights stay with their owners.
Map data is © OpenStreetMap contributors, with basemap tiles by CARTO.
