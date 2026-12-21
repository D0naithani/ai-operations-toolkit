import { NextResponse } from "next/server";
import { claudeConfig } from "@/lib/server/claude";

export const dynamic = "force-dynamic";

/** Reports whether live AI is available. Never returns the key itself. */
export function GET() {
  const { apiKey, model } = claudeConfig();
  return NextResponse.json({ claudeConfigured: Boolean(apiKey), model: apiKey ? model : null });
}
