"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brain, Scale, LayoutDashboard, Moon, Sun, RotateCcw, Boxes } from "lucide-react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TooltipProvider, Tooltip } from "@/components/ui/tooltip";
import { ToastProvider, useToast } from "@/components/shared";

export const TOOLS = [
  { href: "/brain-dump", label: "Brain Dump", n: "01", icon: Brain },
  { href: "/decisions", label: "Decision Engine", n: "02", icon: Scale },
  { href: "/launch", label: "Launch Ops", n: "03", icon: LayoutDashboard },
];

function ThemeToggle() {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch {}
  };
  return (
    <Tooltip content="Toggle theme">
      <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">{dark ? <Sun /> : <Moon />}</Button>
    </Tooltip>
  );
}

function ResetButton() {
  const reset = useStore((s) => s.resetAll);
  const toast = useToast();
  return (
    <Tooltip content="Restore the fictional demo data">
      <Button
        variant="ghost" size="icon" aria-label="Reset demo data"
        onClick={() => { if (confirm("Reset all tools to the original demo data? Your changes in this browser will be lost.")) { reset(); toast("Demo data restored"); } }}
      ><RotateCcw /></Button>
    </Tooltip>
  );
}

function Hydrate({ children }: { children: React.ReactNode }) {
  const [memoryOnly, setMemoryOnly] = React.useState(false);
  const [revision, setRevision] = React.useState(0);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const failed = () => setMemoryOnly(true);
    const reset = () => { setMemoryOnly(false); setRevision(n => n + 1); };
    window.addEventListener("toolkit-storage-error", failed);
    window.addEventListener("toolkit-reset", reset);
    Promise.resolve(useStore.persist.rehydrate()).finally(() => setReady(true));
    return () => {
      window.removeEventListener("toolkit-storage-error", failed);
      window.removeEventListener("toolkit-reset", reset);
    };
  }, []);
  if (!ready) return <div className="space-y-3 py-2"><div className="skeleton h-8 w-64" /><div className="skeleton h-4 w-full max-w-sm" /><div className="skeleton mt-6 h-64 w-full" /></div>;
  return <React.Fragment key={revision}>
    {memoryOnly && <p role="alert" className="mb-4 text-sm text-danger">Browser storage is unavailable or unreadable. Changes will be lost on refresh. Reset to replace saved data and retry.</p>}
    {children}
  </React.Fragment>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <TooltipProvider>
      <ToastProvider>
        <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
          <div className="mx-auto flex h-12 max-w-6xl items-center gap-2 px-4 sm:px-6">
            <Link href="/" aria-label="Home" className="mr-3 flex items-center gap-2 text-[13px] font-semibold tracking-tight">
              <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground"><Boxes className="size-3.5" /></span>
              <span className="hidden sm:inline">AI Operations Toolkit</span>
            </Link>
            <nav className="flex flex-1 items-center gap-0.5 overflow-x-auto">
              {TOOLS.map((t) => {
                const active = path?.startsWith(t.href);
                return (
                  <Link key={t.href} aria-label={t.label} aria-current={active ? "page" : undefined} href={t.href} className={cn("flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground", active && "bg-accent text-foreground font-medium")}>
                    <t.icon className="size-3.5" /> <span className="hidden min-[480px]:inline">{t.label}</span>
                  </Link>
                );
              })}
            </nav>
            <ResetButton />
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6"><Hydrate>{children}</Hydrate></main>
        <footer className="mx-auto max-w-6xl px-4 pb-8 text-[11px] text-muted-foreground sm:px-6">
          Portfolio project · all companies, people and figures are fictional · records are saved in this browser. {process.env.NEXT_PUBLIC_PAGES !== "1" && "Optional Claude extraction sends context to Anthropic."}
        </footer>
      </ToastProvider>
    </TooltipProvider>
  );
}
