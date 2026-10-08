# Spotix Roadmap

Spotix is a Bengaluru civic-issue reporting prototype for the Build What Moves
India hackathon. The product scope is the citizen loop: report an issue, use
OpenAI-assisted classification to prefill the complaint, track progress, see it
on the map, and reward participation through points.

## Live / Completed

- Monorepo structure: `backend/`, `frontend/`, `ml-service/`, `scripts/`, and
  `docs/`.
- Spring Boot backend with Flyway-managed PostgreSQL/PostGIS schema.
- Core complaint APIs: create, track by code, list, stats, GeoJSON, nearby, and
  DBSCAN hotspot data.
- Human-readable tracking IDs.
- Photo pipeline: browser capture/gallery, upload, backend compression, local
  storage, same-origin serving, and display.
- Mobile-first Next.js report and tracking flows.
- Location picker with GPS, map pin fallback, reverse geocoding, ward lookup,
  and address fallback.
- MapLibre map with typed issue pins, clustering, heatmap, ward overlays, and
  zone overlays.
- GBA ward loading and ward/zone attribution for reports.
- Supabase Auth with email/password and Google login.
- Backend JWT verification through Supabase JWKS and database-backed roles.
- Cleanup v1: accept, planned time, proof photo, admin verify/reject, status
  transitions, and points on verification.
- Append-only points ledger with overall, zone, and ward leaderboards.
- Profile activity for reports filed and cleanups owned.
- PWA manifest and icons.

## Current Hackathon Focus

- OpenAI-powered photo classification in `ml-service`.
- Same-origin frontend proxy to the ML service.
- Report form automation from classification output.
- Rewarding post-submit confirmation and leaderboard polish.
- Demo hardening with deterministic fallback behavior when the OpenAI key is not
  configured.

## Deferred / Optional

- Phone/OTP login, if a paid SMS provider is added later.
- Service worker and offline report queue.
- Production object storage for uploaded photos.
- Formal cleanup participant accounts and approval flow, if the username
  participation plan is adopted.

## Out Of Scope

The following are not part of the Spotix plan:

- Separate CV/ML training pipeline or fraud classifier.
- Fake-report detection, genuine-report confirmation, or cleanup-proof
  auto-verification.
- Priority engine.
- Officer contact management or real municipal/government routing.
- Auto-forwarding reports to government or ward officers.
- Full admin complaint dashboard beyond the cleanup verification flow.
- Certificate or shareable achievement-card generation.
- National rollout/data onboarding.
- Quick-commerce safety-kit tie-up.

## Working Rule

Keep building vertical slices that are demoable end to end. Do not present
planned or out-of-scope items as built product functionality.
<!-- redeploy trigger -->
<!-- redeploy trigger 2 -->
