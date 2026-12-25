# Security policy

## Supported versions

Spotix is pre-1.0. Security fixes go to the `main` branch and into the next
release.

| Version | Supported |
|---|---|
| `main` and the latest `0.x` release | Yes |
| Older releases | No |

## Reporting a vulnerability

Please do not describe a vulnerability in a public issue.

1. If the repository's **Security** tab shows **Report a vulnerability**, use it.
   The report stays private between you and the maintainer.
2. If it does not, open an issue titled "Security contact request" with no
   technical detail, and [@abhishek-y17](https://github.com/abhishek-y17) will
   arrange a private channel.

Useful things to include: the affected file or endpoint, steps to reproduce, and
what an attacker could gain.

Spotix is maintained by one person, so replies are best effort. You will be
credited in the release notes unless you ask not to be.

## What matters most here

- **Accounts and roles.** Reaching `/api/admin/**` without the `ADMIN` role, or
  acting as another user.
- **Photo uploads.** Getting anything other than a re-encoded image stored or
  served.
- **Location and personal data.** Reading another person's email or private
  activity.
- **Points.** Earning points without a verified outcome.
- **The OpenAI API key.** Any path that exposes `OPENAI_API_KEY` or lets it be
  used without limit.

## Rules for contributors

- Never commit real keys. Only the blank `.env.example` files are tracked.
- `OPENAI_API_KEY` belongs in `ml-service/.env` and `SUPABASE_SERVICE_ROLE_KEY`
  in `backend/.env`. Neither may reach the browser or use a `NEXT_PUBLIC_` name.
- If a key is ever committed, revoke it first and clean up the history second.
- Use synthetic data only: no real Aadhaar, PAN, OTP or government records.
