import unittest
from dataclasses import replace
from datetime import datetime, timezone

from opstoolkit.launch_analytics import overdue, project_health, weekly_report
from opstoolkit.models import Task
from opstoolkit.seed import build_seed

REF = "2026-12-21"
NOW = datetime(2026, 12, 21, 12, tzinfo=timezone.utc)


class Health(unittest.TestCase):
    def setUp(self):
        self.s = build_seed(REF, NOW)
        self.h = {p.id: project_health(p, self.s["tasks"], self.s["milestones"], REF) for p in self.s["projects"]}

    def test_scores_match_web_app(self):
        self.assertEqual((self.h["p_academy"].score, self.h["p_evergreen"].score, self.h["p_community"].score), (36, 52, 48))
        self.assertEqual(self.h["p_evergreen"].health, "off_track")
        self.assertEqual(self.h["p_academy"].health, "at_risk")
        self.assertIn("1 overdue milestone", self.h["p_evergreen"].reasons)

    def test_recovers_when_work_is_fixed(self):
        p = next(p for p in self.s["projects"] if p.id == "p_evergreen")
        tasks = [replace(t, status="done") if t.project_id == p.id else t for t in self.s["tasks"]]
        ms = [replace(m, status="done") if m.project_id == p.id and m.due < REF else m for m in self.s["milestones"]]
        h = project_health(p, tasks, ms, REF)
        self.assertEqual((h.health, h.score), ("on_track", 0))

    def test_progress(self):
        self.assertEqual(self.h["p_community"].progress, 25)


class Overdue(unittest.TestCase):
    def test_excludes_done_and_sorts(self):
        items = [
            Task("a", "", None, None, "P2", "todo", "2026-12-20"),
            Task("b", "", None, None, "P2", "done", "2026-12-01"),
            Task("c", "", None, None, "P2", "in_progress", "2026-12-10"),
            Task("d", "", None, None, "P2", "todo", None),
        ]
        self.assertEqual([t.id for t in overdue(items, REF)], ["c", "a"])


class Report(unittest.TestCase):
    def setUp(self):
        self.s = build_seed(REF, NOW)
        self.r = weekly_report(self.s["projects"], self.s["tasks"], self.s["milestones"], self.s["decisions"], self.s["team"], REF, NOW)

    def test_only_reports_real_records(self):
        titles = [t.title for t in self.s["tasks"]] + [m.title for m in self.s["milestones"]] + [d.title for d in self.s["decisions"]]
        for line in self.r.completed + self.r.behind + self.r.blockers + self.r.decisions:
            self.assertTrue(any(t in line for t in titles), line)

    def test_decisions_first(self):
        self.assertTrue(self.r.priorities[0].startswith("Decide:"))
        self.assertLessEqual(len(self.r.priorities), 5)

    def test_headline_counts(self):
        self.assertIn(f"{len(self.r.completed)} items completed", self.r.headline)
        self.assertIn(f"{len(self.r.behind)} behind schedule", self.r.headline)
        self.assertTrue(self.r.markdown.startswith("# Weekly executive report"))

    def test_updates_when_task_changes(self):
        tasks = [replace(t, status="done", completed_at=NOW.isoformat()) if t.id == "t_02" else t for t in self.s["tasks"]]
        r2 = weekly_report(self.s["projects"], tasks, self.s["milestones"], self.s["decisions"], self.s["team"], REF, NOW)
        self.assertEqual(len(r2.completed), len(self.r.completed) + 1)
        self.assertEqual(len(r2.behind), len(self.r.behind) - 1)


if __name__ == "__main__":
    unittest.main()
