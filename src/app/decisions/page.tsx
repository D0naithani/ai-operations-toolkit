"use client";
import * as React from "react";
import { ArrowRight, Check, CircleDot, History, Pencil, RefreshCw, Settings2, Trash2, Undo2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { classify, effectiveOwner, fmtMoney, ROUTE_META, RULES, validatePolicy } from "@/lib/engines/decisionEngine";
import { requestInputSchema } from "@/lib/schemas";
import { DEMO_REQUESTS } from "@/lib/seed";
import { timeAgo } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { ClassifiedRequest, Policy, RequestInput, Route, Score } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/misc";
import { Avatar, PageHeader, useToast } from "@/components/shared";

const EMPTY: RequestInput = { title: "", description: "", financialImpact: 0, urgency: 3, businessRisk: 2, strategic: 2, withinAuthority: true };
const ROUTE_STYLE: Record<Route, string> = {
  handle: "border-success/30 bg-success/5 text-success",
  delegate: "border-brand/30 bg-brand-soft text-brand",
  escalate: "border-danger/30 bg-danger/5 text-danger",
  defer: "border-border bg-muted text-muted-foreground",
};

function RouteBadge({ route }: { route: Route }) {
  return <span className={cn("inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium", ROUTE_STYLE[route])}>{ROUTE_META[route].label}</span>;
}

function ScorePicker({ label, hint, value, onChange }: { label: string; hint: string; value: Score; onChange: (v: Score) => void }) {
  return (
    <div>
      <div className="flex items-baseline justify-between"><Label>{label}</Label><span className="text-[11px] text-muted-foreground">{hint}</span></div>
      <div className="mt-1.5 grid grid-cols-5 gap-1" role="radiogroup" aria-label={label}>
        {([1, 2, 3, 4, 5] as Score[]).map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} onClick={() => onChange(n)}
            className={cn("h-8 rounded-md border text-xs font-medium tabular transition-colors hover:bg-accent", value === n && "border-foreground bg-primary text-primary-foreground hover:bg-primary")}>{n}</button>
        ))}
      </div>
    </div>
  );
}

export default function DecisionsPage() {
  const { policy, team, requests, submitRequest } = useStore();
  const toast = useToast();
  const [form, setForm] = React.useState<RequestInput>(EMPTY);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const set = <K extends keyof RequestInput>(k: K, v: RequestInput[K]) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: "" })); };

  // Live preview as the user types: same function as the saved result.
  const preview = requestInputSchema.safeParse(form).success ? classify(form, policy, team) : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = requestInputSchema.safeParse(form);
    if (!v.success || Number.isNaN(form.financialImpact)) {
      const errs: Record<string, string> = v.success ? {} : Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message]));
      if (Number.isNaN(form.financialImpact)) errs.financialImpact = "Enter an amount (0 if none).";
      setErrors(errs);
      return;
    }
    const saved = submitRequest(v.data as RequestInput);
    setForm(EMPTY);
    toast(`Routed: ${ROUTE_META[saved.result.route].label}`);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Tool 02"
        title="CEO Decision & Escalation Engine"
        description="Route operational requests to Handle, Delegate, Escalate or Defer using a written delegated-authority policy. Every result shows the rule that fired; any result can be overridden with a reason."
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Card className="animate-fade-up">
          <CardHeader className="border-b">
            <div><CardTitle>New request</CardTitle><CardDescription>Describe what landed on your desk</CardDescription></div>
            <NativeSelect className="w-48" aria-label="Load demo request" value=""
              onChange={(e) => { const d = DEMO_REQUESTS[Number(e.target.value)]; if (d) { setForm({ ...d }); setErrors({}); } }}>
              <option value="">Load a demo request…</option>
              {DEMO_REQUESTS.map((d, i) => <option key={i} value={i}>{d.title}</option>)}
            </NativeSelect>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={submit} className="space-y-4" noValidate>
              <div>
                <Label htmlFor="title">Request</Label>
                <Input id="title" className={cn("mt-1.5", errors.title && "border-danger")} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Student asking for a refund in week 3" />
                {errors.title && <p className="mt-1 text-[11px] text-danger">{errors.title}</p>}
              </div>
              <div>
                <Label htmlFor="desc">Context <span className="normal-case tracking-normal">(optional, used to suggest an owner)</span></Label>
                <Textarea id="desc" rows={2} className="mt-1.5" value={form.description} onChange={(e) => set("description", e.target.value)} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="fin">Financial impact ({policy.currency})</Label>
                  <Input id="fin" type="number" min={0} step={50} className={cn("mt-1.5 tabular", errors.financialImpact && "border-danger")} value={Number.isNaN(form.financialImpact) ? "" : form.financialImpact}
                    onChange={(e) => set("financialImpact", e.target.value === "" ? NaN : Number(e.target.value))} />
                  {errors.financialImpact && <p className="mt-1 text-[11px] text-danger">{errors.financialImpact}</p>}
                </div>
                <div>
                  <Label>Delegated authority</Label>
                  <div className="mt-1.5 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Delegated authority">
                    {[true, false].map((v) => (
                      <button key={String(v)} type="button" role="radio" aria-checked={form.withinAuthority === v} onClick={() => set("withinAuthority", v)}
                        className={cn("h-8 rounded-md border text-xs font-medium hover:bg-accent", form.withinAuthority === v && "border-foreground bg-primary text-primary-foreground hover:bg-primary")}>
                        {v ? "Within CoS remit" : "Outside remit"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <ScorePicker label="Urgency" hint="1 low · 5 today" value={form.urgency} onChange={(v) => set("urgency", v)} />
                <ScorePicker label="Business risk" hint="brand, legal, client" value={form.businessRisk} onChange={(v) => set("businessRisk", v)} />
                <ScorePicker label="Strategic" hint="1 trivial · 5 core" value={form.strategic} onChange={(v) => set("strategic", v)} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                <p className="text-xs text-muted-foreground">
                  {preview ? <>Live preview: <RouteBadge route={preview.route} /> <span className="font-mono">{preview.ruleId}</span></> : "Enter a request to preview the routing."}
                </p>
                <Button type="submit" variant="brand"><ArrowRight /> Route request</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <ResultCard req={requests[0] ?? null} />
          <PolicyCard />
        </div>
      </div>

      <HistoryTable />
    </div>
  );
}

function ResultCard({ req }: { req: ClassifiedRequest | null }) {
  const team = useStore((s) => s.team);
  if (!req) return <Card className="animate-fade-up"><CardContent className="pt-5"><EmptyState icon={<CircleDot />} title="No request routed yet" description="Load a demo request or describe your own." /></CardContent></Card>;
  const route = req.override?.route ?? req.result.route;
  const owner = effectiveOwner(req, team);
  return (
    <Card className={cn("animate-fade-up border-l-4", route === "escalate" ? "border-l-danger" : route === "handle" ? "border-l-success" : route === "delegate" ? "border-l-brand" : "border-l-muted-foreground/40")} key={req.id}>
      <CardHeader className="pb-2">
        <div className="min-w-0">
          <CardDescription className="mt-0">Latest result</CardDescription>
          <CardTitle className="mt-1 truncate text-[14px]">{req.title}</CardTitle>
        </div>
        <RouteBadge route={route} />
      </CardHeader>
      <CardContent className="space-y-3 text-[13px]">
        <p className="text-muted-foreground">{ROUTE_META[route].description}</p>
        <div className="rounded-md bg-muted px-3 py-2">
          <p className="text-[11px] font-medium text-muted-foreground">Original routing rule</p>
          <p className="mt-0.5"><span className="font-mono text-xs">{req.result.ruleId}</span> · {req.result.ruleLabel}</p>
        </div>
        <ul className="space-y-1 text-xs text-muted-foreground">{req.result.reasons.filter(r => !req.override || !r.startsWith("Suggested owner:")).map((r) => <li key={r} className="flex gap-1.5"><Check className="mt-0.5 size-3 shrink-0" />{r}</li>)}</ul>
        {owner && <p className="flex items-center gap-1.5 text-xs">Owner: <Avatar member={owner} size={18} /> {owner.name}</p>}
        {route === "delegate" && !owner && <p>Choose a domain owner before handing off.</p>}
        {req.override && <p className="rounded-md border border-warning/30 bg-warning/5 px-3 py-2 text-xs">Overridden from <b>{ROUTE_META[req.result.route].label}</b>: “{req.override.reason}”</p>}
      </CardContent>
    </Card>
  );
}

function PolicyCard() {
  const { policy, setPolicy, reclassifyAll, requests } = useStore();
  const toast = useToast();
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState<Policy>(policy);
  const errs = validatePolicy(draft);
  const field = (k: "cosSpendLimit" | "ceoThreshold" | "deferMaxSpend", label: string) => (
    <div>
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} type="number" min={0} step={100} className="mt-1 tabular" value={Number.isNaN(draft[k]) ? "" : draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value === "" ? NaN : Number(e.target.value) })} />
    </div>
  );
  const score = (k: "riskEscalation" | "strategicEscalation", label: string) => (
    <div>
      <Label htmlFor={k}>{label}</Label>
      <NativeSelect id={k} className="mt-1" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: Number(e.target.value) as Score })}>
        {[2, 3, 4, 5].map((n) => <option key={n} value={n}>≥ {n}</option>)}
      </NativeSelect>
    </div>
  );

  return (
    <Card className="animate-fade-up [animation-delay:60ms]">
      <CardHeader className="pb-2">
        <div><CardTitle className="flex items-center gap-1.5"><Settings2 className="size-3.5" /> Authority policy</CardTitle><CardDescription>Rules run in order; first match wins</CardDescription></div>
        {!editing && <Button size="sm" variant="outline" onClick={() => { setDraft(policy); setEditing(true); }}><Pencil /> Edit</Button>}
      </CardHeader>
      <CardContent>
        {editing ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {field("deferMaxSpend", "Defer below")}
              {field("cosSpendLimit", "CoS limit")}
              {field("ceoThreshold", "CEO above")}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {score("riskEscalation", "Escalate risk")}
              {score("strategicEscalation", "Escalate strategic")}
            </div>
            {errs.length > 0 && <ul className="space-y-0.5 text-[11px] text-danger" role="alert">{errs.map((e) => <li key={e}>{e}</li>)}</ul>}
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
              <Button size="sm" disabled={errs.length > 0} onClick={() => { setPolicy(draft); setEditing(false); toast("Policy saved. New requests use the updated rules."); }}><Check /> Save policy</Button>
            </div>
          </div>
        ) : (
          <>
            <ol className="space-y-1.5 text-xs">
              {RULES.map((r) => (
                <li key={r.id} className="flex items-start gap-2">
                  <span className="mt-px font-mono text-[10px] text-muted-foreground">{r.id}</span>
                  <span className="flex-1">{r.label(policy)}</span>
                  <RouteBadge route={r.route} />
                </li>
              ))}
            </ol>
            {requests.length > 0 && (
              <Button size="sm" variant="ghost" className="mt-3 w-full" onClick={() => { reclassifyAll(); toast(`Re-ran ${requests.length} request${requests.length === 1 ? "" : "s"} against the current policy`); }}>
                <RefreshCw /> Re-run history with current policy
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function HistoryTable() {
  const { requests, policy, team, overrideRequest, clearOverride, deleteRequest } = useStore();
  const [target, setTarget] = React.useState<ClassifiedRequest | null>(null);
  const [route, setRoute] = React.useState<Route>("handle");
  const [reason, setReason] = React.useState("");
  const [err, setErr] = React.useState("");
  const counts = (["handle", "delegate", "escalate", "defer"] as Route[]).map((r) => ({ r, n: requests.filter((q) => (q.override?.route ?? q.result.route) === r).length }));
  const overrides = requests.filter((q) => q.override).length;

  return (
    <Card className="mt-6">
      <CardHeader className="flex-col gap-3 border-b sm:flex-row sm:items-center">
        <div><CardTitle className="flex items-center gap-1.5"><History className="size-3.5" /> Decision history</CardTitle>
          <CardDescription>{requests.length} routed · {overrides} overridden{requests.length ? ` · ${Math.round(((counts[2].n) / requests.length) * 100)}% flagged for CEO review` : ""}</CardDescription></div>
        <div className="flex flex-wrap gap-1.5">{counts.map(({ r, n }) => <span key={r} className="flex items-center gap-1 text-xs"><RouteBadge route={r} /><span className="tabular text-muted-foreground">{n}</span></span>)}</div>
      </CardHeader>
      {requests.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead><tr className="border-b text-left text-[11px] text-muted-foreground">
              <th className="px-5 py-2 font-medium">Request</th><th className="px-3 py-2 font-medium">Impact</th><th className="px-3 py-2 font-medium">U / R / S</th>
              <th className="px-3 py-2 font-medium">Route</th><th className="px-3 py-2 font-medium">Owner</th><th className="px-3 py-2 font-medium">When</th><th className="px-3 py-2" />
            </tr></thead>
            <tbody className="divide-y">
              {requests.map((q) => {
                const owner = effectiveOwner(q, team);
                return (
                  <tr key={q.id} className="align-top">
                    <td className="max-w-xs px-5 py-2.5"><p className="font-medium">{q.title}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{q.result.ruleId}: {q.result.ruleLabel}</p>
                      {q.override && <p className="mt-1 text-[11px] text-warning">Override: “{q.override.reason}”</p>}</td>
                    <td className="px-3 py-2.5 tabular">{fmtMoney(q.financialImpact, policy)}</td>
                    <td className="px-3 py-2.5 font-mono text-xs">{q.urgency}/{q.businessRisk}/{q.strategic}</td>
                    <td className="px-3 py-2.5"><div className="flex flex-col items-start gap-1">
                      <RouteBadge route={q.override?.route ?? q.result.route} />
                      {q.override && <span className="text-[10px] text-muted-foreground line-through">{ROUTE_META[q.result.route].label}</span>}</div></td>
                    <td className="px-3 py-2.5">{owner ? <span className="flex items-center gap-1.5 text-xs"><Avatar member={owner} size={18} />{owner.name.split(" ")[0]}</span> : <span className="text-xs text-muted-foreground">—</span>}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-muted-foreground">{timeAgo(q.createdAt)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      {q.override
                        ? <Button size="sm" variant="ghost" onClick={() => clearOverride(q.id)}><Undo2 /> Undo</Button>
                        : <Button size="sm" variant="ghost" onClick={() => { setTarget(q); setRoute(q.result.route === "escalate" ? "delegate" : "escalate"); setReason(""); setErr(""); }}><Pencil /> Override</Button>}
                      <Button size="icon-sm" variant="ghost" aria-label="Delete" onClick={() => { if (confirm("Delete this request and its override?")) deleteRequest(q.id); }}><Trash2 /></Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <CardContent className="pt-5"><EmptyState title="No history yet" description="Routed requests are logged here with the rule that fired and any human override." /></CardContent>}

      <Dialog open={!!target} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Override routing</DialogTitle>
            <DialogDescription>“{target?.title}” was routed to {target && ROUTE_META[target.result.route].label} by rule {target?.result.ruleId}. Overrides are logged with your reason.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div><Label htmlFor="ov-route">New route</Label>
              <NativeSelect id="ov-route" className="mt-1" value={route} onChange={(e) => setRoute(e.target.value as Route)}>
                {(Object.keys(ROUTE_META) as Route[]).filter((r) => r !== target?.result.route).map((r) => <option key={r} value={r}>{ROUTE_META[r].label}</option>)}
              </NativeSelect></div>
            <div><Label htmlFor="ov-reason">Reason</Label>
              <Textarea id="ov-reason" rows={2} className={cn("mt-1", err && "border-danger")} value={reason} onChange={(e) => { setReason(e.target.value); setErr(""); }} placeholder="e.g. Student is a long-time alum; CEO wants to handle personally" />
              {err && <p className="mt-1 text-[11px] text-danger">{err}</p>}</div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTarget(null)}>Cancel</Button>
            <Button onClick={() => {
              if (reason.trim().length < 5) { setErr("Give a reason of at least 5 characters, so the override is auditable."); return; }
              overrideRequest(target!.id, route, reason.trim()); setTarget(null);
            }}>Save override</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
