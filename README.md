# AI Operations Toolkit

Three compact tools for Chief of Staff, Founder's Office and AI Operations work, built around a fictional online education company.

## Tools

**1. Brain Dump → Action Tracker**
Turns unstructured founder notes into tasks with owners, priorities, deadlines, dependencies and decisions that need approval. Every item is reviewed before it is saved, and approved actions are then tracked through to completion.

**2. CEO Decision & Escalation Engine**
Routes operational requests to *Handle*, *Delegate*, *Escalate to CEO* or *Defer* using a configurable delegated-authority policy. Every result shows the rule that fired, and overrides are logged with a reason.

**3. Launch Operations Dashboard**
Tracks milestones, owners, deadlines, overdue work and blockers across three launches. It scores project health and generates a weekly executive report from live data.

## Stack

- **Web app:** Next.js · TypeScript · Tailwind CSS · optional Claude API (server-side)
- **Python** (`python/`): brain-dump parser and launch analytics, with a command-line interface
- **Java** (`java/`): decision & escalation engine, with a command-line interface

The Python and Java engines are tested against the web app's logic and produce the same results.

## Run locally

```bash
npm install && npm run dev                          # web app at http://localhost:3000
cd python && python -m opstoolkit report            # Python (3.10+)
cd java && ./test.sh                                # Java (17+)
```
