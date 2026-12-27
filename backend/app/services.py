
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
from .models import (
    Evaluation,
    LearningSession,
    MixedPracticePlan,
    Retest,
    Scenario,
    Submission,
    Topic,
)
from .scenario_generator import generate_mixed_scenario, generate_scenario, save_scenario
from .schemas import CATEGORIES, Rubric
from .scoring import ASSESSMENT_CRITERION, _points, score_assessment, score_retest, score_scenario


FEEDBACK_SYSTEM_PROMPT = """You are writing short feedback for a learner after their answer was marked.
Be encouraging, specific, and brief.

Write exactly three sentences:
1. Name the weakest category in plain words.
2. Explain what the learner's answer was missing for the criterion named in the input, pointing to their quoted line if one is given.
3. Give one concrete next step for the retest.

Do not mention scores. Do not add a greeting or closing.

Return JSON only:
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
        .where(
            Scenario.session_id == session_id,
            Scenario.scenario_type == "assessment",
        )
        .order_by(Scenario.created_at)
    ).all()

    return rows if db.get(MixedPracticePlan, session_id) else rows[-2:]


def _serialize_mark(mark: CheckedMark) -> dict:
    """Convert a checked criterion into JSON-safe stored data."""

    return {
        "id": mark.criterion_id,
        "category": mark.category,
        "status": mark.status,
        "quote": mark.quote,
        "flags": list(mark.flags),
        "explanation": mark.explanation,
        "demonstrated": mark.demonstrated,
        "missing": mark.missing,
        "error_type": mark.error_type,
        "suggestion": mark.suggestion,
        "improved_example": mark.improved_example,
    }


def _deserialize_mark(mark: dict) -> CheckedMark:
    """Reconstruct a checked criterion, including older stored records."""

    return CheckedMark(
        criterion_id=mark["id"],
        category=mark["category"],
        status=mark["status"],
        quote=mark.get("quote"),
        flags=tuple(mark.get("flags", [])),
        explanation=mark.get("explanation", ""),
        demonstrated=mark.get("demonstrated", ""),
        missing=mark.get("missing", ""),
        error_type=mark.get("error_type", "none"),
        suggestion=mark.get("suggestion", ""),
        improved_example=mark.get("improved_example", ""),
    )


def _stored_evaluation(
    db: DBSession,
    scenario: Scenario,
):
    """Get the latest submission and evaluation for a scenario."""

    return db.execute(
        select(Submission, Evaluation)
        .join(Evaluation, Evaluation.submission_id == Submission.id)
        .where(Submission.scenario_id == scenario.id)
        .order_by(Submission.submitted_at.desc())
    ).first()


def _stored_marks(
    db: DBSession,
    scenario: Scenario,
) -> list[CheckedMark] | None:

    stored = _stored_evaluation(db, scenario)

    if stored is None:
        return None

    _, evaluation = stored

    return [
        _deserialize_mark(mark)
        for mark in evaluation.marks
    ]


def get_latest_result(db: DBSession, session_id: str):
    scenarios = _assessment_scenarios(db, session_id)
    marks = [_stored_marks(db, scenario) for scenario in scenarios]

    if len(scenarios) < 2 or any(mark is None for mark in marks):
        raise ValueError("finish the assessment before starting a retest")

    return score_assessment(marks)


def list_topics(db: DBSession):
    return db.scalars(select(Topic).order_by(Topic.name)).all()



def start_session(
    db: DBSession,
    topic_id: str,
    call_model: ModelCall,
    subtopic_name: str | None = None,
):
    topic = db.get(Topic, topic_id)

    if topic is None:
        raise NotFound("topic not found")

    session = LearningSession(
        id=str(uuid.uuid4()),
        topic_id=topic.id,
        subtopic=subtopic_name,
    )

    db.add(session)
    db.commit()

    generated = generate_scenario(
        topic.name,
        call_model,
        subtopic_name=subtopic_name,
    )

    return session, save_scenario(
        db,
        session.id,
        "opening",
        generated,
        subtopic_name=subtopic_name,
    )



def record_challenge(
    db: DBSession,
    session_id: str,
    scenario_id: str,
    answer: str,
) -> None:
    """Saves the learner's opening attempt for their history."""

    _get_session(db, session_id)

    scenario = db.get(Scenario, scenario_id)

    if (
        scenario is None
        or scenario.session_id != session_id
        or scenario.scenario_type != "opening"
    ):
        raise NotFound("challenge not found")

    db.add(
        Submission(
            id=str(uuid.uuid4()),
            scenario_id=scenario_id,
            answer=answer,
        )
    )

    db.commit()



def create_assessment(
    db: DBSession,
    session_id: str,
    call_model: ModelCall,
) -> list[Scenario]:

    session = _get_session(db, session_id)
    topic = db.get(Topic, session.topic_id)
    plan = db.get(MixedPracticePlan, session.id)

    # MIXED PRACTICE ONLY
    if plan:
        existing = db.scalars(
            select(Scenario)
            .where(
                Scenario.session_id == session.id,
                Scenario.scenario_type == "assessment",
            )
            .order_by(Scenario.created_at)
        ).all()

        selected_subtopics = list(plan.subtopics)

        # Reuse the three integrated scenarios when revisiting.
        if (
            len(existing) == 3
            and all(
                row.rubric.get("_mixed_practice") is True
                and row.rubric.get("_subtopics") == selected_subtopics
                and row.rubric.get("_criterion_subtopics")
                for row in existing
            )
        ):
            return existing

        # Never overwrite scenarios that already have learner submissions.
        if existing:
            submitted_ids = set(
                db.scalars(
                    select(Submission.scenario_id).where(
                        Submission.scenario_id.in_(
                            [row.id for row in existing]
                        )
                    )
                ).all()
            )

            if submitted_ids:
                raise ValueError(
                    "This Mixed Practice session already has submitted "
                    "answers. Existing scenarios cannot be replaced."
                )

            raise ValueError(
                "This Mixed Practice session contains scenarios from "
                "the previous format. Start a new Mixed Practice session "
                "to generate three integrated scenarios."
            )

        generated_rows = []
        used_contexts = []

        for _ in range(3):
            mixed_generated = generate_mixed_scenario(
                topic.name,
                selected_subtopics,
                call_model,
                avoid_contexts=used_contexts,
            )

            row = save_scenario(
                db,
                session.id,
                "assessment",
                mixed_generated.generated,
            )

            # Store Mixed Practice-specific metadata.
            row.rubric = {
                **row.rubric,
                "_mixed_practice": True,
                "_subtopics": selected_subtopics,
                "_criterion_subtopics": (
                    mixed_generated.criterion_subtopics
                ),
            }

            db.add(row)
            db.commit()

            generated_rows.append(row)

            used_contexts.append(
                mixed_generated.generated.scenario[:120]
            )

        return generated_rows

    # NORMAL ASSESSMENT — KEEP EXISTING BEHAVIOUR
    first = generate_scenario(
        topic.name,
        call_model,
        subtopic_name=session.subtopic,
    )

    second = generate_scenario(
        topic.name,
        call_model,
        avoid_contexts=[first.scenario[:120]],
        subtopic_name=session.subtopic,
    )

    return [
        save_scenario(
            db,
            session.id,
            "assessment",
            first,
            subtopic_name=session.subtopic,
        ),
        save_scenario(
            db,
            session.id,
            "assessment",
            second,
            subtopic_name=session.subtopic,
        ),
    ]





def _evaluate(
    db: DBSession,
    scenario: Scenario,
    answer: str,
    call_model: ModelCall,
) -> list[CheckedMark]:

    rubric = Rubric.model_validate(scenario.rubric)

    marks = evaluate_answer(
        rubric,
        scenario.text,
        scenario.question,
        answer,
        call_model,
    )

    category_scores = score_scenario(marks)
    total = sum(category_scores.values())

    weakest = min(
        CATEGORIES,
        key=lambda category: (
            category_scores[category],
            CATEGORIES.index(category),
        ),
    )

    submission = Submission(
        id=str(uuid.uuid4()),
        scenario_id=scenario.id,
        answer=answer,
    )

    db.add(submission)
    db.flush()

    evaluation = Evaluation(
        id=str(uuid.uuid4()),
        submission_id=submission.id,
        marks=[_serialize_mark(mark) for mark in marks],
        category_scores=category_scores,
        total=total,
        weakest=weakest,
        provisional=any(
            mark.status == "unclear"
            for mark in marks
        ),
    )

    db.add(evaluation)
    db.commit()

    return marks


def _feedback(
    weakest: str,
    evidence: list[dict],
    call_model: ModelCall,
) -> str:

    gap = evidence[0] if evidence else None

    if gap is None:
        prompt = (
            f"Weakest category: {weakest}\n"
            "Criterion not fully met: none\n"
            "Quote from the learner's answer: none"
        )
    else:
        prompt = (
            f"Weakest category: {weakest}\n"
            f"Criterion not fully met: {gap['criterion']}\n"
            f"Quote from the learner's answer: "
            f"{gap['quote'] or 'none'}"
        )

    fallback = (
        f"Your weakest area is {weakest}. "
        "Review the criteria and explain your reasoning clearly. "
        "Then try a new scenario to strengthen your understanding."
    )

    try:
        reply = json.loads(
            call_model(FEEDBACK_SYSTEM_PROMPT, prompt)
        )

        feedback = reply.get("feedback", "")

        return str(feedback).strip() or fallback

    except Exception as exc:
        # Feedback is a convenience; a failure must not hide the score.
        print(f"[feedback] using fallback: {exc!r}")
        return fallback


def _criterion_breakdown(
    scenarios: list[Scenario],
    scenario_marks: list[list[CheckedMark]],
) -> list[dict]:
    """Build criterion-level explanations and deterministic point awards."""

    breakdown = []

    scenario_count = len(scenarios)

    if scenario_count == 0:
        return breakdown

    # Each category has two criteria in every scenario.
    # Each category is worth 25 points across the full assessment.
    points_per_criterion = 25 / (2 * scenario_count)

    for situation, (scenario, marks) in enumerate(
        zip(scenarios, scenario_marks),
        start=1,
    ):
        rubric = Rubric.model_validate(scenario.rubric)
        criteria = {
            criterion.id: criterion
            for criterion in rubric.criteria
        }

        for mark in marks:
            criterion = criteria[mark.criterion_id]

            multiplier = {
                "present": 1.0,
                "partial": 0.5,
                "absent": 0.0,
                "unclear": 0.0,
            }[mark.status]

            earned = round(
                points_per_criterion * multiplier,
                3,
            )

            breakdown.append({
                "situation": situation,
                "scenario_title": scenario.text,
                "subtopic": scenario.rubric.get("_subtopic"),
                "criterion_id": mark.criterion_id,
                "criterion": criterion.text,
                "category": mark.category,
                "status": mark.status,
                "quote": mark.quote,
                "explanation": mark.explanation,
                "demonstrated": mark.demonstrated,
                "missing": mark.missing,
                "error_type": mark.error_type,
                "suggestion": mark.suggestion,
                "improved_example": mark.improved_example,
                "points_earned": earned,
                "points_possible": round(points_per_criterion, 3),
                "flags": list(mark.flags),
            })

    return breakdown



def submit_assessment(
    db: DBSession,
    session_id: str,
    answers: dict[str, str],
    call_model: ModelCall,
):
    _get_session(db, session_id)

    scenarios = _assessment_scenarios(db, session_id)

    if (
        len(scenarios) < 2
        or set(answers) != {scenario.id for scenario in scenarios}
    ):
        raise ValueError(
            "answers must cover every current assessment scenario"
        )

    scenario_marks = [
        _evaluate(
            db,
            scenario,
            answers[scenario.id],
            call_model,
        )
        for scenario in scenarios
    ]

    result = score_assessment(scenario_marks)

    evidence = []

    for number, (scenario, marks) in enumerate(
        zip(scenarios, scenario_marks),
        start=1,
    ):
        texts = {
            criterion["id"]: criterion["text"]
            for criterion in scenario.rubric["criteria"]
        }

        for mark in marks:
            if (
                mark.category == result.weakest
                and mark.status != "present"
            ):
                evidence.append({
                    "situation": number,
                    "criterion": texts[mark.criterion_id],
                    "status": mark.status,
                    "quote": mark.quote,
                })

    feedback = _feedback(
        result.weakest,
        evidence,
        call_model,
    )

    # Save feedback in the first scenario's evaluation.
    stored = _stored_evaluation(db, scenarios[0])

    if stored is not None:
        _, evaluation = stored
        evaluation.feedback = feedback
        db.commit()


    subtopic_totals = {}
    subtopic_counts = {}

    for scenario, marks in zip(scenarios, scenario_marks):
        rubric = scenario.rubric

        # NORMAL ASSESSMENT — PRESERVE EXISTING SCORING
        subtopic = rubric.get("_subtopic")

        if subtopic:
            subtopic_totals[subtopic] = (
                sum(score_scenario(marks).values()) * 2
            )
            subtopic_counts[subtopic] = 1
            continue

        # MIXED PRACTICE — SCORE CRITERIA BY SUBTOPIC
        if rubric.get("_mixed_practice") is True:
            criterion_subtopics = rubric.get(
                "_criterion_subtopics", {}
            )

            criterion_scores = {}

            for mark in marks:
                criterion = next(
                    (
                        item
                        for item in rubric["criteria"]
                        if item["id"] == mark.criterion_id
                    ),
                    None,
                )

                if criterion is None:
                    continue

                criterion_scores[mark.criterion_id] = (
                    mark, criterion
                )

            for criterion_id, assigned_subtopics in (
                criterion_subtopics.items()
            ):
                item = criterion_scores.get(criterion_id)

                if item is None:
                    continue

                mark, criterion = item

                # Each criterion contributes equally within its category.
                points = _points(mark, ASSESSMENT_CRITERION)

                for name in assigned_subtopics:
                    subtopic_totals[name] = (
                        subtopic_totals.get(name, 0.0) + float(points)
                    )
                    subtopic_counts[name] = (
                        subtopic_counts.get(name, 0) + 1
                    )

    subtopic_scores = {
        name: round(
            subtopic_totals[name] / subtopic_counts[name] * 16,
            1,
        )
        for name in subtopic_totals
        if subtopic_counts[name]
    }

    breakdown = _criterion_breakdown(
        scenarios,
        scenario_marks,
    )

    return (
        result,
        feedback,
        evidence,
        subtopic_scores,
        breakdown,
    )



def session_results(
    db: DBSession,
    session_id: str,
) -> dict:

    _get_session(db, session_id)

    scenarios = _assessment_scenarios(db, session_id)

    stored_marks = [
        _stored_marks(db, scenario)
        for scenario in scenarios
    ]

    complete = (
        len(scenarios) >= 2
        and all(marks is not None for marks in stored_marks)
    )

    if complete:
        assessment = score_assessment(stored_marks)

        breakdown = _criterion_breakdown(
            scenarios,
            stored_marks,
        )

        # Rebuild evidence from saved evaluation marks.
        evidence = []

        for number, (scenario, marks) in enumerate(
            zip(scenarios, stored_marks),
            start=1,
        ):
            texts = {
                criterion["id"]: criterion["text"]
                for criterion in scenario.rubric["criteria"]
            }

            for mark in marks:
                if (
                    mark.category == assessment.weakest
                    and mark.status != "present"
                ):
                    evidence.append({
                        "situation": number,
                        "criterion": texts[mark.criterion_id],
                        "status": mark.status,
                        "quote": mark.quote,
                    })

        # Feedback was saved with the first scenario's evaluation.
        first_stored = _stored_evaluation(db, scenarios[0])
        feedback = (
            first_stored[1].feedback
            if first_stored is not None
            else None
        )

        assessment_out = {
            **asdict(assessment),
            "provisional": assessment.provisional,
            "feedback": feedback,
            "evidence": evidence,
            "criterion_breakdown": breakdown,
        }
    else:
        assessment_out = None
        breakdown = []


    retests = db.scalars(
        select(Retest)
        .where(Retest.session_id == session_id)
        .order_by(Retest.submitted_at)
    ).all()

    subtopic_totals = {}
    subtopic_counts = {}

    for scenario, marks in zip(scenarios, stored_marks):
        if not marks:
            continue

        rubric = scenario.rubric

        # NORMAL ASSESSMENT — preserve existing scoring.
        subtopic = rubric.get("_subtopic")

        if subtopic:
            subtopic_totals[subtopic] = (
                sum(score_scenario(marks).values()) * 2
            )
            subtopic_counts[subtopic] = 1
            continue

        # MIXED PRACTICE — rebuild scores from saved criterion mappings.
        if rubric.get("_mixed_practice") is True:
            criterion_subtopics = rubric.get(
                "_criterion_subtopics", {}
            )

            criterion_scores = {}

            for mark in marks:
                criterion = next(
                    (
                        item
                        for item in rubric["criteria"]
                        if item["id"] == mark.criterion_id
                    ),
                    None,
                )

                if criterion is None:
                    continue

                criterion_scores[mark.criterion_id] = (
                    mark,
                    criterion,
                )

            for criterion_id, assigned_subtopics in (
                criterion_subtopics.items()
            ):
                item = criterion_scores.get(criterion_id)

                if item is None:
                    continue

                mark, criterion = item

                points = _points(
                    mark,
                    ASSESSMENT_CRITERION,
                )

                for name in assigned_subtopics:
                    subtopic_totals[name] = (
                        subtopic_totals.get(name, 0.0)
                        + float(points)
                    )

                    subtopic_counts[name] = (
                        subtopic_counts.get(name, 0)
                        + 1
                    )

    subtopic_scores = {
        name: round(
            subtopic_totals[name] / subtopic_counts[name] * 16,
            1,
        )
        for name in subtopic_totals
        if subtopic_counts[name]
    }

    return {
        "assessment": assessment_out,
        "subtopic_scores": subtopic_scores,
        "criterion_breakdown": breakdown,
        "retests": [
            {
                "category": retest.category,
                "original": retest.original_score,
                "retest": retest.retest_score,
                "improvement": retest.improvement,
            }
            for retest in retests
        ],
    }



def create_retest(
    db: DBSession,
    session_id: str,
    call_model: ModelCall,
) -> Scenario:

    session = _get_session(db, session_id)
    topic = db.get(Topic, session.topic_id)

    weakest = get_latest_result(db, session_id).weakest

    avoid = [
        scenario.text[:120]
        for scenario in _assessment_scenarios(db, session_id)
    ]

    generated = generate_scenario(
        topic.name,
        call_model,
        avoid_contexts=avoid,
        subtopic_name=session.subtopic,
    )

    return save_scenario(
        db,
        session_id,
        "retest",
        generated,
        category=weakest,
        subtopic_name=session.subtopic,
    )



def submit_retest(
    db: DBSession,
    session_id: str,
    scenario_id: str,
    answer: str,
    call_model: ModelCall,
):

    _get_session(db, session_id)

    scenario = db.get(Scenario, scenario_id)

    if (
        scenario is None
        or scenario.session_id != session_id
        or scenario.scenario_type != "retest"
    ):
        raise NotFound("retest not found")

    category = scenario.category

    original = get_latest_result(
        db,
        session_id,
    ).category_scores[category]

    marks = _evaluate(
        db,
        scenario,
        answer,
        call_model,
    )

    weak_marks = [
        mark
        for mark in marks
        if mark.category == category
    ]

    outcome = score_retest(
        category,
        weak_marks,
        original,
    )

    db.add(
        Retest(
            id=str(uuid.uuid4()),
            session_id=session_id,
            category=category,
            original_score=outcome.original,
            retest_score=outcome.score,
            improvement=outcome.improvement,
        )
    )

    db.commit()

    rubric = Rubric.model_validate(scenario.rubric)

    texts = {
        criterion.id: criterion.text
        for criterion in rubric.criteria
    }

    evidence = [
        {
            "criterion": texts[mark.criterion_id],
            "status": mark.status,
            "quote": mark.quote,
            "explanation": mark.explanation,
            "demonstrated": mark.demonstrated,
            "missing": mark.missing,
            "error_type": mark.error_type,
            "suggestion": mark.suggestion,
            "improved_example": mark.improved_example,
        }
        for mark in weak_marks
    ]

    return outcome, evidence


def create_lessons(
    db: DBSession,
    session_id: str,
    call_model: ModelCall,
):

    session = _get_session(db, session_id)
    topic = db.get(Topic, session.topic_id)

    opening = db.scalars(
        select(Scenario)
        .where(
            Scenario.session_id == session_id,
            Scenario.scenario_type == "opening",
        )
        .order_by(Scenario.created_at.desc())
    ).first()

    return generate_lessons(
    topic.name,
    opening.text if opening else "",
    call_model,
    subtopic_name=session.subtopic,
)