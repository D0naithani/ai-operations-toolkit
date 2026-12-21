import { describe, it, expect } from "vitest";
import { classify, validatePolicy } from "@/lib/engines/decisionEngine";
import { DEFAULT_POLICY, DEMO_REQUESTS, TEAM } from "@/lib/seed";
import { requestInputSchema } from "@/lib/schemas";
import type { RequestInput } from "@/lib/types";

const base: RequestInput = { title: "Something", description: "", financialImpact: 0, urgency: 3, businessRisk: 2, strategic: 2, withinAuthority: true };
const run = (o: Partial<RequestInput>, p = DEFAULT_POLICY) => classify({ ...base, ...o }, p, TEAM);

describe("classify", () => {
  it("R1: high business risk always escalates, even when cheap and in remit", () => {
    expect(run({ businessRisk: 4 })).toMatchObject({ route: "escalate", ruleId: "R1", suggestedOwnerId: "m_ceo" });
  });
  it("R2: spend above the CEO threshold escalates", () => {
    expect(run({ financialImpact: 5001 })).toMatchObject({ route: "escalate", ruleId: "R2" });
  });
  it("R3: strategic and outside authority escalates", () => {
    expect(run({ strategic: 4, withinAuthority: false, financialImpact: 100 })).toMatchObject({ route: "escalate", ruleId: "R3" });
  });
  it("R4: low-value, low-urgency, low-risk work is deferred", () => {
    expect(run({ strategic: 1, urgency: 1, businessRisk: 1, financialImpact: 0 })).toMatchObject({ route: "defer", ruleId: "R4" });
  });
  it("R5: in remit and under the CoS limit with no domain owner is handled", () => {
    expect(run({ title: "Book the quarterly offsite venue", financialImpact: 800 })).toMatchObject({ route: "handle", ruleId: "R5" });
  });
  it("R5b: routine in-remit work with a clear domain owner is delegated to them", () => {
    expect(run({ title: "Renew community platform subscription", financialImpact: 1200 })).toMatchObject({ route: "delegate", ruleId: "R5b", suggestedOwnerId: "m_sarah" });
  });
  it("R6: mid-size spend outside remit goes to the domain owner", () => {
    expect(run({ title: "Set up new payment plan option", financialImpact: 3000, withinAuthority: false })).toMatchObject({ route: "delegate", ruleId: "R6", suggestedOwnerId: "m_leo" });
  });
  it("R6c: outside remit with no owner escalates rather than guessing", () => {
    expect(run({ title: "Sign new office lease", financialImpact: 3000, withinAuthority: false })).toMatchObject({ route: "escalate", ruleId: "R6c" });
  });
  it("explains every result", () => {
    const r = run({ financialImpact: 300 });
    expect(r.reasons.length).toBeGreaterThanOrEqual(3);
    expect(r.ruleLabel.length).toBeGreaterThan(5);
  });
  it("is driven by the configurable policy", () => {
    const strict = { ...DEFAULT_POLICY, ceoThreshold: 1000, cosSpendLimit: 500 };
    expect(run({ financialImpact: 1500 }).route).not.toBe("escalate");
    expect(run({ financialImpact: 1500 }, strict)).toMatchObject({ route: "escalate", ruleId: "R2" });
    expect(run({ businessRisk: 3 }, { ...DEFAULT_POLICY, riskEscalation: 3 })).toMatchObject({ ruleId: "R1" });
  });
  it("routes the bundled demo requests as documented in the README", () => {
    const routes = DEMO_REQUESTS.map((d) => classify({ ...d }, DEFAULT_POLICY, TEAM).route);
    expect(routes).toEqual(["escalate", "delegate", "handle", "defer", "escalate"]);
  });
});

describe("validatePolicy", () => {
  it("accepts the default policy", () => expect(validatePolicy(DEFAULT_POLICY)).toEqual([]));
  it("rejects a CEO threshold below the CoS limit", () => {
    expect(validatePolicy({ ...DEFAULT_POLICY, ceoThreshold: 100 })).toContain("CEO threshold must be at least the Chief of Staff limit.");
  });
  it("rejects a defer limit above the CoS limit", () => {
    expect(validatePolicy({ ...DEFAULT_POLICY, deferMaxSpend: 9000 }).length).toBeGreaterThan(0);
  });
});

describe("request input validation", () => {
  it("rejects short titles, negative amounts and out-of-range scores", () => {
    expect(requestInputSchema.safeParse({ ...base, title: "x" }).success).toBe(false);
    expect(requestInputSchema.safeParse({ ...base, financialImpact: -1 }).success).toBe(false);
    expect(requestInputSchema.safeParse({ ...base, urgency: 6 }).success).toBe(false);
    expect(requestInputSchema.safeParse(base).success).toBe(true);
  });
});

it("respects the spending cap even when the form says within authority", () => {
  expect(run({ financialImpact: 2000 }).route).toBe("handle");
  for (const financialImpact of [2000.01, 3000, 5000]) {
    expect(run({ financialImpact, title: "Leadership workshop" }))
      .toMatchObject({ ruleId: "R6b", route: "escalate", suggestedOwnerId: "m_ceo" });
  }
});
