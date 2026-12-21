/**
 * Fictional demonstration data for "Northline", a fictional team. All people, plans and numbers are made up.
 * Dates are generated relative to today so the demo always shows a realistic
 * mix of overdue, due-this-week and upcoming work.
 */
import { addDays, today } from "./dates";
import type { Decision, Milestone, Policy, Project, Task, TeamMember } from "./types";

export const COMPANY = "Northline";

export const TEAM: TeamMember[] = [
  { id: "m_ceo", name: "Founder (CEO)", role: "Founder & CEO", roleKey: "ceo", hue: 252 },
  { id: "m_cos", name: "Chief of Staff", role: "Chief of Staff", roleKey: "cos", hue: 220 },
  { id: "m_sarah", name: "Sarah Mitchell", role: "Operations Lead", roleKey: "ops", hue: 160 },
  { id: "m_jordan", name: "Jordan Ellis", role: "Marketing Lead", roleKey: "marketing", hue: 28 },
  { id: "m_maya", name: "Maya Okafor", role: "Sales Lead", roleKey: "dm_qualifier", hue: 330 },
  { id: "m_leo", name: "Leo Navarro", role: "Finance Lead", roleKey: "processor", hue: 190 },
];

export const DEFAULT_POLICY: Policy = {
  currency: "$",
  cosSpendLimit: 2000,
  ceoThreshold: 5000,
  deferMaxSpend: 500,
  riskEscalation: 4,
  strategicEscalation: 4,
};

export function buildSeed(ref = today()) {
  const d = (n: number) => addDays(ref, n);
  const created = new Date(Date.now() - 9 * 86_400_000).toISOString();
  const ago = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

  const projects: Project[] = [
    { id: "p_academy", name: "Sales Pipeline", shortName: "Sales", hue: 330, launchDate: d(35),
      description: "Improve lead conversion and sales handoffs." },
    { id: "p_evergreen", name: "Product Launch", shortName: "Product", hue: 160, launchDate: d(60),
      description: "Coordinate pricing, billing and launch communications." },
    { id: "p_community", name: "Client Portal", shortName: "Portal", hue: 28, launchDate: d(48),
      description: "Give clients a single place to access account information." },
  ];

  const milestones: Milestone[] = [
    { id: "ms_a1", projectId: "p_academy", title: "Campaign landing page updated", ownerId: "m_jordan", due: d(-6), status: "done", completedAt: ago(6) },
    { id: "ms_a2", projectId: "p_academy", title: "Lead qualification checklist updated", ownerId: "m_maya", due: d(-1), status: "in_progress" },
    { id: "ms_a3", projectId: "p_academy", title: "New contracts ready for signature", ownerId: "m_leo", due: d(14), status: "todo" },
    { id: "ms_a4", projectId: "p_academy", title: "Quarterly pipeline review", ownerId: "m_ceo", due: d(35), status: "todo" },
    { id: "ms_e1", projectId: "p_evergreen", title: "Offer & pricing approved", ownerId: "m_ceo", due: d(3), status: "in_progress" },
    { id: "ms_e2", projectId: "p_evergreen", title: "Supplier agreement signed", ownerId: "m_ceo", due: d(-2), status: "blocked" },
    { id: "ms_e3", projectId: "p_evergreen", title: "Billing system ready", ownerId: "m_leo", due: d(21), status: "todo" },
    { id: "ms_e4", projectId: "p_evergreen", title: "Product released", ownerId: "m_jordan", due: d(60), status: "todo" },
    { id: "ms_c1", projectId: "p_community", title: "Platform selected & configured", ownerId: "m_sarah", due: d(-9), status: "done", completedAt: ago(9) },
    { id: "ms_c2", projectId: "p_community", title: "Onboarding email sequence live", ownerId: "m_sarah", due: d(-1), status: "in_progress" },
    { id: "ms_c3", projectId: "p_community", title: "Pilot with five clients", ownerId: "m_cos", due: d(25), status: "todo" },
    { id: "ms_c4", projectId: "p_community", title: "Portal available to all clients", ownerId: "m_ceo", due: d(48), status: "todo" },
  ];

  const t = (o: Omit<Task, "createdAt" | "source" | "dependsOn"> & { dependsOn?: string[] }): Task => ({ source: "seed", createdAt: created, dependsOn: [], ...o });
  const tasks: Task[] = [
    t({ id: "t_01", title: "Review sales call scripts", projectId: "p_academy", ownerId: "m_maya", priority: "P1", status: "in_progress", due: d(-1) }),
    t({ id: "t_02", title: "Follow up on four unpaid invoices", projectId: "p_academy", ownerId: "m_leo", priority: "P1", status: "in_progress", due: d(-2) }),
    t({ id: "t_03", title: "Prepare contracts for new clients", projectId: "p_academy", ownerId: "m_leo", priority: "P2", status: "done", due: d(-3), completedAt: ago(3) }),
    t({ id: "t_04", title: "Weekly lead conversion report", projectId: "p_academy", ownerId: "m_maya", priority: "P3", status: "done", due: d(-4), completedAt: ago(4) }),
    t({ id: "t_05", title: "Request testimonials from clients", projectId: "p_academy", ownerId: "m_jordan", priority: "P2", status: "todo", due: d(5) }),
    t({ id: "t_06", title: "Model three product price points", projectId: "p_evergreen", ownerId: "m_cos", priority: "P1", status: "done", due: d(-1), completedAt: ago(1) }),
    t({ id: "t_07", title: "Agree payment terms with supplier", projectId: "p_evergreen", ownerId: "m_ceo", priority: "P1", status: "blocked", due: d(-2), blocker: "Supplier requested a 50% deposit. Finance needs approval." }),
    t({ id: "t_08", title: "Configure checkout and test billing", projectId: "p_evergreen", ownerId: "m_leo", priority: "P2", status: "todo", due: d(18), dependsOn: ["t_06"] }),
    t({ id: "t_09", title: "Outline product sales page", projectId: "p_evergreen", ownerId: "m_jordan", priority: "P2", status: "todo", due: d(9) }),
    t({ id: "t_10", title: "Write client portal onboarding emails 1–3", projectId: "p_community", ownerId: "m_sarah", priority: "P1", status: "in_progress", due: d(-1) }),
    t({ id: "t_11", title: "Draft portal access guidelines", projectId: "p_community", ownerId: "m_sarah", priority: "P2", status: "done", due: d(-5), completedAt: ago(5) }),
    t({ id: "t_12", title: "Connect portal login to client records", projectId: "p_community", ownerId: "m_sarah", priority: "P2", status: "blocked", due: d(-3), blocker: "Waiting on admin access from platform vendor" }),
    t({ id: "t_13", title: "Select five clients for the pilot", projectId: "p_community", ownerId: "m_cos", priority: "P2", status: "todo", due: d(8) }),
  ];

  const decisions: Decision[] = [
    { id: "dc_1", title: "Approve product pricing", context: "Three options modelled. Checkout set-up waits on this.", projectId: "p_evergreen", needBy: d(3), status: "pending", source: "seed", createdAt: created },
    { id: "dc_2", title: "Decide whether to accept the supplier deposit", context: "The supplier requires a 50% deposit before work starts.", projectId: "p_evergreen", needBy: d(1), status: "pending", source: "seed", createdAt: created },
  ];

  return { projects, milestones, tasks, decisions, team: TEAM };
}

export const DEMO_BRAIN_DUMPS = [
  {
    label: "Monday stand-up notes",
    text: "We need to finalise the sales campaign landing page, check why lead conversions are falling, ask Sarah about the client portal onboarding emails, and make sure the product pricing is ready before Friday.",
  },
  {
    label: "Founder voice-note transcript",
    text: "Okay a few things. Leo needs to chase the failed payments tomorrow. Can you look into why the client portal login integration is still stuck? Also decide whether we run a renewal discount for existing clients. Jordan should draft the product sales page by next week, then set up the product checkout once pricing is approved. Record a short welcome video for the client portal at some point.",
  },
  {
    label: "Post-launch debrief",
    text: "Review the sales pipeline figures by Thursday. Ask Maya for the latest lead conversion report. We should decide on the ad budget for the next campaign. Update the onboarding SOP when you can.",
  },
];

export const DEMO_REQUESTS = [
  { title: "Client refund after a missed deadline", description: "A client wants a full $3,000 refund after a missed delivery date and has raised a contractual dispute.", financialImpact: 3000, urgency: 4, businessRisk: 4, strategic: 2, withinAuthority: false },
  { title: "Renew project management software", description: "Annual software renewal on the same terms as last year.", financialImpact: 1200, urgency: 3, businessRisk: 2, strategic: 2, withinAuthority: true },
  { title: "Fix broken link in onboarding email", description: "Day-2 onboarding email links to an old login page.", financialImpact: 0, urgency: 4, businessRisk: 2, strategic: 1, withinAuthority: true },
  { title: "Podcast guest invitation (small audience)", description: "Invitation to appear on a new podcast with an unrelated audience.", financialImpact: 0, urgency: 1, businessRisk: 1, strategic: 1, withinAuthority: true },
  { title: "Increase ad spend for next campaign", description: "Marketing proposes raising monthly ad budget to $8,000.", financialImpact: 8000, urgency: 3, businessRisk: 3, strategic: 4, withinAuthority: false },
] as const;
