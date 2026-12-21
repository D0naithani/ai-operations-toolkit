import json
import unittest
from pathlib import Path

from opstoolkit.brain_dump import extract_deadline, parse_brain_dump, similarity, split_clauses
from opstoolkit.seed import DEMO_BRAIN_DUMPS, build_seed

REF = "2026-12-21"  # a Monday
SEED = build_seed(REF)


def parse(text):
    return parse_brain_dump(text, SEED["team"], SEED["projects"], SEED["tasks"], SEED["decisions"], ref=REF)


class SplitClauses(unittest.TestCase):
    def test_splits_run_on_sentence(self):
        self.assertEqual(len(split_clauses(DEMO_BRAIN_DUMPS[0])), 4)

    def test_keeps_noun_conjunction_together(self):
        self.assertEqual(split_clauses("Ask Sarah and Jordan about the launch emails."), ["Ask Sarah and Jordan about the launch emails"])

    def test_ignores_non_actions(self):
        self.assertEqual(split_clauses("Great week overall. The team is happy."), [])


class Deadlines(unittest.TestCase):
    def test_formats(self):
        cases = {
            "ready before Friday": "2026-12-24",
            "by Friday": "2026-12-25",
            "tomorrow": "2026-12-22",
            "by end of week": "2026-12-25",
            "next week": "2027-01-01",
            "in 10 days": "2026-12-31",
            "by 15 Jan": "2027-01-15",
        }
        for text, due in cases.items():
            with self.subTest(text=text):
                self.assertEqual(extract_deadline(text, REF).due, due)

    def test_none(self):
        self.assertIsNone(extract_deadline("review the scripts", REF))


class ParseBrainDump(unittest.TestCase):
    def setUp(self):
        self.x = parse(DEMO_BRAIN_DUMPS[0])

    def test_dm_work_routes_to_dm_qualifier(self):
        t = next(t for t in self.x.tasks if "DM conversions" in t.title and not t.is_follow_up)
        self.assertEqual((t.owner_id, t.project_id, t.priority), ("m_maya", "p_academy", "P1"))

    def test_ask_is_chief_of_staff_follow_up(self):
        t = next(t for t in self.x.tasks if "Sarah" in t.title)
        self.assertEqual((t.is_follow_up, t.owner_id, t.project_id, t.due), (True, "m_cos", "p_community", "2026-12-22"))

    def test_investigation_gets_findings_follow_up(self):
        inv = next(t for t in self.x.tasks if t.title.startswith("Investigate"))
        fu = next(t for t in self.x.tasks if inv.temp_id in t.depends_on)
        self.assertTrue(fu.title.startswith("Share findings with CEO"))

    def test_duplicate_decision_unticked(self):
        self.assertEqual(len(self.x.decisions), 1)
        self.assertFalse(self.x.decisions[0].include)

    def test_named_subject_is_owner(self):
        y = parse("Leo needs to chase the failed payments tomorrow.")
        self.assertEqual(len(y.tasks), 1)
        t = y.tasks[0]
        self.assertEqual((t.title, t.owner_id, t.due, t.priority, t.is_follow_up), ("Chase failed payments", "m_leo", "2026-12-22", "P1", False))

    def test_pure_decision_is_not_a_task(self):
        y = parse("Decide whether we run a founding-member discount for alumni.")
        self.assertEqual(y.tasks, [])
        self.assertEqual(y.decisions[0].title, "Decide whether to run a founding-member discount for alumni")

    def test_subordinate_clause_is_not_a_decision(self):
        y = parse("Set up the evergreen checkout once pricing is approved.")
        self.assertEqual(y.decisions, [])
        self.assertEqual((y.tasks[0].owner_id, y.tasks[0].project_id), ("m_leo", "p_evergreen"))

    def test_stage_dependency(self):
        y = parse("Finalise the evergreen offer outline by Friday, then set up the evergreen checkout.")
        checkout = next(t for t in y.tasks if "checkout" in t.title)
        outline = next(t for t in y.tasks if "outline" in t.title)
        self.assertIn(outline.temp_id, checkout.depends_on)

    def test_deterministic(self):
        self.assertEqual(parse(DEMO_BRAIN_DUMPS[0]).to_dict(), self.x.to_dict())

    def test_similarity(self):
        self.assertGreaterEqual(similarity("Approve evergreen offer pricing", "Approve evergreen price point"), 0.5)
        self.assertEqual(similarity("Record welcome video", "Chase failed payments"), 0)


class ParityWithTypeScript(unittest.TestCase):
    """The Python port must produce exactly what the web app's TypeScript parser produces."""

    def test_matches_typescript_output(self):
        fixture = json.loads((Path(__file__).parent / "fixtures" / "parity_ts_output.json").read_text(encoding="utf-8"))
        seed = build_seed(fixture["ref"])
        for case in fixture["cases"]:
            with self.subTest(input=case["input"][:40]):
                x = parse_brain_dump(case["input"], seed["team"], seed["projects"], seed["tasks"], seed["decisions"], ref=fixture["ref"])
                self.assertEqual(x.summary, case["summary"])
                self.assertEqual(x.warnings, case["warnings"])
                got = [{k: getattr(t, k) for k in ("temp_id", "title", "project_id", "owner_id", "priority", "due", "depends_on", "is_follow_up")} for t in x.tasks]
                self.assertEqual(got, case["tasks"])
                got_d = [{"title": d.title, "project_id": d.project_id, "need_by": d.need_by, "include": d.include} for d in x.decisions]
                self.assertEqual(got_d, case["decisions"])


if __name__ == "__main__":
    unittest.main()
