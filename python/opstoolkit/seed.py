"""Fictional demonstration data for Northline (invented company).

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
    TeamMember("m_sarah", "Sarah Mitchell", "Operations Lead", "ops"),
    TeamMember("m_jordan", "Jordan Ellis", "Marketing Lead", "marketing"),
    TeamMember("m_maya", "Maya Okafor", "Sales Lead", "dm_qualifier"),
    TeamMember("m_leo", "Leo Navarro", "Finance Lead", "processor"),
]

DEMO_BRAIN_DUMPS = [
    "We need to finalise the sales campaign landing page, check why lead conversions are falling, ask Sarah about the client portal onboarding emails, and make sure the product pricing is ready before Friday.",
    "Okay a few things. Leo needs to chase the failed payments tomorrow. Can you look into why the client portal login integration is still stuck? Also decide whether we run a renewal discount for existing clients. Jordan should draft the product sales page by next week, then set up the product checkout once pricing is approved. Record a short welcome video for the client portal at some point.",
    "Review the sales pipeline figures by Thursday. Ask Maya for the latest lead conversion report. We should decide on the ad budget for the next campaign. Update the onboarding SOP when you can.",
]


def build_seed(ref: str | None = None, now: datetime | None = None) -> dict:
    ref = ref or today()
    now = now or datetime.now(timezone.utc)
    d = lambda n: add_days(ref, n)  # noqa: E731
    ago = lambda n: (now - timedelta(days=n)).isoformat()  # noqa: E731

    projects = [
        Project("p_academy", "Sales Pipeline", "Sales", d(35)),
        Project("p_evergreen", "Product Launch", "Product", d(60)),
        Project("p_community", "Client Portal", "Portal", d(48)),
    ]
    milestones = [
        Milestone("ms_a1", "p_academy", "Campaign landing page updated", "m_jordan", d(-6), "done", ago(6)),
        Milestone("ms_a2", "p_academy", "Lead qualification checklist updated", "m_maya", d(-1), "in_progress"),
        Milestone("ms_a3", "p_academy", "New contracts ready for signature", "m_leo", d(14), "todo"),
        Milestone("ms_a4", "p_academy", "Quarterly pipeline review", "m_ceo", d(35), "todo"),
        Milestone("ms_e1", "p_evergreen", "Offer & pricing approved", "m_ceo", d(3), "in_progress"),
        Milestone("ms_e2", "p_evergreen", "Supplier agreement signed", "m_ceo", d(-2), "blocked"),
        Milestone("ms_e3", "p_evergreen", "Billing system ready", "m_leo", d(21), "todo"),
        Milestone("ms_e4", "p_evergreen", "Product released", "m_jordan", d(60), "todo"),
        Milestone("ms_c1", "p_community", "Platform selected & configured", "m_sarah", d(-9), "done", ago(9)),
        Milestone("ms_c2", "p_community", "Onboarding email sequence live", "m_sarah", d(-1), "in_progress"),
        Milestone("ms_c3", "p_community", "Pilot with five clients", "m_cos", d(25), "todo"),
        Milestone("ms_c4", "p_community", "Portal available to all clients", "m_ceo", d(48), "todo"),
    ]
    tasks = [
        Task("t_01", "Review sales call scripts", "p_academy", "m_maya", "P1", "in_progress", d(-1)),
        Task("t_02", "Follow up on four unpaid invoices", "p_academy", "m_leo", "P1", "in_progress", d(-2)),
        Task("t_03", "Prepare contracts for new clients", "p_academy", "m_leo", "P2", "done", d(-3), completed_at=ago(3)),
        Task("t_04", "Weekly lead conversion report", "p_academy", "m_maya", "P3", "done", d(-4), completed_at=ago(4)),
        Task("t_05", "Request testimonials from clients", "p_academy", "m_jordan", "P2", "todo", d(5)),
        Task("t_06", "Model three product price points", "p_evergreen", "m_cos", "P1", "done", d(-1), completed_at=ago(1)),
        Task("t_07", "Agree payment terms with supplier", "p_evergreen", "m_ceo", "P1", "blocked", d(-2), blocker="Supplier requested a 50% deposit. Finance needs approval."),
        Task("t_08", "Configure checkout and test billing", "p_evergreen", "m_leo", "P2", "todo", d(18), depends_on=["t_06"]),
        Task("t_09", "Outline product sales page", "p_evergreen", "m_jordan", "P2", "todo", d(9)),
        Task("t_10", "Write client portal onboarding emails 1–3", "p_community", "m_sarah", "P1", "in_progress", d(-1)),
        Task("t_11", "Draft portal access guidelines", "p_community", "m_sarah", "P2", "done", d(-5), completed_at=ago(5)),
        Task("t_12", "Connect portal login to client records", "p_community", "m_sarah", "P2", "blocked", d(-3), blocker="Waiting on admin access from platform vendor"),
        Task("t_13", "Select five clients for the pilot", "p_community", "m_cos", "P2", "todo", d(8)),
    ]
    decisions = [
        Decision("dc_1", "Approve product pricing", "p_evergreen", d(3)),
        Decision("dc_2", "Decide whether to accept the supplier deposit", "p_evergreen", d(1)),
    ]
    return {"team": TEAM, "projects": projects, "milestones": milestones, "tasks": tasks, "decisions": decisions}
