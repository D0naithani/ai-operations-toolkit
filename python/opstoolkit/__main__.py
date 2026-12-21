"""Command-line interface.

    python -m opstoolkit extract "We need to finalise the sales page by Friday, ask Sarah about onboarding"
    python -m opstoolkit extract --file notes.txt --json
    python -m opstoolkit health
    python -m opstoolkit report
"""
from __future__ import annotations

import argparse
import json
import sys

from .brain_dump import parse_brain_dump
from .dates import today
from .launch_analytics import project_health, weekly_report
from .seed import build_seed


def _owner(team, i):
    return next((m.name for m in team if m.id == i), "Unassigned")


def cmd_extract(args) -> int:
    text = open(args.file, encoding="utf-8").read() if args.file else args.text
    if not text or len(text.strip()) < 20:
        print("Provide at least a sentence or two of notes (20+ characters).", file=sys.stderr)
        return 2
    s = build_seed(args.today)
    x = parse_brain_dump(text, s["team"], s["projects"], s["tasks"], s["decisions"], ref=args.today)
    if args.json:
        print(json.dumps(x.to_dict(), indent=2, ensure_ascii=False))
        return 0
    print(f"[Simulated · rule-based parser]  {x.summary}\n")
    for t in x.tasks:
        flag = " (follow-up)" if t.is_follow_up else ""
        print(f"  [{t.priority}] {t.title}{flag}")
        print(f"       owner: {_owner(s['team'], t.owner_id)} · due: {t.due or 'not set'}" + (f" · depends on: {', '.join(t.depends_on)}" if t.depends_on else ""))
    for d in x.decisions:
        print(f"  [DECISION{'' if d.include else ' - already on list'}] {d.title} · need by {d.need_by}")
    for w in x.warnings:
        print(f"  ! {w}")
    return 0


def cmd_health(args) -> int:
    s = build_seed(args.today)
    for p in s["projects"]:
        h = project_health(p, s["tasks"], s["milestones"], args.today)
        print(f"{p.name:<28} {h.health.replace('_', ' '):<10} {h.score:>3} pts  {h.progress:>3}% done  {', '.join(h.reasons) or '-'}")
    return 0


def cmd_report(args) -> int:
    s = build_seed(args.today)
    print(weekly_report(s["projects"], s["tasks"], s["milestones"], s["decisions"], s["team"], ref=args.today).markdown)
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="opstoolkit", description="AI Operations Toolkit engines (fictional demo data)")
    ap.add_argument("--today", default=today(), help="reference date YYYY-MM-DD (default: today)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("extract", help="turn founder notes into tasks and decisions")
    e.add_argument("text", nargs="?")
    e.add_argument("--file")
    e.add_argument("--json", action="store_true")
    e.set_defaults(fn=cmd_extract)
    sub.add_parser("health", help="project health scores").set_defaults(fn=cmd_health)
    sub.add_parser("report", help="weekly executive report (Markdown)").set_defaults(fn=cmd_report)
    args = ap.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    raise SystemExit(main())
