# Contributing to Spotix

Thank you for helping. Spotix gives citizens a way to report a civic problem,
follow it, and help fix it. Code, design, documentation, translations, open data
and testing on real phones are all useful.

## Find something to do

- Look through the [open issues](https://github.com/abhishek-y17/Spotix/issues),
  especially those labelled `good first issue` or `help wanted`.
- Read the [roadmap](docs/roadmap.md) for what is live, next and later.
- For anything large, open an issue first so we can agree on the approach.

## Set up

Follow [SETUP.md](SETUP.md). You can work on much of the project without every
service:

| You want to work on | You need |
|---|---|
| Documentation | Nothing but an editor |
| Pages, styling, accessibility | The frontend; pages show an offline state without the API |
| Map, reports, leaderboard | Database, backend and frontend |
| Login, reporting, cleanups | The above, plus your own free Supabase project |
| Photo classification | `ml-service` and your own OpenAI API key |

The ward boundary file is not in this repository. Without it the app still runs,
but reports are stored as outside every ward, ward and zone views are empty, and
the backend tests that depend on wards fail. See
[SETUP.md](SETUP.md#3-load-data-optional).

## Make a change

1. Fork the repository and create a branch from `main`.
2. Keep each pull request to one topic.
3. Run the checks for the part you changed:

   ```bash
   cd frontend && npm run lint && npx tsc --noEmit && npm run build
   cd backend && ./mvnw test          # needs the database, with wards loaded
   cd frontend && npm run test:e2e    # needs the full stack and Supabase keys
   ```

4. Open a pull request that says what changed, why, and how you tested it. Add a
   screenshot for anything visible. If you could not run a check, say so.

Commit messages follow `area: what changed`, for example
`frontend: fix map legend overlap`.

## Project rules

- **Database:** never edit a migration that has already been applied. Add a new
  `V*.sql` file in `backend/src/main/resources/db/migration`.
- **Destructive SQL:** no `TRUNCATE`, and no `DELETE` without an exact `WHERE`.
- **AI:** the browser never calls OpenAI directly. Requests go through
  `ml-service`, and the citizen always reviews the result before submitting.
- **Points:** they go to verified accounts for verified outcomes, never to typed
  names.
- **Accessibility:** colour is never the only signal, and pages must work at
  360 px wide.
- **Honesty:** do not describe a planned feature as if it exists. When something
  ships, update [docs/roadmap.md](docs/roadmap.md) and the in-app roadmap page
  together.
- **Photos and data:** only add material you are allowed to share, and name its
  source and licence.

## Conduct

Be kind, assume good intent, and argue about the work rather than the person.
Harassment is not tolerated, and the maintainer may remove comments or
contributors that cross that line.

## Licence

By contributing, you agree that your work is released under the
[MIT License](LICENSE). To report a vulnerability, see [SECURITY.md](SECURITY.md).
