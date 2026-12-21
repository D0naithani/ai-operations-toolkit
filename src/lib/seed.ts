/**
 * Fictional demonstration data for "Lumen Mentorship Co.", an invented online
 * education company. All people, plans and numbers are made up.
 * Dates are generated relative to today so the demo always shows a realistic
 * mix of overdue, due-this-week and upcoming work.
 */
import { addDays, today } from "./dates";
import type { Decision, Milestone, Policy, Project, Task, TeamMember } from "./types";

export const COMPANY = "Lumen Mentorship Co.";

export const TEAM: TeamMember[] = [
  { id: "m_ceo", name: "Founder (CEO)", role: "Founder & CEO", roleKey: "ceo", hue: 252 },
  { id: "m_cos", name: "Chief of Staff", role: "Chief of Staff", roleKey: "cos", hue: 220 },
  { id: "m_sarah", name: "Sarah Mitchell", role: "Operations Contractor", roleKey: "ops", hue: 160 },
  { id: "m_jordan", name: "Jordan Ellis", role: "Marketing Contractor", roleKey: "marketing", hue: 28 },
  { id: "m_maya", name: "Maya Okafor", role: "DM Qualifier", roleKey: "dm_qualifier", hue: 330 },
  { id: "m_leo", name: "Leo Navarro", role: "Sales Processor", roleKey: "processor", hue: 190 },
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
    { id: "p_academy", name: "90-Day Mentorship Academy", shortName: "Academy", hue: 330, launchDate: d(35),
      description: "Flagship cohort programme. Next intake opens for enrolment." },
    { id: "p_evergreen", name: "Evergreen Course", shortName: "Evergreen", hue: 160, launchDate: d(60),
      description: "Self-paced version of the core curriculum with an automated funnel." },
    { id: "p_community", name: "Online Community", shortName: "Community", hue: 28, launchDate: d(48),
      description: "Paid membership community for alumni and course buyers." },
  ];

  const milestones: Milestone[] = [
    { id: "ms_a1", projectId: "p_academy", title: "Sales page refreshed for new intake", ownerId: "m_jordan", due: d(-6), status: "done", completedAt: ago(6) },
    { id: "ms_a2", projectId: "p_academy", title: "DM qualification script updated", ownerId: "m_maya", due: d(-1), status: "in_progress" },
    { id: "ms_a3", projectId: "p_academy", title: "Enrolment window opens", ownerId: "m_leo", due: d(14), status: "todo" },
    { id: "ms_a4", projectId: "p_academy", title: "Cohort kick-off call", ownerId: "m_ceo", due: d(35), status: "todo" },
    { id: "ms_e1", projectId: "p_evergreen", title: "Offer & pricing approved", ownerId: "m_ceo", due: d(3), status: "in_progress" },
    { id: "ms_e2", projectId: "p_evergreen", title: "Course modules recorded", ownerId: "m_ceo", due: d(-2), status: "blocked" },
    { id: "ms_e3", projectId: "p_evergreen", title: "Checkout & payment plans live", ownerId: "m_leo", due: d(21), status: "todo" },
    { id: "ms_e4", projectId: "p_evergreen", title: "Automated funnel launched", ownerId: "m_jordan", due: d(60), status: "todo" },
    { id: "ms_c1", projectId: "p_community", title: "Platform selected & configured", ownerId: "m_sarah", due: d(-9), status: "done", completedAt: ago(9) },
    { id: "ms_c2", projectId: "p_community", title: "Onboarding email sequence live", ownerId: "m_sarah", due: d(-1), status: "in_progress" },
    { id: "ms_c3", projectId: "p_community", title: "Founding-member beta with alumni", ownerId: "m_cos", due: d(25), status: "todo" },
    { id: "ms_c4", projectId: "p_community", title: "Public community launch", ownerId: "m_ceo", due: d(48), status: "todo" },
  ];

  const t = (o: Omit<Task, "createdAt" | "source" | "dependsOn"> & { dependsOn?: string[] }): Task => ({ source: "seed", createdAt: created, dependsOn: [], ...o });
  const tasks: Task[] = [
    t({ id: "t_01", title: "Audit DM conversation scripts", projectId: "p_academy", ownerId: "m_maya", priority: "P1", status: "in_progress", due: d(-1) }),
    t({ id: "t_02", title: "Chase 4 failed instalment payments", projectId: "p_academy", ownerId: "m_leo", priority: "P1", status: "in_progress", due: d(-2) }),
    t({ id: "t_03", title: "Prepare contracts for new enrolments", projectId: "p_academy", ownerId: "m_leo", priority: "P2", status: "done", due: d(-3), completedAt: ago(3) }),
    t({ id: "t_04", title: "Weekly DM-to-call conversion report", projectId: "p_academy", ownerId: "m_maya", priority: "P3", status: "done", due: d(-4), completedAt: ago(4) }),
    t({ id: "t_05", title: "Write testimonial request email to alumni", projectId: "p_academy", ownerId: "m_jordan", priority: "P2", status: "todo", due: d(5) }),
    t({ id: "t_06", title: "Model three evergreen price points", projectId: "p_evergreen", ownerId: "m_cos", priority: "P1", status: "done", due: d(-1), completedAt: ago(1) }),
    t({ id: "t_07", title: "Record modules 4–6", projectId: "p_evergreen", ownerId: "m_ceo", priority: "P1", status: "blocked", due: d(-2), blocker: "Studio slot cancelled; needs a new recording day" }),
    t({ id: "t_08", title: "Configure checkout and 3-pay plan", projectId: "p_evergreen", ownerId: "m_leo", priority: "P2", status: "todo", due: d(18), dependsOn: ["t_06"] }),
    t({ id: "t_09", title: "Outline evergreen sales page", projectId: "p_evergreen", ownerId: "m_jordan", priority: "P2", status: "todo", due: d(9) }),
    t({ id: "t_10", title: "Write community onboarding emails 1–3", projectId: "p_community", ownerId: "m_sarah", priority: "P1", status: "in_progress", due: d(-1) }),
    t({ id: "t_11", title: "Draft community guidelines", projectId: "p_community", ownerId: "m_sarah", priority: "P2", status: "done", due: d(-5), completedAt: ago(5) }),
    t({ id: "t_12", title: "Connect community login to student records", projectId: "p_community", ownerId: "m_sarah", priority: "P2", status: "blocked", due: d(-3), blocker: "Waiting on admin access from platform vendor" }),
    t({ id: "t_13", title: "Build alumni invite list for beta", projectId: "p_community", ownerId: "m_cos", priority: "P2", status: "todo", due: d(8) }),
  ];

  const decisions: Decision[] = [
    { id: "dc_1", title: "Approve evergreen price point", context: "Three options modelled. Checkout set-up waits on this.", projectId: "p_evergreen", needBy: d(3), status: "pending", source: "seed", createdAt: created },
    { id: "dc_2", title: "Pick a new recording date for modules 4–6", context: "Original studio slot was cancelled.", projectId: "p_evergreen", needBy: d(1), status: "pending", source: "seed", createdAt: created },
  ];

  return { projects, milestones, tasks, decisions, team: TEAM };
}

export const DEMO_BRAIN_DUMPS = [
  {
    label: "Monday stand-up notes",
    text: "We need to finalise the academy sales page testimonials, check why DM conversions are falling, ask Sarah about the community onboarding emails, and make sure the evergreen offer pricing is ready before Friday.",
  },
  {
    label: "Founder voice-note transcript",
    text: "Okay a few things. Leo needs to chase the failed payments tomorrow. Can you look into why the community login integration is still stuck? Also decide whether we run a founding-member discount for alumni. Jordan should draft the evergreen sales page by next week, then set up the evergreen checkout once pricing is approved. Record a short welcome video for the community at some point.",
  },
  {
    label: "Post-launch debrief",
    text: "Review the academy enrolment numbers by Thursday. Ask Maya for the latest DM-to-call conversion report. We should decide on the ad budget for the next intake. Update the onboarding SOP when you can.",
  },
];

export const DEMO_REQUESTS = [
  { title: "Refund request from a current academy student", description: "Student asking for a full refund in week 3, citing personal circumstances. Payment was $3,000.", financialImpact: 3000, urgency: 4, businessRisk: 4, strategic: 2, withinAuthority: false },
  { title: "Renew community platform subscription", description: "Annual renewal for the community platform software, same plan as last year.", financialImpact: 1200, urgency: 3, businessRisk: 2, strategic: 2, withinAuthority: true },
  { title: "Fix broken link in onboarding email", description: "Day-2 onboarding email links to an old login page.", financialImpact: 0, urgency: 4, businessRisk: 2, strategic: 1, withinAuthority: true },
  { title: "Podcast guest invitation (small audience)", description: "Invitation to appear on a new podcast with an unrelated audience.", financialImpact: 0, urgency: 1, businessRisk: 1, strategic: 1, withinAuthority: true },
  { title: "Increase ad spend for next intake", description: "Marketing proposes raising monthly ad budget to $8,000.", financialImpact: 8000, urgency: 3, businessRisk: 3, strategic: 4, withinAuthority: false },
] as const;
