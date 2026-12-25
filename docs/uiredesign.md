# Spotix — UI redesign spec (August 2026)

> **Historical record.** The brief for the August 2026 redesign. For the current state see the
> [roadmap](roadmap.md) and the [technical reference](TECHNICAL_REFERENCE.md).


Read this before editing. It is self-contained: the audit that justifies each
change, the creative decisions already made (not yours to re-litigate), and
the exact numbered work. Follow it strictly — this is a hackathon submission
(Build What Moves India, deadline **28 Aug 2026, 8 PM IST**) and the
compliance story in `AI_DEVELOPMENT_LOG.md`/`COMPETITION.md` requires this
build to be authored in Codex, so do the actual editing yourself rather than
delegating further.

Stack: Next.js 16 (App Router) / React 19 / Tailwind v4, at `frontend/`.

---

## 1. Why (the audit)

The current UI reads as monotonous and arbitrary. Root causes, confirmed by
reading the code directly:

- **`Card`** (`frontend/src/components/ui.tsx:73-86`) has zero variants —
  `rounded-2xl border border-border bg-surface shadow-[var(--shadow-card)]`,
  nothing else. Every card anywhere (hero, step, feature, CTA banner, stat,
  form, profile, podium) is this same bare rectangle, differentiated only by
  copy-pasted `className` overrides at each call site. There is no
  `FeatureCard`/`StatCard`/`HeroCard` — just `<Card className="...">`
  repeated with drifting one-off styling.
- **The homepage** (`frontend/src/app/page.tsx`, 223 lines) stacks three
  unrelated card grids with no connecting logic: 3 "how it works" step cards
  → 7 "everything you can do" feature cards → 1 orphan marketing banner
  ("Built for Bengaluru...", lines 200-213, sitting alone with no action and
  no lead-in) → a recent-reports feed. The `FEATURES` array (lines 40-84)
  assigns `primary-soft` vs `secondary-soft` icon backgrounds with no stated
  rule, and only 1 of 7 cards (`Outcomes`) actually has an `href` — Map,
  Cleanups, Points, and Leaderboard cards describe real pages but don't link
  to them. This is the concrete source of "no reason this card is here."
- **No motion library exists** — confirmed zero `framer-motion`/`motion` in
  `frontend/package.json`. Animation today is CSS-only: keyframes `rise`,
  `fade`, `pop`, `shimmer`, `pulse-ring` in `globals.css:178-228`, applied via
  utility classes (`.animate-rise` etc.) with hand-set per-element
  `style={{ animationDelay: "0.08s" }}` inline styles scattered through
  `page.tsx`, `ReportForm.tsx`, `track/[trackingId]/page.tsx`. `.stagger`
  (globals.css:252-265) auto-delays up to 8 children but is only used in 3
  places. `pulse-ring` is defined but never used anywhere — dead code.
- **Token system gaps**: `profile/page.tsx:63` references
  `border-danger/30 bg-danger-soft text-danger` — **`--danger` and
  `--danger-soft` are never defined**, anywhere. Those classes currently
  resolve to nothing (silently broken styling). Three stray one-off hex
  values live outside the token system: `#e8752a` (leaderboard
  `StandingCard` gradient, `LeaderboardView.tsx:330`), `#f0862b` (header
  logo gradient, `layout.tsx:99`), and hand-picked light/dark colors inside
  `MapView.tsx` (boundary/cluster paint, not in scope here — map styling is
  intentionally excluded from this pass, see §6). Separately,
  `frontend/src/lib/issueStyle.ts:24-32` defines a 6-color issue-type
  palette as **raw hex, not CSS variables** — it will not adapt if the theme
  system ever changes, unlike every other color in the app.
- **Brand colors today**: `--primary` #dc4227 (light) / #f4603f (dark),
  orange-red. `--secondary` #0d9488 / #2dd4bf, teal. Both defined via
  `light-dark()` in `globals.css:12-54` and exposed to Tailwind through
  `@theme inline` (lines 64-92) as `bg-primary`, `text-secondary`, etc.
  Other real tokens exist but are used on only one page each: tier colors
  (`--tier-rookie/contributor/guardian/champion`, leaderboard only), podium
  colors (`--gold/--silver/--bronze`, leaderboard only), status colors
  (`--reported/--in-progress/--resolved`, via `StatusPill`).

## 2. Decisions already made (do not re-decide)

- **Mood**: Bold civic-energy, disciplined by clean-SaaS restraint. Vibrant
  and confident enough that citizens want to report something, restrained
  enough that it still reads as trustworthy — not gimmicky, not corporate-flat.
- **Palette**: refine the existing orange-red (`--primary`) + teal
  (`--secondary`) duo. Do not introduce a new brand hue. Fix the gaps in §1
  instead (danger color, stray hexes, tokenized issue-type palette, one
  deeper primary ramp step for gradients).
- **Motion**: tasteful and subtle. Purposeful entrance reveals, smooth
  hover/press feedback, conservative scroll-triggered reveals, strict
  `prefers-reduced-motion` support. **Explicitly out of scope**: parallax,
  scroll-linked transform scrubbing, animated gradient backgrounds, autoplay
  decorative loops. If you find yourself reaching for any of those, stop —
  that's the "bold & expressive" tier, which was considered and rejected.
- **Two borrowed elements**, as real landing-page sections (not decoration):
  a **before → after story** (pothole reported → in progress → resolved,
  the emotional proof it works) and a **bento data tile** (live map preview
  + hotspot/report stats, the data-science angle — this is the DBSCAN
  hotspot-clustering differentiator `docs/visionAndRoadmap.md` calls the
  "why we win" judging bait, so it earns a real section).
- **Three new pages** — About/Concept, FAQ, Roadmap — carrying pitch vision
  that doesn't belong in the hero. Linked from a new landing section and the
  footer. **Do not add them to `SiteNav.tsx`** — main nav (Map/Outcomes/
  Leaderboard/Track + Report CTA + Profile) is already at capacity; adding
  more top-level tabs would recreate the same clutter problem this whole
  pass is fixing.

## 3. Real product narrative (source for the 3 new pages — do not invent copy)

Pulled from `docs/visionAndRoadmap.md`, reframed for a public reader (not
hackathon-judge shorthand — no "judging criterion #5" language on the live
site):

- **Thesis**: India's Swachh Bharat campaign had huge reach but failed on
  retention — people reported once, saw no follow-through, and stopped.
  Spotix is built so civic action doesn't stop after one photo: gamification
  sustains participation, tracking closes the loop, and the data itself
  produces outcomes.
- **The loop**: photograph a civic problem → AI vision classifies it →
  placed on the live map → tracked Reported → In progress → Resolved →
  every action earns points and tiers (Rookie → Contributor → Guardian →
  Champion).
- **Differentiator 1 — Outcomes (hotspots → infrastructure)**: people drop
  trash where it's convenient; warning signs fight that and fail. Spotix
  clusters repeat-report hotspots (DBSCAN, already built) and recommends
  concrete fixes — bigger community bins, higher collection frequency — at
  those exact spots. Working with behavior, not against it.
- **Differentiator 2 — Retention via gamification**: the direct answer to
  the Swachh Bharat failure mode — points, tiers, ward/zone leaderboards
  keep people coming back instead of reporting once and disengaging.
- **Scope boundary**: do not pitch quick-commerce kits, national rollout, a separate CV/fraud layer, or cleanup-proof auto-verification as Spotix roadmap items.

## 4. New shared components (build these once, reuse everywhere)

All in `frontend/src/components/ui.tsx` unless noted. Compose the existing
`Card` primitive — don't turn `Card` itself into a 10-prop variant machine.

- **`SectionHeading({ eyebrow, title, description })`** — a shared heading
  pattern. Every landing-page section and every new page uses this instead
  of ad hoc `<h2>` + `<p>` pairs, so section intros stop looking improvised.
- **`FeatureCard({ icon, title, description, href, tone })`** —
  `tone: "primary" | "secondary"`. Renders as a real `<Link>` when `href` is
  given. **Tone is assigned per SECTION, not per card** — e.g. every card in
  the "Explore" section shares one tone; don't mix tones within a single
  grid without a stated reason.
- **`StatTile({ label, value, icon, tone })`** — for the bento data section.
  `value` accepts a number or string (so it can show "301" or "12 hotspots").
- **`StoryStep({ index, label, status, photoUrl, caption })`** — for the
  before/after section. `status` renders through the existing `StatusPill`
  (`ui.tsx:94-113`) — reuse it, don't rebuild status styling.
- Add `--danger` / `--danger-soft` to `globals.css`'s `:root` block (next to
  the existing `--reported`/`--in-progress`/`--resolved` tokens, same
  `light-dark()` pattern) and to the `@theme inline` block so
  `bg-danger-soft text-danger` etc. resolve. This fixes the broken reference
  at `profile/page.tsx:63` for free.

## 5. Motion setup

Install the `motion` package (Framer Motion's successor, same API,
confirmed current as of this year):

```
cd frontend && npm install motion
```

Import from `motion/react`. Add `frontend/src/lib/motion.ts` exporting a
couple of reusable variants:

- `fadeInUp` — the entrance treatment that replaces `.animate-rise` +
  hand-set `animationDelay`.
- `staggerContainer` — a parent variant with `staggerChildren`, replacing
  the current `.stagger` CSS class for anything using the new components.

Both must respect `useReducedMotion()` from `motion/react` — when it's true,
skip the transform/opacity animation entirely rather than just shortening
it, matching the existing CSS rule at `globals.css:413-423`
(`prefers-reduced-motion: reduce` zeroes every duration). The CSS keyframes
in `globals.css` can stay for small local things (skeleton shimmer,
button/input hover transitions) — they don't need to move to `motion`. What
moves to `motion` is page-section entrance reveals (which benefit from real
scroll-triggering, e.g. `whileInView`, that CSS `animationDelay` can't do)
and hover/press micro-interactions (`whileHover`/`whileTap`) on the new
`FeatureCard`/`StatTile`/`Button`.

If `pulse-ring` (`globals.css:218-228`, `.animate-pulse-ring`) doesn't get a
real use in this pass (e.g. a "new"/"live" badge on the bento stat tiles),
delete it — it's dead code today.

---

## 6. The work, phased

Do these in order. Each phase should leave the app in a working,
demoable state — if the deadline forces a stop, stop at the end of a phase,
not mid-phase. Map internals (`MapView.tsx`, `MapExplorer.tsx`) are **out of
scope** for this pass except where §7/§8 explicitly touch them — the map
already works and was recently fixed; don't destabilize it.

### Phase 0 — Tokens & primitives
1. `globals.css`: add `--danger`/`--danger-soft` tokens (see §4). Add one
   deeper ramp step, e.g. `--primary-deep`, via `light-dark()`, for gradient
   use. Replace `#e8752a` (`LeaderboardView.tsx:330`) and `#f0862b`
   (`layout.tsx:99`) with token references (`var(--primary)`,
   `var(--primary-deep)`, or similar — pick whichever reads correctly against
   the existing gradient direction at each site).
2. `issueStyle.ts`: convert the 6 raw hex issue-type colors to `light-dark()`
   CSS custom properties defined in `globals.css` (e.g. `--issue-pothole`,
   `--issue-garbage`, `--issue-sewage`, `--issue-drainage`,
   `--issue-footpath`, `--issue-other`), referenced as `"var(--issue-pothole)"`
   strings — these are already consumed as inline `style={{ background: color }}`
   in `MapExplorer.tsx`'s `IssueDot` and `MapLegend.tsx`, so a CSS var string
   works without changing those call sites.
3. Add `SectionHeading`, `FeatureCard`, `StatTile`, `StoryStep` to `ui.tsx`
   per §4.
4. `npm install motion`; add `frontend/src/lib/motion.ts` per §5.
5. **Done**: `npm run lint && npx tsc --noEmit` in `frontend/` clean. Commit.
   Update `AI_DEVELOPMENT_LOG.md`.

### Phase 1 — Landing page rebuild (`frontend/src/app/page.tsx`)
New section order, replacing the current Hero → Steps → Features → Banner →
RecentReports stack:

1. **Hero** — keep the existing structure (headline, subhead, two CTAs,
   `TrackLookup` card) but sharpen the primary CTA (use the new
   `--primary-deep` for a subtle gradient/hover-lift) and weave in a live
   stat (e.g. total report count) so the hero itself signals momentum.
2. **How it works** — keep the existing 3-step section, restyle its cards
   through the new `SectionHeading` + a `StoryStep`-like treatment (or keep
   `FeatureCard` with `tone="primary"` if that reads cleaner — your call
   during implementation, the point is consistency with the new primitives,
   not a specific component choice here).
3. **New: bento data section** ("The city, live" or similar) — a grid mixing
   a map-preview tile (static image or embed linking to `/map`), 2-3
   `StatTile`s (total reports, resolved count, active hotspots — pull real
   numbers, don't hardcode), and a tile explaining hotspots → infrastructure
   recommendations that links to `/outcomes`. This is the section that
   carries the "why we win" data-science differentiator — give it real
   visual weight, not a single feature-grid line item.
4. **New: before/after story section** ("From report to resolved") — 3
   `StoryStep`s (Reported → In progress → Resolved) using a real resolved
   report's photo if one exists in the seed data, otherwise a clearly
   illustrative placeholder. This is the emotional-proof section.
5. **Trimmed "Explore" section** — replace the old 7-card `FEATURES` grid.
   Keep only cards for things NOT already covered by sections 1-4 above:
   Community Cleanups, Leaderboard/Points, plus the 3 new pages (About,
   FAQ, Roadmap). **Every card must have a real `href`** — this is the
   direct fix for "only 1 of 7 cards links anywhere." Use one consistent
   `tone` per this section (pick `secondary` to visually separate "explore
   more" from the primary-toned core-loop sections above it).
6. **Recent reports** — keep `RecentReports.tsx` as-is functionally, just
   confirm its cards read consistently against the new system (it already
   uses `ReportCard`, which is fine — no forced rewrite needed).
7. Fold the old standalone CTA banner ("Built for Bengaluru...") into either
   the end of the Explore section or just before Recent Reports as a single
   closing line + one CTA — it should not survive as an orphan section with
   nothing before or after it thematically.
8. **Done**: same as Phase 0.

### Phase 2 — New pages + footer
1. `frontend/src/app/about/page.tsx` — thesis + the loop + 3 differentiators,
   from §3. Standard page shell (`container-page`, a `max-w-*` matching the
   other content pages like `/outcomes`).
2. `frontend/src/app/roadmap/page.tsx` — roadmap items from §3, framed as
   "what's next," clearly distinguished from what's live today (don't blur
   built-vs-planned — the compliance posture in `visionAndRoadmap.md`
   requires that distinction to stay honest).
3. `frontend/src/app/faq/page.tsx` — at minimum: how classification works,
   how cleanup proof is manually reviewed, what data is real vs.
   synthetic, how points/tiers work.
4. Add metadata (`export const metadata`) to all three, following the
   pattern at `frontend/src/app/map/page.tsx:5-9` (title + description, the
   root layout's `"%s · Spotix"` template applies automatically).
5. `layout.tsx:130-142` footer: add About / FAQ / Roadmap links next to the
   existing disclaimer text. Do not touch `SiteNav.tsx`.
6. **Done**: same as Phase 0.

### Phase 3 — Motion pass
1. Replace `.animate-rise` + inline `animationDelay` usage (`page.tsx`,
   `ReportForm.tsx:162`, `track/[trackingId]/page.tsx:90`,
   `RecentReports.tsx:60`) with the Phase-0 `fadeInUp`/`staggerContainer`
   motion variants, scroll-triggered via `whileInView` with
   `viewport={{ once: true }}`.
2. Add `whileHover`/`whileTap` to `Button`/`FeatureCard`/`StatTile` — subtle
   scale (~1.02) and/or a small lift, matching the "tasteful & subtle"
   decision in §2. Nothing louder.
3. Resolve `pulse-ring` per §5 (give it a real use or delete it).
4. **Done**: same as Phase 0.

### Phase 4 — Consistency pass (lowest priority, cut first if time is short)
Bring the remaining pages (`/map`'s rail chrome, `/leaderboard`,
`/track`, `/report`, `/profile`, `/login`, `/signup`) onto the Phase-0
tokens/components where they currently diverge — e.g. `LeaderboardView.tsx`'s
gradient hero and podium cards, the issue-type dot styling once tokenized.
These pages already work end-to-end today, so this phase is polish, not
repair — safe to leave for after the deadline if Phases 0-3 eat the
remaining time.

---

## 7. Verification

- After every phase: `cd frontend && npm run lint && npx tsc --noEmit`.
- Visual check against §2's mood decision — bold but restrained, every new
  section motion respects `prefers-reduced-motion` (DevTools → Rendering →
  emulate CSS media feature).
- Before 28 Aug: Phases 0-2 are the floor — that's what a judge sees in the
  first 30 seconds and reads in the pitch narrative. Phases 3-4 can slip
  without breaking the demo.

## 8. Guardrails

- No dummy/seeded data changes as part of this pass — this is a visual/UX
  pass, not a data pass.
- Don't touch backend code, `MapView.tsx` internals, or auth flows.
- Don't add new npm dependencies beyond `motion` without a real reason.
- Keep every color change inside the token system (`globals.css`'s
  `light-dark()` custom properties) — no new raw hex values anywhere, that's
  the exact problem §1 identified and this pass exists to close.
