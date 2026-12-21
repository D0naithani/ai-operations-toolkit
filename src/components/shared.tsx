"use client";
import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Priority, TaskStatus, TeamMember } from "@/lib/types";
import { Sparkles, FlaskConical } from "lucide-react";

export const STATUS_META: Record<TaskStatus, { label: string; variant: "default" | "brand" | "danger" | "success" }> = {
  todo: { label: "To do", variant: "default" },
  in_progress: { label: "In progress", variant: "brand" },
  blocked: { label: "Blocked", variant: "danger" },
  done: { label: "Done", variant: "success" },
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  const m = STATUS_META[status];
  return <Badge variant={m.variant}>{m.label}</Badge>;
}

export function PriorityBadge({ p }: { p: Priority }) {
  return <Badge variant={p === "P1" ? "danger" : p === "P2" ? "warning" : "outline"} className="font-mono">{p}</Badge>;
}

export function Avatar({ member, size = 22 }: { member?: TeamMember | null; size?: number }) {
  if (!member) return <span className="inline-flex items-center justify-center rounded-full border border-dashed text-[9px] text-muted-foreground" style={{ width: size, height: size }}>?</span>;
  const initials = member.name.replace(/\(.*\)/, "").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <span
      title={`${member.name} · ${member.role}`}
      className="inline-flex shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white"
      style={{ width: size, height: size, background: `hsl(${member.hue} 45% 52%)` }}
    >
      {initials}
    </span>
  );
}

export function ProjectDot({ hue, className }: { hue: number; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", className)} style={{ background: `hsl(${hue} 55% 55%)` }} />;
}

/** Makes the AI source explicit everywhere a result is shown. */
export function ModeBadge({ mode, model }: { mode: "demo" | "claude"; model?: string }) {
  return mode === "claude" ? (
    <Badge variant="brand"><Sparkles /> Live AI · {model ?? "Claude"}</Badge>
  ) : (
    <Badge variant="warning"><FlaskConical /> Simulated · rule-based demo parser</Badge>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-brand">{eyebrow}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "danger" | "warning" | "success" }) {
  return (
    <div className="rounded-lg border bg-card px-4 py-3">
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular tracking-tight", tone === "danger" && "text-danger", tone === "warning" && "text-warning", tone === "success" && "text-success")}>{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

// ---- tiny toast ----
type Toast = { id: number; text: string };
const ToastCtx = React.createContext<(text: string) => void>(() => {});
export const useToast = () => React.useContext(ToastCtx);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const push = React.useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" className="animate-fade-up rounded-lg border bg-popover px-3.5 py-2.5 text-[13px] shadow-lg">{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
