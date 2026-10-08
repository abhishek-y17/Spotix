# Spotix Vision

**Codename:** UGIS-M3 · **Brand:** Spotix · **Slogan:** "Spot it. Fix it."
**Event:** Build What Moves India (OpenAI x Varun Mayya) · Solo entry ·
deadline 28 Aug 2026, 8 PM IST

## Thesis

Spotix is built around a simple civic loop: make it fast to report a visible
problem, make the status easy to track, and use points to keep citizens engaged
after the first report.

## What Spotix Is

A Bengaluru civic-issue reporting prototype. Citizens photograph a civic
problem such as a pothole, garbage, sewage, drainage, or footpath issue. The
OpenAI-powered classifier suggests the issue type and complaint text, the user
reviews it, and the report appears in the tracking and map flows.

## Core Features

- **Report:** photo, location, issue type, and description.
- **OpenAI classification:** photo-to-report assistance through the server-side
  `ml-service`; the browser never calls OpenAI directly.
- **Track:** readable tracking code and status timeline.
- **Map:** issue pins, clustering, heatmap, and ward/zone context.
- **Gamification:** report points, cleanup points, tiers, and leaderboards.
- **Cleanup v1:** a user can accept an issue, upload proof, and wait for admin
  verification.

## Demo Scope

- Mobile report flow.
- OpenAI-assisted classification and form prefill.
- Submission confirmation with points.
- Map and tracking pages.
- Leaderboard/profile proof that points are tied to real authenticated users.

## Out Of Scope

- Separate CV model training, fake-report detection, genuine-report
  confirmation, or cleanup-proof auto-verification.
- Priority engine.
- Officer contact management, real municipal routing, or auto-forwarding to
  government/ward officers.
- Full admin complaint dashboard beyond cleanup verification.
- Certificate/shareable achievement-card generation.
- National rollout/data onboarding.
- Quick-commerce safety-kit tie-up.

## Compliance Posture

Spotix is an independent prototype, not affiliated with any government body. All
data used for demos is synthetic or developer-created test data. The AI feature
is powered by an OpenAI model through the backend-side ML service, and the
competition build work is disclosed in `AI_DEVELOPMENT_LOG.md`.
