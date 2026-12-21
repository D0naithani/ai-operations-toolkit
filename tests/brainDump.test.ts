import { describe, it, expect } from "vitest";
import { parseBrainDump, splitClauses, extractDeadline, similarity } from "@/lib/engines/brainDumpDemo";
import { buildSeed, DEMO_BRAIN_DUMPS } from "@/lib/seed";

const REF = "2026-12-21"; // a Monday
const seed = buildSeed(REF);
const ctx = { team: seed.team, projects: seed.projects, tasks: seed.tasks, decisions: seed.decisions, ref: REF };
const EXAMPLE = DEMO_BRAIN_DUMPS[0].text;

describe("splitClauses", () => {
  it("splits a run-on sentence into separate actions", () => {
    expect(splitClauses(EXAMPLE)).toHaveLength(4);
  });
  it("keeps a clause together when 'and' joins two nouns", () => {
    expect(splitClauses("Ask Sarah and Jordan about the launch emails.")).toEqual(["Ask Sarah and Jordan about the launch emails"]);
  });
  it("ignores text with no actions", () => {
    expect(splitClauses("Great week overall. The team is happy.")).toEqual([]);
  });
});

describe("extractDeadline", () => {
  it.each([
    ["ready before Friday", "2026-12-24"],
    ["by Friday", "2026-12-25"],
    ["tomorrow", "2026-12-22"],
    ["by end of week", "2026-12-25"],
    ["next week", "2027-01-01"],
    ["in 10 days", "2026-12-31"],
    ["by 15 Jan", "2027-01-15"],
  ])("%s → %s", (text, due) => {
    expect(extractDeadline(text, REF)?.due).toBe(due);
  });
  it("returns null when no deadline is stated", () => {
    expect(extractDeadline("review the scripts", REF)).toBeNull();
  });
});

describe("parseBrainDump", () => {
  const x = parseBrainDump(EXAMPLE, ctx);

  it("routes DM work to the DM qualifier on the Academy project at P1", () => {
    const dm = x.tasks.find((t) => /DM conversions/.test(t.title) && !t.isFollowUp)!;
    expect(dm).toMatchObject({ ownerId: "m_maya", projectId: "p_academy", priority: "P1" });
  });

  it("makes 'ask Sarah' a Chief of Staff follow-up due the next day", () => {
    const fu = x.tasks.find((t) => /Sarah/.test(t.title))!;
    expect(fu).toMatchObject({ isFollowUp: true, ownerId: "m_cos", projectId: "p_community", due: "2026-12-22" });
  });

  it("adds a findings follow-up that depends on the investigation", () => {
    const inv = x.tasks.find((t) => /^Investigate/.test(t.title))!;
    const fu = x.tasks.find((t) => t.dependsOn.includes(inv.tempId))!;
    expect(fu.title).toMatch(/^Share findings with CEO/);
  });

  it("flags pricing as a CEO decision but unticks it when one is already pending", () => {
    expect(x.decisions).toHaveLength(1);
    expect(x.decisions[0].include).toBe(false);
    expect(x.warnings.join(" ")).toMatch(/already on the CEO list/);
  });

  it("strips deadline phrases from titles", () => {
    expect(x.tasks.some((t) => /before Friday/i.test(t.title))).toBe(false);
  });

  it("links later-stage work to earlier-stage work in the same project", () => {
    const y = parseBrainDump("Finalise the evergreen offer outline by Friday, then set up the evergreen checkout.", ctx);
    const checkout = y.tasks.find((t) => /checkout/i.test(t.title))!;
    const outline = y.tasks.find((t) => /outline/i.test(t.title))!;
    expect(checkout.dependsOn).toContain(outline.tempId);
  });

  it("turns a pure decision into an approval item, not a task", () => {
    const y = parseBrainDump("Decide whether we run a founding-member discount for alumni.", ctx);
    expect(y.tasks).toHaveLength(0);
    expect(y.decisions[0]).toMatchObject({ title: "Decide whether to run a founding-member discount for alumni", include: true });
  });

  it("does not mistake 'once pricing is approved' for a new decision", () => {
    const y = parseBrainDump("Set up the evergreen checkout once pricing is approved.", ctx);
    expect(y.decisions).toHaveLength(0);
    expect(y.tasks[0]).toMatchObject({ ownerId: "m_leo", projectId: "p_evergreen" });
  });

  it("assigns a named team member directly", () => {
    const y = parseBrainDump("Leo needs to chase the failed payments tomorrow.", ctx);
    expect(y.tasks).toHaveLength(1);
    expect(y.tasks[0]).toMatchObject({ ownerId: "m_leo", due: "2026-12-22", priority: "P1" });
    expect(y.tasks[0].title).toBe("Chase failed payments");
  });

  it("is deterministic", () => {
    expect(JSON.stringify(parseBrainDump(EXAMPLE, ctx))).toBe(JSON.stringify(x));
  });

  it("handles every bundled demo input without throwing and finds actions", () => {
    for (const d of DEMO_BRAIN_DUMPS) expect(parseBrainDump(d.text, ctx).tasks.length).toBeGreaterThan(0);
  });
});

describe("similarity", () => {
  it("scores overlapping titles high and unrelated low", () => {
    expect(similarity("Approve evergreen offer pricing", "Approve evergreen price point")).toBeGreaterThanOrEqual(0.5);
    expect(similarity("Record welcome video", "Chase failed payments")).toBe(0);
  });
});

it("handles explicit years, calendar boundaries and invalid dates", () => {
  expect(extractDeadline("by February 31", REF)).toBeNull();
  expect(extractDeadline("by 2027-02-29", REF)).toBeNull();
  expect(extractDeadline("by 2028-02-29", REF)?.due).toBe("2028-02-29");
  expect(extractDeadline("before tomorrow", REF)?.due).toBe(REF);
  const [task] = parseBrainDump("Send invoice by January 6, 2028", ctx).tasks;
  expect(task).toMatchObject({ title: "Send invoice", due: "2028-01-06" });
});

it("distinguishes recipients from owners and keeps the subject of joined verbs", () => {
  expect(parseBrainDump("Send the draft to Sarah tomorrow", ctx).tasks[0].ownerId).not.toBe("m_sarah");
  expect(parseBrainDump("Sarah will send invoices and update the dashboard by Friday", ctx)
    .tasks.map(t => t.ownerId)).toEqual(["m_sarah", "m_sarah"]);
});

it("keeps a decision's stated deadline and leaves missing dates open", () => {
  expect(parseBrainDump("Decide whether to run a discount by Friday", ctx).decisions[0].needBy).toBe("2026-12-25");
  expect(parseBrainDump("Decide whether to run a discount", ctx).decisions[0].needBy).toBeNull();
});
