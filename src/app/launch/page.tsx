"use client";
import * as React from "react";
import { AlertOctagon, Check, Clock, Copy, Download, FileText, Flag, ListChecks, Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { HEALTH_META, overdue, projectHealth, weeklyReport } from "@/lib/engines/launchAnalytics";
import { addDays, daysBetween, fmtDate, isOverdue, relative, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Milestone, Priority, Task, TaskStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress, EmptyState } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, PageHeader, PriorityBadge, ProjectDot, STATUS_META, Stat, useToast } from "@/components/shared";
import { COMPANY } from "@/lib/seed";

export default function LaunchPage() {
  const { projects, tasks, milestones, decisions } = useStore();
  const ref = today();
  const msDone = milestones.filter((m) => m.status === "done").length;
  const od = overdue(tasks, ref);
  const blocked = tasks.filter((t) => t.status === "blocked").length + milestones.filter((m) => m.status === "blocked").length;
  const dueWeek = tasks.filter((t) => t.status !== "done" && t.due && daysBetween(ref, t.due) >= 0 && daysBetween(ref, t.due) <= 7).length;
  const pending = decisions.filter((d) => d.status === "pending").length;

  return (
    <div>
      <PageHeader eyebrow="Tool 03" title="Launch Operations Dashboard"
        description={`${COMPANY} is running three launches at once. Edit any task or milestone and the health scores, overdue lists and weekly report update immediately.`}
        actions={<AddTaskButton />} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5 animate-fade-up">
        <Stat label="Milestones complete" value={`${msDone}/${milestones.length}`} hint={`${Math.round((msDone / Math.max(1, milestones.length)) * 100)}% overall`} />
        <Stat label="Overdue tasks" value={od.length} tone={od.length ? "danger" : "success"} hint="past due, not done" />
        <Stat label="Blockers" value={blocked} tone={blocked ? "warning" : "success"} hint="tasks + milestones" />
        <Stat label="Due in 7 days" value={dueWeek} hint="open tasks" />
        <Stat label="Pending decisions" value={pending} tone={pending ? "warning" : undefined} hint="awaiting CEO" />
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {projects.map((p, i) => {
          const h = projectHealth(p, tasks, milestones, ref);
          const meta = HEALTH_META[h.health];
          return (
            <Card key={p.id} className="animate-fade-up" style={{ animationDelay: `${i * 50}ms` }}>
              <CardHeader className="pb-2">
                <div className="min-w-0"><CardTitle className="flex items-center gap-2"><ProjectDot hue={p.hue} />{p.name}</CardTitle>
                  <CardDescription>Launch {fmtDate(p.launchDate)} · {relative(p.launchDate)}</CardDescription></div>
                <Badge variant={meta.tone}>{meta.label}</Badge>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>Milestones</span><span className="tabular">{h.progress}%</span></div>
                <Progress value={h.progress} className="mt-1" tone={meta.tone} />
                <p className="mt-3 text-xs text-muted-foreground" title="Health score: overdue milestone 20 pts, blocked item 12, overdue task 8. 15+ at risk, 40+ off track.">
                  {h.reasons.length ? h.reasons.join(" · ") : "No overdue or blocked work"} <span className="font-mono text-[10px]">({h.score} pts)</span>
                </p>
                {h.nextMilestone && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs"><Flag className="size-3 text-muted-foreground" />Next: {h.nextMilestone.title}
                    <span className={cn("ml-auto whitespace-nowrap", isOverdue(h.nextMilestone.due) ? "text-danger" : "text-muted-foreground")}>{relative(h.nextMilestone.due)}</span></p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Tabs defaultValue="tasks" className="mt-6">
        <TabsList>
          <TabsTrigger value="tasks"><ListChecks /> Tasks</TabsTrigger>
          <TabsTrigger value="milestones"><Flag /> Milestones</TabsTrigger>
          <TabsTrigger value="attention"><AlertOctagon /> Overdue & blockers</TabsTrigger>
          <TabsTrigger value="report"><FileText /> Weekly report</TabsTrigger>
        </TabsList>
        <TabsContent value="tasks"><TaskTable /></TabsContent>
        <TabsContent value="milestones"><Milestones /></TabsContent>
        <TabsContent value="attention"><Attention /></TabsContent>
        <TabsContent value="report"><Report /></TabsContent>
      </Tabs>
    </div>
  );
}

function StatusSelect({ value, onChange, label }: { value: TaskStatus; onChange: (s: TaskStatus) => void; label: string }) {
  const tone = { todo: "", in_progress: "text-brand", blocked: "text-danger", done: "text-success" }[value];
  return (
    <NativeSelect aria-label={label} className={cn("w-[118px] text-xs font-medium", tone)} value={value} onChange={(e) => onChange(e.target.value as TaskStatus)}>
      {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
    </NativeSelect>
  );
}

function TaskTable() {
  const { tasks, team, projects, updateTask, deleteTask } = useStore();
  const [project, setProject] = React.useState("");
  const [owner, setOwner] = React.useState("");
  const [status, setStatus] = React.useState("open");
  const rows = tasks
    .filter((t) => (!project || t.projectId === project) && (!owner || t.ownerId === owner))
    .filter((t) => status === "all" ? true : status === "open" ? t.status !== "done" : status === "overdue" ? t.status !== "done" && isOverdue(t.due) : t.status === status)
    .sort((a, b) => (a.status === "done" ? 1 : 0) - (b.status === "done" ? 1 : 0) || (a.due ?? "9").localeCompare(b.due ?? "9"));

  return (
    <Card>
      <CardHeader className="flex-wrap items-center gap-2 border-b py-3">
        <CardDescription className="mt-0">{rows.length} task{rows.length === 1 ? "" : "s"} shown</CardDescription>
        <div className="flex flex-wrap gap-2">
          <NativeSelect aria-label="Filter by project" className="w-36" value={project} onChange={(e) => setProject(e.target.value)}>
            <option value="">All projects</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.shortName}</option>)}
          </NativeSelect>
          <NativeSelect aria-label="Filter by owner" className="w-40" value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">All owners</option>{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </NativeSelect>
          <NativeSelect aria-label="Filter by status" className="w-32" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="open">Open</option><option value="overdue">Overdue</option><option value="blocked">Blocked</option><option value="done">Done</option><option value="all">All</option>
          </NativeSelect>
        </div>
      </CardHeader>
      {rows.length ? (
        <ul className="divide-y">
          {rows.map((t) => <TaskRow key={t.id} t={t} />)}
        </ul>
      ) : <CardContent className="pt-5"><EmptyState title="No tasks match these filters" /></CardContent>}
    </Card>
  );

  function TaskRow({ t }: { t: Task }) {
    const p = projects.find((x) => x.id === t.projectId);
    const late = t.status !== "done" && isOverdue(t.due);
    const deps = t.dependsOn.map((d) => tasks.find((x) => x.id === d)).filter(Boolean) as Task[];
    const waiting = deps.filter((d) => d.status !== "done");
    return (
      <li className="flex flex-col gap-2 px-5 py-2.5 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <p className={cn("text-[13px] font-medium", t.status === "done" && "text-muted-foreground line-through")}>{t.title}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
            <PriorityBadge p={t.priority} />
            {p ? <span className="flex items-center gap-1"><ProjectDot hue={p.hue} />{p.shortName}</span> : <span>General</span>}
            {waiting.length > 0 && <span className="text-warning">Waiting on: {waiting.map((d) => d.title).join(", ")}</span>}
            {t.source !== "seed" && t.source !== "manual" && <Badge variant="outline">from brain dump</Badge>}
          </div>
          {t.status === "blocked" && (
            <Input aria-label="Blocker reason" className="mt-1.5 h-7 max-w-md border-danger/40 text-xs" placeholder="What is blocking this? Who can unblock it?" key={t.id} defaultValue={t.blocker ?? ""}
              onBlur={(e) => e.target.value !== (t.blocker ?? "") && updateTask(t.id, { blocker: e.target.value })} />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <NativeSelect aria-label="Owner" className="w-40 text-xs" value={t.ownerId ?? ""} onChange={(e) => updateTask(t.id, { ownerId: e.target.value || null })}>
            <option value="">Unassigned</option>{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </NativeSelect>
          <Input type="date" aria-label="Due date" className={cn("w-[132px] text-xs", late && "border-danger/50 text-danger")} value={t.due ?? ""} onChange={(e) => updateTask(t.id, { due: e.target.value || null })} />
          <StatusSelect label="Status" value={t.status} onChange={(s) => updateTask(t.id, { status: s })} />
          <Button size="icon-sm" variant="ghost" aria-label="Delete task" onClick={() => { if (confirm("Delete this task and remove its dependency links?")) deleteTask(t.id); }}><Trash2 /></Button>
        </div>
      </li>
    );
  }
}

function Milestones() {
  const { projects, milestones, team, updateMilestone } = useStore();
  const ref = today();
  const start = addDays(ref, -14);
  const span = Math.max(70, ...milestones.map((m) => daysBetween(start, m.due) + 5));
  const pos = (d: string) => `${Math.min(100, Math.max(0, (daysBetween(start, d) / span) * 100))}%`;
  const dotTone = (m: Milestone) => m.status === "done" ? "bg-success" : m.status === "blocked" ? "bg-danger" : isOverdue(m.due) ? "bg-danger" : m.status === "in_progress" ? "bg-brand" : "bg-muted-foreground/50";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2"><div><CardTitle>Timeline</CardTitle><CardDescription>Milestones by due date · the vertical line is today</CardDescription></div></CardHeader>
        <CardContent className="space-y-3">
          {projects.map((p) => (
            <div key={p.id} className="grid grid-cols-[90px_1fr] items-center gap-3">
              <span className="flex items-center gap-1.5 truncate text-xs font-medium"><ProjectDot hue={p.hue} />{p.shortName}</span>
              <div className="relative h-7 rounded-md bg-muted">
                <div className="absolute inset-y-0 w-px bg-foreground/60" style={{ left: pos(ref) }} />
                {milestones.filter((m) => m.projectId === p.id).map((m) => (
                  <span key={m.id} title={`${m.title} · ${fmtDate(m.due)} · ${STATUS_META[m.status].label}`}
                    className={cn("absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card transition-all", dotTone(m))} style={{ left: pos(m.due) }} />
                ))}
              </div>
            </div>
          ))}
          <div className="grid grid-cols-[90px_1fr] gap-3 text-[10px] text-muted-foreground"><span />
            <div className="flex justify-between"><span>{fmtDate(start)}</span><span>{fmtDate(addDays(start, Math.round(span / 2)))}</span><span>{fmtDate(addDays(start, span))}</span></div></div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {projects.map((p) => (
          <Card key={p.id}>
            <CardHeader className="border-b py-3"><CardTitle className="flex items-center gap-2"><ProjectDot hue={p.hue} />{p.shortName}</CardTitle></CardHeader>
            <ul className="divide-y">
              {milestones.filter((m) => m.projectId === p.id).sort((a, b) => a.due.localeCompare(b.due)).map((m) => {
                const owner = team.find((x) => x.id === m.ownerId);
                const late = m.status !== "done" && isOverdue(m.due);
                return (
                  <li key={m.id} className="px-4 py-2.5">
                    <p className={cn("text-[13px] font-medium", m.status === "done" && "text-muted-foreground line-through")}>{m.title}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Avatar member={owner} size={18} />
                      <Input type="date" aria-label={`Due date for ${m.title}`} className={cn("h-7 w-[128px] text-xs", late && "border-danger/50 text-danger")} value={m.due}
                        onChange={(e) => e.target.value && updateMilestone(m.id, { due: e.target.value })} />
                      <StatusSelect label={`Status for ${m.title}`} value={m.status} onChange={(s) => updateMilestone(m.id, { status: s })} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Attention() {
  const { tasks, milestones, team, updateTask, updateMilestone } = useStore();
  const name = (id: string | null) => team.find((m) => m.id === id)?.name ?? "Unassigned";
  const odT = overdue(tasks);
  const odM = overdue(milestones);
  const blocked = tasks.filter((t) => t.status === "blocked");
  const Row = ({ title, meta, action }: { title: string; meta: string; action: React.ReactNode }) => (
    <li className="flex items-center justify-between gap-3 px-5 py-2.5"><div className="min-w-0"><p className="truncate text-[13px] font-medium">{title}</p><p className="text-[11px] text-muted-foreground">{meta}</p></div>{action}</li>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="border-b py-3"><div><CardTitle className="flex items-center gap-1.5"><Clock className="size-3.5 text-danger" /> Overdue</CardTitle><CardDescription>{odT.length} tasks · {odM.length} milestones</CardDescription></div></CardHeader>
        <ul className="divide-y">
          {odM.map((m) => <Row key={m.id} title={`Milestone: ${m.title}`} meta={`${name(m.ownerId)} · ${relative(m.due)}`} action={<Button size="sm" variant="outline" onClick={() => updateMilestone(m.id, { status: "done" })}><Check /> Done</Button>} />)}
          {odT.map((t) => <Row key={t.id} title={t.title} meta={`${name(t.ownerId)} · ${relative(t.due)}${t.status === "blocked" ? " · blocked" : ""}`} action={<Button size="sm" variant="outline" onClick={() => updateTask(t.id, { status: "done" })}><Check /> Done</Button>} />)}
          {!odT.length && !odM.length && <li className="px-5 py-6 text-center text-xs text-muted-foreground">Nothing overdue.</li>}
        </ul>
      </Card>
      <Card>
        <CardHeader className="border-b py-3"><div><CardTitle className="flex items-center gap-1.5"><AlertOctagon className="size-3.5 text-warning" /> Blockers</CardTitle><CardDescription>Each needs a named unblocker</CardDescription></div></CardHeader>
        <ul className="divide-y">
          {blocked.map((t) => <Row key={t.id} title={t.title} meta={`${name(t.ownerId)} · ${t.blocker || "no reason recorded"}`} action={<Button size="sm" variant="outline" onClick={() => updateTask(t.id, { status: "in_progress" })}>Unblock</Button>} />)}
          {milestones.filter((m) => m.status === "blocked").map((m) => <Row key={m.id} title={`Milestone: ${m.title}`} meta={name(m.ownerId)} action={<Button size="sm" variant="outline" onClick={() => updateMilestone(m.id, { status: "in_progress" })}>Unblock</Button>} />)}
          {!blocked.length && !milestones.some((m) => m.status === "blocked") && <li className="px-5 py-6 text-center text-xs text-muted-foreground">No blockers.</li>}
        </ul>
      </Card>
    </div>
  );
}

function Report() {
  const { projects, tasks, milestones, decisions, team } = useStore();
  const toast = useToast();
  const r = React.useMemo(() => weeklyReport({ projects, tasks, milestones, decisions, team }), [projects, tasks, milestones, decisions, team]);
  const Section = ({ title, items, empty }: { title: string; items: string[]; empty: string }) => (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title} <span className="tabular">({items.length})</span></h3>
      <ul className="mt-2 space-y-1 text-[13px]">{items.length ? items.map((x) => <li key={x} className="flex gap-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/40" />{x}</li>) : <li className="text-muted-foreground">{empty}</li>}</ul>
    </div>
  );
  return (
    <Card>
      <CardHeader className="flex-col gap-3 border-b sm:flex-row sm:items-center">
        <div><CardTitle>Weekly executive report</CardTitle><CardDescription>Built only from dashboard data and updates live as you edit. No figures are estimated or invented.</CardDescription></div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => { if (!navigator.clipboard) return toast("Clipboard unavailable. Use Download instead."); navigator.clipboard.writeText(r.markdown).then(() => toast("Report copied as Markdown"), () => toast("Copy failed: use Download instead")); }}><Copy /> Copy</Button>
          <Button size="sm" onClick={() => {
            const url = URL.createObjectURL(new Blob([r.markdown], { type: "text/markdown" }));
            const a = Object.assign(document.createElement("a"), { href: url, download: `weekly-report-${r.generatedFor}.md` });
            a.click(); URL.revokeObjectURL(url);
          }}><Download /> Download .md</Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-5">
        <p className="rounded-md bg-muted px-4 py-3 text-[14px] leading-relaxed"><span className="font-semibold">Summary · </span>{r.headline}</p>
        <div className="grid gap-6 md:grid-cols-2">
          <Section title="Completed in the last 7 days" items={r.completed} empty="Nothing completed in the last 7 days." />
          <Section title="Behind schedule" items={r.behind} empty="Nothing overdue." />
          <Section title="Blockers" items={r.blockers} empty="No blockers." />
          <Section title="Decisions needed from the CEO" items={r.decisions} empty="No pending decisions." />
        </div>
        <div className="rounded-lg border border-brand/25 bg-brand-soft/50 p-4">
          <Section title="Recommended priorities for next week" items={r.priorities} empty="Keep the current plan." />
          <p className="mt-3 text-[11px] text-muted-foreground">Rule order: CEO decisions due within 7 days → blocked P1 tasks → overdue P1 tasks → next milestone of any project not on track.</p>
        </div>
      </CardContent>
    </Card>
  );
}

function AddTaskButton() {
  const { projects, team, addTask } = useStore();
  const toast = useToast();
  const blank = { title: "", projectId: projects[0]?.id ?? "", ownerId: "", priority: "P2" as Priority, due: addDays(today(), 7) };
  const [open, setOpen] = React.useState(false);
  const [f, setF] = React.useState(blank);
  const [err, setErr] = React.useState<Record<string, string>>({});
  const save = () => {
    const e: Record<string, string> = {};
    if (f.title.trim().length < 3) e.title = "At least 3 characters.";
    if (!f.ownerId) e.ownerId = "Every task needs an owner.";
    if (!f.due) e.due = "Pick a due date.";
    setErr(e);
    if (Object.keys(e).length) return;
    addTask({ title: f.title.trim(), projectId: f.projectId || null, ownerId: f.ownerId, priority: f.priority, due: f.due, status: "todo", source: "manual" });
    setOpen(false); setF(blank); toast("Task added");
  };
  return (
    <>
      <Button onClick={() => { setF(blank); setErr({}); setOpen(true); }}><Plus /> Add task</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add task</DialogTitle><DialogDescription>Owner and due date are required: unowned work is how launches slip.</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div><Label htmlFor="nt-title">Title</Label><Input id="nt-title" maxLength={160} className={cn("mt-1", err.title && "border-danger")} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />{err.title && <p className="mt-1 text-[11px] text-danger">{err.title}</p>}</div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="nt-proj">Project</Label><NativeSelect id="nt-proj" className="mt-1" value={f.projectId} onChange={(e) => setF({ ...f, projectId: e.target.value })}><option value="">General</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.shortName}</option>)}</NativeSelect></div>
              <div><Label htmlFor="nt-owner">Owner</Label><NativeSelect id="nt-owner" className={cn("mt-1", err.ownerId && "border-danger")} value={f.ownerId} onChange={(e) => setF({ ...f, ownerId: e.target.value })}><option value="">Choose…</option>{team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</NativeSelect>{err.ownerId && <p className="mt-1 text-[11px] text-danger">{err.ownerId}</p>}</div>
              <div><Label htmlFor="nt-pri">Priority</Label><NativeSelect id="nt-pri" className="mt-1" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Priority })}><option value="P1">P1</option><option value="P2">P2</option><option value="P3">P3</option></NativeSelect></div>
              <div><Label htmlFor="nt-due">Due</Label><Input id="nt-due" type="date" className={cn("mt-1", err.due && "border-danger")} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />{err.due && <p className="mt-1 text-[11px] text-danger">{err.due}</p>}</div>
            </div>
          </div>
          <DialogFooter><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={save}><Plus /> Add task</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
