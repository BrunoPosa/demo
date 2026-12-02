# Vuoro — Absence Recovery

A browser-only demo for recovering a cleaning schedule when a cleaner is absent. Built with Vite, React, TypeScript, Tailwind CSS and shadcn/ui. There is no backend.

Product requirements live in `brief.md`, architecture in `TECHNICAL_SPEC.md` and the delivery plan in `IMPLEMENTATION_PLAN.md`.

## Setup

Requires Node.js 22.22+ or 24.15+ (developed on 24.18).

```sh
npm ci
npx playwright install chromium   # one time, for the browser tests
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run test:unit` | Run Vitest unit and React Testing Library tests |
| `npm run test:e2e` | Run Playwright tests in Chromium (starts Vite on port 5180) |
| `npm run tests` | Run both suites in order, always both, and exit non-zero if either fails |
| `npm run typecheck` | Type-check the app, configs and tests with `tsc -b` |
| `npm run lint` | Run oxlint (warnings fail) |
| `npm run build` | Type-check and build to `dist/` |
| `npm run verify` | `tests`, `typecheck`, `lint` and `build` in sequence |
| `npm run preview` | Serve the production build locally |
