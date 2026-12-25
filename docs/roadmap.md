# Spotix roadmap

This is the single source for what Spotix does today and what is planned. The
in-app roadmap page (`frontend/src/app/roadmap/page.tsx`) carries the same three
lists. The reasoning behind them is in the [vision](visionAndRoadmap.md).

## Live today

Everything here runs end to end on demo data.

- Photo report with one-tap "Fill with AI": an OpenAI vision model, called
  through the OpenAI API, drafts the report for the citizen to review.
- City map of reports with clustering, a heatmap, and ward and zone outlines.
- Location by GPS or map pin, with automatic ward matching.
- Tracking codes (`BLR-XXXXXX`) from report to resolution.
- Points, tiers, and city, zone and ward leaderboards.
- Citizen-led cleanups: accept an issue, team up by username, upload photo proof,
  and have an admin review it.
- Hotspot detection (DBSCAN) with a suggested infrastructure fix.
- Accounts with email and password or Google, and a separate admin role.
- Installable on a phone from the browser.

## Next

- Object storage for uploaded photos, replacing local disk.
- A location check on cleanup proof.
- An offline report queue for poor connections.
- Push notifications when a report's status changes.
- A measured accuracy score for the photo classifier, from a labelled image set.
- A Kannada interface.
- A richer admin review queue for cleanup proof.
- Verified-volunteer badges and in-app coordination for cleanup crews.

## Later

These need partners, funding or a larger community.

- More cities, once the Bengaluru-specific rules are configurable.
- Integration with municipal complaint and work-order systems.
- An analytics dashboard for civic bodies.
- Ranked infrastructure recommendations from clustered reports.
- Open civic-data exports.
- Cleanup kits (gloves, bags, basic safety gear) for volunteers, through a
  delivery partner.
- Phone and OTP login, if an SMS provider can be funded.

## Not planned

- Sending reports to a government body without a formal agreement.
- Letting AI submit, reject or resolve a report without a person deciding.
- Training a separate computer-vision model in place of the OpenAI API.
- Collecting Aadhaar, PAN or other government identity numbers.

## Keeping this current

When a feature ships, move it to **Live today** here and on the in-app page in the
same pull request.
