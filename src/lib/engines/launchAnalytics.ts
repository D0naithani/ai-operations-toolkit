import { daysBetween, fmtDate, isOverdue, today } from "../dates";
import type { Decision, Health, ISODate, Milestone, Project, Task, TeamMember } from "../types";

export interface ProjectHealth {
  health: Health;
  score: number;
  progress: number;
  reasons: string[];
  nextMilestone: Milestone | null;
}

/** Transparent score: overdue milestone 20, blocked task 12, overdue task 8. ≥15 at risk, ≥40 off track. */
export function projectHealth(p: Project, tasks: Task[], milestones: Milestone[], ref: ISODate = today()): ProjectHealth {
  const pt = tasks.filter((t) => t.projectId === p.id);
  const pm = milestones.filter((m) => m.projectId === p.id);
  const odM = pm.filter((m) => m.status !== "done" && isOverdue(m.due, ref)).length;
  const blocked = pt.filter((t) => t.status === "blocked").length + pm.filter((m) => m.status === "blocked").length;
  const odT = pt.filter((t) => t.status !== "done" && isOverdue(t.due, ref)).length;
  const score = odM * 20 + blocked * 12 + odT * 8;
  const reasons: string[] = [];
  if (odM) reasons.push(`${odM} overdue milestone${odM > 1 ? "s" : ""}`);
  if (blocked) reasons.push(`${blocked} blocked item${blocked > 1 ? "s" : ""}`);
  if (odT) reasons.push(`${odT} overdue task${odT > 1 ? "s" : ""}`);
  const done = pm.filter((m) => m.status === "done").length;
  return {
    health: score >= 40 ? "off_track" : score >= 15 ? "at_risk" : "on_track",
    score,
    progress: pm.length ? Math.round((done / pm.length) * 100) : 0,
    reasons,
    nextMilestone: pm.filter((m) => m.status !== "done").sort((a, b) => a.due.localeCompare(b.due))[0] ?? null,
  };
}

export const HEALTH_META: Record<Health, { label: string; tone: "success" | "warning" | "danger" }> = {
  on_track: { label: "On track", tone: "success" },
  at_risk: { label: "At risk", tone: "warning" },
  off_track: { label: "Off track", tone: "danger" },
};

export function overdue<T extends { status: string; due: ISODate | null }>(items: T[], ref: ISODate = today()): T[] {
  return items.filter((t) => t.status !== "done" && isOverdue(t.due, ref)).sort((a, b) => (a.due ?? "").localeCompare(b.due ?? ""));
}

export interface WeeklyReportInput {
  projects: Project[];
  tasks: Task[];
  milestones: Milestone[];
  decisions: Decision[];
  team: TeamMember[];
  ref?: ISODate;
  now?: number;
}

export interface WeeklyReport {
  generatedFor: ISODate;
  headline: string;
  completed: string[];
  behind: string[];
  blockers: string[];
  decisions: string[];
  priorities: string[];
  markdown: string;
}

/**
 * Weekly executive report built ONLY from application state.
 * Every line is traceable to a task, milestone or decision record; no metrics are invented.
 */
export function weeklyReport({ projects, tasks, milestones, decisions, team, ref = today(), now = Date.now() }: WeeklyReportInput): WeeklyReport {
  const who = (id: string | null) => team.find((m) => m.id === id)?.name ?? "Unassigned";
  const proj = (id: string | null) => projects.find((p) => p.id === id)?.shortName ?? "General";
  const weekAgo = now - 7 * 86_400_000;

  const completed = [
    ...milestones.filter((m) => m.status === "done" && m.completedAt && Date.parse(m.completedAt) >= weekAgo && Date.parse(m.completedAt) <= now).map((m) => `Milestone: ${m.title} (${proj(m.projectId)}, ${who(m.ownerId)})`),
    ...tasks.filter((t) => t.status === "done" && t.completedAt && Date.parse(t.completedAt) >= weekAgo && Date.parse(t.completedAt) <= now).map((t) => `${t.title} (${proj(t.projectId)}, ${who(t.ownerId)})`),
  ];
  const behind = [
    ...overdue(milestones, ref).map((m) => `Milestone: ${m.title}, ${Math.abs(daysBetween(ref, m.due))}d overdue (${who(m.ownerId)})`),
    ...overdue(tasks, ref).map((t) => `${t.title}, ${Math.abs(daysBetween(ref, t.due!))}d overdue (${who(t.ownerId)})`),
  ];
  const blockers = [
    ...milestones.filter((m) => m.status === "blocked").map((m) => `Milestone: ${m.title} (${who(m.ownerId)})`),
    ...tasks.filter((t) => t.status === "blocked").map((t) => `${t.title}: ${t.blocker?.trim() || "no reason recorded"} (${who(t.ownerId)})`),
  ];
  const pending = decisions.filter((d) => d.status === "pending").sort((a, b) => (a.needBy ?? "9999").localeCompare(b.needBy ?? "9999"));
  const decisionLines = pending.map((d) => `${d.title}${d.needBy ? `, needed by ${fmtDate(d.needBy)}` : ""}`);

  // Recommended priorities: rule-based, in this order
  const priorities: string[] = [];
  pending.filter((d) => d.needBy && daysBetween(ref, d.needBy) <= 7).forEach((d) => priorities.push(`Decide: ${d.title}`));
  tasks.filter((t) => t.status === "blocked" && t.priority === "P1").forEach((t) => priorities.push(`Unblock: ${t.title}`));
  overdue(tasks, ref).filter((t) => t.priority === "P1" && t.status !== "blocked").forEach((t) => priorities.push(`Close out: ${t.title}`));
  projects.forEach((p) => {
    const h = projectHealth(p, tasks, milestones, ref);
    if (h.health !== "on_track" && h.nextMilestone) priorities.push(`Protect ${p.shortName} milestone: ${h.nextMilestone.title} (${fmtDate(h.nextMilestone.due)})`);
  });
  const top = Array.from(new Set(priorities)).slice(0, 5);

  const health = projects.map((p) => ({ p, h: projectHealth(p, tasks, milestones, ref) }));
  const offTrack = health.filter((x) => x.h.health !== "on_track").map((x) => x.p.shortName);
  const headline = `${completed.length} item${completed.length === 1 ? "" : "s"} completed in the last 7 days, ${behind.length} behind schedule, ${blockers.length} blocked, ${pending.length} decision${pending.length === 1 ? "" : "s"} awaiting the CEO.` +
    (offTrack.length ? ` Needs attention: ${offTrack.join(", ")}.` : " All projects on track.");

  const section = (title: string, lines: string[], empty: string) => `## ${title}\n${lines.length ? lines.map((l) => `- ${l}`).join("\n") : `- ${empty}`}\n`;
  const markdown = [
    `# Weekly executive report (as of ${fmtDate(ref, { day: "numeric", month: "long", year: "numeric" })})`,
    `_Generated from live dashboard data. No figures are estimated._\n`,
    `**Summary:** ${headline}\n`,
    `## Project health\n${health.map(({ p, h }) => `- **${p.name}**: ${h.health.replace("_", " ")}, ${h.progress}% of milestones done${h.reasons.length ? ` (${h.reasons.join(", ")})` : ""}`).join("\n")}\n`,
    section("Completed in the last 7 days", completed, "Nothing marked complete in the last 7 days."),
    section("Behind schedule", behind, "Nothing overdue."),
    section("Blockers", blockers, "No blockers recorded."),
    section("Decisions needed from the CEO", decisionLines, "No pending decisions."),
    section("Recommended priorities for next week", top, "Keep current plan."),
  ].join("\n");

  return { generatedFor: ref, headline, completed, behind, blockers, decisions: decisionLines, priorities: top, markdown };
}
