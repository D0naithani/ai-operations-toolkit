from __future__ import annotations
from datetime import date, timedelta


def today() -> str:
    return date.today().isoformat()


def parse(s: str) -> date:
    return date.fromisoformat(s)


def add_days(s: str, n: int) -> str:
    return (parse(s) + timedelta(days=n)).isoformat()


def days_between(a: str, b: str) -> int:
    return (parse(b) - parse(a)).days


def is_overdue(due: str | None, ref: str) -> bool:
    return bool(due) and days_between(ref, due) < 0


def next_weekday(target: int, ref: str, allow_today: bool = False) -> str:
    """target uses 0=Sunday..6=Saturday (same convention as the TypeScript app)."""
    d = parse(ref)
    js_dow = (d.weekday() + 1) % 7  # Python Monday=0 -> JS Sunday=0
    diff = (target - js_dow + 7) % 7
    if diff == 0 and not allow_today:
        diff = 7
    return (d + timedelta(days=diff)).isoformat()


def fmt(s: str | None) -> str:
    if not s:
        return "-"
    d = parse(s)
    return f"{d.day} {d.strftime('%b')}"
