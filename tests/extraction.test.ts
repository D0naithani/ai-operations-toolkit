import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/extract/route";
import { GET } from "@/app/api/status/route";

vi.mock("server-only", () => ({}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const post = (text = "Check in with the team tomorrow") => POST(new Request("http://localhost/api/extract", {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ today: "2026-12-21", text, team: [], projects: [], openTasks: [] }),
}));
const task = { ref: "a", title: "Check in", priority: "P2", due: null, projectId: null, ownerId: "unknown" };
function mockPlan(tasks: unknown[]) {
  vi.stubEnv("ANTHROPIC_API_KEY", "fake-test-key");
  vi.stubEnv("ANTHROPIC_MODEL", "test-model");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({
    content: [{ type: "tool_use", name: "record_action_plan", input: { summary: "", tasks, decisions: [] } }],
  })));
}

it("keeps credentials private and strips unknown owners", async () => {
  mockPlan([task]);
  expect(await GET().text()).not.toContain("fake-test-key");
  const result = await post();
  expect(result.status).toBe(200);
  expect((await result.json()).tasks[0].ownerId).toBeNull();
});

it("rejects malformed inputs before calling the provider", async () => {
  mockPlan([]);
  expect((await post("short")).status).toBe(400);
  expect((await post("x".repeat(140000))).status).toBe(413);
  expect(fetch).not.toHaveBeenCalled();
});

it("rejects impossible dates, repeated IDs, cycles and missing dependencies", async () => {
  for (const tasks of [
    [{ ...task, due: "2027-02-29" }], [task, task],
    [{ ...task, dependsOn: ["b"] }, { ...task, ref: "b", dependsOn: ["a"] }],
    [{ ...task, dependsOn: ["missing"] }],
  ]) {
    mockPlan(tasks);
    expect((await post()).status).toBe(502);
  }
});

it("does not forward error bodies", async () => {
  mockPlan([]);
  vi.stubGlobal("fetch", async () => new Response("private notes", { status: 500 }));
  const response = await post();
  expect(response.status).toBe(502);
  expect(await response.text()).not.toContain("private notes");
});
