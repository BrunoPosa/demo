# Vuoro — Implementation Plan

This is the delivery roadmap, not a second product brief. The requirements and final design decisions live in `brief.md`; architecture boundaries live in `TECHNICAL_SPEC.md`.

## How to use this plan

- Work in the listed order unless a dependency genuinely changes.
- Treat each milestone as a small, reviewable vertical slice. A milestone may contain several small commits when that makes the change easier to understand.
- Before each milestone, state its acceptance checks and test plan. Then implement, run targeted tests, inspect the browser where relevant, and commit only verified work.
- Keep this file current: mark a milestone complete only after its checks have actually passed. Record the commit hash and any deviations.
- Do not start the next milestone with unexplained failing tests or an uncommitted pile of unrelated changes.

## Milestone 0 — Repository and toolchain reconnaissance

**Goal:** Confirm the real starting state before generating or overwriting anything.

- Inspect `git status`, branch, recent commits and configured remotes.
- Confirm the repository root, Node.js and npm versions, and whether any files beyond `brief.md` exist.
- Check the available PStack skills/plugin and the actual Vercel MCP capabilities; do not assume a tool is installed or that an MCP connection edits the working tree.
- Create or switch to `feat/demo` without rewriting existing history.
- Confirm that `brief.md` is tracked and unchanged.

**Done when:** The branch and remote are understood, the working tree is clean apart from intentional setup files, and no existing content has been overwritten.

## Milestone 1 — Vite application foundation

**Goal:** Create a working, verifiable React + TypeScript application.

- Scaffold Vite React TypeScript in the repository root without deleting `brief.md`.
- Set up Tailwind CSS and shadcn/ui using the current Vite-compatible instructions.
- Configure strict TypeScript and oxlint.
- Add Vitest, React Testing Library and Playwright (Chromium).
- Add the required npm scripts, including a test runner that always attempts both test suites.
- Add a minimal app shell with the Vuoro name and the three top-level navigation destinations.
- Confirm local dev server, test runner and production build all work.

**Done when:** A clean clone can install dependencies and run the documented scripts; a smoke test passes; Vite produces `dist/`.

**Commit examples:** `chore: scaffold Vite React app`, `test: configure unit and browser test suites`.

## Milestone 2 — Domain model, dates and deterministic seed

**Goal:** Establish trustworthy data before building the scheduling UI.

- Define the ten entity types and top-level persisted database shape from `brief.md` §15.25.
- Define finite state unions and service/pet/area types.
- Implement UTC-safe date helpers and time-to-minutes utilities.
- Create fictional seed data for 10 employees, 20 customers, properties, recurring agreements, appointments, absences/office visits and settings.
- Seed the three calendar weeks and the exact two demo scenarios.
- Add seed integrity tests: references resolve, IDs are unique, required appointments exist, and the canonical scenario is valid.

**Done when:** Tests prove that the seed contains both intended stories, the exact date/time details, meaningful competing candidates and no broken references.

**Commit examples:** `feat: define scheduling domain model`, `feat: add deterministic demo dataset`, `test: verify demo scenario fixtures`.

## Milestone 3 — Scheduling primitives and hard constraints

**Goal:** Make feasibility correct before making recommendations attractive.

- Implement travel-time lookup and derived day stop sequences, including home-area legs and optional Pitäjänmäki office visits.
- Implement derived working-time totals and the separate workday-span calculation.
- Implement derived lunch-break placement and the exact threshold behaviour.
- Implement a structured constraint evaluator covering the hard rules in the brief.
- Return explicit blocking violations and non-blocking warnings; do not show infeasible candidates as feasible.

**Done when:** Unit tests cover every required constraint, travel edge, office stop and just-below/exact/just-above break and hour boundary. No UI is allowed to duplicate this logic.

**Commit examples:** `feat: model travel and working-time calculations`, `feat: enforce replacement constraints`, `test: cover scheduling constraint boundaries`.

## Milestone 4 — Candidate ranking and combined recovery planner

**Goal:** Reproduce the intended operational recommendation, deterministically.

- Implement familiarity lookup from agreements, prior visits and familiar-property IDs.
- Implement all five scoring factors and explanations from `brief.md` §15.12.
- Rank feasible candidates only; show the top three per affected appointment and preserve reasons for infeasible candidates.
- Implement the greedy combined plan in start-time order, rechecking candidates against already proposed recovery work.
- Support partial staffing for pair appointments by filling only the missing seat.
- Return unresolved decisions when no top-three candidate remains feasible.

**Done when:** Tests prove the Anna story selects Mika for Customer A and Sofia for Customer B; Mika cannot receive both; Laura is rejected for Customer B; the lower-ranked travel trade-off and pet-allergy exclusion appear; the Wednesday case remains unresolved. Identical inputs produce identical results.

**Commit examples:** `feat: rank feasible replacement candidates`, `feat: build combined recovery plan`, `test: lock down recovery demo scenarios`.

## Milestone 5 — Persistence and domain commands

**Goal:** Make the application state durable and changes auditable.

- Implement the versioned single-document localStorage repository.
- Add seed-on-first-open, malformed/unsupported-version fallback with a visible notice, empty-collection handling and restore.
- Keep UI preferences in a separate key.
- Implement pure commands for absence reporting, draft update/discard, approval, deletion and restore.
- Ensure approval creates ScheduleChanges and notifications, records snapshots, and saves once.
- Implement deletion cascades without corrupting approved history.

**Done when:** Tests prove reload persistence, empty collection persistence, reset behaviour, malformed-data handling, one-write approval semantics, no duplicate changes and immutable snapshots.

**Commit examples:** `feat: add versioned browser repository`, `feat: implement recovery state commands`, `test: cover persistence and approval history`.

## Milestone 6 — Schedule and operational awareness

**Goal:** Give the supervisor a clear picture of the week and what needs attention.

- Build the main schedule grid with employee rows and Monday–Sunday columns.
- Show appointment details and property/pet context without clutter.
- Implement the central `appointmentState` selector and use it for blocks, legend and counts.
- Implement absence shading, conflict, proposed, reassigned, unresolved and override treatments.
- Add the Needs attention rail, top-bar count, grouping and show-in-schedule action.
- Add week navigation for the seeded weeks unless the cut order requires postponing it.

**Done when:** The supervisor can understand who is scheduled, what is unresolved and what requires action without opening every appointment. Keyboard and accessible-name checks pass.

**Commit examples:** `feat: render weekly employee schedule`, `feat: surface schedule conflicts and attention items`.

## Milestone 7 — Absence reporting and recovery draft

**Goal:** Start a recovery from a realistic absence report.

- Build the absence form with employee, date range, optional time range, category and mock verification/approver fields.
- Add the two high-contrast scenario prefills.
- On submit, save the absence and draft, identify affected appointments and navigate to Recovery.
- Keep absent assignments visibly conflicted until approval.
- Persist the draft across reloads; prevent a second active draft; support discard without deleting the absence.

**Done when:** Both scenarios prefill correctly, partial-day overlap is correct, multi-day absence grouping works, and the active draft survives refresh.

**Commit examples:** `feat: report employee absences`, `feat: create persistent recovery drafts`.

## Milestone 8 — Recovery decisions and approval

**Goal:** Let a supervisor inspect, alter and approve the proposed plan safely.

- Build the dedicated Recovery view with affected jobs and per-appointment top-three candidate lists.
- Show explanations, warnings and infeasible candidates separately.
- Allow accept recommendation, choose another candidate, leave unresolved and explicit manual override.
- Revalidate the whole combined plan after each decision.
- Build the all-employee day timeline with dashed proposal blocks.
- Add original-versus-proposed review and explicit confirmation before approval.
- Apply approval atomically through the domain command.

**Done when:** Candidate changes cannot introduce overlap/travel/availability violations unnoticed; approval updates the correct assignments and preserves unaffected appointments; manual overrides require a reason and are visible as overrides.

**Commit examples:** `feat: build recovery candidate review`, `feat: approve validated recovery plans`.

## Milestone 9 — Change History and simulated notifications

**Goal:** Make every approved outcome understandable and recoverable.

- Generate the correct notification records and messages for reassigned and unresolved appointments.
- Mark notifications as simulated, failed or not applicable according to the brief; never send real email/SMS.
- Build Change History grouped by recovery, with concise summaries and chronological events.
- Show immutable original/new snapshots, approver, timestamps, notification outcomes and unresolved reasons.
- Add the secondary recovery relationship used by Find replacement.

**Done when:** History remains correct after later edits/deletions and after reload; unresolved appointments have no new-cleaner notification; all messages are clearly simulated.

**Commit examples:** `feat: generate simulated recovery notifications`, `feat: add immutable change history`.

## Milestone 10 — Secondary views, polish and delivery

**Goal:** Finish the protected demo story before optional enhancements.

- Add employee/customer read-only lists and confirmed deletion.
- Add settings for the configured thresholds and weights with source labels, unless the cut order makes this a read-only settings view.
- Add empty states and restore-demo-data confirmation.
- Run all three required Playwright journeys.
- Check desktop visual hierarchy, keyboard operation, focus behaviour, error states and responsive layout.
- Run `npm run verify` and manually inspect the production build.
- Commit verified changes, push the intended branch and verify the Vercel deployment/preview result.

**Done when:** All protected requirements and the three E2E journeys pass; the app can be reset and replayed; deployment status is verified and reported accurately.

**Commit examples:** `test: cover recovery journeys in Playwright`, `fix: polish schedule and recovery accessibility`, `chore: prepare demo deployment`.

## Cut order when time is short - (and if cuts happen, MAKE ANY CUTS SUPER CLEAR and communicate them well)  

Follow `brief.md` §15.20. In practical terms, cut secondary configuration and list-page polish before cutting the scheduling engine, seed story, schedule grid, recovery approval, history, simulated notifications, persistence/reset, scenario selector, required E2E tests or verification scripts.

## Definition of done for every task

A task is not done merely because code was written or the page looks plausible. It is done when:

1. The requested behaviour is understood and acceptance criteria are explicit.
2. The smallest coherent implementation is in place.
3. Relevant tests exist and pass.
4. Typecheck/lint/build are clean at the appropriate checkpoint.
5. Browser behaviour was inspected for UI changes.
6. Existing behaviour and unrelated data remain intact.
7. The result, evidence, limitations and commit (if any) are reported honestly.

## Progress log

Update this table after each completed milestone. Do not mark checks as passed without running them.

| Milestone | Status | Commit | Evidence / notes |
|---|---|---|---|
| 0. Repository reconnaissance | Done | `05fa23c` | Repo had no commits; the four docs were committed unchanged (sha256 verified) on `feat/demo`, and local `main` was created at the same commit. `origin` (GitHub, SSH) is empty; nothing pushed yet. Node 24.18.0, npm 11.16.0. `gh` not logged in. Vercel MCP (team `demo-7115`, no projects) and Vercel CLI (team `poop-b1c7`) use different accounts. Later both were switched to bposa.hive@gmail.com; repo linked to Vercel project `demo-7115/vuoro-absence-recovery`. Git auto-deploy is not connected yet: the Vercel account needs a GitHub login connection. |
| 1. Vite application foundation | Done | `18772b9`…`f14fc2f` | Clean `npm ci` + `npm run verify` exit 0 (3 unit, 2 e2e tests; typecheck, lint, build → `dist/`). `run-tests.mjs` proven to run both suites and exit 1 when either fails. Later switched ESLint → oxlint and TypeScript 6 → 7 to match the current Vite template (lint 3.2 s → 0.6 s, `tsc -b` 4.6 s → 1.1 s); shadcn v4 uses the `cn` package; Playwright dev server on port 5180. Browser-checked at 1440×900 and 390×844. |
| 2. Domain model, dates and seed | Done | `38c969d`, `e715f5b` | 10-collection model with template-literal date/time types; UTC date helpers tested at month/year/week edges. Seed generated from 25 agreements over 30 Nov–18 Dec plus explicit facts (Sofia covered Olli Saarinen on Thu 3 Dec; 2 pair jobs; monthly window jobs). Integrity tests: unique IDs, resolved references, skills, both scenario fact sets. |
| 3. Scheduling primitives and constraints | Done | `87a4a02` | Derived day plans (stops, legs, commute, work minutes, workday span, lunch break). `checkAssignment` reports all hard violations and warnings. Boundary tests at 360/361 min break, 480/540 daily, 40/45 h weekly, travel 29/30, availability end, absence intervals, 11 h rest. Interpretation: the break rule uses idle time after travel, so Anna's fixed Thursday (15 idle min) is the one seeded day that breaks it; a test documents this. Daily totals are not reported on a day that is already impossible (overlap/travel). |
| 4. Candidate ranking and planner | Done | `54ca58b` | Customer A: Mika 87.5, Laura 39.5 (Elina blocked: cats). Customer B: Sofia 77 (visited once Thu 3 Dec), Juha 47.5 (45 min extra travel); Laura blocked by 13:00 limit, Mika by overlap. Wednesday window job unresolved (8 lack the skill, Timo booked). Supervisor choices fixed first, rest greedy, whole plan rechecked. Preference factor floors at 0 with an explanation. |
| 5. Persistence and commands | Done | `cea4a73` | Commands return `{ ok, db }` or a user-facing error. Approval refuses a plan whose non-override picks conflict, and cannot run twice. `appointmentState` precedence: unresolved > conflict > override > reassigned > assigned; `proposed` is only for Recovery ghost blocks. Repository is built on an injected `Storage`; one `setItem` per save. `restoreSeed` lives in the repository (`createSeedDatabase()` plus one save) rather than a separate command file. |
| 6. Schedule and operational awareness | Done | `ce08be0`…`0377685` | `npm run verify` exit 0 (129 unit, 4 e2e; typecheck, lint, build). `attentionItems` maps `appointmentState` to unresolved / absent assignee / override through one table; the grid, legend, dialog, rail and top-bar count all read it. `buildWeekSchedule` keeps an unresolved job in its original employee's row. Rail auto-open is derived (`isAttentionRailOpen ?? items > 0`) until the supervisor toggles it. Browser-checked at 1440×900 (seed, then an injected Anna-Thursday absence: amber conflict blocks, shaded day, "2 need attention", rail open) and 390×844. Deferred: Find replacement (Milestone 9), load notices in the UI. An understaffed job with no approved change and no assignee shows only in the rail and day count, not in a grid row. |
| 7. Absence reporting and recovery draft | Done | `e44198f` | `npm run verify` exit 0 (149 unit, 5 e2e; typecheck, lint, build). Domain was already in place from M5; this milestone is UI wiring. `runCommand` in app state owns the demo clock and user and saves once per successful command. Absence form in a dialog (employee, dates, optional specific hours, category, optional check with method and "Checked by" defaulting to the supervisor); black Demo scenarios strip prefills it. Submit opens Recovery with affected appointments grouped by day; an absence touching nothing shows a status message. A second report while a draft is active shows "Finish or discard the current recovery first". Discard needs confirmation and keeps the absence and conflicts. RTL tests cover both prefills, partial-day (Anna Thu 12:00–18:00 → only Olli), multi-day grouping (Ville Wed–Thu), blocking, discard and remount persistence; Playwright covers submit + reload. Browser-checked at 1440×900 and 390 px. Known: the absence label uses "Thu 10 Dec" while day groups use "Thu 10.12.". |
| 8. Recovery decisions and approval | Done | `360beeb`…`b92fe9a` | `npm run verify` exit 0 (163 unit, 6 e2e; typecheck, lint, build). The plan is derived with `planForRecovery` on every render and never stored; every choice goes through `updateDraft`. Recovery view: an all-employee day timeline (dashed ghost proposals, subdued existing jobs, absence shading, unresolved in red), one card per appointment with the top 3 scored candidates and reasons, a collapsible list of cleaners who cannot take the job, an override dialog that needs a reason and a confirmation, and a review table with "Approve N changes" behind a confirmation dialog. After approval it shows a change summary for the latest approved recovery. Seed checked in the browser at 1440×900: A → Mika 87.5, B → Sofia 77 (Juha 47.5, Laura blocked by 13:00); Ville’s window job unresolved. A third demo scenario, Anna sick on Thu 17 Dec, makes a plan conflict reachable from the UI: Kaisa is in the top 3 for both jobs, and choosing her for both leaves no 30-min break, which blocks approval. No seed data changed. Overrides do not block approval; regular picks that no longer fit do. Notification reading is Milestone 9. |
| 9. Change History and notifications | Done | `708fcc8`…`c1d4a8c` | `npm run verify` exit 0 (180 unit, 7 e2e; typecheck, lint, build). Notification generation already existed from M5; this milestone adds the History view, readable messages and Find replacement. History lists approved and discarded recoveries, newest first. Each entry expands to show its timeline, its changes (snapshots only) with override reasons and unresolved reasons, and its notifications. Each message opens with "Read message", and the list states that no real email or SMS was sent. RTL tests delete Mika and Hannele Rantanen’s customer after approval, and History still shows both names. `startReplacement` creates a draft Recovery with the same `absenceId`, `parentRecoveryId` and only that appointment. `replacementLink` decides when the rail offers it, through `AttentionItem.canFindReplacement`. In a follow-up the absent cleaner was already told, so their message is `not_applicable` (as is the customer’s, if the job stays unresolved again). Playwright: Wednesday scenario → approve unresolved → History → read the customer message → reload → Find replacement → "Follow-up to R-001". Browser-checked at 1440×900. **Cut:** override items and understaffed jobs with no linked absence (e.g. after an employee deletion) show only "Show in schedule". The planner vacates only the absent employee’s seat, so a follow-up on those would have no open seat to fill. |
| 10. Secondary views, polish and delivery | Done | `ea790a7`…`18f1e0e` | `npm run verify` exit 0 (200 unit, 8 e2e; typecheck, lint, build). Records nav (Employees, Customers, Settings) sits beside the main Schedule \| Recovery \| History nav. The lists only offer Delete, behind a confirmation that states the impact; focus moves to the heading after a delete. Settings are editable, not read-only (cut 1 not taken): `updateSettings` requires positive whole minutes, warnings not above their hard limits, and weights totalling 100; each rule shows its source, and fixed hard rules are listed as "Always on". Restore demo data sits in the black demo bar behind a confirmation and keeps preferences. Added empty states (employees, customers, schedule), a visible notice when saved data is unreadable or from another version, and the "Fictional demo data" footer. **Bug fixed:** deleting an employee also stripped them from completed past jobs, which then showed as Unresolved (11 attention items vs. 8 in the confirmation); only scheduled jobs lose the employee now, with a regression test. **Layout fix:** an `sr-only` table header escaped its scroller and widened the page at 390 px. E2E journeys: 1 `recovery-approval` (now also reads the new cleaner's notification), 2 `change-history` (Wednesday unresolved), 3 `persistence` (approve → reload → Restore demo data → seed back, after a second reload too). Browser-checked at 1440×900 and 390×844 in dev, plus the production build via `vite preview`. Vercel preview for `feat/demo` built from git push. |
