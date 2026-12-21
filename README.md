# AI Operations Toolkit

[Open the interactive portfolio](https://d0naithani.github.io/ai-operations-toolkit/)

The public version uses a local rule-based parser and saves changes in your browser.

Three compact tools for Chief of Staff, Founder's Office and AI Operations work, using fictional sales, product and client operations data.

## Tools

**1. Brain Dump → Action Tracker**
Turns unstructured founder notes into tasks with owners, priorities, deadlines, dependencies and decisions that need approval. Every item is reviewed before it is saved, and approved actions are then tracked through to completion.

**2. CEO Decision & Escalation Engine**
Routes operational requests to *Handle*, *Delegate*, *Escalate to CEO* or *Defer* using a configurable delegated-authority policy. Every result shows the rule that fired, and overrides are logged with a reason.

**3. Launch Operations Dashboard**
Tracks milestones, owners, deadlines, overdue work and blockers across three projects. It scores project health and generates a weekly executive report from live data.

## Stack

- **Web app:** Next.js · TypeScript · Tailwind CSS · optional Claude API (server-side)
- **Python** (`python/`): brain-dump parser and launch analytics, with a command-line interface
- **Java** (`java/`): decision & escalation engine, with a command-line interface

Shared test cases compare the Python parser and Java routing engine with the web app.

## Run locally

```bash
npm ci && npm run dev                          # Node.js 24, http://localhost:3000
(cd python && python3 -m opstoolkit report)            # Python (3.10+)
sh java/test.sh                                # Java (17+)
```
