/**
 * Deterministic brain-dump parser used in Demo mode.
 *
 * This is NOT a language model. It is a transparent, rule-based extractor that
 * produces the same output for the same input, so the product can be
 * demonstrated without an API key. Every inference it makes carries a short
 * rationale so the reviewer can see why it decided what it decided.
 */
import { addDays, nextWeekday, today } from "../dates";
import type { Decision, ExtractedDecision, ExtractedTask, Extraction, ISODate, Priority, Project, Task, TeamMember } from "../types";

export interface ParseContext {
  team: TeamMember[];
  projects: Project[];
  tasks: Task[];
  decisions: Decision[];
  ref?: ISODate;
}

const MULTI_VERBS = ["make sure", "follow up", "look into", "find out", "figure out", "set up", "sort out", "check in", "sign off", "line up", "think about", "loop in", "circle back"];
const VERBS = new Set([
  "finalise", "finalize", "check", "ask", "ensure", "review", "send", "write", "draft", "record", "update", "fix", "launch",
  "chase", "book", "schedule", "plan", "prepare", "create", "build", "decide", "confirm", "get", "audit", "test", "approve",
  "hire", "email", "call", "post", "ship", "publish", "remind", "ping", "move", "push", "cancel", "brief", "organise", "organize",
  "map", "outline", "design", "edit", "film", "investigate", "analyse", "analyze", "tell", "let", "start", "finish", "clean", "tidy",
  "compare", "research", "price", "invite", "onboard", "message", "dm", "rewrite", "redo", "refresh", "pull", "share", "set", "sort", "need",
]);
const FILLERS = /^(?:(?:and|also|then|plus|so|oh|okay|ok|right|please|honestly|basically|um|uh)\b[\s,]*)*(?:(?:we|i|you|someone)\s+(?:really\s+)?(?:need|needs|have|has|must|should|gotta|got)\s+(?:to\s+)?|can\s+(?:you|we|someone)\s+|could\s+(?:you|we)\s+|let'?s\s+|need\s+to\s+|don'?t\s+forget\s+to\s+|remember\s+to\s+)?/i;

const PROJECT_KEYWORDS: Record<string, RegExp> = {
  p_evergreen: /\bevergreen\b|\bself[- ]paced\b|\bcourse\b/i,
  p_community: /\bcommunity\b|\bmembership\b/i,
  p_academy: /\bacademy\b|\bmentorship\b|\bcohort\b|\b90[- ]day\b|\bintake\b|\bdms?\b|\benrol(?:ment|ments)?\b|\bstudents?\b/i,
};

const ROLE_KEYWORDS: { roleKey: TeamMember["roleKey"]; re: RegExp; why: string }[] = [
  { roleKey: "dm_qualifier", re: /\bdms?\b|\bconversions?\b|\bqualif|\bdiscovery calls?\b|\bcalls? booked\b|\bleads?\b/i, why: "DM / conversion work sits with the DM qualifier" },
  { roleKey: "processor", re: /\bpayments?\b|\bcheckout\b|\bcontracts?\b|\binvoices?\b|\brefunds?\b|\benrol|\binstal(?:l)?ments?\b|\bpayment plans?\b/i, why: "Payments and enrolment admin sit with the processor" },
  { roleKey: "marketing", re: /\blanding page\b|\bsales page\b|\bads?\b|\bcreative\b|\bfunnel\b|\bcopy\b|\bpromo(?:tion)?\b|\bsocial\b|\bwebinar\b/i, why: "Pages, ads and copy sit with the marketing contractor" },
  { roleKey: "ops", re: /\bonboarding\b|\bemail sequence\b|\bautomation|\bzap|\bsop\b|\bplatform\b|\bintegration\b|\bemails?\b/i, why: "Onboarding, email and systems sit with operations" },
  { roleKey: "ceo", re: /\brecord\b|\bfilm\b|\bteach\b|\blive call\b|\bvideo\b/i, why: "Only the CEO can record or teach" },
];

const DECISION_RE = /\bpric(?:e|es|ing)\b|\bbudget\b|\bhire\b|\bfire\b|\bdecide\b|\bshould we\b|\bwhether\b|\bapprove\b|\bsign[- ]off\b|\bchoose\b|\bgo\/no[- ]go\b|\brefund policy\b|\bdiscount\b/i;
const FOLLOWUP_RE = /^(ask|chase|follow up|remind|ping|check in|loop in|circle back|confirm with|check with)\b/i;
const INVESTIGATE_RE = /^(check why|look into|find out|figure out|investigate|analy[sz]e|audit|review why|work out why)\b/i;
const URGENT_RE = /\b(asap|urgent(?:ly)?|today|tonight|tomorrow|critical|immediately|first thing|eod)\b/i;
const LOW_RE = /\b(when you can|at some point|eventually|nice to have|no rush|someday|low priority|if there'?s time)\b/i;

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

interface DeadlineHit { due: ISODate; phrase: string; why: string }

export function extractDeadline(text: string, ref: ISODate = today()): DeadlineHit | null {
  const lower = text.toLowerCase();
  let m: RegExpMatchArray | null;
  const valid = (iso: string) => {
    const date = new Date(iso + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso;
  };
  const explicit = lower.match(/\b(by|before|on)?\s*(\d{4}-\d{2}-\d{2})\b/);
  if (explicit) {
    if (!valid(explicit[2])) return null;
    const due = explicit[1] === "before" ? addDays(explicit[2], -1) : explicit[2];
    return { due, phrase: explicit[0], why: `“${explicit[0].trim()}” → ${due}` };
  }

  if ((m = lower.match(/\b(by|before|on|for|until)?\s*(today|tonight|eod|end of (?:the )?day)\b/)))
    return { due: ref, phrase: m[0], why: `“${m[0].trim()}” → today` };
  if ((m = lower.match(/\b(by|before|on|for)?\s*tomorrow\b/)))
    return m[1] === "before" ? { due: ref, phrase: m[0], why: "Before tomorrow means today" } :
      { due: addDays(ref, 1), phrase: m[0], why: `“${m[0].trim()}” → tomorrow` };
  if ((m = lower.match(/\b(by|before)?\s*(?:the )?end of (?:the |this )?week\b|\bthis week\b/)))
    return { due: nextWeekday(5, ref, true), phrase: m[0], why: `“${m[0].trim()}” → this Friday` };
  if ((m = lower.match(/\b(by|before|for)?\s*next week\b/)))
    return { due: addDays(nextWeekday(1, ref), 4), phrase: m[0], why: `“${m[0].trim()}” → Friday next week` };
  if ((m = lower.match(/\bin (\d{1,2}) days?\b/)))
    return { due: addDays(ref, Number(m[1])), phrase: m[0], why: `“${m[0]}” → +${m[1]} days` };
  if ((m = lower.match(/\b(by|before|on|for|until)?\s*(?:next\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/))) {
    const idx = WEEKDAYS.indexOf(m[2]);
    let due = nextWeekday(idx, ref, false);
    const before = m[1] === "before";
    if (before) due = addDays(due, -1);
    const label = WEEKDAYS[idx][0].toUpperCase() + WEEKDAYS[idx].slice(1);
    return { due, phrase: m[0], why: before ? `“${m[0].trim()}” → the day before ${label}` : `“${m[0].trim()}” → next ${label}` };
  }
  const monthDay = lower.match(/\b(by|before|on)?\s*(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/)
    || lower.match(/\b(by|before|on)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (monthDay) {
    const dayNum = Number(/\d/.test(monthDay[2]) ? monthDay[2] : monthDay[3]);
    const mon = MONTHS.indexOf((/\d/.test(monthDay[2]) ? monthDay[3] : monthDay[2]).slice(0, 3));
    const year = lower.slice(monthDay.index! + monthDay[0].length).match(/^,?\s+(\d{4})\b/);
    const refYear = Number(year?.[1] ?? ref.slice(0, 4));
    let iso = `${refYear}-${String(mon + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
    if (!year && iso < ref) iso = `${refYear + 1}${iso.slice(4)}`;
    if (!valid(iso)) return null;
    if (year) monthDay[0] += year[0];
    if (monthDay[1] === "before") iso = addDays(iso, -1);
    return { due: iso, phrase: monthDay[0], why: `“${monthDay[0].trim()}” → ${iso}` };
  }
  return null;
}

function startsWithVerb(s: string): boolean {
  const lower = s.toLowerCase();
  if (MULTI_VERBS.some((v) => lower.startsWith(v + " ") || lower === v)) return true;
  const first = lower.split(/\s+/)[0]?.replace(/[^a-z']/g, "");
  return !!first && VERBS.has(first);
}

const SUBJECT = /^([A-Z][a-z]+)\s+(?:really\s+)?(?:needs?|has|have|must|should|could|can|will|is going)\s+(?:to\s+)?(?:go\s+)?/;
const NOT_NAMES = new Set(["We", "I", "You", "Someone", "Can", "Let", "Please", "Also", "Then", "And", "Okay", "Ok", "So"]);

/** Removes filler and turns "Leo needs to chase X" into "chase X ⟨Leo⟩" so the name survives as an owner hint. */
function stripFillers(s: string): string {
  const t = s.trim().replace(FILLERS, "").trim();
  const m = t.match(SUBJECT);
  if (m && !NOT_NAMES.has(m[1])) return `${t.slice(m[0].length)} ⟨${m[1]}⟩`;
  return t;
}

/** Split a brain dump into candidate action clauses. */
export function splitClauses(text: string): string[] {
  const sentences = text
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+|;\s*|\s+[-–—•]\s+|^\s*[-*•]\s+/m)
    .map((s) => s.trim())
    .filter(Boolean);

  const out: string[] = [];
  for (const sentence of sentences) {
    const parts = sentence.split(/(,\s*(?:and\s+|then\s+|also\s+|plus\s+)?|\s+and\s+(?:then\s+|also\s+)?|\s+then\s+|\s+also\s+|\s+plus\s+)/i);
    let current = parts[0] ?? "";
    let speaker = current.match(SUBJECT)?.[0];
    for (let i = 1; i < parts.length; i += 2) {
      const sep = parts[i];
      const next = parts[i + 1] ?? "";
      if (startsWithVerb(stripFillers(next))) {
        out.push(current);
        const nextSubject = next.match(SUBJECT)?.[0];
        if (nextSubject) speaker = nextSubject;
        current = speaker && !nextSubject && startsWithVerb(next) ? speaker + next : next;
      } else {
        current = current + sep + next;
      }
    }
    out.push(current);
  }
  return out.map((c) => stripFillers(c.replace(/[.!?]+$/, ""))).filter((c) => c.length > 3 && startsWithVerb(c));
}

function cleanTitle(clause: string, deadlinePhrase?: string): string {
  let s = clause;
  if (deadlinePhrase) {
    const esc = deadlinePhrase.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    s = s.replace(new RegExp(esc, "i"), " ");
  }
  s = s
    .replace(/\b(asap|urgently|please|when you can|at some point|eventually)\b/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .replace(/[,\s]+$/, "");
  s = s
    .replace(/^(check|look into|find out|figure out|work out) why\b/i, "Investigate why")
    .replace(/^make sure (?:that )?(.+?) (?:is|are) (ready|done|live|sorted|finished|in place)$/i, (_m, a, b) => `Confirm ${a} is ${b}`)
    .replace(/^make sure (?:that )?/i, "Ensure ")
    .replace(/^(\w+(?:\s(?:up|out|off|in))?)\s+(?:the|our|a|an)\s+/i, "$1 ")
    .replace(/\b(about|on|for|with|to)\s+(?:the|our)\s+/gi, "$1 ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const STOP = new Set(["the", "a", "an", "and", "or", "to", "of", "for", "on", "in", "with", "about", "is", "are", "be", "our", "we", "why", "make", "sure", "ready", "check", "ask", "confirm", "ensure", "get", "finalise", "finalize", "investigate"]);
function tokens(s: string): Set<string> {
  return new Set(s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/s$/, "")));
}
export function similarity(a: string, b: string): number {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let overlap = 0;
  A.forEach((w) => { if (B.has(w)) overlap++; });
  return overlap / Math.min(A.size, B.size);
}

const SUBORDINATE = /\b(once|after|when|as soon as|until)\b.*$/i;
function stage(title: string): number {
  const t = title.toLowerCase().replace(SUBORDINATE, "");
  if (/\bpric|\boffer\b|\boutline\b|\bdecide|\bapprove|\bbudget|\bstrategy\b/.test(t)) return 0;
  if (/\bcopy\b|\bcontent\b|\brecord|\bscript|\bwrite|\bdraft/.test(t)) return 1;
  if (/\bpage\b|\bcheckout\b|\bsequence\b|\bemails?\b|\bsetup\b|\bset up\b|\bbuild|\bdesign/.test(t)) return 2;
  if (/\blaunch|\bpromo|\bads?\b|\bgo live\b|\bpublish/.test(t)) return 3;
  return -1;
}

const PHRASE_STOP = new Set(["the", "our", "on", "a", "an", "decide", "make", "sure", "ensure", "confirm", "finalise", "finalize", "check", "that", "get", "set"]);
function phraseBefore(lower: string, word: RegExp): string | null {
  const m = lower.match(new RegExp(`((?:[a-z0-9-]+\\s+){0,3})${word.source}`));
  if (!m) return null;
  return m[1].trim().split(/\s+/).filter((w) => w && !PHRASE_STOP.has(w)).join(" ");
}
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

function decisionTitle(clause: string): string {
  const main = clause.replace(SUBORDINATE, "").trim();
  const lower = main.toLowerCase();
  const whether = main.match(/\b(?:whether|should we|if we)\s+(?:we\s+|to\s+)?(.+)$/i);
  if (whether) return `Decide whether to ${whether[1].replace(/\?$/, "")}`;
  const decide = main.match(/^decide\s+(?:on\s+)?(?:the\s+)?(.+)$/i);
  if (decide) return `Decide on ${decide[1]}`;
  const price = phraseBefore(lower, /pric(?:e|es|ing)\b/);
  if (price !== null) return `Approve ${price ? price + " " : ""}pricing`;
  const budget = phraseBefore(lower, /budget\b/);
  if (budget !== null) return `Approve ${budget ? budget + " " : ""}budget${(main.match(/budget\s+(for .+)$/i)?.[1] ? " " + main.match(/budget\s+(for .+)$/i)![1] : "")}`;
  return cap(`Sign off: ${cleanTitle(main)}`);
}

export function parseBrainDump(text: string, ctx: ParseContext): Extraction {
  const ref = ctx.ref ?? today();
  const clauses = splitClauses(text);
  const warnings: string[] = [];
  const tasks: ExtractedTask[] = [];
  const decisions: ExtractedDecision[] = [];
  const byRole = (k: TeamMember["roleKey"]) => ctx.team.find((m) => m.roleKey === k)?.id ?? null;
  const cos = byRole("cos");

  if (!clauses.length) {
    return { mode: "demo", summary: "No action items detected. Try phrasing items as actions (e.g. “finalise…”, “ask…”, “check…”).", projects: [], tasks: [], decisions: [], warnings: ["Nothing actionable found."] };
  }

  clauses.forEach((raw, i) => {
    const tempId = `x${i + 1}`;
    const subjectName = raw.match(/⟨(\w+)⟩/)?.[1];
    const clause = raw.replace(/\s*⟨\w+⟩/, "");
    const reasons: string[] = [];
    const deadline = extractDeadline(clause, ref);
    if (deadline) reasons.push(`Deadline: ${deadline.why}`);

    // Project
    let projectId: string | null = null;
    for (const p of ctx.projects) {
      if (PROJECT_KEYWORDS[p.id]?.test(clause) || clause.toLowerCase().includes(p.name.toLowerCase())) { projectId = p.id; break; }
    }
    if (projectId) reasons.push(`Project: matched “${ctx.projects.find((p) => p.id === projectId)?.shortName}” keywords`);

    // Owner
    const subject = subjectName ? ctx.team.find((m) => m.name.split(" ")[0] === subjectName) : undefined;
    const isFollowUp = FOLLOWUP_RE.test(clause) && !subject;
    const isInvestigation = INVESTIGATE_RE.test(clause);
    const isDecision = DECISION_RE.test(clause.replace(SUBORDINATE, ""));
    const pureDecision = isDecision && /^(decide|approve|choose|pick|sign off|whether|should we)\b/i.test(clause);
    let ownerId: string | null = null;
    const named = ctx.team.find((m) => m.roleKey !== "ceo" && m.roleKey !== "cos" && new RegExp(`\\b${m.name.split(" ")[0]}\\b`, "i").test(clause));
    if (subject) {
      ownerId = subject.id;
      reasons.push(`Owner: ${subject.name} is the person asked to do it`);
    } else if (isFollowUp) {
      ownerId = cos;
      reasons.push(named ? `Follow-up with ${named.name}: Chief of Staff owns the chase` : "Follow-up: Chief of Staff owns the chase");
    } else if (named && !new RegExp("\\b(?:to|for|from)\\s+" + named.name.split(" ")[0] + "\\b", "i").test(clause)) {
      ownerId = named.id;
      reasons.push(`Owner: ${named.name} is named directly`);
    } else if (isDecision) {
      ownerId = cos;
      reasons.push("Needs a CEO decision: Chief of Staff prepares the options");
    } else {
      const hit = ROLE_KEYWORDS.find((r) => r.re.test(clause));
      if (hit) { ownerId = byRole(hit.roleKey); reasons.push(`Owner: ${hit.why}`); }
      else { ownerId = cos; reasons.push("Owner: no clear owner, so the Chief of Staff triages it"); }
    }

    // Priority
    let priority: Priority = "P2";
    const soon = deadline && (Number(new Date(deadline.due)) - Number(new Date(ref))) / 86_400_000 <= 3;
    if (URGENT_RE.test(clause) || soon) { priority = "P1"; reasons.push(soon ? "Priority P1: due within 3 days" : "Priority P1: urgency language"); }
    else if (LOW_RE.test(clause)) { priority = "P3"; reasons.push("Priority P3: explicitly low urgency"); }
    else if (isInvestigation && /\b(falling|dropping|down|declin|broken|failing|lost)\b/i.test(clause)) { priority = "P1"; reasons.push("Priority P1: a key metric is reported as falling"); }

    let title = cleanTitle(clause, deadline?.phrase);
    if (isDecision && !isFollowUp) title = title.replace(/^Confirm /, "Prepare options & confirm ");

    // Compare with existing open work: follow-ups chase it, everything else is checked for duplicates
    const related = ctx.tasks.find((t) => t.status !== "done" && (projectId ? t.projectId === projectId : true) && similarity(title, t.title) >= 0.5);
    let due = deadline?.due ?? null;
    if (isFollowUp) {
      if (!due) { due = addDays(ref, 1); reasons.push("Due: follow-ups default to the next day"); }
      if (related) {
        const owner = ctx.team.find((m) => m.id === related.ownerId);
        reasons.push(`Chases existing task “${related.title}”${owner ? ` (${owner.name})` : ""}`);
      }
    } else if (related) {
      warnings.push(`“${title}” looks similar to an existing task: “${related.title}”. Review before approving.`);
    }

    // "once pricing is approved" → note what the task waits on
    const waits = clause.match(SUBORDINATE)?.[0];
    if (waits) {
      const related = ctx.decisions.find((d) => d.status === "pending" && similarity(waits, d.title) >= 0.5);
      reasons.push(related ? `Waits on open CEO decision “${related.title}”` : `Waits on: “${waits.trim()}”`);
    }

    if (!pureDecision) tasks.push({ tempId, title, projectId, ownerId, priority, due, dependsOn: [], isFollowUp, rationale: reasons.join(" · "), include: true });

    // Investigations generate a reporting follow-up
    if (isInvestigation) {
      const fuDue = deadline ? addDays(deadline.due, 1) : addDays(ref, 3);
      tasks.push({
        tempId: `${tempId}f`,
        title: `Share findings with CEO: ${title.replace(/^(Investigate|Look into|Find out|Figure out|Work out|Audit|Review|Analy[sz]e)\s+/i, "").replace(/^\w/, (c) => c.toLowerCase())}`,
        projectId, ownerId: cos, priority: "P2", due: fuDue, dependsOn: [tempId], isFollowUp: true,
        rationale: "Follow-up generated: every investigation ends with a short readout to the CEO", include: true,
      });
    }

    // Decisions
    if (isDecision) {
      const dTitle = decisionTitle(clause);
      const existing = ctx.decisions.find((d) => d.status === "pending" && similarity(dTitle, d.title) >= 0.5);
      decisions.push({
        tempId: `d${i + 1}`, title: dTitle,
        context: `Raised in brain dump: “${clause.trim()}”.`,
        projectId, needBy: deadline ? addDays(deadline.due, -1) : addDays(ref, 5),
        include: !existing,
      });
      if (existing) warnings.push(`Decision “${dTitle}” matches an open decision already on the CEO list (“${existing.title}”), so it is unticked to avoid a duplicate.`);
    }
  });

  // Dependencies: within a project, later-stage work depends on the nearest earlier-stage item
  const primary = tasks.filter((t) => !t.tempId.endsWith("f"));
  primary.forEach((t) => {
    const s = stage(t.title);
    if (s <= 0 || !t.projectId || t.isFollowUp) return;
    const earlier = primary
      .filter((o) => o !== t && o.projectId === t.projectId && stage(o.title) >= 0 && stage(o.title) < s)
      .sort((a, b) => stage(b.title) - stage(a.title))[0];
    if (earlier) {
      t.dependsOn.push(earlier.tempId);
      t.rationale = `${t.rationale} · Depends on “${earlier.title}” (earlier stage in the same project)`;
    } else {
      const existing = ctx.tasks.find((o) => o.projectId === t.projectId && o.status !== "done" && stage(o.title) >= 0 && stage(o.title) < s && similarity(o.title, t.title) >= 0.4);
      if (existing) {
        t.dependsOn.push(existing.id);
        t.rationale = `${t.rationale} · Depends on existing task “${existing.title}”`;
      }
    }
  });

  const undated = tasks.filter((t) => !t.due).length;
  if (undated) warnings.push(`${undated} item${undated === 1 ? " has" : "s have"} no deadline in the brain dump. Set one before approving, or leave it open.`);

  const projectIds = Array.from(new Set(tasks.map((t) => t.projectId).filter(Boolean))) as string[];
  const decisionCount = decisions.filter((d) => d.include).length;
  const summary = `${primary.length} action item${primary.length === 1 ? "" : "s"} across ${projectIds.length} project${projectIds.length === 1 ? "" : "s"}` +
    `${tasks.length > primary.length ? `, ${tasks.length - primary.length} follow-up${tasks.length - primary.length === 1 ? "" : "s"} added` : ""}` +
    `${decisions.length ? `, ${decisions.length} CEO decision${decisions.length === 1 ? "" : "s"} flagged${decisionCount < decisions.length ? ` (${decisions.length - decisionCount} already on the list)` : ""}` : ""}.`;

  return { mode: "demo", summary, projects: projectIds, tasks, decisions, warnings };
}
