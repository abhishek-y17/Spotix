# Context — Post-submit reward card (Task 5)

> **Historical record.** Notes for a feature that has shipped. For the current state see the
> [roadmap](roadmap.md) and the [technical reference](TECHNICAL_REFERENCE.md).


Read this before editing. It captures the real contracts so you don't re-explore.

## Submit flow
- After a successful report the app redirects to
  `frontend/src/app/report/submitted/[trackingId]/page.tsx` — a SERVER component.
  The confirmation UI lives here, not inside ReportForm.

## Points model (backend)
- Award at submit time: `REPORT_SUBMITTED = +10` (the only live award on submit).
  Other awards (ISSUE_RESOLVED=30, OWN_REPORT_RESOLVED=5) happen later, not here.
- Point values live in `com/ugis/backend/points/PointsAction.java`. Do not hardcode
  a points number anywhere except the display label "+10" for this one action.
- Tiers (`Tier.java`): ROOKIE(0), CONTRIBUTOR(50), GUARDIAN(200), CHAMPION(500).
  `Tier.of(totalPoints)` maps a total to its tier.
- The ledger is append-only (`points_ledger`, columns include `user_id`, `points`);
  totals are summed in SQL (`PointsLedgerRepository`). There is NO stored total and
  NO "my total" query yet.
- The leaderboard is top-N paginated with no "find me". Do NOT scan it to find the
  signed-in user's standing — they may not be on page 1. Add a real endpoint instead.

## Profile / auth
- `GET /api/profile` (`ProfileResponse`) returns id, email, name, role, createdAt —
  NO points/tier. Client: `getProfile()` in `frontend/src/lib/api.ts`.
- All authenticated calls use the browser Supabase session (client-side). The
  submitted page is a SERVER component, so points must be fetched from a small
  CLIENT component, not server-rendered.
- `SecurityConfig` gates authed routes explicitly; a new authed endpoint MUST be
  added to its `authorizeHttpRequests` list (next to `/api/profile`).

## Chosen design (do this, not a leaderboard scan)
Add `GET /api/points/me` -> `{ totalPoints, tier }` for the signed-in user, then a
client component renders the reward card from it. No schema/migration change —
just a SUM query.
