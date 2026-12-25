# Spotix frontend

The mobile-first web app: Next.js 16, React 19, TypeScript, Tailwind CSS 4 and
MapLibre.

```bash
cp .env.example .env.local
npm install
npm run dev          # http://localhost:3000
```

`/api` and `/uploads` are forwarded to the backend, and `/ml` to `ml-service`, so
the browser only ever talks to one origin.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run dev:https` | The same over HTTPS, needed for location on a phone |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run test:e2e` | Playwright tests; needs the full stack and Supabase keys |

| Folder | What is in it |
|---|---|
| `src/app/` | Pages |
| `src/components/` | Interface components |
| `src/lib/` | API client, auth, map and image helpers |
| `public/seed/` | Demo photos, not covered by the MIT License |

See [SETUP.md](../SETUP.md) for the whole stack and the
[technical reference](../docs/TECHNICAL_REFERENCE.md) for design notes.
