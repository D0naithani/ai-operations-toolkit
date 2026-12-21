"use client";
import { useEffect, useState } from "react";

export function useClaudeStatus() {
  const [status, setStatus] = useState<{ claudeConfigured: boolean; model: string | null } | null>(null);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_PAGES === "1") {
      setStatus({ claudeConfigured: false, model: null });
      return;
    }
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => setStatus({ claudeConfigured: false, model: null }));
  }, []);
  return status;
}
