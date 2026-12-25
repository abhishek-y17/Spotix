# Spotix — Code audit (August 2026)

> **Historical record.** Findings and proposed fixes from one review pass. For the current state see the
> [roadmap](roadmap.md) and the [technical reference](TECHNICAL_REFERENCE.md).

Context
You asked for a pass through the important code to find anything not properly connected between pages, plus optimization opportunities, plus a specific bug: the dark/light toggle feels like it takes ~100-200ms to actually switch, as if something is running.

Three parallel investigations covered routing/navigation, the theme-toggle mechanism, and hot-path performance across frontend + backend. The good news: routing is clean — every page has an inbound link, no dead links, no mismatched route params, and the auth next= redirect chain is uniform throughout. Two real, fixable issues came out of it, plus the theme bug has a confirmed root cause. You already decided to leave the homepage's partially-linked feature grid as-is and to defer the two forward-looking scaling items (viewport-bounds map fetching, report-list virtualization) since they don't affect anything at the current ~300-report volume — those are noted below as consciously out of scope, not overlooked.

This plan covers the three things worth fixing now:

The theme-toggle transition lag (your specific complaint).
Four routes silently missing page titles (a real "not properly rooted" inconsistency — everything else checked out).
Two backend N+1 query patterns in the cleanup admin/profile flows (the two genuine inefficiencies the optimization scan found, both in CleanupService, both with an existing sibling pattern in ComplaintService to copy).
1. Theme-toggle transition lag
Root cause (confirmed by reading frontend/src/lib/theme.ts, frontend/src/components/ThemeToggle.tsx, frontend/src/components/ui.tsx, and frontend/src/app/globals.css in full):

setTheme() in theme.ts:54-72 flips data-theme on <html> synchronously — there's no useEffect delay, and the CSS colors themselves (--background, --foreground, etc. via light-dark() in globals.css:12-54) have no transition, so they update instantly. The architecture here is already correct.
The lag comes from Tailwind transition-all/transition-colors utility classes baked into shared style primitives that are applied unconditionally, not scoped to :hover/:active:
ui.tsx:13 — BUTTON_BASE (transition-all duration-200), used by every Button/ButtonLink.
ui.tsx:70 — iconButtonClass (transition-all duration-200) — this is the exact class on the theme toggle button itself (ThemeToggle.tsx:37) and the header's profile link.
ui.tsx:144 — inputClass (transition-colors duration-150).
The same pattern repeats standalone across SiteNav.tsx, ReportCard.tsx, PhotoPicker.tsx, StatusTimeline.tsx, TrackingCode.tsx, MyActivity.tsx, CopyValue.tsx, MapLegend.tsx, BackButton.tsx, LeaderboardView.tsx, outcomes/page.tsx, track/[trackingId]/page.tsx. When data-theme flips and every CSS variable changes at once, every element carrying one of these classes visibly interpolates its color over 150-200ms instead of snapping — that's the delay you're seeing, most noticeable on the toggle button itself since your eyes are already there.
Separately, globals.css:275-280's .theme-icon transition (0.25s opacity / 0.4s transform) is a deliberate sun/moon morph animation, documented in ThemeToggle.tsx's own comment — keep this one, don't suppress it.
On /map only, MapView.tsx:586-589 reloads the whole MapLibre basemap style on theme change — real but route-specific and network-bound, not the general cause; no action needed here.
Fix: adopt the standard "disable transitions for one frame" technique so the color swap snaps instantly everywhere except the intentional icon animation, without having to hunt down and rewrite every transition-* utility class in the app.

In frontend/src/lib/theme.ts, wrap setTheme()'s attribute/localStorage mutation: add a theme-switching class to document.documentElement before applying the change, force a layout read (e.g. getComputedStyle(root).colorScheme or void root.offsetHeight) so the browser commits the attribute change before transitions resume, then remove the class via a double requestAnimationFrame (or a short setTimeout(0)) so any transition that was mid-flight from a normal hover isn't cut off weirdly on the next interaction.
In frontend/src/app/globals.css, add near the existing motion rules:
.theme-switching *:not(.theme-icon) {
  transition: none !important;
}
This piggybacks on the same mechanism the file already uses for prefers-reduced-motion (globals.css:413-423), so it's consistent with existing patterns rather than a new concept.
No changes needed to ui.tsx or any component — the hover/press transitions all keep working normally outside the toggle moment.
2. Missing metadata on four routes
frontend/src/app/{login,signup,profile,admin/cleanups}/page.tsx are all "use client" components, so they can't export metadata directly, and none of them have a layout.tsx to supply it — so their browser tab title silently falls back to the root default ("Spotix — Report civic issues in Bengaluru") instead of something like "Log in · Spotix". Every other route (map, outcomes, leaderboard, track, report, etc.) does this correctly via export const metadata (see frontend/src/app/map/page.tsx:5-9 for the pattern — root layout supplies the "%s · Spotix" template at layout.tsx:24-27, so a bare title: "Log in" becomes "Log in · Spotix" for free).

Fix: add one small server-only layout.tsx per affected folder that just exports metadata and renders {children} — same minimal shape, four times:

frontend/src/app/login/layout.tsx → title: "Log in"
frontend/src/app/signup/layout.tsx → title: "Sign up"
frontend/src/app/profile/layout.tsx → title: "Your profile"
frontend/src/app/admin/cleanups/layout.tsx → title: "Cleanup queue" (and probably robots: { index: false }, matching the treatment already given to track/[trackingId] and report/submitted/[trackingId] for non-public pages)
Each description should be a one-line summary in the same voice as the existing routes' descriptions (e.g. map/page.tsx:7-8).

3. Backend N+1 queries in the cleanup flow
Both found in backend/src/main/java/com/ugis/backend/cleanup/, both with an existing sibling pattern in ComplaintService.java to mirror.

a. Admin pending queue — CleanupService.pending() (CleanupService.java:234-238) calls CleanupRepository.findByStatusOrderBySubmittedAtAsc with no @EntityGraph. AdminCleanupSummary.from() (cleanup/dto/AdminCleanupSummary.java:30-45) then touches c.getComplaint(), complaint.getPhotos(), and c.getOwner() per row — three lazy-loaded associations × up to 100 rows per page. Compare to ComplaintRepository.java, which already uses @EntityGraph(attributePaths = "photos") on several methods (e.g. lines 17, 22, 25, 29, 37, 87) for exactly this reason.

Fix in backend/src/main/java/com/ugis/backend/cleanup/CleanupRepository.java:25:

@EntityGraph(attributePaths = {"complaint", "complaint.photos", "owner"})
Page<Cleanup> findByStatusOrderBySubmittedAtAsc(CleanupStatus status, Pageable pageable);
b. "My cleanups" (profile activity) — CleanupService.mine() (CleanupService.java:246-251) has the same missing-@EntityGraph problem on findAllByOwner_IdOrderByAcceptedAtDesc (complaint is lazy-loaded per row — MyCleanupSummary.from only reads complaint, not owner, so the graph only needs that one path). It also calls wardZoneLabel(c.getComplaint().getWardId()) per row (CleanupService.java:250,253-260), i.e. one wards.findById query per cleanup — the exact N+1 shape ComplaintService.summarise() (backend/src/main/java/com/ugis/backend/complaint/ComplaintService.java:238-255) already solves for the equivalent "my reports" list, with a comment explaining why.

Fix in CleanupRepository.java:28:

@EntityGraph(attributePaths = "complaint")
Page<Cleanup> findAllByOwner_IdOrderByAcceptedAtDesc(UUID ownerId, Pageable pageable);
Fix in CleanupService.java: replace the per-row wardZoneLabel(...) call in mine() with a batched version copying ComplaintService.summarise()'s shape — collect distinct ward IDs from page.getContent(), one wards.findAllById(wardIds) call, build a Map<UUID, String> of labels, then page.map(c -> MyCleanupSummary.from(c, labels.get(c.getComplaint().getWardId()))). The existing private wardZoneLabel(UUID) single-lookup helper (CleanupService.java:253-260) stays as-is — it's still used by other call sites; only mine() switches to the batched form.

Explicitly not touched (verified clean or deliberately deferred)
No orphan pages, no broken/dead links, no mismatched route params anywhere in frontend/src/app — verified against every href, <Link>, and router.push call.
trackingId is passed as a path segment consistently everywhere; the next= auth-redirect chain (login, signup, ReportForm, CleanupCard, admin/cleanups) is uniform.
Homepage feature grid (only "Outcomes" is a clickable tile) — left as-is per your call.
Viewport-bounds map fetching (frontend/src/lib/map.ts:110-119) and report-list virtualization (MapExplorer.tsx:188-196) — real but not urgent at ~300 reports; deferred per your call.
Verification
Theme toggle: with the frontend dev server running, click the data-testid="theme-toggle" button repeatedly and confirm the color swap now reads as instant while the sun/moon icon still morphs smoothly. Check DevTools' Rendering → "Emulate CSS prefers-reduced-motion: reduce" still works correctly (should still snap everything, consistent with the existing globals.css:413-423 rule).
Metadata: load /login, /signup, /profile, /admin/cleanups and confirm document.title reads e.g. "Log in · Spotix" instead of the default app title.
Backend N+1s: there's an existing integration test at backend/src/test/java/com/ugis/backend/cleanup/CleanupFlowIntegrationTest.java — run it (./mvnw test -Dtest=CleanupFlowIntegrationTest) to confirm nothing breaks. To confirm the query-count fix itself, enable spring.jpa.show-sql=true (or Hibernate statistics) temporarily, hit GET /api/admin/cleanups/pending and the profile's "my cleanups" call with a handful of seeded rows, and confirm the query count no longer scales with row count.