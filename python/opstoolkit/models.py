from __future__ import annotations
from dataclasses import dataclass, field, asdict
from typing import Optional


@dataclass
class TeamMember:
    id: str
    name: str
    role: str
    role_key: str  # ceo | cos | processor | dm_qualifier | ops | marketing


@dataclass
class Project:
    id: str
    name: str
    short_name: str
    launch_date: str


@dataclass
class Milestone:
    id: str
    project_id: str
    title: str
    owner_id: str
    due: str
    status: str  # todo | in_progress | blocked | done
    completed_at: Optional[str] = None


@dataclass
class Task:
    id: str
    title: str
    project_id: Optional[str]
    owner_id: Optional[str]
    priority: str
    status: str
    due: Optional[str]
    depends_on: list[str] = field(default_factory=list)
    blocker: Optional[str] = None
    completed_at: Optional[str] = None


@dataclass
class Decision:
    id: str
    title: str
    project_id: Optional[str]
    need_by: Optional[str]
    status: str = "pending"


@dataclass
class ExtractedTask:
    temp_id: str
    title: str
    project_id: Optional[str]
    owner_id: Optional[str]
    priority: str
    due: Optional[str]
    depends_on: list[str]
    is_follow_up: bool
    rationale: str
    include: bool = True


@dataclass
class ExtractedDecision:
    temp_id: str
    title: str
    context: str
    project_id: Optional[str]
    need_by: Optional[str]
    include: bool = True


@dataclass
class Extraction:
    summary: str
    projects: list[str]
    tasks: list[ExtractedTask]
    decisions: list[ExtractedDecision]
    warnings: list[str]
    mode: str = "demo"

    def to_dict(self) -> dict:
        return asdict(self)
