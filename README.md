# AI Operations Toolkit

[Open the interactive portfolio](https://d0naithani.github.io/ai-operations-toolkit/)

Three compact tools for Chief of Staff, Founder's Office and AI Operations work, built around a fictional online education company.

## Tools

**1. Brain Dump → Action Tracker**
Turns unstructured founder notes into tasks with owners, priorities, deadlines, dependencies and decisions that need approval. Every item is reviewed before it is saved, and approved actions are then tracked through to completion.

**2. CEO Decision & Escalation Engine**
Routes operational requests to *Handle*, *Delegate*, *Escalate to CEO* or *Defer* using a configurable delegated-authority policy. Every result shows the rule that fired, and overrides are logged with a reason.

**3. Launch Operations Dashboard**
Tracks milestones, owners, deadlines, overdue work and blockers across three launches. It scores project health and generates a weekly executive report from live data.

## Stack

Next.js · TypeScript · Tailwind CSS · Zustand · Zod · Vitest · optional Claude API (server-side)

## Run locally

```bash
npm ci         # Node.js 24
npm run dev     # http://localhost:3000
npm test        # unit tests
```
