"""Application logic for sessions, assessments, lessons, and retests.

Routes in main.py stay thin and call these functions.
"""
import json
import uuid
from dataclasses import asdict

from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

from .evaluator import ModelCall, evaluate_answer
from .evidence import CheckedMark
from .lessons import generate_lessons
from .models import Evaluation, LearningSession, MixedPracticePlan, Retest, Scenario, Submission, Topic
from .scenario_generator import generate_scenario, save_scenario
from .schemas import CATEGORIES, Rubric
from .scoring import score_assessment, score_retest, score_scenario

FEEDBACK_SYSTEM_PROMPT = """You are writing short feedback for a learner after their answer was marked.
Be encouraging, specific, and brief.

Write exactly three sentences:
1. Name the weakest category in plain words.
2. Explain what the learner's answer was missing for the criterion named in the input, pointing to their quoted line if one is given. Do not give the full answer.
3. Give one concrete next step for the retest.

Do not give the correct answer. Do not mention scores. Do not add a greeting or closing.

Return JSON only, in this shape:
{"feedback": "<the three sentences>"}"""


class NotFound(Exception):
    """A session, topic, or scenario doesn't exist."""


def _get_session(db: DBSession, session_id: str) -> LearningSession:
    session = db.get(LearningSession, session_id)
    if session is None:
        raise NotFound("session not found")
    return session


def _assessment_scenarios(db: DBSession, session_id: str) -> list[Scenario]:
    rows = db.scalars(
        select(Scenario)
        .where(Scenario.session_id == session_id, Scenario.scenario_type == "assessment")
        .order_by(Scenario.created_at)
    ).all()
    return rows if db.get(MixedPracticePlan, session_id) else rows[-2:]


def _stored_marks(db: DBSession, scenario: Scenario) -> list[CheckedMark] | None:
    row = db.scalars(
        select(Evaluation)
        .join(Submission, Evaluation.submission_id == Submission.id)
        .where(Submission.scenario_id == scenario.id)
        .order_by(Submission.submitted_at.desc())
    ).first()
    if row is None:
        return None
    return [
        CheckedMark(m["id"], m["category"], m["status"], m["quote"], tuple(m["flags"]))
        for m in row.marks
    ]


def get_latest_result(db: DBSession, session_id: str):
    scenarios = _assessment_scenarios(db, session_id)
    marks = [_stored_marks(db, s) for s in scenarios]
    if len(scenarios) < 2 or any(m is None for m in marks):
        raise ValueError("finish the assessment before starting a retest")
    return score_assessment(marks)


def list_topics(db: DBSession):
    return db.scalars(select(Topic).order_by(Topic.name)).all()


def start_session(db: DBSession, topic_id: str, call_model: ModelCall):
    topic = db.get(Topic, topic_id)
    if topic is None:
        raise NotFound("topic not found")
    session = LearningSession(id=str(uuid.uuid4()), topic_id=topic.id)
    db.add(session)
    db.commit()
    generated = generate_scenario(topic.name, call_model)
    return session, save_scenario(db, session.id, "opening", generated)


def record_challenge(db: DBSession, session_id: str, scenario_id: str, answer: str) -> None:
    """Saves the learner's opening attempt for their history. checks.py scores it."""
    _get_session(db, session_id)
    scenario = db.get(Scenario, scenario_id)
    if scenario is None or scenario.session_id != session_id or scenario.scenario_type != "opening":
        raise NotFound("challenge not found")
    db.add(Submission(id=str(uuid.uuid4()), scenario_id=scenario_id, answer=answer))
    db.commit()


def create_assessment(db: DBSession, session_id: str, call_model: ModelCall) -> list[Scenario]:
    session = _get_session(db, session_id)
    topic = db.get(Topic, session.topic_id)
    plan = db.get(MixedPracticePlan, session.id)
    if plan:
        existing = db.scalars(
            select(Scenario)
            .where(Scenario.session_id == session.id, Scenario.scenario_type == "assessment")
            .order_by(Scenario.created_at)
        ).all()
        if len(existing) == len(plan.subtopics) and all(row.rubric.get("_subtopic") for row in existing):
            return existing
        generated_rows = []
        for subtopic in plan.subtopics:
            generated = generate_scenario(topic.name, call_model, subtopic_name=subtopic)
            generated_rows.append(save_scenario(db, session.id, "assessment", generated, subtopic_name=subtopic))
        return generated_rows

    first = generate_scenario(topic.name, call_model)
    second = generate_scenario(topic.name, call_model, avoid_contexts=[first.scenario[:120]])
    return [save_scenario(db, session.id, "assessment", first), save_scenario(db, session.id, "assessment", second)]



def _evaluate(
    db: DBSession,
    scenario: Scenario,
    answer: str,
    call_model: ModelCall,
) -> list[CheckedMark]:
    marks = evaluate_answer(
        Rubric.model_validate(scenario.rubric),
        scenario.text,
        scenario.question,
        answer,
        call_model,
    )

    category_scores = score_scenario(marks)
    total = sum(category_scores.values())
    weakest = min(
        CATEGORIES,
        key=lambda c: (category_scores[c], CATEGORIES.index(c)),
    )

    submission = Submission(
        id=str(uuid.uuid4()),
        scenario_id=scenario.id,
        answer=answer,
    )

    db.add(submission)

    # Ensure the submission is inserted before creating its evaluation.
    db.flush()

    evaluation = Evaluation(
        id=str(uuid.uuid4()),
        submission_id=submission.id,
        marks=[
            {
                "id": m.criterion_id,
                "category": m.category,
                "status": m.status,
                "quote": m.quote,
                "flags": list(m.flags),
            }
            for m in marks
        ],
        category_scores=category_scores,
        total=total,
        weakest=weakest,
        provisional=any(m.status == "unclear" for m in marks),
    )

    db.add(evaluation)
    db.commit()

    return marks



def _feedback(weakest: str, evidence: list[dict], call_model: ModelCall) -> str:
    gap = evidence[0] if evidence else None
    if gap is None:
        prompt = f"Weakest category: {weakest}\nCriterion not fully met: none\nQuote from the learner's answer: none"
    else:
        prompt = (
            f"Weakest category: {weakest}\n"
            f"Criterion not fully met: {gap['criterion']}\n"
            f"Quote from the learner's answer: {gap['quote'] or 'none'}"
        )
    fallback = f"Your weakest area is {weakest}. Reread the scenario and state one clear reason for your answer."
    try:
        reply = json.loads(call_model(FEEDBACK_SYSTEM_PROMPT, prompt))
        return str(reply["feedback"]).strip() or fallback
    except Exception as exc:  # feedback is a convenience; a failure must not hide the score
        print(f"[feedback] using fallback: {exc!r}")
        return fallback


def submit_assessment(db: DBSession, session_id: str, answers: dict[str, str], call_model: ModelCall):
    _get_session(db, session_id)
    scenarios = _assessment_scenarios(db, session_id)
    if len(scenarios) < 2 or set(answers) != {s.id for s in scenarios}:
        raise ValueError("answers must cover every current assessment scenario")
    scenario_marks = [_evaluate(db, s, answers[s.id], call_model) for s in scenarios]
    result = score_assessment(scenario_marks)
    evidence = []
    for number, (scenario, marks) in enumerate(zip(scenarios, scenario_marks), start=1):
        texts = {c["id"]: c["text"] for c in scenario.rubric["criteria"]}
        for m in marks:
            if m.category == result.weakest and m.status != "present":
                evidence.append({
                    "situation": number,
                    "criterion": texts[m.criterion_id],
                    "status": m.status,
                    "quote": m.quote,
                })
    feedback = _feedback(result.weakest, evidence, call_model)
    subtopic_scores = {}
    for scenario, marks in zip(scenarios, scenario_marks):
        subtopic = scenario.rubric.get("_subtopic")
        if subtopic:
            # One scenario contributes a score out of 100 for its selected subtopic.
            subtopic_scores[subtopic] = round(sum(score_scenario(marks).values()) * 2, 1)
    return result, feedback, evidence, subtopic_scores


def session_results(db: DBSession, session_id: str) -> dict:
    _get_session(db, session_id)
    try:
        assessment = get_latest_result(db, session_id)
        assessment_out = {**asdict(assessment), "provisional": assessment.provisional}
    except ValueError:
        assessment_out = None
    retests = db.scalars(
        select(Retest).where(Retest.session_id == session_id).order_by(Retest.submitted_at)
    ).all()
    subtopic_scores = {}
    for scenario in _assessment_scenarios(db, session_id):
        subtopic = scenario.rubric.get("_subtopic")
        marks = _stored_marks(db, scenario)
        if subtopic and marks:
            subtopic_scores[subtopic] = round(sum(score_scenario(marks).values()) * 2, 1)
    return {
        "assessment": assessment_out,
        "subtopic_scores": subtopic_scores,
        "retests": [
            {"category": r.category, "original": r.original_score,
             "retest": r.retest_score, "improvement": r.improvement}
            for r in retests
        ],
    }


def create_retest(db: DBSession, session_id: str, call_model: ModelCall) -> Scenario:
    session = _get_session(db, session_id)
    topic = db.get(Topic, session.topic_id)
    weakest = get_latest_result(db, session_id).weakest
    avoid = [s.text[:120] for s in _assessment_scenarios(db, session_id)]
    generated = generate_scenario(topic.name, call_model, avoid_contexts=avoid)
    return save_scenario(db, session_id, "retest", generated, category=weakest)


def submit_retest(db: DBSession, session_id: str, scenario_id: str, answer: str, call_model: ModelCall):
    _get_session(db, session_id)
    scenario = db.get(Scenario, scenario_id)
    if scenario is None or scenario.session_id != session_id or scenario.scenario_type != "retest":
        raise NotFound("retest not found")
    category = scenario.category
    original = get_latest_result(db, session_id).category_scores[category]
    marks = _evaluate(db, scenario, answer, call_model)
    weak_marks = [m for m in marks if m.category == category]
    outcome = score_retest(category, weak_marks, original)
    db.add(Retest(
        id=str(uuid.uuid4()),
        session_id=session_id,
        category=category,
        original_score=outcome.original,
        retest_score=outcome.score,
        improvement=outcome.improvement,
    ))
    db.commit()
    texts = {c["id"]: c["text"] for c in scenario.rubric["criteria"]}
    evidence = [
        {"criterion": texts[m.criterion_id], "status": m.status, "quote": m.quote}
        for m in weak_marks
        if m.status != "present"
    ]
    return outcome, evidence


def create_lessons(db: DBSession, session_id: str, call_model: ModelCall):
    session = _get_session(db, session_id)
    topic = db.get(Topic, session.topic_id)
    opening = db.scalars(
        select(Scenario)
        .where(Scenario.session_id == session_id, Scenario.scenario_type == "opening")
        .order_by(Scenario.created_at.desc())
    ).first()
    return generate_lessons(topic.name, opening.text if opening else "", call_model)