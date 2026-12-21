import "server-only";

/** Server-only Claude client. The API key never leaves the server. */
export const claudeConfig = () => ({
  apiKey: process.env.ANTHROPIC_MODEL?.trim() ? process.env.ANTHROPIC_API_KEY?.trim() || null : null,
  model: process.env.ANTHROPIC_MODEL?.trim() || "",
});

export class ClaudeError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

export async function callClaudeTool<T = unknown>(opts: {
  system: string;
  user: string;
  tool: { name: string; description: string; input_schema: Record<string, unknown> };
  maxTokens?: number;
}): Promise<{ input: T; model: string }> {
  const { apiKey, model } = claudeConfig();
  if (!apiKey) throw new ClaudeError("Claude key or model not configured", 503);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: controller.signal,
      headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        max_tokens: opts.maxTokens ?? 6000,
        system: opts.system,
        tools: [opts.tool],
        tool_choice: { type: "tool", name: opts.tool.name },
        messages: [{ role: "user", content: opts.user }],
      }),
    });
    if (!res.ok) {
      // Do not forward the upstream body: it can echo request details.
      throw new ClaudeError(res.status === 401 ? "Claude rejected the API key" : `Claude API error (${res.status})`, res.status === 401 ? 401 : 502);
    }
    const data = await res.json();
    const block = data?.content?.find((b: { type: string }) => b.type === "tool_use");
    if (data?.stop_reason === "max_tokens" || block?.name !== opts.tool.name || !block?.input) throw new ClaudeError("Claude returned no structured output");
    return { input: block.input as T, model: data.model ?? model };
  } catch (e) {
    if (e instanceof ClaudeError) throw e;
    throw new ClaudeError((e as Error).name === "AbortError" ? "Claude request timed out" : "Could not reach Claude");
  } finally {
    clearTimeout(timeout);
  }
}

// Single-user portfolio. Bound memory and total paid calls per process.
let hits: number[] = [];
export function rateLimited(limit = 10, windowMs = 60_000): boolean {
  const now = Date.now();
  hits = hits.filter(t => now - t < windowMs);
  if (hits.length >= limit) return true;
  hits.push(now);
  return false;
}
