"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { buildSeed, DEFAULT_POLICY } from "./seed";
import { classify } from "./engines/decisionEngine";
import { uid } from "./utils";
import type { ClassifiedRequest, Decision, Extraction, Milestone, Policy, Project, RequestInput, Route, Task, TeamMember } from "./types";

interface State {
  projects: Project[];
  milestones: Milestone[];
  tasks: Task[];
  decisions: Decision[];
  team: TeamMember[];
  policy: Policy;
  requests: ClassifiedRequest[];

  resetAll: () => void;
  // Tool 1
  approveExtraction: (x: Extraction) => { tasks: number; decisions: number };
  addTask: (t: Omit<Task, "id" | "createdAt" | "dependsOn"> & { dependsOn?: string[] }) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  resolveDecision: (id: string, status: Decision["status"]) => void;
  // Tool 2
  setPolicy: (p: Policy) => void;
  submitRequest: (r: RequestInput) => ClassifiedRequest;
  overrideRequest: (id: string, route: Route, reason: string) => void;
  clearOverride: (id: string) => void;
  deleteRequest: (id: string) => void;
  reclassifyAll: () => void;
  // Tool 3
  updateMilestone: (id: string, patch: Partial<Milestone>) => void;
}

const fresh = () => {
  const s = buildSeed();
  return { projects: s.projects, milestones: s.milestones, tasks: s.tasks, decisions: s.decisions, team: s.team, policy: DEFAULT_POLICY, requests: [] as ClassifiedRequest[] };
};

const stamp = (status: string | undefined, prev?: string) => (status === "done" ? prev ?? new Date().toISOString() : undefined);

// Storage may be unavailable in a private window or full. Keep the session usable
// and avoid overwriting unreadable data until an explicit reset.
let writable = true;
function storageFailure() {
  writable = false;
  if (typeof window !== "undefined") window.dispatchEvent(new Event("toolkit-storage-error"));
}
const browserStorage = {
  getItem(key: string) {
    try {
      const value = localStorage.getItem(key);
      if (value === null) return null;
      const record = JSON.parse(value);
      if (record?.version !== 1 || !record.state?.policy ||
          !["tasks", "milestones", "requests", "team", "projects", "decisions"]
            .every(field => Array.isArray(record.state[field]))) {
        throw new Error("Invalid saved workspace");
      }
      // Refresh example descriptions without losing edits, user records or progress.
      if (record.state.projects.some((p: Project) => p.shortName === "Academy")) {
        const seed = buildSeed();
        const saved = record.state;
        saved.team = seed.team;
        saved.projects = saved.projects.map((p: Project) => ({
          ...p, ...seed.projects.find(x => x.id === p.id), launchDate: p.launchDate,
        }));
        saved.milestones = saved.milestones.map((m: Milestone) => ({
          ...m, title: seed.milestones.find(x => x.id === m.id)?.title ?? m.title,
        }));
        saved.tasks = saved.tasks.map((t: Task) => {
          const example = t.source === "seed" && seed.tasks.find(x => x.id === t.id);
          if (!example) return t;
          return { ...t, title: example.title,
            blocker: t.blocker === "Studio slot cancelled; needs a new recording day" ? example.blocker : t.blocker };
        });
        saved.decisions = saved.decisions.map((d: Decision) => {
          const example = d.source === "seed" && seed.decisions.find(x => x.id === d.id);
          return example ? { ...d, title: example.title, context: example.context } : d;
        });
        return JSON.stringify(record);
      }
      return value;
    } catch { storageFailure(); return null; }
  },
  setItem(key: string, value: string) {
    if (!writable) return;
    try { localStorage.setItem(key, value); } catch { storageFailure(); }
  },
  removeItem(key: string) {
    try { localStorage.removeItem(key); } catch { storageFailure(); }
  },
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...fresh(),

      resetAll: () => {
        writable = true;
        window.dispatchEvent(new Event("toolkit-reset"));
        set(fresh());
      },

      approveExtraction: (x) => {
        const idMap = new Map<string, string>();
        const chosen = x.tasks.filter((t) => t.include && t.title.trim());
        chosen.forEach((t) => idMap.set(t.tempId, uid("t")));
        const existing = new Set(get().tasks.map((t) => t.id));
        const now = new Date().toISOString();
        const source = x.mode === "claude" ? "claude" : "demo_parser";
        const newTasks: Task[] = chosen.map((t) => ({
          id: idMap.get(t.tempId)!,
          title: t.title.trim(),
          projectId: t.projectId,
          ownerId: t.ownerId,
          priority: t.priority,
          status: "todo",
          due: t.due,
          dependsOn: t.dependsOn.map((d) => idMap.get(d) ?? (existing.has(d) ? d : "")).filter(Boolean),
          source,
          createdAt: now,
        }));
        const newDecisions: Decision[] = x.decisions.filter((d) => d.include && d.title.trim()).map((d) => ({
          id: uid("dc"), title: d.title.trim(), context: d.context, projectId: d.projectId, needBy: d.needBy, status: "pending", source, createdAt: now,
        }));
        set((s) => ({ tasks: [...newTasks, ...s.tasks], decisions: [...newDecisions, ...s.decisions] }));
        return { tasks: newTasks.length, decisions: newDecisions.length };
      },

      addTask: (t) => set((s) => ({ tasks: [{ ...t, dependsOn: t.dependsOn ?? [], id: uid("t"), createdAt: new Date().toISOString() }, ...s.tasks] })),

      updateTask: (id, patch) =>
        set((s) => ({
          tasks: s.tasks.map((t) => {
            if (t.id !== id) return t;
            const next = { ...t, ...patch };
            if (patch.status) next.completedAt = stamp(patch.status, t.completedAt);
            if (patch.status && patch.status !== "blocked") next.blocker = undefined;
            return next;
          }),
        })),

      deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id).map((t) => ({ ...t, dependsOn: t.dependsOn.filter((d) => d !== id) })) })),

      resolveDecision: (id, status) =>
        set((s) => ({ decisions: s.decisions.map((d) => (d.id === id ? { ...d, status, resolvedAt: status === "pending" ? undefined : new Date().toISOString() } : d)) })),

      setPolicy: (policy) => set({ policy }),

      submitRequest: (r) => {
        const req: ClassifiedRequest = { ...r, id: uid("rq"), createdAt: new Date().toISOString(), result: classify(r, get().policy, get().team) };
        set((s) => ({ requests: [req, ...s.requests] }));
        return req;
      },

      overrideRequest: (id, route, reason) =>
        set((s) => ({ requests: s.requests.map((r) => (r.id === id ? { ...r, override: { route, reason, at: new Date().toISOString() } } : r)) })),

      clearOverride: (id) => set((s) => ({ requests: s.requests.map((r) => (r.id === id ? { ...r, override: undefined } : r)) })),

      deleteRequest: (id) => set((s) => ({ requests: s.requests.filter((r) => r.id !== id) })),

      reclassifyAll: () => set((s) => ({ requests: s.requests.map((r) => ({ ...r, result: classify(r, s.policy, s.team) })) })),

      updateMilestone: (id, patch) =>
        set((s) => ({
          milestones: s.milestones.map((m) => {
            if (m.id !== id) return m;
            const next = { ...m, ...patch };
            if (patch.status) next.completedAt = stamp(patch.status, m.completedAt);
            return next;
          }),
        })),
    }),
    { name: "ai-ops-toolkit-v1", version: 1, storage: createJSONStorage(() => browserStorage), skipHydration: true }
  )
);
