export type ISODate = string; // YYYY-MM-DD
export type TaskStatus = "todo" | "in_progress" | "blocked" | "done";
export type Priority = "P1" | "P2" | "P3";
export type Health = "on_track" | "at_risk" | "off_track";
export type Source = "seed" | "demo_parser" | "claude" | "manual";

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  roleKey: "ceo" | "cos" | "processor" | "dm_qualifier" | "ops" | "marketing";
  hue: number;
}

export interface Project {
  id: string;
  name: string;
  shortName: string;
  description: string;
  launchDate: ISODate;
  hue: number;
}

export interface Milestone {
  id: string;
  projectId: string;
  title: string;
  ownerId: string;
  due: ISODate;
  status: TaskStatus;
  completedAt?: string;
}

export interface Task {
  id: string;
  title: string;
  projectId: string | null;
  ownerId: string | null;
  priority: Priority;
  status: TaskStatus;
  due: ISODate | null;
  dependsOn: string[];
  blocker?: string;
  source: Source;
  createdAt: string;
  completedAt?: string;
}

export interface Decision {
  id: string;
  title: string;
  context: string;
  projectId: string | null;
  needBy: ISODate | null;
  status: "pending" | "approved" | "rejected";
  source: Source;
  createdAt: string;
  resolvedAt?: string;
}

// ---------- Tool 1: extraction ----------
export interface ExtractedTask {
  tempId: string;
  title: string;
  projectId: string | null;
  ownerId: string | null;
  priority: Priority;
  due: ISODate | null;
  dependsOn: string[];
  isFollowUp: boolean;
  rationale?: string;
  include: boolean;
}
export interface ExtractedDecision {
  tempId: string;
  title: string;
  context: string;
  projectId: string | null;
  needBy: ISODate | null;
  include: boolean;
}
export interface Extraction {
  mode: "demo" | "claude";
  model?: string;
  summary: string;
  projects: string[];
  tasks: ExtractedTask[];
  decisions: ExtractedDecision[];
  warnings: string[];
}

// ---------- Tool 2: decisions ----------
export type Route = "handle" | "delegate" | "escalate" | "defer";
export type Score = 1 | 2 | 3 | 4 | 5;

export interface Policy {
  currency: string;
  cosSpendLimit: number; // CoS can approve up to this
  ceoThreshold: number; // above this always escalates
  deferMaxSpend: number; // below this may be deferred
  riskEscalation: Score; // business risk at/above this escalates
  strategicEscalation: Score; // strategic importance at/above this escalates when outside authority
}

export interface RequestInput {
  title: string;
  description: string;
  financialImpact: number;
  urgency: Score;
  businessRisk: Score;
  strategic: Score;
  withinAuthority: boolean;
}

export interface Classification {
  route: Route;
  ruleId: string;
  ruleLabel: string;
  reasons: string[];
  suggestedOwnerId: string | null;
}

export interface ClassifiedRequest extends RequestInput {
  id: string;
  createdAt: string;
  result: Classification;
  override?: { route: Route; reason: string; at: string };
}
