"use client";
import * as React from "react";
import { AlertTriangle, ArrowRight, Check, CornerDownRight, FlaskConical, Inbox, Link2, Loader2, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useClaudeStatus } from "@/lib/hooks";
import { parseBrainDump } from "@/lib/engines/brainDumpDemo";
import { brainDumpSchema } from "@/lib/schemas";
import { DEMO_BRAIN_DUMPS } from "@/lib/seed";
import { fmtDate, isOverdue, relative, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Extraction, ExtractedTask, Priority, TaskStatus } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, NativeSelect, Textarea, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/misc";
import { Avatar, ModeBadge, PageHeader, PriorityBadge, ProjectDot, STATUS_META, useToast } from "@/components/shared";

type Mode = "demo" | "claude";

export default function BrainDumpPage() {
  const { team, projects, tasks, decisions, approveExtraction } = useStore();
  const status = useClaudeStatus();
  const toast = useToast();
  const [text, setText] = React.useState("");
  const [mode, setMode] = React.useState<Mode>("demo");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [draft, setDraft] = React.useState<Extraction | null>(null);
  const [tab, setTab] = React.useState("tracker");

  const extract = async () => {
    if (loading) return;
    setError(null);
    const v = brainDumpSchema.safeParse({ text });
    if (!v.success) { setError(v.error.issues[0].message); return; }
    if (draft && !confirm("Replace the current review and any unsaved edits?")) return;
    setDraft(null);
    setLoading(true);
    try {
      if (mode === "demo") {
        await new Promise((r) => setTimeout(r, 350)); // brief pause so the state change is visible
        setDraft(parseBrainDump(v.data.text, { team, projects, tasks, decisions }));
      } else {
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            text: v.data.text, today: today(),
            team: team.map(({ id, name, role }) => ({ id, name, role })),
            projects: projects.map(({ id, name }) => ({ id, name })),
            openTasks: tasks.filter((t) => t.status !== "done").slice(0, 60).map(({ id, title }) => ({ id, title: title.slice(0, 160) })),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Request failed");
        setDraft(data as Extraction);
      }
    } catch (e) {
      setError(`${(e as Error).message}. You can switch to the local parser, which needs no API key.`);
    } finally {
      setLoading(false);
    }
  };

  const claudeReady = !!status?.claudeConfigured;

  return (
    <div>
      <PageHeader
        eyebrow="Tool 01"
        title="Brain Dump → Action Tracker"
        description="Paste unstructured notes. The tool suggests tasks, owners, priorities, deadlines, dependencies and decisions needing approval. Review and edit, then approve to start tracking."
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <Card className="animate-fade-up">
          <CardContent className="pt-5">
            {mode === "claude" && <p className="mb-3 text-xs">Claude receives your notes, team, projects and up to 60 open task titles. Use fictional data only.</p>}
            <Label htmlFor="dump">Founder notes</Label>
            <Textarea
              id="dump" disabled={loading} rows={6} value={text} onChange={(e) => { setText(e.target.value); setError(null); }}
              placeholder="e.g. We need to finalise the sales campaign landing page, check why lead conversions are falling, ask Sarah about the onboarding emails…"
              className="mt-1.5 resize-y text-[14px]"
              onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") extract(); }}
            />
            <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
              <span>{error ? <span className="text-danger" role="alert">{error}</span> : "Ctrl/⌘ + Enter to extract"}</span>
              <span className={cn("tabular", text.length > 4000 && "text-danger")}>{text.length}/4000</span>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-md bg-muted p-0.5" role="radiogroup" aria-label="Extraction mode">
                <button role="radio" disabled={loading} aria-checked={mode === "demo"} onClick={() => setMode("demo")}
                  className={cn("flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium text-muted-foreground", mode === "demo" && "bg-card text-foreground shadow-sm")}>
                  <FlaskConical className="size-3.5" /> Local parser
                </button>
                {process.env.NEXT_PUBLIC_PAGES !== "1" && <button role="radio" aria-checked={mode === "claude"} disabled={loading || !claudeReady} onClick={() => setMode("claude")}
                  title={claudeReady ? "" : "Set the server API key and model to enable"}
                  className={cn("flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium text-muted-foreground disabled:opacity-50", mode === "claude" && "bg-card text-foreground shadow-sm")}>
                  <Sparkles className="size-3.5" /> Claude {claudeReady ? "" : "(off)"}
                </button>}
              </div>
              <Button variant="brand" onClick={extract} disabled={loading}>
                {loading ? <Loader2 className="animate-spin" /> : <Wand2 />} {loading ? "Extracting…" : "Extract actions"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="animate-fade-up [animation-delay:60ms]">
          <CardHeader className="pb-2"><div><CardTitle>Sample notes</CardTitle><CardDescription>Fictional notes to try</CardDescription></div></CardHeader>
          <CardContent className="space-y-1.5">
            {DEMO_BRAIN_DUMPS.map((d) => (
              <button key={d.label} disabled={loading} onClick={() => { setText(d.text); setError(null); }}
                className="group flex w-full items-start justify-between gap-2 rounded-md border px-3 py-2 text-left text-[13px] transition-colors hover:bg-accent">
                <div className="min-w-0"><p className="font-medium">{d.label}</p><p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{d.text}</p></div>
                <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" />
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      {loading && <div className="mt-4 space-y-2"><div className="skeleton h-10 w-full" /><div className="skeleton h-10 w-full" /><div className="skeleton h-10 w-2/3" /></div>}

      {draft && !loading && (
        <ReviewPanel
          draft={draft} setDraft={setDraft}
          onApprove={() => {
            const r = approveExtraction(draft);
            setDraft(null); setText(""); setTab("tracker");
            toast(`Saved ${r.tasks} task${r.tasks === 1 ? "" : "s"} and ${r.decisions} decision${r.decisions === 1 ? "" : "s"} for approval`);
          }}
        />
      )}

      <Tabs value={tab} onValueChange={setTab} className="mt-8">
        <TabsList>
          <TabsTrigger value="tracker">Action tracker</TabsTrigger>
          <TabsTrigger value="approvals">Approvals <Badge variant="outline" className="ml-0.5 tabular">{decisions.filter((d) => d.status === "pending").length}</Badge></TabsTrigger>
        </TabsList>
        <TabsContent value="tracker"><Tracker /></TabsContent>
        <TabsContent value="approvals"><Approvals /></TabsContent>
      </Tabs>
    </div>
  );
}

function ReviewPanel({ draft, setDraft, onApprove }: { draft: Extraction; setDraft: (x: Extraction | null) => void; onApprove: () => void }) {
  const { team, projects, tasks } = useStore();
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const update = (tempId: string, patch: Partial<ExtractedTask>) =>
    setDraft({ ...draft, tasks: draft.tasks.map((t) => (t.tempId === tempId ? { ...t, ...patch } : t)) });
  const depName = (id: string) => draft.tasks.find((t) => t.tempId === id)?.title ?? tasks.find((t) => t.id === id)?.title ?? id;
  const included = draft.tasks.filter((t) => t.include).length + draft.decisions.filter((d) => d.include).length;

  const approve = () => {
    const errs: Record<string, string> = {};
    const excluded = new Set(draft.tasks.filter(t => !t.include).map(t => t.tempId));
    if (draft.tasks.some(t => t.include && t.dependsOn.some(id => excluded.has(id))) &&
        !confirm("An included task depends on an excluded task. Save without that dependency?")) return;
    draft.tasks.forEach((t) => { if (t.include && t.title.trim().length < 3) errs[t.tempId] = "Title needs at least 3 characters"; });
    draft.decisions.forEach((d) => { if (d.include && d.title.trim().length < 3) errs[d.tempId] = "Title needs at least 3 characters"; });
    setErrors(errs);
    if (!Object.keys(errs).length) onApprove();
  };

  return (
    <Card className="mt-4 animate-fade-up border-brand/30">
      <CardHeader className="flex-col gap-2 border-b sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2"><CardTitle>Review suggested actions</CardTitle><ModeBadge mode={draft.mode} model={draft.model} /></div>
          <CardDescription>{draft.summary} Nothing is saved until you approve.</CardDescription>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setDraft(null)}><X /> Discard</Button>
          <Button onClick={approve} disabled={!included}><Check /> Approve {included} item{included === 1 ? "" : "s"}</Button>
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        {draft.warnings.length > 0 && (
          <div className="mb-4 space-y-1 rounded-md border border-warning/30 bg-warning/5 px-3 py-2">
            {draft.warnings.map((w, i) => <p key={i} className="flex gap-2 text-xs"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />{w}</p>)}
          </div>
        )}

        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Tasks & follow-ups</p>
        <div className="space-y-2">
          {draft.tasks.map((t) => (
            <div key={t.tempId} className={cn("rounded-lg border p-3 transition-opacity", !t.include && "opacity-50")}>
              <div className="flex items-start gap-2.5">
                <input type="checkbox" checked={t.include} onChange={(e) => update(t.tempId, { include: e.target.checked })} aria-label={`Include ${t.title}`} className="mt-2 size-3.5 accent-[hsl(var(--brand))]" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Input maxLength={160} value={t.title} onChange={(e) => update(t.tempId, { title: e.target.value })} aria-label="Task title" className={cn("font-medium", errors[t.tempId] && "border-danger")} />
                    {t.isFollowUp && <Badge variant="outline"><CornerDownRight /> Follow-up</Badge>}
                  </div>
                  {errors[t.tempId] && <p className="mt-1 text-[11px] text-danger">{errors[t.tempId]}</p>}
                  <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
                    <NativeSelect aria-label="Project" value={t.projectId ?? ""} onChange={(e) => update(t.tempId, { projectId: e.target.value || null })}>
                      <option value="">No project</option>
                      {projects.map((p) => <option key={p.id} value={p.id}>{p.shortName}</option>)}
                    </NativeSelect>
                    <NativeSelect aria-label="Owner" value={t.ownerId ?? ""} onChange={(e) => update(t.tempId, { ownerId: e.target.value || null })}>
                      <option value="">Unassigned</option>
                      {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                    </NativeSelect>
                    <NativeSelect aria-label="Priority" value={t.priority} onChange={(e) => update(t.tempId, { priority: e.target.value as Priority })}>
                      <option value="P1">P1 · urgent</option><option value="P2">P2 · normal</option><option value="P3">P3 · low</option>
                    </NativeSelect>
                    <Input type="date" aria-label="Due date" value={t.due ?? ""} onChange={(e) => update(t.tempId, { due: e.target.value || null })} />
                  </div>
                  {(t.dependsOn.length > 0 || t.rationale) && (
                    <div className="mt-2 space-y-1 text-[11px] text-muted-foreground">
                      {t.dependsOn.length > 0 && <p className="flex items-center gap-1"><Link2 className="size-3" /> Depends on: {t.dependsOn.map(depName).join(", ")}</p>}
                      {t.rationale && <p>Why: {t.rationale}</p>}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {draft.decisions.length > 0 && (
          <>
            <p className="mb-2 mt-5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Decisions requiring CEO approval</p>
            <div className="space-y-2">
              {draft.decisions.map((d) => (
                <div key={d.tempId} className={cn("flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center", !d.include && "opacity-50")}>
                  <input type="checkbox" checked={d.include} aria-label={`Include ${d.title}`} className="size-3.5 accent-[hsl(var(--brand))]"
                    onChange={(e) => setDraft({ ...draft, decisions: draft.decisions.map((x) => (x.tempId === d.tempId ? { ...x, include: e.target.checked } : x)) })} />
                  <div className="flex-1">
                    <Input value={d.title} aria-label="Decision title" className={cn(errors[d.tempId] && "border-danger")}
                      onChange={(e) => setDraft({ ...draft, decisions: draft.decisions.map((x) => (x.tempId === d.tempId ? { ...x, title: e.target.value } : x)) })} />
                    <p className="mt-1 text-[11px] text-muted-foreground">{d.context}</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    Need by
                    <Input type="date" className="w-36" aria-label="Need by" value={d.needBy ?? ""}
                      onChange={(e) => setDraft({ ...draft, decisions: draft.decisions.map((x) => (x.tempId === d.tempId ? { ...x, needBy: e.target.value || null } : x)) })} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Tracker() {
  const { tasks, team, projects, updateTask, deleteTask } = useStore();
  const [filter, setFilter] = React.useState<"open" | "done" | "all">("open");
  const captured = tasks.filter((t) => t.source === "demo_parser" || t.source === "claude");
  const shown = captured.filter((t) => (filter === "all" ? true : filter === "done" ? t.status === "done" : t.status !== "done"));

  if (!captured.length)
    return <EmptyState icon={<Inbox />} title="No captured actions yet" description="Extract and approve a brain dump above. Approved actions appear here and on the Launch Ops dashboard." />;

  return (
    <Card>
      <CardHeader className="items-center border-b py-3">
        <CardDescription className="mt-0">{captured.filter((t) => t.status !== "done").length} open · {captured.filter((t) => t.status === "done").length} done · these also appear in Launch Ops</CardDescription>
        <div className="inline-flex rounded-md bg-muted p-0.5">
          {(["open", "done", "all"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={cn("rounded-[5px] px-2.5 py-1 text-xs capitalize text-muted-foreground", filter === f && "bg-card text-foreground shadow-sm")}>{f}</button>
          ))}
        </div>
      </CardHeader>
      <ul className="divide-y">
        {shown.map((t) => {
          const owner = team.find((m) => m.id === t.ownerId);
          const project = projects.find((p) => p.id === t.projectId);
          const late = t.status !== "done" && isOverdue(t.due);
          return (
            <li key={t.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className={cn("text-[13px] font-medium", t.status === "done" && "text-muted-foreground line-through")}>{t.title}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <PriorityBadge p={t.priority} />
                  {project && <span className="flex items-center gap-1"><ProjectDot hue={project.hue} />{project.shortName}</span>}
                  <span className="flex items-center gap-1"><Avatar member={owner} size={16} />{owner?.name ?? "Unassigned"}</span>
                  <span className={cn(late && "font-medium text-danger")}>{t.due ? `${relative(t.due)} · ${fmtDate(t.due)}` : "No date"}</span>
                  <Badge variant="outline">{t.source === "claude" ? "via Claude" : "via demo parser"}</Badge>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <NativeSelect aria-label="Status" className="w-32" value={t.status} onChange={(e) => updateTask(t.id, { status: e.target.value as TaskStatus })}>
                  {Object.entries(STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </NativeSelect>
                <Button variant="ghost" size="icon" aria-label="Delete task" onClick={() => { if (confirm("Delete this task and remove its dependency links?")) deleteTask(t.id); }}><Trash2 /></Button>
              </div>
            </li>
          );
        })}
        {!shown.length && <li className="px-5 py-6 text-center text-xs text-muted-foreground">Nothing in this view.</li>}
      </ul>
    </Card>
  );
}

function Approvals() {
  const { decisions, projects, resolveDecision } = useStore();
  const pending = decisions.filter((d) => d.status === "pending").sort((a, b) => (a.needBy ?? "9").localeCompare(b.needBy ?? "9"));
  const resolved = decisions.filter((d) => d.status !== "pending");
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <Card>
        <CardHeader className="border-b py-3"><div><CardTitle>Awaiting CEO approval</CardTitle><CardDescription>Sorted by need-by date</CardDescription></div></CardHeader>
        {pending.length ? (
          <ul className="divide-y">
            {pending.map((d) => {
              const p = projects.find((x) => x.id === d.projectId);
              return (
                <li key={d.id} className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <p className="text-[13px] font-medium">{d.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{d.context}</p>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                      {p && <span className="flex items-center gap-1"><ProjectDot hue={p.hue} />{p.shortName}</span>}
                      <span className={cn(isOverdue(d.needBy) && "font-medium text-danger")}>Need by {fmtDate(d.needBy)}</span>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => resolveDecision(d.id, "rejected")}><X /> Reject</Button>
                    <Button size="sm" onClick={() => resolveDecision(d.id, "approved")}><Check /> Approve</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <CardContent className="pt-5"><EmptyState title="Inbox zero" description="No decisions waiting for approval." /></CardContent>}
      </Card>
      <Card>
        <CardHeader className="border-b py-3"><CardTitle>Resolved</CardTitle></CardHeader>
        <ul className="divide-y">
          {resolved.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 px-5 py-2.5 text-[13px]">
              <span className="min-w-0 truncate">{d.title}</span>
              <span className="flex items-center gap-1">
                <Badge variant={d.status === "approved" ? "success" : "danger"}>{d.status}</Badge>
                <Button size="icon-sm" variant="ghost" aria-label="Reopen" title="Reopen" onClick={() => resolveDecision(d.id, "pending")}><ArrowRight className="rotate-180" /></Button>
              </span>
            </li>
          ))}
          {!resolved.length && <li className="px-5 py-6 text-center text-xs text-muted-foreground">Nothing resolved yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
