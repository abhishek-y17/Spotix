# Spotix — Build phases (August 2026)

> **Historical record.** The work log from the first build. Its phase list and
> "out of scope" notes are no longer the plan. For the current state see the
> [roadmap](roadmap.md) and the [technical reference](TECHNICAL_REFERENCE.md).


How Codex should use this file:
- Do ONLY the phase marked "> CURRENT" below.
- Read only the files named in that phase. Do NOT explore the rest of the repo.
- Do NOT run servers, tests, or long commands — the developer runs and verifies.
- Make the change, then STOP. The developer reviews, commits, and marks it done.
- Keep copy citizen/impact-facing. Do NOT mention AI/models/Codex/OpenAI/process
  in user-facing UI.

## Phase index
- [x] Rebrand + visual identity + disclaimer (outside Codex)
- [x] Phase 1 — Landing "What you can do" section
- [~] Phase 2 — Demo login for evaluators (PARKED — needs Supabase demo account)
- [x] Phase 3 — Post-submit reward card
- [x] Phase 4 — "Try a sample photo"
- [x] Phase 5 — "Bengaluru now, India-ready" framing
- [x] Phase 6 — UI modernization pass
- [x] Phase 7 — Outcomes: hotspots -> infrastructure recommendations
- [x] Phase 8 — Rich demo data population (SQL seeder)
- [>] Phase 9 — Outcomes rework: hotspots link to + indicate their location
- [ ] Phase 9b — Seeder: varied images per category (round-robin)
- [x] Phase 10 — Gamification redesign (leaderboard + standing card)
- [x] Map — swapped basemap to OpenFreeMap (fixed blank map)

---

## Phase 9 — Outcomes rework (link + indicate location)

Problem: the Outcomes hotspot cards feel useless — "View on map" just opens the
generic map; it does not focus the hotspot's real location or label where it is.

Edit ONLY: `frontend/src/app/outcomes/page.tsx` and the map route
(`frontend/src/app/map/page.tsx` and/or `frontend/src/components/MapView.tsx` —
read them first to see how the map centres).

Do two things:
1. Map focus: give the map a way to open focused on a coordinate, e.g.
   `/map?lat=<lat>&lng=<lng>&z=16`. Read MapView/map page and implement: on load,
   if those params are present, centre and zoom the map there (and, if easy, open
   the nearest cluster/report). Keep existing map behaviour when the params are
   absent.
2. Outcomes cards: change each hotspot's "View on map" to that focused URL for the
   hotspot's centroid, AND show a LOCATION LABEL on the card. Derive it as the
   nearest area name from a small constant list of Bengaluru area centroids
   (reuse the names already in scripts/demo-data.mjs: Indiranagar, Koramangala,
   Whitefield, Jayanagar, HSR Layout, Hebbal, Malleshwaram, Electronic City,
   Rajajinagar, Banashankari, ...) by nearest distance; if nothing is close,
   show the coordinates. Keep tokens + mobile.

Rules: change only those files. Run nothing. Make the edits and stop.

## > CURRENT — Phase 10: Gamification redesign (leaderboard + standing)

Goal: give the leaderboard and tiers real energy, matching the approved mockup —
WITHOUT changing any data, the three-board logic, tabs, pickers, pagination, or
scope handling. This is a visual/component rebuild only.

Foundation (already added in globals.css): medal tokens usable as
`bg-gold`/`text-gold`, `bg-silver`, `bg-bronze`, plus existing tier tokens
`text-tier-rookie|contributor|guardian|champion`.

Edit ONLY:
1. `frontend/src/lib/leaderboard.ts` — update `TIER_STYLES` so each tier carries
   a colour (from the tier tokens) AND a glyph: Rookie ● , Contributor ◆ ,
   Guardian shield, Champion crown. Keep the existing exported shape.
2. `frontend/src/components/LeaderboardView.tsx` — redesign only the presentation
   (keep ALL fetching/tabs/pickers/pagination/scope logic exactly):
   - "Your standing" card ABOVE the tabs: fetch the signed-in user's tier+points
     via getMyPoints() and identity via useAuth()/getProfile(). A gradient card
     (gradient based on the tier colour) with the tier badge, total points, and a
     PROGRESS BAR to the next tier computed from TIER_THRESHOLDS. Hide gracefully
     when logged out / no data.
   - On page 0, render the top 3 as a PODIUM with gold/silver/bronze rank medals
     and avatar initials (from the name); ranks 4+ as the row list below.
   - Rows: avatar-initials chip + rank + name + colour tier chip + points, and
     HIGHLIGHT the current user's row (match entry.userId to the profile id) with
     a primary ring/tint like the mockup.
   - Restyle the "How points work" tier ladder with the new coloured/glyph tiers.
   - Preserve list/tab a11y, mobile-first, and all empty/error/loading states.

Rules: change only those two files. Run nothing. Make the edits and stop.

## NEXT (queued, do NOT start yet)
- Phase 9b — Seeder image variety: make scripts/demo-data.mjs round-robin through
  ALL images in scripts/seed-photos/<category>/ (and all downloaded per category)
  so garbage/pothole/etc. reports don't all reuse one image.
- Phase 10 — Gamification redesign: implement the approved game-inspired design
  for the leaderboard + tiers + reward card (spec comes after the design is locked).

## Out of scope
- Separate CV/model-training or fraud-verification layer.
- Priority engine, real municipal routing, officer auto-forwarding, full complaint admin dashboard.
- Certificates/share cards, national rollout/data onboarding, quick-commerce safety kits.

## Parked — Phase 2: Demo login for evaluators
Resume when the Supabase demo account exists. DemoLoginButton renders nothing
until NEXT_PUBLIC_DEMO_EMAIL / NEXT_PUBLIC_DEMO_PASSWORD are set. Setup: Supabase
-> Auth -> Email -> disable "Confirm email"; delete pending demo@spotix.app and
re-sign-up at /signup (or manually confirm); set the two env vars; restart dev.

## Done log
- Phase 1 — Landing "What you can do" — commit: (add hash)
- Phase 3 — Reward card + /api/points/me — commit: (add hash)
- Phase 4 — Try-a-sample-photo — commit: (add hash)
- Phase 5 — Bengaluru-now India-ready framing — commit: (add hash)
- Phase 6 — UI modernization — commit: (add hash)
- Phase 8 — Rich demo data population — commit: (add hash)
- Phase 7 — Outcomes / hotspots recommendations — commit: (add hash)
- Phase 10 — Gamification redesign — commit: (add hash)
- Map — OpenFreeMap basemap — commit: (add hash)
- 2026-08-27 — Landing-page visual redesign: reworked the hero on
  `frontend/src/app/page.tsx` with the Spotix mark + wordmark lockup, a "Spot it.
  Fix it." lead, the value prop, and two CTAs (Report an issue / See the map)
  sitting over a soft token-built orange→teal radial glow. Added the brand mark:
  `spotix-mark.svg` replaces the plain gradient "S" in the header `BrandLink`
  and is wired as the favicon/apple-touch icon in `layout.tsx` metadata.
  Issues resolved while in scope: hero's dead-end second CTA now points at the
  live map, decorative logo images carry empty alt + explicit dimensions, glow
  layer is `aria-hidden` and constrained to avoid mobile horizontal scroll.
  Palette, tokens, and section content left intact. — commit: (add hash)
