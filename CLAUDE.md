# Vuoro — Claude Code project instructions

## Read this first

- `brief.md` is the product source of truth. Its **§15 Design decisions** supersedes earlier conflicting sections. Do not quietly reinterpret settled product decisions.
- `TECHNICAL_SPEC.md` defines the implementation boundaries and architecture. `IMPLEMENTATION_PLAN.md` is the staged delivery plan.
- The product is **Vuoro — Absence Recovery**. The UI, seed data, page title, metadata and footer must never mention the real company name used in the brief. Use fictional people, places, addresses and contact details only.
- This is a browser-only demo: Vite, React, TypeScript, Tailwind CSS and shadcn/ui; no backend, authentication, real integrations, network calls or API keys.
- When the brief, technical spec and implementation plan appear to conflict, follow this order: `brief.md` §15 → `TECHNICAL_SPEC.md` → `IMPLEMENTATION_PLAN.md`. If a genuine ambiguity remains, explain it before making a consequential choice.

## Engineering principles

For every non-trivial task, use the installed PStack workflow via `/pstack:poteto-mode` when available. Let it choose the relevant skills; do not manually chain a collection of skills unless there is a specific reason. If PStack is unavailable, apply these principles directly:

1. **Think before coding.** Inspect the relevant code and requirements. State the goal, assumptions, acceptance checks, affected files and risks before editing.
2. **Simplicity first.** Choose the smallest design that solves the actual requirement. Prefer direct control flow and ordinary data structures over frameworks, layers, clever abstractions or speculative extensibility.
3. **Surgical changes.** Change only what the task requires. Preserve working behaviour. Do not opportunistically refactor unrelated code.
4. **Goal-driven execution.** Define observable pass/fail checks. Run them. Report actual evidence, not confidence or intention.
5. **Test-first.** For domain logic and bug fixes, write a failing test that captures the behaviour before implementing the fix. For UI work, identify the user-visible acceptance case first and add the most valuable interaction test before or alongside the implementation. Do not force meaningless tests for purely visual adjustments.

Do not start a multi-module implementation immediately after reading a request. First produce a short plan and test plan. For a small, unambiguous change, keep this lightweight.

## Code quality

- Write straightforward, idiomatic TypeScript with strict compiler settings. Avoid `any`; use `unknown` and narrow it. Avoid non-null assertions and type casts unless justified at a boundary.
- Use discriminated unions and literal types for finite states. Prefer composition and plain functions over class hierarchies.
- Use descriptive domain names. Prefer `affectedAppointments`, `assignedEmployeeIds`, `additionalTravelMinutes` and `isWithinAvailability` over abbreviations or generic names such as `data`, `item`, `value` and `process` when the domain meaning is known.
- Use `PascalCase` for types and React components; `camelCase` for variables and functions; `UPPER_SNAKE_CASE` only for true constants; `kebab-case` for filenames. Boolean names should read as predicates (`is`, `has`, `can`, `should`).
- Keep functions focused and small, but do not split simple logic into a maze of one-line helpers. Extract a function when it gives a meaningful name to a rule, removes duplication or makes behaviour independently testable.
- Keep domain rules out of React components. Components render state and dispatch user intent; pure domain functions decide what is valid and what should happen.
- Keep side effects at the edges: browser storage, browser APIs and UI effects do not belong in the scheduling engine.
- Do not add a dependency for a small utility that can be implemented clearly in a few lines. Do not add state-management, date, form, routing or utility libraries without a concrete need and a brief rationale.
- Avoid premature generalisation, unnecessary configuration, dead code, unused props, wrapper components with no value, duplicate sources of truth and broad `try/catch` blocks that hide failures.

## Naming and comments

- Names should communicate the business concept and the unit. Use `durationMin`, `startTime`, `workMinutes` and `additionalTravelMin`, not ambiguous `duration`, `time` or `score2`.
- Comments are scarce and useful. Explain **why** a non-obvious rule exists, the constraint being preserved or a subtle edge case. Do not narrate what the next line already says.
- Keep comments short. Delete stale comments. Do not add TODOs unless they identify a real, scoped follow-up.
- Do not add decorative section banners, excessive JSDoc, redundant inline comments or comments that merely restate a function name.

## Architecture boundaries

- Follow `TECHNICAL_SPEC.md`. Keep the domain deterministic and independent of React, the DOM and `localStorage`.
- Store the ten collections as separate ID-linked collections in one versioned database document: Customer, Property, Employee, RecurringAgreement, Appointment, WorkTimeEntry, Absence, Recovery, ScheduleChange and Notification.
- Store facts; derive display state, appointment end times, travel legs, breaks, candidate rankings, scores, work totals and Needs attention items. Do not persist derived values.
- Dates are `YYYY-MM-DD` strings and clock times are `HH:MM` strings. Do not store JavaScript `Date` objects. Compute weekdays using UTC-safe date handling as specified in the brief.
- Domain commands are pure transformations of the database and explicit context. The repository loads and saves; React does not write directly to storage.
- Recovery approval must produce one coherent new database document and one storage write. Preserve immutable snapshots in approved history records.
- Keep the scheduling engine deterministic and explainable. Hard constraints filter candidates before preference scoring. Never let a high score make an infeasible candidate feasible.
- `appointmentState` is the single source of truth for appointment display state. Schedule, timeline, counts and Needs attention must not each invent their own status logic.
- Recovery is slot-in only: never move an existing appointment to make a replacement fit. Revalidate the combined plan whenever a supervisor changes a decision.
- Read `brief.md` §15.7–§15.15 and §15.22–§15.25 before changing scheduling rules, recovery behaviour, persistence or status logic.

## Product and UX guardrails

- Optimise for a busy operations supervisor. Make current state, proposed state, unresolved work and conflicts unmistakable.
- Never silently change an appointment. Recommendations are proposals until explicit approval.
- Do not hide infeasibility. Explain the blocking rule in plain language and keep unresolved appointments visible.
- Use accessible semantic HTML, labels, keyboard interaction, focus management and accessible names. Prefer role/label-based tests over brittle selectors.
- Use shadcn/ui primitives where they help, but do not make the interface look like an uncustomised component gallery. Keep the visual system coherent and restrained, and consider the theme being white background with #000C54 brand color and black text (or white on dark background), and Nunito sans, and roboto sans fonts (nunito is mostly for large impactful headlines if there are such).
- The desktop schedule is the primary experience; preserve responsive behaviour without compromising the desktop workflow.
- The seed must reproduce both scenarios in `brief.md` §15.13: Anna's split recovery and the Wednesday no-replacement case.
- All travel figures and employment thresholds are simplified demo assumptions defined in the brief. Do not present this prototype as a legal-compliance engine or live routing system.

## Tests and verification

Required tooling and scripts are defined in `TECHNICAL_SPEC.md` and `brief.md` §15.16. The required commands are:

- `npm run dev` — local development server.
- `npm run test:unit` — Vitest, including React Testing Library tests.
- `npm run test:e2e` — Playwright, Chromium only.
- `npm run tests` — run **both** suites sequentially and return a non-zero exit code if either fails; do not silently skip a suite.
- `npm run typecheck` — TypeScript checks.
- `npm run lint` — oxlint (config in `.oxlintrc.json`; warnings fail).
- `npm run build` — production build.
- `npm run verify` — full tests, typecheck, lint and production build.

Do not claim a command passed unless you ran it and observed a successful exit. If a check cannot run, report why and mark it unverified.

Prioritise tests for constraints, travel and break boundaries, scoring, the combined planner, workflow commands, persistence and the three required end-to-end journeys. After fixing a bug, add a regression test. Never weaken a test or delete meaningful assertions merely to obtain a green run.

At each milestone, run targeted tests first. At a milestone boundary, run `npm run verify`. Before finishing, manually inspect the running app at desktop size and check the main workflow, empty states and responsive layout.

## Git and delivery

- Work on `feat/demo`, as specified in the brief. First inspect `git status`, the current branch, remotes and existing history. Generally do not discard, overwrite or amend existing user work (but do strongly suggest a change).
- Make small, coherent commits at verified milestones. A commit should represent one understandable change, not a pile of unrelated cleanup. Use clear Conventional Commit-style messages (`feat:`, `fix:`, `test:`, `refactor:`, `chore:`, `docs:`).
- Do not commit known failing code. Do not use force-push, rewrite remote history, change repository visibility or deploy production without explicit user approval.
- Never claim Vercel deployment succeeded unless the deployment result was actually checked. Do not assume an MCP connection means files are automatically committed or pushed; inspect the available integration and use the repository's real Git workflow.

## Milestone report

After each meaningful milestone, report concisely:

1. What changed and why.
2. The tests added or updated.
3. The exact commands run and their actual results.
4. Typecheck, lint and build status.
5. What was manually checked in the browser.
6. Known limitations or remaining work.
7. The commit hash, if a commit was created.

Teach while building: explain important architectural choices and unfamiliar code in plain language, but do not bury the result in lengthy commentary. Ask before changing a settled product decision; otherwise make the smallest reasonable implementation choice and document it.
