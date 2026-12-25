# Task — Post-submit reward card (work spec)

> **Historical record.** The spec for a feature that has shipped. For the current state see the
> [roadmap](roadmap.md) and the [technical reference](TECHNICAL_REFERENCE.md).


Follow docs/CONTEXT_points-reward-card.md. Goal: a rewarding, mobile-first
confirmation on the submitted page showing points earned, updated total, and tier.

## Backend
1. `PointsLedgerRepository`: add a native query for the user's total:
     SELECT COALESCE(SUM(points), 0) FROM points_ledger WHERE user_id = :userId
   -> `long totalPointsFor(UUID userId)`.
2. `PointsService`: add `MyStanding myStanding(UUID userId)` returning a small
   record `MyStanding(long totalPoints, Tier tier)` with tier = `Tier.of(total)`.
3. New authenticated endpoint `GET /api/points/me` (new controller or add to an
   existing points controller) that resolves the user via
   `AccountService.findOrCreate(jwt)`, calls `myStanding`, returns
   `{ totalPoints, tier }`.
4. Add `/api/points/me` to `SecurityConfig`'s authenticated matchers (next to
   `/api/profile`). No DB migration needed.
5. If quick, add a small integration test mirroring the existing points tests.

## Frontend
1. `frontend/src/lib/api.ts`: add
     export type MyPoints = { totalPoints: number; tier: "ROOKIE"|"CONTRIBUTOR"|"GUARDIAN"|"CHAMPION" };
     export function getMyPoints(signal?): Promise<MyPoints>   // GET /api/points/me
2. New client component `frontend/src/components/RewardCard.tsx` ("use client"):
   on mount call `getMyPoints()`. Show "+10 points" for filing this report (label
   only — the value is REPORT_SUBMITTED), the updated total, and the tier with a
   friendly civic label. Graceful fallback: on fetch failure render a simple
   success message — never block or throw. Reuse existing `ui` components and
   design tokens. Dignified, mobile-first — momentum and confidence, not childish.
3. `report/submitted/[trackingId]/page.tsx`: keep the server shell, tracking code,
   and existing actions rendering immediately; render `<RewardCard/>` below them
   so points enhance progressively.

## Done
- `git commit`, then set the Gamification row in AI_DEVELOPMENT_LOG.md to In
  progress with the commit hash.
