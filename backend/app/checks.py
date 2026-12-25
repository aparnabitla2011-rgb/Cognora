"""Baseline and transfer checks.

The baseline is the learner's first attempt, scored with the same rubric.
The transfer check is a new situation that the lessons, assessment, and
retest never use. Both are reported as percentages of 50 points.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

from .evaluator import ModelCall
from .evidence import CheckedMark
from .models import Scenario, Topic
from .scenario_generator import generate_scenario, save_scenario
from .scoring import score_scenario
from .services import NotFound, _evaluate, _get_session, _stored_marks

MAX_POINTS = 50  # four categories, 12.5 points each, for one scenario


def _evidence(scenario: Scenario, marks: list[CheckedMark]) -> list[dict]:
    texts = {c["id"]: c["text"] for c in scenario.rubric["criteria"]}
    return [
        {"criterion": texts[m.criterion_id], "status": m.status, "quote": m.quote}
        for m in marks
        if m.status != "present"
    ]


def summarize(scenario: Scenario, marks: list[CheckedMark]) -> dict:
    category_scores = score_scenario(marks)
    total = sum(category_scores.values())
    return {
        "category_scores": category_scores,
        "total": total,
        "percent": round(total / MAX_POINTS * 100),
        "provisional": any(m.status == "unclear" for m in marks),
        "evidence": _evidence(scenario, marks),
    }


def _newest_first(db: DBSession, session_id: str, scenario_type: str) -> list[Scenario]:
    return db.scalars(
        select(Scenario)
        .where(Scenario.session_id == session_id, Scenario.scenario_type == scenario_type)
        .order_by(Scenario.created_at.desc())
    ).all()


def _latest_summary(db: DBSession, session_id: str, scenario_type: str) -> dict | None:
    # Use the newest scenario that has been scored, so an unanswered scenario can't hide an earlier result.
    for scenario in _newest_first(db, session_id, scenario_type):
        marks = _stored_marks(db, scenario)
        if marks is not None:
            return summarize(scenario, marks)
    return None


def baseline_summary(db: DBSession, session_id: str) -> dict | None:
    return _latest_summary(db, session_id, "opening")


def transfer_summary(db: DBSession, session_id: str) -> dict | None:
    return _latest_summary(db, session_id, "transfer")


def record_baseline(db: DBSession, session_id: str, scenario_id: str, answer: str, call_model: ModelCall) -> dict:
    _get_session(db, session_id)
    scenario = db.get(Scenario, scenario_id)
    if scenario is None or scenario.session_id != session_id or scenario.scenario_type != "opening":
        raise NotFound("challenge not found")
    return summarize(scenario, _evaluate(db, scenario, answer, call_model))


def create_transfer(db: DBSession, session_id: str, call_model: ModelCall) -> Scenario:
    session = _get_session(db, session_id)
    # Reuse an unanswered transfer situation, so reloading the page keeps the same one.
    for scenario in _newest_first(db, session_id, "transfer"):
        if _stored_marks(db, scenario) is None:
            return scenario
    topic = db.get(Topic, session.topic_id)
    # Every earlier scenario is something to avoid, so the transfer can't repeat one.
    used = db.scalars(select(Scenario).where(Scenario.session_id == session_id)).all()
    generated = generate_scenario(topic.name, call_model, avoid_contexts=[s.text[:120] for s in used])
    return save_scenario(db, session_id, "transfer", generated)


def submit_transfer(db: DBSession, session_id: str, scenario_id: str, answer: str, call_model: ModelCall) -> dict:
    _get_session(db, session_id)
    scenario = db.get(Scenario, scenario_id)
    if scenario is None or scenario.session_id != session_id or scenario.scenario_type != "transfer":
        raise NotFound("transfer check not found")
    return summarize(scenario, _evaluate(db, scenario, answer, call_model))