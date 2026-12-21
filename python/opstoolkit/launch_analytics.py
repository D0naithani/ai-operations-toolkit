"""Launch operations analytics: project health scoring and the weekly executive report.

Every number and line comes from the task, milestone and decision records passed in.
Nothing is estimated or invented.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Optional, Sequence

from .dates import days_between, fmt, is_overdue, today
from .models import Decision, Milestone, Project, Task, TeamMember

# Transparent scoring weights
W_OVERDUE_MILESTONE = 20
W_BLOCKED = 12
W_OVERDUE_TASK = 8
AT_RISK = 15
OFF_TRACK = 40


@dataclass
class ProjectHealth:
    health: str  # on_track | at_risk | off_track
    score: int
    progress: int  # % of milestones done
    reasons: list[str]
    next_milestone: Optional[Milestone]


def overdue(items: Sequence, ref: Optional[str] = None) -> list:
    ref = ref or today()
    return sorted((x for x in items if x.status != "done" and is_overdue(x.due, ref)), key=lambda x: x.due or "")


def project_health(p: Project, tasks: list[Task], milestones: list[Milestone], ref: Optional[str] = None) -> ProjectHealth:
    ref = ref or today()
    pt = [t for t in tasks if t.project_id == p.id]
    pm = [m for m in milestones if m.project_id == p.id]
    od_m = sum(1 for m in pm if m.status != "done" and is_overdue(m.due, ref))
    blocked = sum(1 for t in pt if t.status == "blocked") + sum(1 for m in pm if m.status == "blocked")
    od_t = sum(1 for t in pt if t.status != "done" and is_overdue(t.due, ref))
    score = od_m * W_OVERDUE_MILESTONE + blocked * W_BLOCKED + od_t * W_OVERDUE_TASK

    def label(n: int, word: str) -> str:
        return f"{n} {word}{'s' if n > 1 else ''}"

    reasons = [label(n, w) for n, w in ((od_m, "overdue milestone"), (blocked, "blocked item"), (od_t, "overdue task")) if n]
    done = sum(1 for m in pm if m.status == "done")
    upcoming = sorted((m for m in pm if m.status != "done"), key=lambda m: m.due)
    return ProjectHealth(
        health="off_track" if score >= OFF_TRACK else "at_risk" if score >= AT_RISK else "on_track",
        score=score,
        progress=round(done / len(pm) * 100) if pm else 0,
        reasons=reasons,
        next_milestone=upcoming[0] if upcoming else None,
    )


@dataclass
class WeeklyReport:
    generated_for: str
    headline: str
    completed: list[str] = field(default_factory=list)
    behind: list[str] = field(default_factory=list)
    blockers: list[str] = field(default_factory=list)
    decisions: list[str] = field(default_factory=list)
    priorities: list[str] = field(default_factory=list)
    markdown: str = ""


def weekly_report(
    projects: list[Project],
    tasks: list[Task],
    milestones: list[Milestone],
    decisions: list[Decision],
    team: list[TeamMember],
    ref: Optional[str] = None,
    now: Optional[datetime] = None,
) -> WeeklyReport:
    """Build the weekly executive report from application state only."""
    ref = ref or today()
    now = now or datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)

    def who(i: Optional[str]) -> str:
        return next((m.name for m in team if m.id == i), "Unassigned")

    def proj(i: Optional[str]) -> str:
        return next((p.short_name for p in projects if p.id == i), "General")

    def recent(ts: Optional[str]) -> bool:
        return bool(ts) and week_ago <= datetime.fromisoformat(ts) <= now

    completed = [f"Milestone: {m.title} ({proj(m.project_id)}, {who(m.owner_id)})" for m in milestones if m.status == "done" and recent(m.completed_at)]
    completed += [f"{t.title} ({proj(t.project_id)}, {who(t.owner_id)})" for t in tasks if t.status == "done" and recent(t.completed_at)]

    behind = [f"Milestone: {m.title}, {abs(days_between(ref, m.due))}d overdue ({who(m.owner_id)})" for m in overdue(milestones, ref)]
    behind += [f"{t.title}, {abs(days_between(ref, t.due))}d overdue ({who(t.owner_id)})" for t in overdue(tasks, ref)]

    blockers = [f"Milestone: {m.title} ({who(m.owner_id)})" for m in milestones if m.status == "blocked"]
    blockers += [f"{t.title}: {t.blocker or 'no reason recorded'} ({who(t.owner_id)})" for t in tasks if t.status == "blocked"]

    pending = sorted((d for d in decisions if d.status == "pending"), key=lambda d: d.need_by or "9999")
    decision_lines = [f"{d.title}" + (f", needed by {fmt(d.need_by)}" if d.need_by else "") for d in pending]

    # Recommended priorities, in rule order
    pri: list[str] = []
    pri += [f"Decide: {d.title}" for d in pending if d.need_by and days_between(ref, d.need_by) <= 7]
    pri += [f"Unblock: {t.title}" for t in tasks if t.status == "blocked" and t.priority == "P1"]
    pri += [f"Close out: {t.title}" for t in overdue(tasks, ref) if t.priority == "P1" and t.status != "blocked"]
    health = [(p, project_health(p, tasks, milestones, ref)) for p in projects]
    for p, h in health:
        if h.health != "on_track" and h.next_milestone:
            pri.append(f"Protect {p.short_name} milestone: {h.next_milestone.title} ({fmt(h.next_milestone.due)})")
    top = list(dict.fromkeys(pri))[:5]

    attention = [p.short_name for p, h in health if h.health != "on_track"]
    n = len(completed)
    headline = (f"{n} item{'' if n == 1 else 's'} completed in the last 7 days, {len(behind)} behind schedule, {len(blockers)} blocked, "
                f"{len(pending)} decision{'' if len(pending) == 1 else 's'} awaiting the CEO."
                + (f" Needs attention: {', '.join(attention)}." if attention else " All projects on track."))

    def section(title: str, lines: list[str], empty: str) -> str:
        body = "\n".join(f"- {line}" for line in lines) if lines else f"- {empty}"
        return f"## {title}\n{body}\n"

    md = "\n".join([
        f"# Weekly executive report (as of {fmt(ref)})",
        "_Generated from tracked data. No figures are estimated._\n",
        f"**Summary:** {headline}\n",
        "## Project health\n" + "\n".join(
            f"- **{p.name}**: {h.health.replace('_', ' ')}, {h.progress}% of milestones done" + (f" ({', '.join(h.reasons)})" if h.reasons else "")
            for p, h in health) + "\n",
        section("Completed in the last 7 days", completed, "Nothing marked complete in the last 7 days."),
        section("Behind schedule", behind, "Nothing overdue."),
        section("Blockers", blockers, "No blockers recorded."),
        section("Decisions needed from the CEO", decision_lines, "No pending decisions."),
        section("Recommended priorities for next week", top, "Keep current plan."),
    ])
    return WeeklyReport(ref, headline, completed, behind, blockers, decision_lines, top, md)
