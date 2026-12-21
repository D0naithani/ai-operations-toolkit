import { describe, it, expect } from "vitest";
import { projectHealth, overdue, weeklyReport } from "@/lib/engines/launchAnalytics";
import { buildSeed } from "@/lib/seed";
import type { Task } from "@/lib/types";

const REF = "2026-12-21";
const NOW = new Date("2026-12-21T12:00:00Z").getTime();

describe("projectHealth", () => {
  it("scores seeded projects transparently", () => {
    const s = buildSeed(REF);
    const h = Object.fromEntries(s.projects.map((p) => [p.id, projectHealth(p, s.tasks, s.milestones, REF)]));
    // Evergreen: 1 overdue blocked milestone (20+12) + 1 blocked overdue task (12+8) = 52
    expect(h.p_evergreen).toMatchObject({ health: "off_track", score: 52 });
    expect(h.p_evergreen.reasons).toContain("1 overdue milestone");
    expect(h.p_academy.health).not.toBe("on_track");
  });

  it("recovers when the user fixes the work", () => {
    const s = buildSeed(REF);
    const p = s.projects.find((x) => x.id === "p_evergreen")!;
    const tasks = s.tasks.map((t) => (t.projectId === p.id ? { ...t, status: "done" as const } : t));
    const milestones = s.milestones.map((m) => (m.projectId === p.id && m.due < REF ? { ...m, status: "done" as const } : m));
    expect(projectHealth(p, tasks, milestones, REF)).toMatchObject({ health: "on_track", score: 0 });
  });

  it("reports progress as share of milestones done", () => {
    const s = buildSeed(REF);
    const c = projectHealth(s.projects.find((p) => p.id === "p_community")!, s.tasks, s.milestones, REF);
    expect(c.progress).toBe(25);
  });
});

describe("overdue", () => {
  it("excludes done items and sorts oldest first", () => {
    const items = [
      { id: "a", status: "todo", due: "2026-12-20" },
      { id: "b", status: "done", due: "2026-12-01" },
      { id: "c", status: "in_progress", due: "2026-12-10" },
      { id: "d", status: "todo", due: null },
    ] as Pick<Task, "id" | "status" | "due">[];
    expect(overdue(items, REF).map((x) => x.id)).toEqual(["c", "a"]);
  });
});

describe("weeklyReport", () => {
  const s = buildSeed(REF);
  const r = weeklyReport({ ...s, ref: REF, now: NOW });

  it("only reports items that exist in state", () => {
    const allTitles = [...s.tasks.map((t) => t.title), ...s.milestones.map((m) => m.title), ...s.decisions.map((d) => d.title)];
    for (const line of [...r.completed, ...r.behind, ...r.blockers, ...r.decisions]) {
      expect(allTitles.some((t) => line.includes(t))).toBe(true);
    }
  });

  it("puts urgent CEO decisions first in recommended priorities", () => {
    expect(r.priorities[0]).toMatch(/^Decide:/);
    expect(r.priorities.length).toBeLessThanOrEqual(5);
  });

  it("produces a headline whose counts match the sections", () => {
    expect(r.headline).toContain(`${r.completed.length} items completed`);
    expect(r.headline).toContain(`${r.behind.length} behind schedule`);
    expect(r.markdown).toMatch(/^# Weekly executive report/);
  });

  it("updates when a task changes", () => {
    const tasks = s.tasks.map((t) => (t.id === "t_02" ? { ...t, status: "done" as const, completedAt: new Date(NOW).toISOString() } : t));
    const r2 = weeklyReport({ ...s, tasks, ref: REF, now: NOW });
    expect(r2.completed.length).toBe(r.completed.length + 1);
    expect(r2.behind.length).toBe(r.behind.length - 1);
  });
});

it("excludes future completions from the rolling window", () => {
  const seed = buildSeed(REF);
  const tasks = [{ ...seed.tasks[0], status: "done" as const, completedAt: new Date(NOW + 1000).toISOString() }];
  expect(weeklyReport({ ...seed, tasks, milestones: [], ref: REF, now: NOW }).completed).toEqual([]);
});
