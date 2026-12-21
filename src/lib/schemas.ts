import { z } from "zod";

const isoDate = z.iso.date();
const id = z.string().trim().min(1).max(80);

export const brainDumpSchema = z.object({
  text: z.string().trim().min(20, "Paste at least a sentence or two (20+ characters).").max(4000, "Keep it under 4,000 characters."),
});

export const extractRequestSchema = z.object({
  text: brainDumpSchema.shape.text,
  today: isoDate,
  team: z.array(z.object({ id, name: z.string().trim().min(1).max(120), role: z.string().max(120) })).max(30),
  projects: z.array(z.object({ id, name: z.string().trim().min(1).max(120) })).max(20),
  openTasks: z.array(z.object({ id, title: z.string().trim().min(1).max(160) })).max(60),
});

/** Shape Claude must return (enforced via a forced tool call, then re-validated here). */
export const claudeExtractionSchema = z.object({
  summary: z.string().max(400),
  tasks: z.array(z.object({
    ref: id,
    title: z.string().trim().min(3).max(160),
    projectId: z.string().nullable(),
    ownerId: z.string().nullable(),
    priority: z.enum(["P1", "P2", "P3"]),
    due: isoDate.nullable(),
    dependsOn: z.array(id).max(85).default([]),
    isFollowUp: z.boolean().default(false),
    rationale: z.string().max(300).default(""),
  })).max(25),
  decisions: z.array(z.object({
    title: z.string().trim().min(3).max(160),
    context: z.string().max(400).default(""),
    projectId: z.string().nullable(),
    needBy: isoDate.nullable(),
  })).max(10),
  warnings: z.array(z.string().max(300)).max(10).default([]),
});

/** New task references share a namespace with open tasks. */
export function validPlan(tasks: z.infer<typeof claudeExtractionSchema>["tasks"], existing: Set<string>) {
  const graph = new Map(tasks.map(t => [t.ref, t.dependsOn]));
  if (graph.size !== tasks.length || tasks.some(t => existing.has(t.ref))) return false;
  const active = new Set<string>();
  const done = new Set<string>();
  function visit(ref: string): boolean {
    if (existing.has(ref) || done.has(ref)) return true;
    const deps = graph.get(ref);
    if (!deps || active.has(ref)) return false;
    active.add(ref);
    if (!deps.every(visit)) return false;
    active.delete(ref);
    done.add(ref);
    return true;
  }
  return tasks.every(t => visit(t.ref));
}

export const requestInputSchema = z.object({
  title: z.string().trim().min(3, "Give the request a short title.").max(120),
  description: z.string().trim().max(600).default(""),
  financialImpact: z.coerce.number().min(0, "Cannot be negative.").max(10_000_000),
  urgency: z.coerce.number().int().min(1).max(5),
  businessRisk: z.coerce.number().int().min(1).max(5),
  strategic: z.coerce.number().int().min(1).max(5),
  withinAuthority: z.boolean(),
});
