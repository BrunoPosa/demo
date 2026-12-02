# cleaning company Shift Recovery — Product Brief

**Project:** Mini-demo for cleaning workforce absence recovery  
**Company context:** Finnish cleaning company  
**Product type:** Browser-based workforce scheduling and absence management tool  
**Primary user:** Cleaning operations supervisor/work shift planner  
**Demo objective:** Demonstrate how a cleaning company can recover from an employee's unexpected absence by intelligently reallocating affected customer visits.

---

## 1. Product vision

Build a browser-based mini-demo that helps a cleaning company supervisor handle unexpected employee absences without manually rebuilding the entire weekly schedule.

When an employee becomes unavailable, the system should:

1. Identify their affected customer appointments.
2. Find suitable replacement employees.
3. Evaluate replacement options using operational constraints.
4. Recommend the least disruptive reassignment.
5. Allow the supervisor to review and approve the proposed changes.
6. Update the weekly schedule while preserving the original assignments in the change history.

The goal is not to build a complete workforce management system. It is to demonstrate one realistic, useful and functional business workflow.

## 2. Business context

reference cleaning company operates a home-cleaning business with recurring customers and occasional one-off cleaning jobs.

Its publicly described operating model includes:

- Recurring customer visits, often weekly or several times per month.
- Regular cleaner-customer relationships.
- Mostly individual cleaners, with some work performed in pairs.
- Approximately two customer locations per cleaner per day on average.
- Work generally performed on weekdays from 8 to 17
- Cleaning appointments that vary in duration depending on the service and customer but most days are two appointments per worker per day.
- Travel between customer locations.
- A commitment to providing regular customers with a familiar cleaner or a trusted substitute when their regular cleaner is unavailable.

The demo should reflect this operating model.

The most important business principle is:

**Preserve customer continuity and minimize operational disruption rather than simply assigning jobs to whoever has the most free time.**

## 3. Target user and primary use case

The primary user is an operations supervisor responsible for:

- Employee availability.
- Customer appointment assignments.
- Finding replacement cleaners.
- Maintaining daily and weekly schedules.
- Handling unexpected absences.

### Main scenario

Anna, a regular cleaner, reports sick for Thursday (10 December 2026).

She has two customer appointments scheduled:

| Customer | Appointment | Duration | Regular cleaner |
|---|---|---|---|
| Customer A | Thursday 08:30 | 3 hours | Anna |
| Customer B | Thursday 12:15 | 3 hours | Anna |

The supervisor records Anna's absence.

The system identifies all affected appointments and evaluates the other employees.

It recommends suitable substitutes based on availability, customer familiarity, travel time, skills and disruption to existing schedules.

The supervisor reviews the recommendations, approves the changes and sees the updated weekly schedule.

## 4. Core user workflow

### Step 1: View the weekly schedule

The supervisor opens the application and sees a weekly planning dashboard.

Display:

- Employees.
- Their scheduled working days.
- Assigned customer visits.
- Appointment start and end times.
- Customer names.
- Cleaning durations.
- Unassigned appointments.
- Employee availability.

The schedule should be visually clear and understandable without requiring the user to open every appointment individually.

### Step 2: Report an employee absence

The supervisor selects an employee and records an absence.

For the demo, support:

- Employee selection.
- Absence start date.
- Absence end date.
- Absence reason, such as sickness or other unavailability.

The system should immediately identify the affected appointments.

For the initial demo, an absence is an operational simulation. Do not implement medical information collection, actual sick-leave certification or payroll processing.

### Step 3: Identify affected appointments

Display all appointments assigned to the unavailable employee during the absence period.

Each affected appointment should show:

- Customer.
- Location or service area.
- Appointment date.
- Start time.
- Expected duration.
- Service type.
- Regular cleaner.
- Whether the appointment can be reassigned.

The supervisor should be able to see the complete impact of the absence.

### Step 4: Evaluate replacement employees

The system evaluates all other employees and identifies suitable replacements.

Use the following criteria:

**Mandatory constraints:**

- Employee must be available.
- Employee must not have another overlapping assignment.
- Employee must have the necessary skills.
- Employee must have sufficient time to travel between appointments (travel time varies with locations, but in an over 6h working day, an extra 30min must be reserved for a mandatory lunch break between locations).
- Employee must not exceed the configured working-time limits. 
- Required breaks and rest periods must be respected.

**Preference criteria:**

1. Previous familiarity with the customer.
2. Minimal disruption to the replacement employee's existing appointments.
3. Short additional travel time.
4. Suitable remaining daily capacity.
5. Employee preferences and workload balance.

Customer familiarity and operational continuity should be weighted more heavily than small travel-time savings.

An employee who is unavailable or cannot legally complete an assignment must never appear as a feasible replacement.

### Step 5: Generate recommendations

Present two or three replacement options where possible.

For each option, show:

- Employee name.
- Which affected appointments they can cover.
- Which existing appointments would need to change.
- Estimated additional travel time.
- Total scheduled working hours after reassignment.
- Customer familiarity.
- Any warnings or trade-offs.
- Whether the proposed assignment passes the configured constraints.

Clearly identify the recommended option and explain why it is recommended.

Do not display unexplained AI-generated recommendations. The system should be able to explain its decisions using actual scheduling data.

If no feasible replacement exists, clearly communicate this and offer the supervisor the option to leave the appointment unresolved or manually review alternatives.

### Step 6: Review proposed changes

Before applying a recommendation, show a comparison of the original and proposed schedules.

The supervisor must understand:

- Which employee loses an appointment.
- Which employee receives an appointment.
- Whether other customer appointments move.
- Whether customer continuity changes.
- Whether working hours or travel time change.
- Whether any unresolved issues remain.

Require explicit supervisor approval.

Do not silently modify existing appointments.

### Step 7: Apply changes

After approval:

- Update the affected assignments.
- Preserve unaffected appointments.
- Mark the absent employee unavailable.
- Update the weekly calendar.
- Update employee workloads.
- Record the changes in an activity history.
- Display a success confirmation.

The demo should simulate customer and employee notifications, without requiring real email or SMS integrations.

## 5. Scheduling logic

The scheduling engine should be deterministic and explainable.

NO LLM is required.

### Replacement scoring

Use a transparent weighted scoring model to rank feasible candidates.

Suggested initial weighting:

| Factor | Weight |
|---|---:|
| Previous customer familiarity | 30% |
| Minimal disruption to existing appointments | 25% |
| Travel-time efficiency | 20% |
| Available working capacity | 15% |
| Employee preference and workload balance | 10% |

These are initial product-design assumptions, not empirically validated reference cleaning company weights.

First eliminate candidates who violate mandatory constraints. Only then rank the remaining candidates.

The system should not recommend an assignment merely because its numerical score is high if it violates a hard constraint.

### Scheduling rules

For the demo, implement these simplified rules:

- An employee cannot perform overlapping appointments.
- An employee cannot work during a recorded absence.
- Appointments must fit within the employee's configured availability.
- Travel time must be included between consecutive customer appointments.
- Cleaning duration must be included in the appointment.
- Required breaks must be considered.
- Daily working-hour limits must be configurable.
- Existing customer appointments should remain unchanged unless reassignment is necessary.

The prototype must clearly identify these as simplified scheduling rules rather than a complete Finnish employment-law compliance engine.

## 6. User interface

The application should contain four primary views.

### A. Weekly schedule

The main dashboard.

Show employees as rows and weekdays as columns, with appointments represented as blocks.

Use clear visual distinctions for:

- Regular customer visits.
- Reassigned appointments.
- Unassigned appointments.
- Employee absences.
- Schedule conflicts.

Include a visible action for reporting an absence.

### B. Absence reporting

A simple form for selecting:

- Employee.
- Start date.
- End date.
- Option to include start time and end time
- Absence category
- Mechanism to mark if check is ok (e.g. seeing the doctor's certificate, or getting approval - and use name of approver which shoud default to a name of currently logged in mock user)

After submission, automatically open the absence recovery workflow.

### C. Recovery recommendations

A dedicated view showing:

- Affected appointments.
- Available replacement candidates.
- Recommendation scores or rankings.
- Explanations for recommendations.
- Operational warnings.
- Before-and-after schedule comparisons.

The supervisor should be able to select a proposed solution.

### D. Change summary

After approval, display:

- Updated appointments.
- Affected employees.
- Reassigned customers.
- Unresolved appointments.
- Change history.
- Simulated notification status.

Either have these views on desktop smoothly next to each other, while all remaining visible, or provide navigation back to the weekly schedule, if that would be a more smooth and better experience for the user who is the shift manager.

## 7. Fictional demo dataset

Create realistic but entirely fictional data.

Suggested initial dataset:

**Employees: 10**

- Anna: unavailable Thursday.
- Mika: experienced cleaner, familiar with some of Anna's customers.
- Sofia: available Thursday, but has her own recurring appointments.
- Laura: available for part of Thursday.
- Six additional cleaners with varied schedules, skills and customer relationships (10 employees in total).

**Customers: 20**

Create realistic recurring customer profiles across three fictional service areas in the Helsinki metropolitan area.


an idea of data scheme for some objects:
Customer = who pays. Property = where the cleaning happens. Recurring Agreement = what service is agreed. Appointment = a specific scheduled visit.
1. Customer
Represents the person or organization purchasing cleaning services.
- ID: Unique customer identifier.
- Name: Customer's full name or company name.
- Phone: Contact phone number.
- Email: Contact email address.
- Status: Active or inactive customer.
- Created at: Date the customer record was created.
- Updated at: Date the customer record was last modified.
A customer can own or manage multiple properties. The relationship is established through the Property entity.
2. Property
Represents a physical location where cleaning takes place.
- ID: Unique property identifier.
- Customer ID: Identifies the customer who owns or manages the property.
- Name: Property label, e.g. "Home", "Summer cottage", "Rental apartment".
- Street address: Street name and number.
- Postal code: Property postal code.
- City: Property city.
- Service area: Operational area or region.
- Property type: Apartment, detached house, terraced house, office or other.
- Size (m²): Approximate floor area.
- Bedrooms: Number of bedrooms.
- Bathrooms: Number of bathrooms.
- Has pets: Whether animals are present.
- Pet types: Types of pets, if relevant.
- Access notes: Relevant instructions for entering the property.
- General notes: Other relevant cleaning information.
- Status: Active or inactive property.
For the schedule cards, display the property size and pet information as small icons or labels.

Employee (updated)
Represents a cleaner or other employee who can be assigned to cleaning appointments.
Personal and employment information
- ID: Unique employee identifier.
- First name: Employee's first name.
- Last name: Employee's last name.
- Phone: Contact number.
- Email: Work email address.
- Employment status: Active, inactive or on leave.
- Employment type: Full-time or part-time.
- Contract start date: Date employment begins.
- Contract end date: Optional date employment ends.
Contracted working hours
- Contract ID: Reference to the applicable employment contract or working-time terms.
- Contracted weekly hours: Agreed working hours per week.
- Contracted monthly hours: Optional monthly target, if explicitly defined.
- Working-time arrangement: Fixed weekly hours, average weekly hours over a reference period, or another agreed arrangement.
- Reference period: Period over which working hours are averaged, if applicable.
- Contract validity dates: Dates during which these working-time terms apply.
Skills and operational information
- Skills: Cleaning skills or service qualifications.
- Service areas: Areas where the employee can work.
- Has car: Whether the employee has access to a car for work.
- Availability: Days and times when the employee can work.
- Preferred properties: Properties the employee regularly cleans or knows well.
- Notes: Other relevant operational information.

For the demo, employee familiarity with a property is particularly useful when recommending replacements.
4. Recurring Agreement
Represents an ongoing service agreement between a customer and the cleaning company for a particular property.
- ID: Unique agreement identifier.
- Customer ID: Customer who purchased the service.
- Property ID: Property where the service takes place.
- Service type: Regular home cleaning, deep cleaning, window cleaning or other.
- Frequency: Weekly, every two weeks, monthly or one-time.
- Preferred weekdays: Days when the customer prefers cleaning.
- Preferred time: Preferred time of day.
- Preferred employee IDs: Employees the customer would ideally like to have.
- Estimated duration: Expected cleaning time in minutes.
- Start date: Date the agreement begins.
- End date: Optional date the agreement ends.
- Status: Active, paused or cancelled.
This entity helps explain why appointments exist and which customer preferences should be preserved when rescheduling.

5. Appointment
Represents one specific cleaning visit on a particular date and time.
Appointment information
- ID: Unique appointment identifier.
- Property ID: Location where the cleaning takes place.
- Recurring agreement ID: Agreement that generated the appointment, if applicable.
- Assigned employee IDs: One or more employees assigned to the visit.
- Date: Scheduled cleaning date.
- Start time: Planned start time.
- End time: Planned end time.
- Service type: Type of cleaning to perform.
- Estimated duration: Expected duration in minutes.
- Status: Scheduled, confirmed, completed, cancelled or unresolved.
- Special instructions: Instructions relevant to this particular visit.
- Created at: Date the appointment was created.
- Updated at: Date the appointment was last modified.
Working-time relationship
- WorkTimeEntry IDs: Optional references to actual working-time entries associated with this appointment.
An appointment does not need to store actual working hours itself. Those belong in WorkTimeEntry
This is the central entity for your scheduling demo.

An appointment references a Property rather than directly referencing a Customer. The customer can be retrieved through the property's Customer ID.

6. WorkTimeEntry (new entity)
Represents one employee's actual or planned working-time record.

This is the entity that connects scheduled operations to working-time tracking.
Identification and relationships
- ID: Unique work-time entry identifier.
- Employee ID: Employee who performed or is expected to perform the work.
- Appointment ID: Related appointment, if applicable. Can be empty for non-appointment work.
Time information
- Date: Date the work takes place.
- Start time: Actual or planned start time.
- End time: Actual or planned end time.
- Break minutes: Unpaid break duration, where applicable.
- Worked minutes: Countable working minutes after subtracting unpaid breaks.
Work classification
- Entry type: Cleaning, travel between customers, training, meeting, administration or other.
- Status: Planned, recorded, approved or corrected.
- Notes: Optional information.

7. Absence 
Represents an employee's unavailability during a particular period.
Identification and employee relationship
- ID: Unique absence identifier.
- Employee ID: Employee who is unavailable.
Absence period
- Start date: First day of absence.
- End date: Last day of absence.
- Start time: Optional start time for partial-day absence.
- End time: Optional end time for partial-day absence.
Classification and status
- Reason category: Sick leave, vacation, personal leave or other.
- Status: Reported, approved or cancelled.
- Created at: Date the absence was recorded.
Working-time relationship
- Expected working minutes: Optional calculated amount of contractual working time affected by the absence.
This field is useful because an absence can affect working-time calculations. However, don't automatically subtract all absence hours from a working-time balance. Paid holidays, sickness and other absences can have different contractual and payroll treatment.

For the demo, simply use absence records to determine employee availability and identify affected appointments.


8. ScheduleChange
Represents a modification to an existing appointment or employee assignment.
Identification and relationships
- ID: Unique change identifier.
- Appointment ID: Appointment affected by the change.
Assignment information
- Original employee IDs: Employees originally assigned.
- New employee IDs: Employees assigned after the change.
Schedule information
- Original date: Original appointment date.
- New date: New appointment date, if changed.
- Original start time: Original start time.
- New start time: New start time, if changed.
Change information
- Change reason: Employee absence, customer request, operational adjustment or other.
- Changed by: Supervisor or system user responsible for the change.
- Status: Proposed, approved or rejected.
- Created at: Date the change was proposed.
- Approved at: Date the change was approved, if applicable.
- Notification status: Pending, simulated as sent or failed.
Working-time relationship
No direct WorkTimeEntry relationship is necessary.
This entity provides an audit trail. It allows you to show what changed, who approved it and what the original assignment was.
How the eight entities relate
Relationship	Description
Customer → Property	One customer can have multiple properties.
Property → Recurring Agreement	One property can have multiple service agreements.
Recurring Agreement → Appointment	One agreement can generate many appointments.
Property → Appointment	One property can have many appointments over time.
Employee → Appointment	An employee can be assigned to many appointments. An appointment can have multiple employees.
Employee → Absence	One employee can have multiple absence records.
Appointment → Schedule Change	One appointment can have multiple change records over time.


Recommended scope for the demo
You can define all eight entities without implementing every field or feature.

I would prioritize:
Entity	Essential fields for the demo
Customer	ID, name, contact
Property	ID, customer ID, name, address, size, pets
Employee	ID, name, skills, availability, service areas, familiar property IDs
Recurring Agreement	ID, property ID, frequency, preferred employee IDs, duration
Appointment	ID, property ID, employee IDs, date, start/end time, status
Absence	ID, employee ID, start/end date, status
Schedule Change	ID, appointment ID, original/new employee IDs, reason, approval status


One important implementation recommendation: Keep the data in separate collections rather than nesting everything inside Customer or Employee. For example, maintain separate lists of customers, properties, employees and appointments. Connect them through IDs.

This makes it much easier to find all appointments affected by an absence, identify a property's regular cleaner, and update assignments without accidentally modifying unrelated data.

NOT ALL OF THE DATA FIELDS NEED TO BE USED FOR THIS DEMO, but it is nice to have them from the start, to make future improvements easier. 


**Appointments:**

Create a complete Monday-Friday weekly schedule.

Include enough appointments to make the reassignment decision meaningful.

Anna should have two appointments on Thursday (see §3).

Other employees should have a combination of:

- Fully booked days (which is usually 2 cleaning locations in a day if doing them by themselves)
- Partially available days.
- Different geographic service areas.
- Different customer relationships.

Create at least two meaningful replacement possibilities so the system can demonstrate trade-offs rather than always selecting the only available person.

Use fictional names and data. Do not represent any fictional employee, customer, address or schedule as real reference cleaning company information.

## 8. Exceptional situation to demonstrate

The mandatory exceptional situation is an unexpected employee absence.

The demo must demonstrate that:

1. the supervisor user marks an employee as unavailable.
2. Multiple appointments are affected.
3. At least two replacement candidates are evaluated.
4. One candidate is preferable for operational reasons.
5. The system identifies an infeasible or less suitable alternative.
6. The supervisor approves a recommendation.
7. The weekly schedule updates correctly.
8. The original assignments remain recoverable in the activity history.

The system must also handle the case where no replacement is available.

In that situation, it should flag the appointment as unresolved rather than silently dropping it.

## 9. Functional requirements

The following functionality is required:

- Display a weekly schedule.
- Display employee availability.
- Display customer appointments.
- Record an employee absence.
- Identify affected appointments.
- Evaluate replacement candidates.
- Enforce mandatory scheduling constraints.
- Rank feasible replacement candidates.
- Explain recommendations.
- Allow supervisor approval.
- Apply approved schedule changes.
- Preserve original assignments in change history.
- Display unresolved appointments.
- Support resetting the demo to its original state.

The demo must work with fictional data without requiring external accounts, integrations or API keys.

## 10. Non-functional requirements

- Browser-based application.
- Responsive layout, prioritizing desktop use.
- Clear and professional business-oriented interface.
- Predictable and repeatable scheduling results.
- No unnecessary complexity.
- Meaningful feedback for every important action.
- No silent data changes.
- Clear distinction between recommendations and approved changes.
- Maintainable code structure.
- Appropriate error handling.
- Easy-to-understand sample data.

## 11. Explicitly out of scope

Do not build:

- A complete ERP.
- Payroll processing.
- Employee recruitment.
- Employee authentication or role management.
- Real customer accounts.
- Real customer notifications.
- Real employee notifications.
- Sick-leave certification management.
- Full Finnish employment-law compliance automation.
- Complex AI agents.
- Automatic publication of employee rosters.
- Full route optimization across an entire cleaning company.
- Financial reporting or invoicing.
- Real integrations with reference cleaning company's internal systems.

These may be future extensions, but they are not necessary for this demo.

## 12. Acceptance criteria

The demo is successful when a supervisor can complete the following scenario:

1. Open a populated weekly schedule.
2. See Anna assigned to two customer appointments on Thursday.
3. Record Anna's absence for Thursday.
4. See both affected appointments automatically identified.
5. See at least two replacement candidates evaluated.
6. Understand why the recommended candidate is preferred.
7. See any scheduling conflicts or trade-offs.
8. Select and approve the recommended reassignment.
9. See the weekly schedule update immediately.
10. Confirm that unaffected appointments remain unchanged.
11. View a change history showing the original and new assignments.
12. Reset the demo and repeat the workflow.

A second test must verify that an infeasible replacement is rejected unless the user specifically overrides that, and that appointments without a feasible replacement remain visibly unresolved.

## 13. Product success criteria

Evaluate the demo based on:

- Can a supervisor understand the workflow without technical instructions?
- Does the system make a sensible replacement recommendation?
- Are recommendations explainable?
- Does the schedule update correctly?
- Does the system preserve customer continuity?
- Does it prevent impossible assignments?
- Does it handle the no-replacement scenario?
- Does it demonstrate a clear operational benefit over manually rebuilding a schedule?

The objective is to demonstrate a credible operational tool, not a visually impressive but functionally superficial prototype.

## 14. Guiding product principle

**Recover the schedule with the least disruption to customers and employees.**

The system should behave like a competent operations supervisor: protect existing customer relationships, understand employee availability, consider geography and workload, identify conflicts and present practical solutions for human approval.

This is the central idea that should guide all technical and design decisions.

---

## 15. Design decisions (resolved)

Decisions agreed during design review on 2 December 2026. **Where this section conflicts with earlier sections, this section wins.**

### 15.1 Canonical scenario
- Anna is absent on **Thursday 10 December 2026** and has **two** appointments that day: Customer A at 08:30 (3 h) and Customer B at 12:15 (3 h).
- The seed data has **10 employees**: Anna, Mika, Sofia, Laura and six others.
- **Pair appointments:** the seed includes 1–2 jobs with two assigned employees. If an absent employee is part of a pair, only their seat needs to be filled. Neither of Anna's Thursday appointments is a pair job.

### 15.2 Tech stack
- Vite + React + TypeScript.
- Tailwind CSS + shadcn/ui.
- Pure client-side: no backend, no auth, no real APIs.
- Deployed to Vercel.
- UI language is English. Personal and place names are Finnish.

### 15.3 Persistence
The goal is for the demo to behave like a working application rather than a throwaway prototype.
- On first open, the app loads the fictional seed data.
- Every change is saved automatically to `localStorage` and survives refreshes and browser restarts.
- All entities are persisted: customers, properties, employees, recurring agreements, appointments, work-time entries, absences and schedule changes.
- Deletes persist. An emptied collection stays empty after a refresh, and the UI must handle empty data gracefully.
- A global **"Restore demo data"** button:
  - asks for confirmation and warns that all current changes will be lost;
  - restores the seed data;
  - updates the UI immediately, without a page reload.
- Persistence logic lives in a repository/data-access module that is separate from React components, so it can later be replaced by a Fastify + PostgreSQL API without a major frontend rewrite.
- Keep it lightweight: no unnecessary dependencies or abstractions.
- Test persistence, restore and the empty-data case.

### 15.4 Demo calendar
- The demo is built around a fixed week, **Mon 7 – Sun 13 December 2026**, and does not follow today's real date.
- The previous week (30 Nov – 6 Dec) and next week (14 – 20 Dec) are also seeded for realism.

### 15.5 Data model
There are **eight entities**: Customer, Property, Employee, RecurringAgreement, Appointment, WorkTimeEntry, Absence and ScheduleChange.
- They are stored as separate collections and linked by ID.
- **Absence approver check:** a simple mock, or a field reserved for future use. The header shows a hard-coded "logged-in" supervisor, and the approver name defaults to that user. There is no real authentication and no certificate handling.

### 15.6 Travel and logistics model
The demo uses a simplified, fictional travel model with three service areas: **Helsinki-Keskusta**, **Espoo-Tapiola** and **Vantaa-Tikkurila**.

**Travel-time matrix** (static and symmetric):

| Route | Travel time |
|---|---:|
| Within the same area | 15 min |
| Helsinki-Keskusta ↔ Espoo-Tapiola | 30 min |
| Helsinki-Keskusta ↔ Vantaa-Tikkurila | 35 min |
| Espoo-Tapiola ↔ Vantaa-Tikkurila | 45 min |

- The Helsinki–Vantaa figure is rounded from an approximately 37-minute Google Maps journey.
- These are fixed planning estimates. There are no maps, GPS, APIs or live traffic data.
- The same estimates are used whether or not the employee has a car. The `hasCar` field is still stored.

**Home areas and travel legs**
- Each employee has a home service area, and their day starts and ends there.
- Every leg is modelled as travel, kept separate from cleaning work: home → first stop, between stops, and last stop → home.
- Recording a travel leg does not determine its legal or compensation status. Payroll and legal interpretation are out of scope.

**Office visits**
- Office visits are optional, scheduled activities. Examples:
  - collecting supplies;
  - picking up or returning cloths and mops when the cleaning company handles the washing;
  - collecting special equipment;
  - attending a meeting.
- An office visit is a stop in the day, with its own travel legs. It can happen before the first customer, between customers, or after the last customer.
- Cleaners normally start directly from home with their own supplies. Not everyone visits the office daily.
- The internal laundry and supply logistics are configurable scenarios, not confirmed reference cleaning company procedures.

**Operational context, from reference cleaning company's public information**
- Cleaners bring professional equipment and products.
- Customers normally provide a vacuum cleaner, and vacuum rental is available.
- Customers wash cloths and mops between visits, except for the first cleaning and during extended absences, when the company does it. A paid washing service also exists.

### 15.7 Working-time concepts (kept separate)
Three concepts must not be conflated:
1. **Contractual hours:** the agreed weekly hours. These are **not** a legal maximum. A 25-hour employee may work additional hours, within the law, the collective agreement (TES) and the employment arrangement.
2. **Legal / collective-agreement limits:** maximum hours, breaks and the daily rest period.
3. **Availability and unavailability:** recurring availability windows plus recorded absences.

Constraints to implement:
- contractual weekly hours;
- daily rest period;
- maximum working hours;
- break requirements;
- employee unavailability;
- overlap detection.

Thresholds come from the Finnish **Collective Agreement for the Facilities Services Sector** (Kiinteistöpalvelualan TES, Kiinteistötyönantajat ry – PAM ry, valid 1 April 2025 – 31 March 2028) and from the Working Time Act where the TES defers to it. They are not invented. See 15.10 for the values.

### 15.8 Recommendation engine
**Per affected appointment**
- Eliminate candidates that break any hard constraint.
- Score the remaining candidates and show the **top 3 feasible** ones, each with an explanation.
- Show the infeasible candidates and their reasons separately.

**Combined recommended plan (greedy)**
1. Sort the affected appointments by start time.
2. Give each appointment to its highest-ranked candidate who is still free. "Free" means no overlap and enough travel time around recovery jobs already assigned in this plan.
3. If that candidate is not free, try the 2nd, then the 3rd.
4. If none of the top 3 work, mark the appointment **unresolved**.

**UI**
- Show both the individual top-3 lists and the combined plan, including any appointments that could not be assigned.

**Slot-in only**
- Recovery never moves other existing appointments.
- "Disruption" measures how much the new job squeezes the candidate's existing day.

### 15.9 Week view and master data
**Week grid**
- Columns run Monday–Sunday. Weekend columns are narrow and greyed.
- Prev/next navigation covers the three seeded weeks. The grid opens on 7–13 December.

**Master data**
- Employees and Customers have read-only list pages. The only action on them is **Delete**, to demonstrate persistence. There are no create or edit forms.
- When a collection is empty, show a friendly empty state with a "Restore demo data" hint.

### 15.10 Working-time thresholds
All thresholds are configurable in a Settings panel, and each one cites its source.

| Rule | Type | Value / source |
|---|---|---|
| Overlapping assignments | Hard | — |
| During a recorded absence | Hard | — |
| Outside availability window | Hard | — |
| Missing required skill | Hard | — |
| Pet allergy conflict | Hard | — |
| Daily working time > 9 h (no consent recorded) | Hard | TES §8.1 |
| Daily working time > 8 h | Warning: "overtime, requires employee consent" | TES §8.9 |
| Day > 6 h without a ≥ 30 min break between locations | Hard | Working Time Act (shortened by agreement); brief |
| Daily rest < 11 h | Hard | TES §8.5 |
| Weekly hours > contracted hours | Warning: "additional work" | Employment contract |
| Weekly hours > 40 h | Warning: "overtime" | TES §8.9 |
| Weekly hours > 45 h | Hard | TES §8.1 |
| Not enough time to travel between stops | Hard | Travel model (physically impossible) |

**Notes on the rules**
- **Daily rest:** always satisfied while work stays within 08–17. It is shown as a checked rule rather than silently skipped.
- **Daily working time counts:**
  - cleaning;
  - travel between sites;
  - office visits.
- **Daily working time excludes** the travel legs from home to the first stop and from the last stop home. Those legs are still shown in the schedule.

The UI labels all of these as **simplified scheduling rules derived from the TES and the Working Time Act**, not a complete compliance engine.

### 15.11 Service types, skills and allergies
**Service types**, each requiring the matching skill (hard constraint):
- Regular home cleaning
- Deep cleaning
- Window cleaning
- Move-out cleaning
- Office cleaning (toimistosiivous)
- Spring cleaning (kevätsiivous)

**Pets**
- A property lists its pet types.
- An employee lists the pet types they are allergic to.
- Pet types: **dog, cat, rodent/rabbit, bird, other**.
- A property stores `petTypes[]` and an employee stores `petAllergies[]`.
- Any overlap is a **hard** exclusion, and the explanation names the pet, e.g. "Allergic to cats (property has 2 cats)".
- An employee can also have soft `petAversions[]`, e.g. large dogs. An aversion gives a −20 penalty on the preference factor and a warning.
- Severity levels and allergy-friendly cleaning products are not modelled.
- **Spring cleaning (kevätsiivous)** exists as a skill and a service type, but the seeded weeks contain **no** spring-cleaning appointments.
- **Office cleaning** has 2–3 office properties in the seed, with early-morning slots.

**Service areas**
- An employee's listed service areas are a **preference**, not a hard constraint.
- Working outside them lowers the score and produces a warning.

### 15.12 Scoring formulas
Each factor scores 0–100 and is then weighted 30 / 25 / 20 / 15 / 10.

| Factor | Weight | Scoring |
|---|---:|---|
| Familiarity | 30% | 100 = the customer's preferred employee (RecurringAgreement). 70 = ≥ 2 prior visits to this property, or it is a listed familiar property. 40 = exactly 1 prior visit. 0 = never visited. Prior visits are counted from seeded history before the appointment date, and the explanation names them, e.g. "Visited once (Thu 3 Dec)". |
| Disruption | 25% | Based on the smallest slack left next to the inserted job: ≥ 60 min → 100; 30–59 → 70; 10–29 → 40; < 10 → 10. **Minus 20** if the job takes them to ≥ 3 customer appointments that day **and** the resulting **workday span** would exceed 6 h (see definition below). |
| Travel | 20% | Uses **additional** travel, not total travel. Additional travel is (prev → new) + (new → next) − (prev → next), where prev and next can be the home area. Score = 100 × (1 − additional ÷ 60 min), floored at 0. The 60-min threshold is configurable. Travel is a soft preference; it becomes hard only when the schedule is physically impossible. |
| Capacity | 15% | 100 if the day stays ≤ 8 h. 30 if the day falls between 8 and 9 h. |
| Preference / workload | 10% | 100 if the week stays ≤ contracted hours. 50 if over contract. 0 if over 40 h. Minus 30 if the property is outside the employee's preferred service areas. |

**Workday span**

The workday span is a scheduling-model definition used only for disruption scoring. It is not the legal definition of working time.
- It is the elapsed time from the start of the first scheduled work activity to the end of the last one.
- It **includes**: cleaning appointments, travel between work locations, office visits (supplies, rags, restocking) and scheduled lunch breaks.
- It **excludes**: commuting from home to the first work location and from the last work location home.
- It is kept separate from actual working-hours and contractual-hours tracking. Those calculations must not automatically count unpaid breaks, or treat every travel period the same way.

- **Tie-breaks:** higher familiarity first, then employee ID. Results are fully deterministic.
- **Explanation:** each candidate has an expandable "Why" breakdown showing each factor's raw value and the points it earned.
- **Travel disclaimer:** the UI states that travel times are simulated planning estimates, not live Google Maps routing.

### 15.13 Demo story (seed must produce this)
The seed data must make Anna's Thursday absence play out exactly as follows.

**Customer A (Thu 08:30, 3 h, Espoo)**
- Recommended: **Mika**. He is the customer's preferred substitute.
- Mika has his own Thursday afternoon job, so he cannot also take Customer B.

**Customer B (Thu 12:15, 3 h, Helsinki)**
- Recommended: **Sofia**. She has a nearby morning job and a free afternoon, and she has cleaned this property **once before**, in the seeded previous week. This shows partial familiarity.
- **Laura** is infeasible: she is only available until 13:00.
- One more candidate is feasible but ranks lower, because of a 45-min cross-town trip.

**Also shown:** a pet-allergic cleaner appears as infeasible for one of the two jobs, with the pet named.

**Second scenario: no replacement**
- An employee is absent on Wednesday.
- Their window-cleaning job has **no feasible substitute**, so it stays **Unresolved**, shown in red.

**Demo scenarios menu**
- A minimal control that prefills the absence form for either scenario.
- It is visually **high-contrast** against the rest of the UI: solid black background on a bright white-and-blue site.

### 15.14 Recovery workflow UI
**Layout**
- *Superseded by §15.22: Recovery is a dedicated top-level view, not a side panel.*
- After approval, Recovery shows the **Change summary**, including the notification summary.

**Choosing and approving**
- For each appointment, the supervisor can swap the candidate or choose **"Leave unresolved"**.
- A single **"Approve N changes"** button applies everything. It creates one ScheduleChange per appointment, all sharing one `recoveryId`.

**Manual override**
- The supervisor can pick an infeasible employee.
- The app then lists the violated rules and requires a reason and an explicit confirmation.
- The change is logged with `override: true` and the violations, and the block is shown in the conflict style.

**Office visits**
- Stored as a WorkTimeEntry with `entryType: "office_visit"`.
- There is one fictional office, in **Pitäjänmäki**.
- Travel legs are computed from the ordered stops and never stored.
- An absent employee's office visit is marked cancelled and not reassigned.

### 15.15 Simulated notifications
**Model**
- Notifications are a separate **Notification** entity, linked to both `recoveryId` and `scheduleChangeId`.
- Statuses: **Pending**, **Simulated — sent**, **Not applicable**, **Failed**.

**Reassigned appointment** generates three notifications:
1. **Customer:** informed of the cleaner change.
2. **New cleaner:** informed of the new assignment.
3. **Absent cleaner:** informed that their appointment has been reassigned.

**Unresolved appointment**
- **No** new-cleaner notification.
- **Customer:** told the appointment will be resolved as soon as possible, that customer service will be in touch if needed, and given a (fictional) phone number for questions.
- **Absent cleaner:** told the appointment has been removed from their schedule.

**After approval**
- A notification summary is shown, and each simulated message can be opened and read.
- The UI must never imply that a real email or SMS was sent.

### 15.16 Testing, verification and development workflow
Testing is a top priority. Prioritise business-critical logic and complete workflows over coverage numbers.

**Methodology** (test-first where practical), for each meaningful change:
1. Identify the acceptance criteria.
2. Identify side effects.
3. Write or update tests first.
4. Make the smallest change.
5. Run the targeted tests, then the regression tests.
6. Run typecheck, lint and build at checkpoints.
7. Review before declaring the change done.

Rules for this process:
- Never accumulate unverified changes.
- Never weaken tests or add special cases just to make them pass.
- After fixing a bug, add a regression test for it.

**Tooling**
- **Vitest** for unit and integration tests.
- **React Testing Library** for key component and interaction tests.
- **Playwright** (Chromium only) for a small set of E2E tests. Playwright's `webServer` starts and stops Vite automatically.
- Use accessible selectors (role, label).
- Fixtures are deterministic, with no network, real dates or external APIs.

**Required coverage**

| Area | What must be tested |
|---|---|
| Constraint engine | Skills; availability; overlap; travel feasibility; the conditional 30-min meal break at the 6 h threshold, including exact boundaries; office visits; workday span; weekly, monthly and contractual limits |
| Scoring | Factor weights; travel-score boundaries; additional-travel calculation; ranking consistency; infeasible candidates excluded; deterministic tie-breaks |
| Planning | Top-3 per appointment; different appointments going to different employees; combined feasibility; no overlaps; unresolved when no substitute exists |
| Recovery workflows | Success scenario; no-replacement scenario; scenario prefill; candidate substitution; manual "leave unresolved"; multi-change approval; correct ScheduleChange records with a shared `recoveryId` |
| Notifications | Recipients; message content; no new-cleaner notification when unresolved; statuses; the customer message for unresolved appointments |
| Persistence | Save and restore; initial seed; empty data; reset; survives reload; no loss or duplication of approved changes |

**E2E tests**
1. **Successful recovery:** choose the scenario → check the prefill → submit → check the affected appointments and recommendations → change a candidate → approve → check the updated schedule and the notifications.
2. **No replacement:** choose the scenario → submit → the window-cleaning job stays Unresolved with no cleaner assigned → approve → check the notification behaviour.
3. **Persistence:** approve a recovery → reload → changes and notifications are still there → Reset demo → the seed data is restored.

**npm scripts**

| Script | What it runs |
|---|---|
| `npm run test:unit` | Vitest (unit, RTL and integration tests) |
| `npm run test:e2e` | Playwright |
| `npm run tests` | Both suites in sequence. Exits non-zero if any suite fails, and never silently skips. |
| `npm run verify` | `tests` + typecheck + lint + production build |

- Document the one-time `npx playwright install chromium` step.

**Workflow**
- Follow the Karpathy guidelines: Think Before Coding, Simplicity First, Surgical Changes, Goal-Driven Execution.
- Use PStack in hands-on, incremental mode. Inspect the installed skills first instead of assuming which ones exist.
- Don't add extra agents or heavyweight test infrastructure.
- Iterate freely, but stop at meaningful milestones for review.

**Report after each milestone**
- What was implemented.
- Which tests were created or changed.
- The commands that were run and their actual results.
- Whether typecheck, lint and build passed.
- What was checked manually in the browser.
- Known limitations.
- Never claim a check passed if it was not run.

### 15.17 Views and navigation
The app has three primary views, each answering one question:

| View | Main question it answers |
|---|---|
| **Schedule** | Who is working, where and when? |
| **Recovery** | What should we do about today's absence? |
| **Change History** | What happened during previous recovery operations? |

**Confirmations**
- An explicit confirmation dialog appears before approving a recovery, and before any manual or override assignment.
- Because of these confirmations, **no revert button** is needed.

### 15.18 Change History (lightweight operational audit trail)
**Recovery summary** (each recovery is one expandable entry):
- Recovery ID.
- Date and time.
- Absent employee.
- Affected appointments.
- Number of appointments reassigned and unresolved.
- Approval status and approval timestamp.

**Chronological timeline**, concise and without technical internals:
1. Absence registered.
2. Affected appointments identified.
3. Recommendations generated.
4. Supervisor decisions, including manual substitutions and "leave unresolved".
5. Recovery approved.
6. Simulated notifications generated.

**Inside an expanded entry**
- Notification recipients and their statuses.
- For each unresolved appointment, a short reason why no feasible replacement was found, e.g. missing qualification, insufficient availability or impossible travel timing.

**Schedule annotations**
- A reassigned block keeps an **"Originally assigned to X"** marker. It is visually secondary to the new employee's name.
- An unresolved appointment shows **"Unresolved"** prominently, with the original employee kept as context.

**Immutability**
- Approved recovery records are a record of what actually happened.
- Later schedule changes must never rewrite past recovery records. Store snapshots, not live references, for the displayed values.
- Keep it lightweight and frontend-only. No audit infrastructure.

### 15.19 Locations, limits and identifiers
**Office location**
- The office is in **Pitäjänmäki**. It is a location only, not a service area: no customers or employee homes are there.
- Office travel legs (simulated estimates):

| Route | Travel time |
|---|---:|
| Pitäjänmäki ↔ Helsinki-Keskusta | 20 min |
| Pitäjänmäki ↔ Espoo-Tapiola | 20 min |
| Pitäjänmäki ↔ Vantaa-Tikkurila | 30 min |

**Monthly hours**
- Optional `contractedMonthlyHours` gives a **warning only**, computed over the seeded December days.
- Only 1–2 employees in the seed have it set.

**App name:** **Vuoro — Absence Recovery** (*vuoro* means "shift" in Finnish). Used in the header and the page title.

**Fictional identifiers**
- Mock supervisor: **Sari Mäkinen**.
- Customer-service number: **"+358 9 000 0000 (fictional demo number)"**.
- Emails use `@example.com`.
- The footer reads "Fictional demo data".

**Naming rule:** the app must **never mention reference cleaning company anywhere**: not in the UI, the seed data, the page title, meta tags or the footer. The real company name appears only in this brief.

### 15.20 Cut order if time runs short
**Protected, never cut:**
- the engine, its tests and the demo story;
- the schedule grid;
- the absence form;
- Recovery and approval;
- Change History;
- notifications;
- persistence and reset;
- the scenarios menu;
- the 3 E2E tests;
- `npm run tests` and `npm run verify`.

**Cut in this order (first item first):**
1. Settings panel becomes read-only; thresholds are configured in code only.
2. "Find replacement" action in the Needs attention rail.
3. Pet aversions.
4. Ghost blocks, replaced by a before/after table.
5. Master-data list pages with delete; the empty state is then tested in unit tests only.
6. Prev/next week navigation.

## 15.21 Git and Deployment

**Branch strategy**
- `main` is the default branch and Vercel production branch.
- `feat/demo` is the primary development branch.
- Keep `main` stable and deployable. Do not commit directly to `main` during feature development.

**Development**
- Commit each verified implementation milestone on `feat/demo`.
- Push regularly to the remote repository.
- Use small, descriptive commits.
- Vercel automatically creates Preview Deployments for development branches.

**Pull requests**
- Open a draft PR from `feat/demo` to `main` once the initial foundation is ready.
- Keep the PR updated as development progresses.
- Use its Vercel Preview Deployment to inspect and test the application.
- Before merging, ensure `npm run verify` passes and the required Playwright scenarios have been checked.
- Merge into `main` only after the application is ready for production.

**Deployment**
- Merging into `main` triggers the Vercel Production Deployment.
- Verify the production deployment after merging.
- Never claim successful deployment without checking its actual status.

**Vercel configuration**
- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Production branch: `main`
- Deploy to Vercel. No project needs to exist beforehand: the first deploy creates it, using the zero-config Vite preset (`dist/`).

### 15.22 Schedule, unresolved appointments and Needs attention
There is **no** pinned "Unassigned" row.

**Unresolved appointments in the grid**
- An unresolved appointment stays in its original employee's row, drawn on top of the absence shading.
- It is a red-striped block labelled **UNRESOLVED**, with secondary text such as "Originally Anna".
- It must never look actively assigned.
- Each day header shows that day's unresolved count.

**Needs attention rail**
- A collapsible rail, about 300 px wide, to the right of the schedule.
- It opens automatically the first time attention is needed, then remembers the user's open/closed preference.
- Items are grouped by day, in this priority order:
  1. unresolved appointments;
  2. assignments to absent employees, i.e. un-recovered absences;
  3. override assignments.
- Each item expands to explain the issue and offers two actions:
  - **Show in schedule:** navigates to the appointment and highlights it.
  - **Find replacement:** opens Recovery with that appointment preselected. This starts a new recovery with its own Recovery ID, linked to the original absence.
- A group with more than 5 items starts collapsed.

**Top-bar indicator**
- A persistent **⚠ N need attention** indicator.
- Clicking it opens the rail.
- Each underlying issue is counted once.

Notifications belong in the Change summary and Change History, **not** in the rail.

### 15.23 Recovery: dedicated view
Recovery is a top-level tab. Submitting an absence switches to it automatically.

**Step 1 — Affected appointments**
- Shows customer, location, time, duration and the original employee.
- Multi-day absences produce **one** recovery covering the whole range, grouped by day.
- For a partial-day absence, only appointments overlapping the absence window are affected.
  - The employee remains available outside the window.
  - Inside the window they are never a candidate.

**Step 2 — Candidates & plan**
- Up to 3 ranked feasible candidates per appointment.
- For each appointment, the supervisor can accept the recommendation, pick another candidate or leave the appointment unresolved.
- The combined plan is re-validated after every change: overlap, travel, availability and working-hour limits.
- Different appointments can go to different employees.

**Step 3 — Review & approve**
- Shows original vs proposed assignments, the recommendation reasons, unresolved appointments and remaining conflicts.
- Shows the total number of changes.
- One clear approval action, e.g. **Approve 3 changes**, preceded by a confirmation dialog.

**Recovery timeline**, at the top of the view:
- A compact one-day timeline of **all** employees on the affected day.
- Existing appointments appear normally, and unaffected ones are visually subdued.
- Proposed assignments appear as **dashed ghost blocks**. Ghost blocks are proposals, never confirmed assignments.
- Absence shading is kept, and unresolved appointments stay visibly unresolved.

**Drafts and absences**
- The Absence is saved on submit.
- Until a recovery is approved, the absent employee's appointments appear as conflicts ("assigned to absent employee") in the grid and in Needs attention.
- The recovery draft is persisted and survives a reload.
- **Discard** keeps both the absence and the conflicts.
- Only one draft recovery can be active at a time. Reporting another absence asks the supervisor to finish or discard the current one first.

### 15.24 Navigation and status consistency
**Top-level navigation:** **Schedule | Recovery | History**. The History view is titled "Change History".
- The selected date and filters are kept when switching between views.

**After approval**
- Proposed blocks become normal assigned appointments, with an "Originally assigned to X" marker.
- The changes are recorded in Change History under their Recovery ID.
- Unresolved appointments stay visible in Schedule, Needs attention and Recovery.

**Core UX principle:** every appointment must clearly show whether it is currently **assigned**, **proposed**, **unresolved** or **approved/reassigned**, and conflicts are flagged visually. The supervisor should never have to guess an appointment's status.
- A small legend on the Schedule explains each visual state.

### 15.25 Final data model (supersedes §7 data-model notes and §15.5 where they conflict)
**Principle: store facts, derive states.** A persisted value that can be derived from other data will eventually disagree with it.

**Persistence shape**
- One versioned localStorage document: `{ schemaVersion, settings, ...10 collections }`. Approval is one write, so it is atomic.
- `settings` (thresholds, weights) is persisted and reset by Restore demo data.
- UI preferences (rail open/closed, selected week) use a separate key that Restore does not touch.
- If the version does not match or the data cannot be parsed, load the seed and show a visible message. Never fail silently.
- Dates are `'YYYY-MM-DD'` strings and times are `'HH:MM'` strings, never `Date` objects. Weekdays are computed in UTC.

**Code seam**
- Domain commands are pure functions `(db, input, ctx) => db`: `reportAbsence`, `updateDraft`, `approveRecovery`, `discardRecovery`, `deleteEmployee`, `deleteCustomer`, `restoreSeed`. The repository only loads and saves. Later, each command becomes one API endpoint and one transaction.
- `ctx = { clock, user }` is passed in. The app's clock is anchored inside the demo week; tests freeze it.
- IDs are readable sequences derived from the data (e.g. `R-001`), so results are deterministic.

**Collections (10)**
```ts
Customer      { id, name, phone?, email?, status, createdAt, updatedAt }
Property      { id, customerId, label, street, postalCode, city, area, propertyType,
                sizeM2, bedrooms?, bathrooms?, pets:{type,count}[], accessNotes?, notes?, status }
Employee      { id, firstName, lastName, phone, email, employmentStatus, homeArea,
                serviceAreas[], skills:ServiceType[], petAllergies[], petAversions[], hasCar,
                availability:{[weekday]:{start,end}}, familiarPropertyIds[], notes?,
                contract:{ type, weeklyHours, monthlyHours?, arrangement,
                           referencePeriodWeeks?, validFrom, validTo? } }
RecurringAgreement { id, customerId, propertyId, serviceType, frequency, preferredWeekdays[],
                preferredStart?, durationMin, regularEmployeeIds[], substituteEmployeeIds[],
                startDate, endDate?, status }
Appointment   { id, propertyId, agreementId?, serviceType, date, start, durationMin,
                requiredStaff:1|2, assignedEmployeeIds[], status:'scheduled'|'completed'|'cancelled',
                specialInstructions?, createdAt, updatedAt }
WorkTimeEntry { id, employeeId, appointmentId?, entryType, date, start, end, breakMin,
                status:'planned'|'recorded'|'approved'|'corrected'|'cancelled', notes? }
Absence       { id, employeeId, startDate, startTime?, endDate, endTime?, reason, status,
                verification?:{method:'certificate_seen'|'supervisor_approved', by, at},
                createdBy, createdAt }
Recovery      { id, absenceId, parentRecoveryId?, appointmentIds[], status:'draft'|'approved'|'discarded',
                decisions, events:{at,kind,text}[], snapshot:{absentEmployeeName, absenceLabel},
                createdAt, approvedAt?, approvedBy? }
ScheduleChange{ id, recoveryId?, appointmentId, reason, decision:'recommended'|'substituted'|'unresolved',
                originalEmployeeIds[], newEmployeeIds[], originalDate?, newDate?, originalStart?, newStart?,
                override?:{reason, violations[]},
                snapshot:{customerName, propertyLabel, date, start, end, originalNames, newNames,
                          recommended?:{name, score}, unresolvedReason?},
                changedBy, status, createdAt, approvedAt? }
Notification  { id, recoveryId, scheduleChangeId, recipientType:'customer'|'new_cleaner'|'absent_cleaner',
                recipientId, recipientName, channel:'sms'|'email', message, status, createdAt }
```

**Rules**
- **Appointment status is lifecycle only.** Unresolved means `assignedEmployeeIds.length < requiredStaff`. A single pure function `appointmentState(appt, db)` returns `assigned | proposed | unresolved | reassigned | conflict | override`. The grid, the Needs attention rail, the day-header counts and the top-bar indicator all read this one function.
- **Pair jobs:** `requiredStaff: 2`. If an absent employee is part of a pair, only their seat needs filling.
- **Planned time lives only on Appointment.** The end time is derived from `start + durationMin`. WorkTimeEntry is used only for work that is not an appointment (`office_visit`) and, in future, for actual recorded hours. There is no `Appointment.workTimeEntryIds`.
- **An absent employee's office visit** gets WorkTimeEntry status `cancelled`.
- **Recovery decisions are the draft workspace only.** Approval converts them into ScheduleChanges, which are the permanent record. ScheduleChanges are written only at approval: no `proposed` rows. `status` stays in the type for future use.
- **Snapshots live on the record that displays them:** names, times and reasons on ScheduleChange; the finished message text on Notification; the absent employee's name and the absence period on Recovery.
- **An unresolved appointment still gets a ScheduleChange** (e.g. Anna → nobody), so notifications always link to a `scheduleChangeId`.
- **The "Originally assigned to X" marker** uses the earliest approved ScheduleChange for the appointment. An unresolved block sits in the row of the employee removed by its latest change.
- **"Find replacement"** creates a new Recovery with the same `absenceId`, `parentRecoveryId` set, and `appointmentIds` covering only that appointment. Only one draft can be active at a time.
- **Familiarity:**
  - 100 if the employee is in `regularEmployeeIds` or `substituteEmployeeIds` (e.g. Mika is a substitute).
  - 70 for 2 or more prior visits, or a property in `familiarPropertyIds` (knowledge older than the seeded history).
  - 40 for exactly 1 prior visit; 0 if never.
- **Skills** use the same `ServiceType` list as appointments, so the skill check is a simple `includes`.
- **Absence periods** with times are one continuous interval (e.g. Thu 12:00 → Fri 10:00). Absence verification is separate from Recovery approval.
- **Deleting:**
  - Deleting an employee removes them from appointments, which become understaffed and show in Needs attention.
  - Deleting a customer cascades to their properties, agreements and appointments.
  - The confirmation states the impact before anything is deleted.
  - Selectors handle IDs that point to deleted records. History is unaffected because it uses snapshots.

**Never stored (always derived):** travel legs, lunch breaks, appointment end times, display states, items in Needs attention, candidate lists and scores, `hasPets`, `workedMinutes`, `expectedWorkingMinutes`.

**Stored but unused in the UI for now:** contract terms, rescheduling fields on ScheduleChange, contact details, bedrooms and bathrooms, and `hasCar`.

**Optional:** one seeded customer has no contact details, so their notification shows `Failed` ("no contact details on file").

**Design status:** closed. Every decision is recorded in §15.
