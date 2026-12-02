# Vuoro — Technical Specification

**Status:** Implementation baseline  
**Product requirements:** `brief.md` (especially §15, which supersedes earlier conflicting sections)  
**Purpose:** Turn the product decisions into a small, testable frontend architecture. This document must not duplicate the full product brief.

## 1. Runtime and constraints

- Vite + React + TypeScript.
- Tailwind CSS + shadcn/ui.
- Browser-only application; no backend, authentication, real API, server state or external API key.
- Vercel deployment using the Vite build output (`dist/`).
- English interface; fictional Finnish people and place names.
- App name: **Vuoro — Absence Recovery**.
- The real company name in the product brief must not appear anywhere in the shipped UI, seed data, HTML title, metadata or footer.
- The app is a deterministic operational demo, not a complete workforce-management system, legal-compliance tool, payroll calculator or route optimiser.

Keep dependencies modest. Do not add a router, global state library, schema library, date library or UI framework beyond the agreed stack unless a concrete requirement justifies it. Prefer the platform and small, explicit modules.

## 2. Architectural shape

Use a simple flow:

`React views → application/domain commands → pure domain logic → new database state → repository save → React refresh`

The scheduling domain must not import React, browser APIs, `localStorage` or UI components. The data repository must not contain scheduling policy. Components must not calculate feasibility or write directly to storage.

Suggested starting structure (adjust only when the code gives a clear reason):

```text
src/
  app/
    App.tsx
    main.tsx
    app-state.tsx
  domain/
    model.ts
    date-time.ts
    appointment-state.ts
    commands/
      report-absence.ts
      update-draft.ts
      approve-recovery.ts
      discard-recovery.ts
      delete-employee.ts
      delete-customer.ts
      restore-seed.ts
    scheduling/
      travel.ts
      working-time.ts
      constraints.ts
      familiarity.ts
      scoring.ts
      candidates.ts
      planner.ts
  data/
    seed.ts
    repository.ts
    local-storage-repository.ts
  features/
    schedule/
    recovery/
    history/
    employees/
    customers/
    settings/
  components/
    ui/                 # shadcn/ui primitives
    shared/
  styles/
    globals.css

 tests/
  e2e/
 scripts/
  run-tests.mjs
```

Keep feature-specific components and hooks within their feature folders. Do not create a folder or abstraction merely because it appears in this example. The exact tree should evolve with the actual application.

## 3. Domain model and state

Use the ten collections defined in `brief.md` §15.25:

1. `Customer`
2. `Property`
3. `Employee`
4. `RecurringAgreement`
5. `Appointment`
6. `WorkTimeEntry`
7. `Absence`
8. `Recovery`
9. `ScheduleChange`
10. `Notification`

Store collections separately and connect records by stable IDs. Avoid deeply nested copies of the same customer, property or employee data.

The persisted database document contains:

- `schemaVersion`;
- persisted `settings` (thresholds and scoring weights);
- the ten collections above.

Keep UI preferences in a separate `localStorage` key. Restoring demo data must not reset preferences such as the Needs attention rail's open/closed state or selected week.

### 3.1 Facts versus derived values

Persist facts and deliberate user decisions. Derive values that can be computed reliably from those facts.

Never persist:

- travel legs;
- lunch-break placement;
- appointment end times;
- appointment display states;
- Needs attention items and counts;
- candidate lists and candidate scores;
- `hasPets`, `workedMinutes` or `expectedWorkingMinutes`.

Planned cleaning time belongs to `Appointment`. `WorkTimeEntry` is for non-appointment scheduled activity such as an office visit, and can support future actual-time recording. Do not introduce an appointment-to-work-time-entry relationship.

### 3.2 Date and time representation

- Dates: `YYYY-MM-DD` strings, but UI has Finnish localized date formats.
- Clock times: `HH:MM` strings.
- Do not persist JavaScript `Date` objects or locale-formatted date strings.
- Convert times to minutes from midnight for comparisons and arithmetic.
- Use UTC-safe calendar arithmetic when deriving weekdays and week ranges. Do not let the browser's local timezone shift the fixed demo dates.
- Keep the date/time conversion helpers central and unit-tested, especially at midnight and week boundaries.

### 3.3 Finite states and identifiers

Use TypeScript literal unions for finite states and discriminated unions for decisions where they make invalid combinations harder to express. Avoid numeric or stringly typed magic states.

IDs are deterministic readable sequences derived from the current database (for example `R-001`). Keep ID generation in one place and test uniqueness after reset, deletion and repeated recovery operations.

## 4. Domain commands and repository boundary

Domain commands are pure transformations with explicit context:

```ts
(db, input, ctx) => nextDb
```

`ctx` contains at least the injected clock and mock user. It must not read `Date.now()` or browser globals internally. Tests provide a fixed clock; the demo clock is anchored to the demo week. It should be possible (and ideally simple) to replace in the future with a real solid time solution. 

Required commands:

- `reportAbsence`
- `updateDraft`
- `approveRecovery`
- `discardRecovery`
- `deleteEmployee`
- `deleteCustomer`
- `restoreSeed`

Commands validate their preconditions and return a new database value; do not mutate the existing database in place. Keep validation errors structured enough for the UI to show a useful message.

The repository is the only layer that reads or writes `localStorage`. Keep its API deliberately small, for example:

- load the database and report whether seed fallback was needed;
- save a complete database document;
- restore the seed document.

Use one versioned storage key for the full database document. Approval must construct the complete next state and perform one repository save, so collections cannot be left half-updated by separate writes.

On first open, load seed data. If stored data is malformed or has an unsupported schema version, load seed data and display a visible recovery message; never fail silently. Do not silently treat an empty collection as missing data. An intentionally empty collection remains empty after reload.

Deleting an employee removes their ID from appointment assignments, allowing understaffed appointments to surface. Deleting a customer cascades to their properties, agreements and appointments. Approved history remains readable through stored snapshots.

## 5. Scheduling engine

The engine is deterministic, pure and explainable. It must be testable without mounting React.

### 5.1 Evaluation pipeline

For each candidate and affected appointment:

1. Build the candidate's existing day and week workload from scheduled facts.
2. Derive the candidate's ordered stops, travel legs, working-time totals, workday span and break requirements.
3. Evaluate all hard constraints.
4. If any hard constraint fails, mark the candidate infeasible and retain the blocking reason(s).
5. Only feasible candidates receive preference scores.
6. Return ranked candidates with a factor breakdown and any non-blocking warnings.

Hard constraints are never converted into score penalties. A candidate who fails a hard constraint must not appear in the feasible top three.

### 5.2 Hard constraints

Implement the constraints and exact configured values in `brief.md` §15.7, §15.10 and §15.11, including:

- employee is active and available for the full assignment;
- employee is not absent during the assignment;
- no overlapping appointments or work activities;
- sufficient travel time between consecutive stops;
- required service skill exists;
- no pet-allergy conflict;
- daily and weekly working-time hard limits;
- the conditional 30-minute meal break at the stated six-hour boundary;
- minimum daily rest rule as a checked rule, not an omitted rule.

A required break is derived, not stored as a WorkTimeEntry. Tests must cover just-below, exact and just-above boundaries. Do not extrapolate the brief's simplified rules into a claim of full Finnish TES or Working Time Act compliance.

### 5.3 Travel and stops

Use the static, symmetric travel matrix in `brief.md` §15.6 and §15.19. It is a planning estimate, not live routing. Do not call Maps or any external service.

An employee's day begins and ends in their `homeArea`. Derive travel legs for home → first stop, between stops and last stop → home. Office visits are optional stops represented as `WorkTimeEntry` records with `entryType: "office_visit"`; the fictional office is in Pitäjänmäki.

For working-time totals, count cleaning, travel between work locations and office visits. Exclude home-to-first-stop and last-stop-to-home commuting. Keep workday span separate: it includes all scheduled work activity and lunch breaks, and excludes the two commute legs.

### 5.4 Candidate scoring

Apply the weights and formulas in `brief.md` §15.12 exactly as configured. Initial weights are familiarity 30%, disruption 25%, travel 20%, capacity 15%, preference/workload 10%.

Important distinctions:

- Familiarity is based on recurring-agreement preference/substitute relationships, prior seeded visits and employee familiar-property knowledge.
- Travel preference uses **additional** travel, not total daily travel.
- Disruption is based on the smallest remaining slack around the inserted job and the stated three-customer/workday-span penalty.
- Capacity and preference/workload use the stated daily, weekly and contract thresholds.
- A service-area mismatch is a preference penalty and warning, not a hard exclusion.
- Pet aversion is a soft penalty; pet allergy is a hard exclusion.

**One scoring edge case to settle explicitly in code:** the brief says every factor is in the range 0–100, but the preference/workload factor can be 0 for a week over 40 hours and then receive a further −30 service-area penalty. Preserve the stated 0–100 factor range by flooring the factor at 0 after penalties. Add a boundary test and record this interpretation in the factor explanation; do not silently allow a negative factor.

Return the raw factor value, weighted points and concise explanation for every candidate. Use stable tie-breaking: higher familiarity, then employee ID. Tests must prove identical inputs produce identical ranked outputs.

### 5.5 Per-appointment candidates and combined plan

- Generate up to three ranked feasible candidates per affected appointment.
- Show infeasible candidates and their reasons separately.
- Sort affected appointments by start time.
- Build the combined plan greedily: assign the highest-ranked candidate still feasible against already proposed recovery assignments; then try rank two and rank three.
- If none of the top three can be assigned, leave that appointment unresolved.
- Different affected appointments may go to different employees.
- Revalidate the entire combined plan whenever the supervisor changes any candidate or marks a job unresolved.
- Recovery is slot-in only. Do not move existing appointments to make a candidate fit.
- For a pair appointment, fill only the missing employee seat. Do not replace the employee who remains assigned.

## 6. Recovery lifecycle and appointment state

An absence is saved when submitted. This creates a draft recovery and makes the absent employee's affected appointments visibly conflicted until approval. Only one draft recovery may be active at a time.

The draft is persisted and survives reload. Discarding a draft does not delete the absence or clear its schedule conflicts. A second absence cannot start another draft until the current draft is completed or discarded.

A draft stores supervisor decisions, not permanent ScheduleChange rows. On approval:

1. Revalidate the full plan.
2. Apply all approved assignments and unresolved decisions.
3. Create one ScheduleChange per affected appointment; all share one `recoveryId`.
4. Store immutable display snapshots on the records that need them.
5. Generate the required simulated notifications.
6. Mark the Recovery approved with actor and timestamp.
7. Save the complete database once.

Approved recovery records are immutable. Later schedule changes must not rewrite earlier snapshots. An unresolved appointment still receives a ScheduleChange so that its notifications and history have a stable link.

Implement a single pure `appointmentState(appointment, db)` function for the states specified by the brief: `assigned`, `proposed`, `unresolved`, `reassigned`, `conflict` and `override`. Define and test precedence for overlapping conditions before wiring the views. The grid, timeline, Needs attention rail and day/top-bar counts must all use this function or selectors built on it; never duplicate state rules in components.

An unresolved appointment remains associated with the employee removed by the latest change for display purposes, but it must never look assigned. Show its original employee as context. A reassigned appointment shows the earliest approved original employee marker.

Manual override is explicit: show violated constraints, require a reason and confirmation, record `override: true` and the violations, and display the resulting appointment in the conflict/override visual state. Never silently bypass a constraint.

## 7. Notifications and history

Notifications are simulated records, not real outbound messages. The UI must say that they were simulated and must not imply SMS or email was actually sent.

For a reassigned appointment, generate notifications for the customer, the new cleaner and the absent cleaner. For an unresolved appointment, generate a customer notification and an absent-cleaner notification, but no new-cleaner notification. When customer contact details are missing, mark the notification failed with a clear reason.

Store finished message text and recipient display snapshots. Notification status is one of the statuses in `brief.md` §15.15.

History is grouped by recovery. Each recovery shows a concise summary and chronological events: absence registered, appointments identified, recommendations generated, supervisor decisions, approval and notifications. Expandable details include notification outcomes and unresolved reasons. Use snapshots for historic names and values, not live joins that can change after deletion.

## 8. UI structure

Top-level navigation: **Schedule | Recovery | History**. History page heading: **Change History**. Keep selected date and filters when switching views.

### Schedule

- Employee rows; Monday–Sunday columns; weekend columns narrow and subdued.
- Opens on 7–13 December 2026; previous and next seeded weeks are available unless cut for time.
- Appointments show customer, property context, start/end, duration and relevant property/pet labels.
- Visually distinguish assigned, proposed, unresolved, reassigned, conflict, override and absence states; include a small legend.
- No pinned Unassigned row. Unresolved blocks stay in their original employee row, on top of absence shading, with clear red-striped `UNRESOLVED` styling and secondary original-employee context.
- Day headers show unresolved counts.
- A collapsible Needs attention rail sits to the right of the grid. It groups issues by day and priority: unresolved, assignments to absent employees, then override assignments. Each item can show the appointment in the schedule or start a recovery for that appointment.
- A persistent top-bar count opens the rail. Count each underlying issue once. Notifications do not belong in this rail.

### Recovery

Dedicated top-level view, not a side panel. It has three stages:

1. Affected appointments, grouped by date, with customer, property, time, duration and original employee.
2. Per-appointment candidate choices and the combined plan; changing a choice revalidates the combined plan.
3. Original-versus-proposed review, explanations, unresolved work and a single explicit approval action with confirmation.

Show a compact timeline of all employees on affected days. Existing appointments remain visible; proposed assignments are dashed ghost blocks, never confirmed assignments. Retain absence shading and unresolved states.

### Change History

One expandable item per recovery, with a chronological timeline and immutable snapshots. Keep it operational and concise; do not expose database internals.

### Other views

Employees and Customers are read-only lists with Delete as their only action. Settings expose configurable thresholds and weights with source labels. The demo scenario control offers the two prefilled scenarios and must be visually distinct as specified in the brief.

## 9. Testing and verification

### Tooling

- Vitest for unit and integration tests.
- React Testing Library for critical component behaviour.
- Playwright with Chromium only for end-to-end flows.
- Playwright `webServer` starts and stops Vite automatically.
- Use deterministic fixtures, an injected clock and no network calls.
- Use accessible selectors (`getByRole`, `getByLabel`, `getByText` where stable), not CSS implementation details.

### Required scripts

```json
{
  "dev": "vite",
  "test:unit": "vitest run",
  "test:e2e": "playwright test",
  "tests": "node scripts/run-tests.mjs",
  "typecheck": "tsc -b",
  "lint": "oxlint --deny-warnings",
  "build": "tsc -b && vite build",
  "verify": "npm run tests && npm run typecheck && npm run lint && npm run build"
}
```

Adapt the exact TypeScript command if the generated Vite template uses a different project-reference layout, but keep the same guarantees. `scripts/run-tests.mjs` must execute both `test:unit` and `test:e2e` sequentially even if the first fails, then exit non-zero if either failed. It must print which suite failed.

Document the one-time setup command: `npx playwright install chromium`.

### Critical test matrix

- Date and time helpers: UTC weekday derivation, day/week boundaries, time arithmetic.
- Constraints: required skills, availability, absences, overlap, travel, office visits, allergies, conditional break threshold and exact boundaries, daily/weekly/contractual hours, daily rest.
- Derived work totals versus workday span; commute excluded from working time as specified.
- Scoring: weights, each scoring boundary, additional travel, ranking, stable tie-breaks and no scoring of infeasible candidates.
- Planner: top three per appointment, different employees across affected appointments, combined feasibility, pair-seat filling, no replacement and unresolved result.
- Commands: report absence, update draft, discard, approve, manual override and cascading deletes.
- Persistence: first-load seed, all collections saved, reload, empty collection remains empty, malformed/version mismatch fallback with message, reset and no duplicated approved changes.
- Notifications: correct recipients and message text, unresolved behaviour, missing contact information.
- History: snapshots survive later edits and deletion.

### Required Playwright journeys

1. **Successful recovery:** choose Anna's scenario, check absence prefill, submit, inspect affected jobs and rankings, change a candidate, approve, verify schedule, history and notifications.
2. **No replacement:** choose the Wednesday scenario, submit, verify the window-cleaning job remains unresolved, approve and verify the customer/absent-cleaner notifications with no new-cleaner notification.
3. **Persistence and reset:** approve a recovery, reload, verify changes and notifications remain, restore demo data and verify the original seed is back.

Coverage percentages are not the goal. These business-critical checks are.

## 10. Delivery boundaries

Build the protected workflow first: engine and tests, schedule grid, absence form, Recovery and approval, Change History, simulated notifications, persistence/reset, scenario selector, three E2E journeys and the full test/verify scripts.

If time is constrained, follow the cut order in `brief.md` §15.20. Do not sacrifice the recommendation engine, its tests, the two demo scenarios, history, persistence or the required E2E journeys to polish secondary screens.
