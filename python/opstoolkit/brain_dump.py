"""Deterministic brain-dump parser.

Turns unstructured founder notes into suggested tasks, owners, priorities,
deadlines, dependencies, follow-ups and decisions that need CEO approval.
It is rule-based, not a language model: the same input always gives the same
output, and every suggestion carries a rationale explaining the rule behind it.
"""
from __future__ import annotations

import re
from datetime import date
from dataclasses import dataclass
from typing import Optional

from .dates import add_days, days_between, next_weekday, today
from .models import Decision, ExtractedDecision, ExtractedTask, Extraction, Project, Task, TeamMember

I = re.IGNORECASE

MULTI_VERBS = ["make sure", "follow up", "look into", "find out", "figure out", "set up", "sort out", "check in",
               "sign off", "line up", "think about", "loop in", "circle back"]
VERBS = {
    "finalise", "finalize", "check", "ask", "ensure", "review", "send", "write", "draft", "record", "update", "fix", "launch",
    "chase", "book", "schedule", "plan", "prepare", "create", "build", "decide", "confirm", "get", "audit", "test", "approve",
    "hire", "email", "call", "post", "ship", "publish", "remind", "ping", "move", "push", "cancel", "brief", "organise", "organize",
    "map", "outline", "design", "edit", "film", "investigate", "analyse", "analyze", "tell", "let", "start", "finish", "clean", "tidy",
    "compare", "research", "price", "invite", "onboard", "message", "dm", "rewrite", "redo", "refresh", "pull", "share", "set", "sort", "need",
}
FILLERS = re.compile(
    r"^(?:(?:and|also|then|plus|so|oh|okay|ok|right|please|honestly|basically|um|uh)\b[\s,]*)*"
    r"(?:(?:we|i|you|someone)\s+(?:really\s+)?(?:need|needs|have|has|must|should|gotta|got)\s+(?:to\s+)?"
    r"|can\s+(?:you|we|someone)\s+|could\s+(?:you|we)\s+|let'?s\s+|need\s+to\s+|don'?t\s+forget\s+to\s+|remember\s+to\s+)?",
    I,
)
SUBJECT = re.compile(r"^([A-Z][a-z]+)\s+(?:really\s+)?(?:needs?|has|have|must|should|could|can|will|is going)\s+(?:to\s+)?(?:go\s+)?")
NOT_NAMES = {"We", "I", "You", "Someone", "Can", "Let", "Please", "Also", "Then", "And", "Okay", "Ok", "So"}

PROJECT_KEYWORDS = {
    "p_evergreen": re.compile(r"\bproduct\b|\bevergreen\b|\bself[- ]paced\b|\bcourse\b", I),
    "p_community": re.compile(r"\bportal\b|\bcommunity\b|\bmembership\b", I),
    "p_academy": re.compile(r"\bsales (?:campaign|pipeline)\b|\blead conversions?\b|\bacademy\b|\bmentorship\b|\bcohort\b|\b90[- ]day\b|\bintake\b|\bdms?\b|\benrol(?:ment|ments)?\b|\bstudents?\b", I),
}

ROLE_KEYWORDS = [
    ("dm_qualifier", re.compile(r"\bdms?\b|\bconversions?\b|\bqualif|\bdiscovery calls?\b|\bcalls? booked\b|\bleads?\b", I), "Sales owns lead conversion"),
    ("processor", re.compile(r"\bpayments?\b|\bcheckout\b|\bcontracts?\b|\binvoices?\b|\brefunds?\b|\benrol|\binstal(?:l)?ments?\b|\bpayment plans?\b", I), "Finance handles payments and contracts"),
    ("marketing", re.compile(r"\blanding page\b|\bsales page\b|\bads?\b|\bcreative\b|\bfunnel\b|\bcopy\b|\bpromo(?:tion)?\b|\bsocial\b|\bwebinar\b", I), "Marketing handles pages, ads and copy"),
    ("ops", re.compile(r"\bonboarding\b|\bemail sequence\b|\bautomation|\bzap|\bsop\b|\bplatform\b|\bintegration\b|\bemails?\b", I), "Onboarding, email and systems sit with operations"),
    ("ceo", re.compile(r"\brecord\b|\bfilm\b|\bteach\b|\blive call\b|\bvideo\b", I), "Only the CEO can record or teach"),
]

DECISION_RE = re.compile(r"\bpric(?:e|es|ing)\b|\bbudget\b|\bhire\b|\bfire\b|\bdecide\b|\bshould we\b|\bwhether\b|\bapprove\b|\bsign[- ]off\b|\bchoose\b|\bgo/no[- ]go\b|\brefund policy\b|\bdiscount\b", I)
PURE_DECISION_RE = re.compile(r"^(decide|approve|choose|pick|sign off|whether|should we)\b", I)
FOLLOWUP_RE = re.compile(r"^(ask|chase|follow up|remind|ping|check in|loop in|circle back|confirm with|check with)\b", I)
INVESTIGATE_RE = re.compile(r"^(check why|look into|find out|figure out|investigate|analy[sz]e|audit|review why|work out why)\b", I)
URGENT_RE = re.compile(r"\b(asap|urgent(?:ly)?|today|tonight|tomorrow|critical|immediately|first thing|eod)\b", I)
LOW_RE = re.compile(r"\b(when you can|at some point|eventually|nice to have|no rush|someday|low priority|if there'?s time)\b", I)
FALLING_RE = re.compile(r"\b(falling|dropping|down|declin|broken|failing|lost)\b", I)
SUBORDINATE = re.compile(r"\b(once|after|when|as soon as|until)\b.*$", I)

WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"]
MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]


@dataclass
class DeadlineHit:
    due: str
    phrase: str
    why: str


def extract_deadline(text: str, ref: Optional[str] = None) -> Optional[DeadlineHit]:
    """Resolve the first deadline phrase in `text` against the reference date."""
    ref = ref or today()
    lower = text.lower()
    if explicit := re.search(r"\b(by|before|on)?\s*(\d{4}-\d{2}-\d{2})\b", lower):
        try:
            due = date.fromisoformat(explicit[2]).isoformat()
        except ValueError:
            return None
        if explicit[1] == "before":
            due = add_days(due, -1)
        return DeadlineHit(due, explicit[0], f"“{explicit[0].strip()}” → {due}")

    if m := re.search(r"\b(by|before|on|for|until)?\s*(today|tonight|eod|end of (?:the )?day)\b", lower):
        return DeadlineHit(ref, m[0], f"“{m[0].strip()}” → today")
    if m := re.search(r"\b(by|before|on|for)?\s*tomorrow\b", lower):
        if m[1] == "before":
            return DeadlineHit(ref, m[0], "Before tomorrow means today")
        return DeadlineHit(add_days(ref, 1), m[0], f"“{m[0].strip()}” → tomorrow")
    if m := re.search(r"\b(by|before)?\s*(?:the )?end of (?:the |this )?week\b|\bthis week\b", lower):
        return DeadlineHit(next_weekday(5, ref, True), m[0], f"“{m[0].strip()}” → this Friday")
    if m := re.search(r"\b(by|before|for)?\s*next week\b", lower):
        return DeadlineHit(add_days(next_weekday(1, ref), 4), m[0], f"“{m[0].strip()}” → Friday next week")
    if m := re.search(r"\bin (\d{1,2}) days?\b", lower):
        return DeadlineHit(add_days(ref, int(m[1])), m[0], f"“{m[0]}” → +{m[1]} days")
    if m := re.search(r"\b(by|before|on|for|until)?\s*(?:next\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b", lower):
        idx = WEEKDAYS.index(m[2])
        due = next_weekday(idx, ref, False)
        label = WEEKDAYS[idx].capitalize()
        if m[1] == "before":
            return DeadlineHit(add_days(due, -1), m[0], f"“{m[0].strip()}” → the day before {label}")
        return DeadlineHit(due, m[0], f"“{m[0].strip()}” → next {label}")

    md = (re.search(r"\b(by|before|on)?\s*(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b", lower)
          or re.search(r"\b(by|before|on)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b", lower))
    if md:
        day_first = md[2].isdigit()
        day = int(md[2] if day_first else md[3])
        mon = MONTHS.index((md[3] if day_first else md[2])[:3])
        suffix = re.match(r"^,?\s+(\d{4})\b", lower[md.end():])
        year = int(suffix[1] if suffix else ref[:4])
        iso = f"{year}-{mon + 1:02d}-{day:02d}"
        if not suffix and iso < ref:
            iso = f"{year + 1}{iso[4:]}"
        try:
            date.fromisoformat(iso)
        except ValueError:
            return None
        if md[1] == "before":
            iso = add_days(iso, -1)
        return DeadlineHit(iso, md[0] + (suffix[0] if suffix else ""), f"“{md[0].strip()}” → {iso}")
    return None


def _starts_with_verb(s: str) -> bool:
    lower = s.lower()
    if any(lower.startswith(v + " ") or lower == v for v in MULTI_VERBS):
        return True
    words = lower.split()
    first = re.sub(r"[^a-z']", "", words[0]) if words else ""
    return bool(first) and first in VERBS


def _strip_fillers(s: str) -> str:
    """Remove filler and turn 'Leo needs to chase X' into 'chase X ⟨Leo⟩' so the name survives as an owner hint."""
    t = FILLERS.sub("", s.strip(), count=1).strip()
    m = SUBJECT.match(t)
    if m and m[1] not in NOT_NAMES:
        return f"{t[m.end():]} ⟨{m[1]}⟩"
    return t


def split_clauses(text: str) -> list[str]:
    """Split a brain dump into candidate action clauses."""
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+|;\s*|\s+[-–—•]\s+|^\s*[-*•]\s+", text.replace("\r", ""), flags=re.M)]
    sentences = [s for s in sentences if s]

    out: list[str] = []
    sep_re = r"(,\s*(?:and\s+|then\s+|also\s+|plus\s+)?|\s+and\s+(?:then\s+|also\s+)?|\s+then\s+|\s+also\s+|\s+plus\s+)"
    for sentence in sentences:
        parts = re.split(sep_re, sentence, flags=I)
        current = parts[0]
        speaker = SUBJECT.match(current)
        for i in range(1, len(parts), 2):
            sep, nxt = parts[i], parts[i + 1] if i + 1 < len(parts) else ""
            if _starts_with_verb(_strip_fillers(nxt)):
                out.append(current)
                subject = SUBJECT.match(nxt)
                speaker = subject or speaker
                current = speaker[0] + nxt if speaker and not subject and _starts_with_verb(nxt) else nxt
            else:
                current = current + sep + nxt
        out.append(current)
    cleaned = [_strip_fillers(re.sub(r"[.!?]+$", "", c)) for c in out]
    return [c for c in cleaned if len(c) > 3 and _starts_with_verb(c)]


def _clean_title(clause: str, deadline_phrase: Optional[str] = None) -> str:
    s = clause
    if deadline_phrase:
        s = re.sub(re.escape(deadline_phrase.strip()), " ", s, count=1, flags=I)
    s = re.sub(r"\b(asap|urgently|please|when you can|at some point|eventually)\b", " ", s, flags=I)
    s = re.sub(r"\s{2,}", " ", s).strip()
    s = re.sub(r"[,\s]+$", "", s)
    s = re.sub(r"^(check|look into|find out|figure out|work out) why\b", "Investigate why", s, flags=I)
    s = re.sub(r"^make sure (?:that )?(.+?) (?:is|are) (ready|done|live|sorted|finished|in place)$", lambda m: f"Confirm {m[1]} is {m[2]}", s, flags=I)
    s = re.sub(r"^make sure (?:that )?", "Ensure ", s, flags=I)
    s = re.sub(r"^(\w+(?:\s(?:up|out|off|in))?)\s+(?:the|our|a|an)\s+", r"\1 ", s, count=1, flags=I)
    s = re.sub(r"\b(about|on|for|with|to)\s+(?:the|our)\s+", r"\1 ", s, flags=I)
    return s[:1].upper() + s[1:]


STOP = {"the", "a", "an", "and", "or", "to", "of", "for", "on", "in", "with", "about", "is", "are", "be", "our", "we", "why",
        "make", "sure", "ready", "check", "ask", "confirm", "ensure", "get", "finalise", "finalize", "investigate"}


def _tokens(s: str) -> set[str]:
    words = re.sub(r"[^a-z0-9\s]", " ", s.lower()).split()
    return {re.sub(r"s$", "", w) for w in words if len(w) > 2 and w not in STOP}


def similarity(a: str, b: str) -> float:
    """Overlap coefficient of meaningful words (0..1)."""
    A, B = _tokens(a), _tokens(b)
    if not A or not B:
        return 0.0
    return len(A & B) / min(len(A), len(B))


def _stage(title: str) -> int:
    t = SUBORDINATE.sub("", title.lower())
    if re.search(r"\bpric|\boffer\b|\boutline\b|\bdecide|\bapprove|\bbudget|\bstrategy\b", t):
        return 0
    if re.search(r"\bcopy\b|\bcontent\b|\brecord|\bscript|\bwrite|\bdraft", t):
        return 1
    if re.search(r"\bpage\b|\bcheckout\b|\bsequence\b|\bemails?\b|\bsetup\b|\bset up\b|\bbuild|\bdesign", t):
        return 2
    if re.search(r"\blaunch|\bpromo|\bads?\b|\bgo live\b|\bpublish", t):
        return 3
    return -1


PHRASE_STOP = {"the", "our", "on", "a", "an", "decide", "make", "sure", "ensure", "confirm", "finalise", "finalize", "check", "that", "get", "set"}


def _phrase_before(lower: str, word: str) -> Optional[str]:
    m = re.search(r"((?:[a-z0-9-]+\s+){0,3})" + word, lower)
    if not m:
        return None
    return " ".join(w for w in m[1].split() if w not in PHRASE_STOP)


def _decision_title(clause: str) -> str:
    main = SUBORDINATE.sub("", clause).strip()
    lower = main.lower()
    if m := re.search(r"\b(?:whether|should we|if we)\s+(?:we\s+|to\s+)?(.+)$", main, I):
        return f"Decide whether to {re.sub(r'[?]$', '', m[1])}"
    if m := re.match(r"^decide\s+(?:on\s+)?(?:the\s+)?(.+)$", main, I):
        return f"Decide on {m[1]}"
    price = _phrase_before(lower, r"pric(?:e|es|ing)\b")
    if price is not None:
        return f"Approve {price + ' ' if price else ''}pricing"
    budget = _phrase_before(lower, r"budget\b")
    if budget is not None:
        purpose = re.search(r"budget\s+(for .+)$", main, I)
        return f"Approve {budget + ' ' if budget else ''}budget{' ' + purpose[1] if purpose else ''}"
    t = f"Sign off: {_clean_title(main)}"
    return t[:1].upper() + t[1:]


def parse_brain_dump(
    text: str,
    team: list[TeamMember],
    projects: list[Project],
    tasks: list[Task] | None = None,
    decisions: list[Decision] | None = None,
    ref: Optional[str] = None,
) -> Extraction:
    """Parse founder notes into a reviewable extraction. Nothing is saved: the result is a draft."""
    ref = ref or today()
    existing_tasks = tasks or []
    existing_decisions = decisions or []
    clauses = split_clauses(text)
    warnings: list[str] = []
    out_tasks: list[ExtractedTask] = []
    out_decisions: list[ExtractedDecision] = []

    def by_role(key: str) -> Optional[str]:
        return next((m.id for m in team if m.role_key == key), None)

    cos = by_role("cos")

    if not clauses:
        return Extraction("No action items detected. Try phrasing items as actions (e.g. “finalise…”, “ask…”, “check…”).",
                          [], [], [], ["Nothing actionable found."])

    for i, raw in enumerate(clauses):
        temp_id = f"x{i + 1}"
        subject_match = re.search(r"⟨(\w+)⟩", raw)
        subject_name = subject_match[1] if subject_match else None
        clause = re.sub(r"\s*⟨\w+⟩", "", raw, count=1)
        reasons: list[str] = []
        deadline = extract_deadline(clause, ref)
        if deadline:
            reasons.append(f"Deadline: {deadline.why}")

        # Project
        project_id = None
        for p in projects:
            kw = PROJECT_KEYWORDS.get(p.id)
            if (kw and kw.search(clause)) or p.name.lower() in clause.lower():
                project_id = p.id
                reasons.append(f"Project: matched “{p.short_name}” keywords")
                break

        # Owner
        subject = next((m for m in team if m.name.split()[0] == subject_name), None) if subject_name else None
        is_follow_up = bool(FOLLOWUP_RE.search(clause)) and subject is None
        is_investigation = bool(INVESTIGATE_RE.search(clause))
        is_decision = bool(DECISION_RE.search(SUBORDINATE.sub("", clause)))
        pure_decision = is_decision and bool(PURE_DECISION_RE.search(clause))
        named = next((m for m in team if m.role_key not in ("ceo", "cos")
                      and re.search(rf"\b{re.escape(m.name.split()[0])}\b", clause, I)), None)
        if subject:
            owner_id = subject.id
            reasons.append(f"Owner: {subject.name} is the person asked to do it")
        elif is_follow_up:
            owner_id = cos
            reasons.append(f"Follow-up with {named.name}: Chief of Staff owns the chase" if named else "Follow-up: Chief of Staff owns the chase")
        elif named and not re.search(r"\b(?:to|for|from)\s+" + re.escape(named.name.split()[0]) + r"\b", clause, I):
            owner_id = named.id
            reasons.append(f"Owner: {named.name} is named directly")
        elif is_decision:
            owner_id = cos
            reasons.append("Needs a CEO decision: Chief of Staff prepares the options")
        else:
            hit = next((r for r in ROLE_KEYWORDS if r[1].search(clause)), None)
            if hit:
                owner_id = by_role(hit[0])
                reasons.append(f"Owner: {hit[2]}")
            else:
                owner_id = cos
                reasons.append("Owner: no clear owner, so the Chief of Staff triages it")

        # Priority
        priority = "P2"
        soon = deadline is not None and days_between(ref, deadline.due) <= 3
        if URGENT_RE.search(clause) or soon:
            priority = "P1"
            reasons.append("Priority P1: due within 3 days" if soon else "Priority P1: urgency language")
        elif LOW_RE.search(clause):
            priority = "P3"
            reasons.append("Priority P3: explicitly low urgency")
        elif is_investigation and FALLING_RE.search(clause):
            priority = "P1"
            reasons.append("Priority P1: a key metric is reported as falling")

        title = _clean_title(clause, deadline.phrase if deadline else None)
        if is_decision and not is_follow_up:
            title = re.sub(r"^Confirm ", "Prepare options & confirm ", title)

        # Existing open work: follow-ups chase it, everything else is checked for duplicates
        related = next((t for t in existing_tasks if t.status != "done"
                        and (t.project_id == project_id if project_id else True)
                        and similarity(title, t.title) >= 0.5), None)
        due = deadline.due if deadline else None
        if is_follow_up:
            if not due:
                due = add_days(ref, 1)
                reasons.append("Due: follow-ups default to the next day")
            if related:
                owner = next((m for m in team if m.id == related.owner_id), None)
                reasons.append(f"Chases existing task “{related.title}”" + (f" ({owner.name})" if owner else ""))
        elif related:
            warnings.append(f"“{title}” looks similar to an existing task: “{related.title}”. Review before approving.")

        # "once pricing is approved" → note what the task waits on
        waits = SUBORDINATE.search(clause)
        if waits:
            waiting_on = next((d for d in existing_decisions if d.status == "pending" and similarity(waits[0], d.title) >= 0.5), None)
            reasons.append(f"Waits on open CEO decision “{waiting_on.title}”" if waiting_on else f"Waits on: “{waits[0].strip()}”")

        if not pure_decision:
            out_tasks.append(ExtractedTask(temp_id, title, project_id, owner_id, priority, due, [], is_follow_up, " · ".join(reasons)))

        # Investigations generate a reporting follow-up
        if is_investigation:
            topic = re.sub(r"^(Investigate|Look into|Find out|Figure out|Work out|Audit|Review|Analy[sz]e)\s+", "", title, flags=I)
            topic = topic[:1].lower() + topic[1:]
            out_tasks.append(ExtractedTask(
                f"{temp_id}f", f"Share findings with CEO: {topic}", project_id, cos, "P2",
                add_days(deadline.due, 1) if deadline else add_days(ref, 3), [temp_id], True,
                "Follow-up generated: every investigation ends with a short readout to the CEO"))

        # Decisions
        if is_decision:
            d_title = _decision_title(clause)
            dup = next((d for d in existing_decisions if d.status == "pending" and similarity(d_title, d.title) >= 0.5), None)
            out_decisions.append(ExtractedDecision(
                f"d{i + 1}", d_title, f"Raised in brain dump: “{clause.strip()}”.", project_id,
                deadline.due if deadline else None, include=dup is None))
            if dup:
                warnings.append(f"Decision “{d_title}” matches an open decision already on the CEO list (“{dup.title}”), so it is unticked to avoid a duplicate.")

    # Dependencies: within a project, later-stage work depends on the nearest earlier-stage item
    primary = [t for t in out_tasks if not t.temp_id.endswith("f")]
    for t in primary:
        s = _stage(t.title)
        if s <= 0 or not t.project_id or t.is_follow_up:
            continue
        earlier = sorted((o for o in primary if o is not t and o.project_id == t.project_id and 0 <= _stage(o.title) < s),
                         key=lambda o: -_stage(o.title))
        if earlier:
            t.depends_on.append(earlier[0].temp_id)
            t.rationale += f" · Depends on “{earlier[0].title}” (earlier stage in the same project)"
        else:
            ex = next((o for o in existing_tasks if o.project_id == t.project_id and o.status != "done"
                       and 0 <= _stage(o.title) < s and similarity(o.title, t.title) >= 0.4), None)
            if ex:
                t.depends_on.append(ex.id)
                t.rationale += f" · Depends on existing task “{ex.title}”"

    undated = sum(1 for t in out_tasks if not t.due)
    if undated:
        warnings.append(f"{undated} item{' has' if undated == 1 else 's have'} no deadline in the brain dump. Set one before approving, or leave it open.")

    project_ids = list(dict.fromkeys(t.project_id for t in out_tasks if t.project_id))
    n_primary, n_fu = len(primary), len(out_tasks) - len(primary)
    n_dec, n_inc = len(out_decisions), sum(1 for d in out_decisions if d.include)
    plural = lambda n, w: f"{n} {w}{'' if n == 1 else 's'}"  # noqa: E731
    summary = f"{plural(n_primary, 'action item')} across {plural(len(project_ids), 'project')}"
    if n_fu:
        summary += f", {plural(n_fu, 'follow-up')} added"
    if n_dec:
        summary += f", {plural(n_dec, 'CEO decision')} flagged"
        if n_inc < n_dec:
            summary += f" ({n_dec - n_inc} already on the list)"
    return Extraction(summary + ".", project_ids, out_tasks, out_decisions, warnings)
