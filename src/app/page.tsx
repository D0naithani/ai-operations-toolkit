"use client";
import Link from "next/link";
import { ArrowUpRight, Brain, Scale, LayoutDashboard, CheckCircle2, FlaskConical, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { useClaudeStatus } from "@/lib/hooks";
import { overdue } from "@/lib/engines/launchAnalytics";
import { Badge } from "@/components/ui/badge";
import { COMPANY } from "@/lib/seed";

const TOOLS = [
  {
    href: "/brain-dump", n: "01", icon: Brain, title: "Brain Dump → Action Tracker",
    problem: "Founders think out loud. Meeting notes and voice memos hold real commitments that never become tracked work.",
    does: "Extracts tasks, owners, priorities, deadlines, dependencies and approval-needed decisions. You review and edit before anything is saved, then track it.",
  },
  {
    href: "/decisions", n: "02", icon: Scale, title: "CEO Decision & Escalation Engine",
    problem: "Everything lands on the CEO's desk because nobody has written down what can be handled without her.",
    does: "Routes each request to Handle, Delegate, Escalate or Defer using a configurable authority policy, explains every call, and keeps an override history.",
  },
  {
    href: "/launch", n: "03", icon: LayoutDashboard, title: "Launch Operations Dashboard",
    problem: "Three launches running at once; slipping milestones and blockers are only noticed when it's too late.",
    does: "Tracks milestones, owners, deadlines, overdue work and blockers, scores project health transparently, and writes a weekly executive report from live data.",
  },
];

export default function Home() {
  const status = useClaudeStatus();
  const tasks = useStore((s) => s.tasks);
  const decisions = useStore((s) => s.decisions);
  const requests = useStore((s) => s.requests);
  const stats = [
    `${tasks.filter((t) => t.source === "demo_parser" || t.source === "claude").length} actions captured`,
    `${requests.length} requests routed`,
    `${overdue(tasks).length} overdue tasks · ${decisions.filter((d) => d.status === "pending").length} pending approvals`,
  ];

  return (
    <div>
      <section className="animate-fade-up pb-10 pt-6">
        <Badge variant="outline" className="mb-4">Portfolio project · Chief of Staff / Founder&apos;s Office / AI Operations</Badge>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">Three small tools for the operational work between a founder&apos;s idea and its execution.</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
          Built around a fictional online education company, <span className="text-foreground">{COMPANY}</span>, launching a mentorship academy, an evergreen course and a paid community. Every tool works without a paid API.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
          {status === null ? <span className="skeleton h-5 w-40" /> : status.claudeConfigured ? (
            <Badge variant="brand"><Sparkles /> Claude configured on the server ({status.model})</Badge>
          ) : (
            <Badge variant="warning"><FlaskConical /> Demo mode: live extraction disabled, so a rule-based parser stands in for AI</Badge>
          )}
          {stats.map((s) => <Badge key={s} variant="outline" className="tabular">{s}</Badge>)}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {TOOLS.map((t, i) => (
          <Link key={t.href} href={t.href} style={{ animationDelay: `${i * 60}ms` }}
            className="group animate-fade-up flex flex-col rounded-xl border bg-card p-5 transition-all hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md">
            <div className="flex items-center justify-between">
              <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand"><t.icon className="size-4" /></span>
              <span className="font-mono text-[11px] text-muted-foreground">{t.n}</span>
            </div>
            <h2 className="mt-4 text-[15px] font-semibold tracking-tight">{t.title}</h2>
            <p className="mt-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Problem</p>
            <p className="mt-1 text-[13px] leading-relaxed">{t.problem}</p>
            <p className="mt-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">What it does</p>
            <p className="mt-1 flex-1 text-[13px] leading-relaxed text-muted-foreground">{t.does}</p>
            <span className="mt-5 inline-flex items-center gap-1 text-[13px] font-medium text-brand">Open tool <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" /></span>
          </Link>
        ))}
      </section>

      <section className="mt-10 grid gap-3 rounded-xl border bg-subtle p-5 text-[13px] sm:grid-cols-3">
        {[
          ["Human in the loop", "AI output is always a suggestion: nothing is saved until you review and approve it."],
          ["Transparent logic", "Routing rules and health scores are written down and shown next to every result."],
          ["Honest labelling", "Simulated and live AI results are labelled. No external integrations are claimed."],
        ].map(([h, p]) => (
          <div key={h} className="flex gap-2.5">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
            <div><p className="font-medium">{h}</p><p className="mt-0.5 text-muted-foreground">{p}</p></div>
          </div>
        ))}
      </section>
    </div>
  );
}
