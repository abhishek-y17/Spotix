# Footpath Issue Type Audit

Spotix now uses `FOOTPATH` instead of `STREETLIGHT` as the active issue type.

Checked surfaces:
- Backend enum and API responses use `FOOTPATH`.
- Frontend issue type labels, report form options, map styling, map symbol id, and E2E expectations use `FOOTPATH`.
- ML classifier taxonomy and prompt use `FOOTPATH`.
- Demo seed data issue counts and report messages use footpath wording.
- Project markdown docs that describe the taxonomy use footpath wording.

Remaining `streetlight` text is only in applied Flyway migration history:
- `V1__initial_schema.sql` records the original enum.
- `V9__rename_streetlight_issue_to_footpath.sql` records the first rename.
- `V10__rename_footpath_issue_back_to_streetlight.sql` records the rollback.
- `V11__rename_streetlight_issue_to_footpath_again.sql` restores `FOOTPATH`.

Applied migrations should not be rewritten after use; the active database state after `V11` is `FOOTPATH`.
