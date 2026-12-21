/**
 * CEO Decision & Escalation Engine.
 * Ordered, transparent rules driven by a configurable Policy. First match wins.
 * Every classification returns the rule that fired plus the evidence behind it.
 */
import type { Classification, ClassifiedRequest, Policy, RequestInput, Route, TeamMember } from "../types";

export const ROUTE_META: Record<Route, { label: string; description: string; tone: "success" | "brand" | "danger" | "default" }> = {
  handle: { label: "Handle independently", description: "Chief of Staff resolves it and reports it in the weekly update.", tone: "success" },
  delegate: { label: "Delegate", description: "Route to the domain owner for review. Delegation does not authorize spending.", tone: "brand" },
  escalate: { label: "Escalate to CEO", description: "Prepare options and a recommendation for the CEO.", tone: "danger" },
  defer: { label: "Defer", description: "Parked for the monthly review, or dropped.", tone: "default" },
};

export const fmtMoney = (n: number, p: Policy) => `${p.currency}${n.toLocaleString("en-US")}`;

export interface RuleDef {
  id: string;
  route: Route;
  label: (p: Policy) => string;
  test: (r: RequestInput, p: Policy) => boolean;
}

export const RULES: RuleDef[] = [
  { id: "R1", route: "escalate", label: (p) => `Business risk ≥ ${p.riskEscalation}/5`, test: (r, p) => r.businessRisk >= p.riskEscalation },
  { id: "R2", route: "escalate", label: (p) => `Financial impact above ${fmtMoney(p.ceoThreshold, p)} (CEO threshold)`, test: (r, p) => r.financialImpact > p.ceoThreshold },
  { id: "R3", route: "escalate", label: (p) => `Strategic importance ≥ ${p.strategicEscalation}/5 and outside delegated authority`, test: (r, p) => r.strategic >= p.strategicEscalation && !r.withinAuthority },
  { id: "R4", route: "defer", label: (p) => `Strategic ≤ 2, urgency ≤ 2, risk ≤ 2 and under ${fmtMoney(p.deferMaxSpend, p)}`, test: (r, p) => r.strategic <= 2 && r.urgency <= 2 && r.businessRisk <= 2 && r.financialImpact < p.deferMaxSpend },
  { id: "R5", route: "handle", label: (p) => `Within delegated authority and up to ${fmtMoney(p.cosSpendLimit, p)}`, test: (r, p) => r.withinAuthority && r.financialImpact <= p.cosSpendLimit },
  { id: "R6", route: "delegate", label: () => "Clear domain owner in the team, at or below the CEO threshold", test: () => true },
];

const DOMAIN: { roleKey: TeamMember["roleKey"]; re: RegExp }[] = [
  { roleKey: "dm_qualifier", re: /\bdms?\b|conversion|qualif|discovery call|\bleads?\b/i },
  { roleKey: "processor", re: /payment|checkout|contract|invoice|refund|enrol|instal|chargeback/i },
  { roleKey: "marketing", re: /landing|sales page|\bads?\b|creative|funnel|\bcopy\b|promo|social|webinar|podcast|affiliate/i },
  { roleKey: "ops", re: /onboarding|email|automation|\bsop\b|platform|integration|\btool|software|subscription|community|\blink\b/i },
];

export function suggestOwner(text: string, team: TeamMember[]): TeamMember | null {
  const hit = DOMAIN.find((d) => d.re.test(text));
  return hit ? team.find((m) => m.roleKey === hit.roleKey) ?? null : null;
}

export function classify(r: RequestInput, policy: Policy, team: TeamMember[]): Classification {
  const owner = suggestOwner(`${r.title} ${r.description}`, team);
  const cos = team.find((m) => m.roleKey === "cos")?.id ?? null;
  const ceo = team.find((m) => m.roleKey === "ceo")?.id ?? null;

  const rule = RULES.find((x) => x.test(r, policy))!;
  let route = rule.route;
  let ruleId = rule.id;
  let ruleLabel = rule.label(policy);

  // Refinements, each stated explicitly in the output.
  if (rule.id === "R5" && owner && r.urgency <= 3) {
    route = "delegate"; ruleId = "R5b";
    ruleLabel = `${ruleLabel}; routine work in ${owner.name}'s domain, so it is delegated`;
  }
  if (rule.id === "R6" && !owner) {
    route = "escalate";
    ruleId = r.withinAuthority ? "R6b" : "R6c";
    ruleLabel = r.withinAuthority
      ? "Above the Chief of Staff spending limit with no domain owner"
      : "Outside delegated authority and no team owner for this domain";
  }

  const reasons = [
    `Financial impact ${fmtMoney(r.financialImpact, policy)} vs CoS limit ${fmtMoney(policy.cosSpendLimit, policy)} and CEO threshold ${fmtMoney(policy.ceoThreshold, policy)}`,
    `Urgency ${r.urgency}/5 · business risk ${r.businessRisk}/5 · strategic importance ${r.strategic}/5`,
    `${r.withinAuthority ? "Within" : "Outside"} the Chief of Staff's delegated authority`,
  ];
  if (route === "delegate" && owner) reasons.push(`Suggested owner: ${owner.name} (${owner.role}), matched on request wording`);

  const suggestedOwnerId = route === "delegate" ? owner?.id ?? cos : route === "escalate" ? ceo : route === "handle" ? cos : null;
  return { route, ruleId, ruleLabel, reasons, suggestedOwnerId };
}

/** Validates a policy; returns a list of problems (empty = valid). */
export function validatePolicy(p: Policy): string[] {
  const errs: string[] = [];
  if (!(p.deferMaxSpend >= 0)) errs.push("Defer limit must be 0 or more.");
  if (!(p.cosSpendLimit > 0)) errs.push("Chief of Staff limit must be above 0.");
  if (!(p.ceoThreshold >= p.cosSpendLimit)) errs.push("CEO threshold must be at least the Chief of Staff limit.");
  if (!(p.deferMaxSpend <= p.cosSpendLimit)) errs.push("Defer limit cannot exceed the Chief of Staff limit.");
  return errs;
}

export function effectiveOwner(request: ClassifiedRequest, team: TeamMember[]) {
  if (!request.override) return team.find(m => m.id === request.result.suggestedOwnerId);
  switch (request.override.route) {
    case "handle": return team.find(m => m.roleKey === "cos");
    case "escalate": return team.find(m => m.roleKey === "ceo");
    case "defer": return null;
    case "delegate": return suggestOwner(request.title + " " + request.description, team);
  }
}
