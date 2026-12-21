"""Fictional demonstration data for Lumen Mentorship Co. (invented company).

Mirrors src/lib/seed.ts. Dates are relative to `ref` so the data always contains
a realistic mix of overdue, due-soon and upcoming work.
"""
from __future__ import annotations
from datetime import datetime, timedelta, timezone

from .dates import add_days, today
from .models import Decision, Milestone, Project, Task, TeamMember

TEAM = [
    TeamMember("m_ceo", "Founder (CEO)", "Founder & CEO", "ceo"),
    TeamMember("m_cos", "Chief of Staff", "Chief of Staff", "cos"),
    TeamMember("m_sarah", "Sarah Mitchell", "Operations Contractor", "ops"),
    TeamMember("m_jordan", "Jordan Ellis", "Marketing Contractor", "marketing"),
    TeamMember("m_maya", "Maya Okafor", "DM Qualifier", "dm_qualifier"),
    TeamMember("m_leo", "Leo Navarro", "Sales Processor", "processor"),
]

DEMO_BRAIN_DUMPS = [
    "We need to finalise the academy sales page testimonials, check why DM conversions are falling, ask Sarah about the community onboarding emails, and make sure the evergreen offer pricing is ready before Friday.",
    "Okay a few things. Leo needs to chase the failed payments tomorrow. Can you look into why the community login integration is still stuck? Also decide whether we run a founding-member discount for alumni. Jordan should draft the evergreen sales page by next week, then set up the evergreen checkout once pricing is approved. Record a short welcome video for the community at some point.",
    "Review the academy enrolment numbers by Thursday. Ask Maya for the latest DM-to-call conversion report. We should decide on the ad budget for the next intake. Update the onboarding SOP when you can.",
]


def build_seed(ref: str | None = None, now: datetime | None = None) -> dict:
    ref = ref or today()
    now = now or datetime.now(timezone.utc)
    d = lambda n: add_days(ref, n)  # noqa: E731
    ago = lambda n: (now - timedelta(days=n)).isoformat()  # noqa: E731

    projects = [
        Project("p_academy", "90-Day Mentorship Academy", "Academy", d(35)),
        Project("p_evergreen", "Evergreen Course", "Evergreen", d(60)),
        Project("p_community", "Online Community", "Community", d(48)),
    ]
    milestones = [
        Milestone("ms_a1", "p_academy", "Sales page refreshed for new intake", "m_jordan", d(-6), "done", ago(6)),
        Milestone("ms_a2", "p_academy", "DM qualification script updated", "m_maya", d(-1), "in_progress"),
        Milestone("ms_a3", "p_academy", "Enrolment window opens", "m_leo", d(14), "todo"),
        Milestone("ms_a4", "p_academy", "Cohort kick-off call", "m_ceo", d(35), "todo"),
        Milestone("ms_e1", "p_evergreen", "Offer & pricing approved", "m_ceo", d(3), "in_progress"),
        Milestone("ms_e2", "p_evergreen", "Course modules recorded", "m_ceo", d(-2), "blocked"),
        Milestone("ms_e3", "p_evergreen", "Checkout & payment plans live", "m_leo", d(21), "todo"),
        Milestone("ms_e4", "p_evergreen", "Automated funnel launched", "m_jordan", d(60), "todo"),
        Milestone("ms_c1", "p_community", "Platform selected & configured", "m_sarah", d(-9), "done", ago(9)),
        Milestone("ms_c2", "p_community", "Onboarding email sequence live", "m_sarah", d(-1), "in_progress"),
        Milestone("ms_c3", "p_community", "Founding-member beta with alumni", "m_cos", d(25), "todo"),
        Milestone("ms_c4", "p_community", "Public community launch", "m_ceo", d(48), "todo"),
    ]
    tasks = [
        Task("t_01", "Audit DM conversation scripts", "p_academy", "m_maya", "P1", "in_progress", d(-1)),
        Task("t_02", "Chase 4 failed instalment payments", "p_academy", "m_leo", "P1", "in_progress", d(-2)),
        Task("t_03", "Prepare contracts for new enrolments", "p_academy", "m_leo", "P2", "done", d(-3), completed_at=ago(3)),
        Task("t_04", "Weekly DM-to-call conversion report", "p_academy", "m_maya", "P3", "done", d(-4), completed_at=ago(4)),
        Task("t_05", "Write testimonial request email to alumni", "p_academy", "m_jordan", "P2", "todo", d(5)),
        Task("t_06", "Model three evergreen price points", "p_evergreen", "m_cos", "P1", "done", d(-1), completed_at=ago(1)),
        Task("t_07", "Record modules 4–6", "p_evergreen", "m_ceo", "P1", "blocked", d(-2), blocker="Studio slot cancelled; needs a new recording day"),
        Task("t_08", "Configure checkout and 3-pay plan", "p_evergreen", "m_leo", "P2", "todo", d(18), depends_on=["t_06"]),
        Task("t_09", "Outline evergreen sales page", "p_evergreen", "m_jordan", "P2", "todo", d(9)),
        Task("t_10", "Write community onboarding emails 1–3", "p_community", "m_sarah", "P1", "in_progress", d(-1)),
        Task("t_11", "Draft community guidelines", "p_community", "m_sarah", "P2", "done", d(-5), completed_at=ago(5)),
        Task("t_12", "Connect community login to student records", "p_community", "m_sarah", "P2", "blocked", d(-3), blocker="Waiting on admin access from platform vendor"),
        Task("t_13", "Build alumni invite list for beta", "p_community", "m_cos", "P2", "todo", d(8)),
    ]
    decisions = [
        Decision("dc_1", "Approve evergreen price point", "p_evergreen", d(3)),
        Decision("dc_2", "Pick a new recording date for modules 4–6", "p_evergreen", d(1)),
    ]
    return {"team": TEAM, "projects": projects, "milestones": milestones, "tasks": tasks, "decisions": decisions}
