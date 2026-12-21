# AI Operations Toolkit

Three small, working tools for the operational layer between a founder's ideas and their execution, built for **Chief of Staff, Founder's Office and AI Operations** work.

| | Tool | The operational problem it solves |
|---|---|---|
| 01 | **Brain Dump → Action Tracker** | Founders think out loud. Commitments made in notes and voice memos never become owned, dated, tracked work. |
| 02 | **CEO Decision & Escalation Engine** | Everything lands on the CEO's desk because no one has written down what can be handled without her. |
| 03 | **Launch Operations Dashboard** | Several launches run at once. Slipping milestones and blockers are noticed only when it's too late. |

All three run on fictional data for **Lumen Mentorship Co.**, an invented online education company launching a 90-day mentorship academy, an evergreen course and a paid community. **Every tool works without an API key or any paid service.**

![Home](docs/screenshots/00-home.png)

---

## Quick start

```bash
git clone https://github.com/<your-username>/ai-operations-toolkit.git
cd ai-operations-toolkit
npm install
npm run dev          # http://localhost:3000
```

Requires Node.js 18.18+. No database or API key is needed. Data is saved in your browser's localStorage, and the ↺ button in the header restores the demo data.

**Optional live AI (Tool 01):**

```bash
cp .env.example .env.local
# set ANTHROPIC_API_KEY=... then restart `npm run dev`
```

The key is read only in a server route and is never sent to the browser. The **Claude** toggle in Tool 01 is enabled only when the server reports a key.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Unit tests for the business logic (Vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run build && npm start` | Production build and server |

---

## Tool 01 · Brain Dump → Action Tracker

Paste unstructured notes. The tool suggests **tasks, owners, priorities, deadlines, dependencies, follow-ups and decisions that need CEO approval**. You edit everything in a review screen and nothing is saved until you approve it. Approved tasks go to an action tracker (status, filters, delete) and to the Launch Ops dashboard. Decisions go to an approval queue (approve, reject, reopen).

![Brain dump review](docs/screenshots/01-brain-dump-review.png)

**Two clearly labelled modes**

- **Demo mode (default, free):** a deterministic, rule-based parser (`src/lib/engines/brainDumpDemo.ts`). It is *not* AI and is labelled **"Simulated · rule-based demo parser"** wherever its output appears. Every suggestion shows a "Why:" line explaining which rule produced it.
- **Claude mode (optional):** `POST /api/extract` calls the Claude API on the server with a forced tool call, so the output is structured JSON. The server then re-validates it with Zod and drops any project or owner ID the model invents. Results are labelled **"Live AI · ‹model›"**.

**What the demo parser does**

- Splits run-on sentences into separate actions ("…landing page, check why…, and make sure…").
- Resolves deadlines: *today, tomorrow, by Friday, before Friday* (the day before), *end of week, next week, in 10 days, 15 Jan*.
- Assigns owners by name ("Leo needs to chase…"), by role keywords (DMs go to the DM qualifier, checkout to the processor, landing pages to marketing) or to the Chief of Staff for triage.
- Treats "ask Sarah about…" as a Chief of Staff follow-up that chases Sarah's existing task.
- Adds a "share findings with CEO" follow-up after every investigation, linked as a dependency.
- Links later-stage work to earlier work in the same project (outline → page → launch).
- Flags possible duplicates of existing tasks and unticks decisions already on the CEO's list.
- Warns when items have no deadline instead of guessing one.

**Demo inputs** (one click in the app):

> We need to finalise the academy sales page testimonials, check why DM conversions are falling, ask Sarah about the community onboarding emails, and make sure the evergreen offer pricing is ready before Friday.

> Okay a few things. Leo needs to chase the failed payments tomorrow. Can you look into why the community login integration is still stuck? Also decide whether we run a founding-member discount for alumni. Jordan should draft the evergreen sales page by next week, then set up the evergreen checkout once pricing is approved. Record a short welcome video for the community at some point.

> Review the academy enrolment numbers by Thursday. Ask Maya for the latest DM-to-call conversion report. We should decide on the ad budget for the next intake. Update the onboarding SOP when you can.

**Try it:** click *Monday stand-up notes* → *Extract actions* → edit an owner or date → *Approve* → change a status in *Action tracker* → open *Approvals*.

---

## Tool 02 · CEO Decision & Escalation Engine

Describe an incoming request: financial impact, urgency, business risk, strategic importance (1–5) and whether it sits within the Chief of Staff's delegated authority. The engine routes it to **Handle independently, Delegate, Escalate to CEO or Defer**, shows the rule that fired with its evidence, and suggests an owner.

![Decision engine](docs/screenshots/03-decision-engine.png)

**Rules** (`src/lib/engines/decisionEngine.ts`): ordered, first match wins. Thresholds are **editable in the app** and validated (for example, the CEO threshold can't be below the Chief of Staff limit).

| Rule | Route | Condition (defaults) |
|---|---|---|
| R1 | Escalate | Business risk ≥ 4 |
| R2 | Escalate | Financial impact > $5,000 |
| R3 | Escalate | Strategic importance ≥ 4 **and** outside delegated authority |
| R4 | Defer | Strategic ≤ 2, urgency ≤ 2, risk ≤ 2, under $500 |
| R5 | Handle | Within authority and ≤ $2,000. **R5b:** routine (urgency ≤ 3) work with a clear domain owner is delegated to that owner |
| R6 | Delegate | Everything else with a clear domain owner. **R6b/R6c:** with no owner, it is handled if within authority, otherwise escalated |

- **Live preview** shows the route while you fill in the form.
- **Overrides** require a written reason. Both the original and overridden routes stay visible in the history and can be undone.
- **History** shows counts per route and the share that reached the CEO. *Re-run history* re-applies the current policy.

**Demo requests** (pre-loaded in the dropdown):

| Request | Routed to | Rule |
|---|---|---|
| Refund request from a current academy student ($3,000) | Escalate to CEO | R1 (risk 4) |
| Renew community platform subscription ($1,200) | Delegate → Sarah (Ops) | R5b |
| Fix broken link in onboarding email ($0, urgent) | Handle independently | R5 |
| Podcast guest invitation (small audience) | Defer | R4 |
| Increase ad spend for next intake ($8,000) | Escalate to CEO | R2 |

---

## Tool 03 · Launch Operations Dashboard

A live dashboard for the three fictional launches: milestones, owners, deadlines, overdue work, blockers, project health and a weekly executive report. **Every number recalculates as soon as you change a task or milestone.**

![Launch dashboard](docs/screenshots/04-launch-dashboard.png)

- **KPIs:** milestones complete, overdue tasks, blockers, due in 7 days, pending decisions.
- **Project health** (`src/lib/engines/launchAnalytics.ts`): overdue milestone = 20 pts, blocked item = 12, overdue task = 8. 15+ is *At risk* and 40+ is *Off track*. The score and its reasons are shown on each card.
- **Tasks:** filter by project, owner or status (including *Overdue*). Edit owner, due date and status inline, and record a blocker reason when a task is blocked. Dependencies show as *Waiting on…*. Adding a task requires an owner and a due date.
- **Milestones:** a timeline with a "today" marker, plus editable status and dates for each project.
- **Overdue & blockers:** one-click *Done* or *Unblock*.
- **Weekly executive report:** completed this week, behind schedule, blockers, decisions needed and recommended priorities. It is built **only from application state**, with no invented metrics, and can be copied or downloaded as Markdown.

| Milestones & timeline | Weekly report |
|---|---|
| ![Milestones](docs/screenshots/05-launch-milestones.png) | ![Weekly report](docs/screenshots/06-weekly-report.png) |

**Try it:** set *Chase 4 failed instalment payments* to **Done** and watch the overdue count, the Academy health card and the weekly report update.

---

## What is implemented vs simulated

| Area | Status |
|---|---|
| Brain-dump extraction in Demo mode | ✅ Implemented as a **rule-based parser**. It is not AI, and the UI labels it as simulated. |
| Brain-dump extraction with Claude | ✅ Implemented (server route, structured tool output, Zod validation, ID sanitising, rate limit, timeout). **Requires your own API key.** Live output is labelled. |
| Review, edit, approve, track, approval queue | ✅ Implemented |
| Decision engine, editable policy, overrides, history | ✅ Implemented (deterministic, no AI) |
| Launch dashboard, health scoring, live updates, weekly report | ✅ Implemented (deterministic, from app state) |
| Persistence | ✅ Browser localStorage (per browser, per device). No server database. |
| CRM, email, calendar, Slack or other external integrations | ❌ **Not implemented.** None are claimed. |
| Authentication or multi-user | ❌ Not implemented. This is a single-user demo. |
| Company, people, numbers | Entirely fictional |

---

## Tests

```bash
npm test
```

There are 46 unit tests across three files covering the core business logic:

- `tests/brainDump.test.ts`: clause splitting, 7 deadline formats, owner and project routing, follow-ups, dependency linking, duplicate detection, decision handling, determinism, and all bundled demo inputs.
- `tests/decisionEngine.test.ts`: every rule (R1–R6c), policy-driven behaviour, policy validation, input validation, and expected routes for the demo requests.
- `tests/launchAnalytics.test.ts`: health scoring and recovery, overdue logic, and weekly-report integrity (every line traces to a record, counts match, and the report updates when a task changes).

Before release, the main user journeys (validation, extract → edit → approve → track, approvals, persistence after reload, routing all demo requests, overrides, policy edits, live dashboard updates, adding a task, mobile layout) were also run end to end in headless Chrome against the production build, with no console errors.

---

## Architecture

```
src/
  app/
    page.tsx                 Home: the three tools
    brain-dump/page.tsx      Tool 01
    decisions/page.tsx       Tool 02
    launch/page.tsx          Tool 03
    api/extract/route.ts     Server-only Claude call (validated, rate-limited)
    api/status/route.ts      Reports whether a key is configured (never the key)
  lib/
    engines/                 Pure, framework-free business logic (unit-tested)
      brainDumpDemo.ts
      decisionEngine.ts
      launchAnalytics.ts
    server/claude.ts         Anthropic Messages API client (server-only)
    schemas.ts               Zod validation for forms and API
    store.ts                 Zustand store persisted to localStorage
    seed.ts                  Fictional demo data and demo inputs
  components/                App shell, shared UI, shadcn-style primitives
tests/                       Vitest unit tests
```

**Design choices**

- **Logic is separate from the UI.** All decisions live in pure functions in `lib/engines`, so they are easy to test and easy to explain.
- **Human in the loop.** AI output is a draft that can be edited, never an automatic write.
- **Explainability.** Every route, score and suggestion carries the reason behind it.
- **Honest by default.** Results are labelled by source, nothing is fabricated, and no integrations are faked.

**Stack:** Next.js 15 (App Router), TypeScript, Tailwind CSS, Radix UI primitives in the shadcn/ui pattern, Lucide icons, Zustand, Zod, Vitest.

## Deploying

The app deploys as-is to Vercel or any Node host (`npm run build && npm start`). To enable live AI, set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`) as server environment variables. The rate limiter is in memory, which suits a single-instance demo.

---

*Portfolio project. Lumen Mentorship Co. and all people, plans and figures in this repository are fictional.*
