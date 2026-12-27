import json
import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import get_db, seed_topics
from app.main import app, get_model_call
from app.models import Base
from app.schemas import CATEGORIES

ANSWER = "A hash map gives average O(1) lookup, so it is fast for IDs."

LESSON = {
    "title": "Hash tables",
    "explanation": "A hash table computes a position for each key. Lookups jump straight to that position. The cost stays roughly the same as the table grows.",
    "real_example": "A login system checks whether a username exists among millions of accounts on every sign-in.",
    "check_question": "Which structure would you choose for a login system, and why?",
    "key_point": "Hash tables give average constant-time lookup, which doesn't grow with the number of items.",
}

mixed_scenario_count = 0

def fake_model(system, user):
    # MIXED PRACTICE: return the new integrated scenario format.
    if "MIXED PRACTICE REQUIREMENTS" in user:
        criteria = [
            {"category": c, "text": f"{c} check {i} is met"}
            for c in CATEGORIES
            for i in (1, 2)
        ]

        selected = re.findall(
            r"^- (.+)$",
            user,
            re.MULTILINE,
        )

        selected = [
            name.strip()
            for name in selected
            if name.strip()
        ]

        criterion_subtopics = {}
        counts = {category: 0 for category in CATEGORIES}

        for criterion in criteria:
            category = criterion["category"]
            counts[category] += 1

            criterion_id = f"{category}_{counts[category]}"

            # Distribute selected subtopics across the criteria.
            criterion_subtopics[criterion_id] = [
                selected[
                    (len(criterion_subtopics) % len(selected))
                ]
            ]

        # Ensure every selected subtopic is covered.
        for index, name in enumerate(selected):
            criterion_id = list(criterion_subtopics.keys())[
                index % len(criterion_subtopics)
            ]

            if name not in criterion_subtopics[criterion_id]:
                criterion_subtopics[criterion_id].append(name)

        global mixed_scenario_count
        questions = [
            "How would you organize restaurant records and support fast searches?",
            "How would you manage incoming orders and process them efficiently?",
            "How would you represent delivery routes and connect related locations?",
        ]
        question = questions[mixed_scenario_count % len(questions)]
        mixed_scenario_count += 1

        return json.dumps({
            "scenario": (
                "A food delivery platform manages restaurants, "
                "customer orders and delivery routes using several "
                "interconnected data structures."
            ),
            "question": question,
            "criteria": criteria,
            "criterion_subtopics": criterion_subtopics,
        })

    # NORMAL ASSESSMENT: preserve the existing response format.
    if "Create one realistic engineering practice scenario" in system:
        criteria = [
            {"category": c, "text": f"{c} check {i} is met"}
            for c in CATEGORIES
            for i in (1, 2)
        ]

        return json.dumps({
            "scenario": "A food delivery app stores fifty thousand restaurants and users search them by ID every second.",
            "question": "Which structure would you choose, and why?",
            "criteria": criteria,
        })

    if "You write three short lessons" in system:
        return json.dumps({
            "lessons": [
                dict(LESSON, title=f"Lesson {i}")
                for i in (1, 2, 3)
            ]
        })

    if "You are a strict but fair technical answer evaluator" in system:
        ids = re.findall(r"- id: (\S+) \|", user)

        return json.dumps({
            "marks": [
                {
                    "id": criterion_id,
                    "status": "absent",
                    "quote": None,
                    "explanation": "The answer does not demonstrate this criterion.",
                    "demonstrated": "",
                    "missing": "The required technical information is missing.",
                    "error_type": "incomplete",
                    "suggestion": "Address this criterion with a specific technical explanation.",
                    "improved_example": "Provide the relevant technical principle and explain why it applies.",
                }
                for criterion_id in ids
            ]
        })

    return "Your weakest area is concept. Reread the scenario and state one clear reason."



@pytest.fixture
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with Session() as db:
        seed_topics(db)

    def override_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_model_call] = lambda: fake_model
    yield TestClient(app, headers={"X-Guest-Id": "guest-test-123"})  # no "with" block, so the real database file is never touched
    app.dependency_overrides.clear()


def test_full_flow_runs_end_to_end(client):
    assert len(client.get("/topics").json()) == 4

    response = client.post("/sessions", json={"topic_id": "algorithms"})

    print("START STATUS:", response.status_code)
    print("START RESPONSE:", response.text)

    start = response.json()
    sid = start["session_id"]
    challenge = client.post(
    f"/sessions/{sid}/challenge",
    json={
        "scenario_id": start["scenario_id"],
        "answer": "I would use a list.",
    },
)

    print("CHALLENGE STATUS:", challenge.status_code)
    print("CHALLENGE RESPONSE:", challenge.text)

    assert challenge.status_code == 200

    scenarios = client.post(f"/sessions/{sid}/assessment").json()["scenarios"]
    assert len(scenarios) == 2
    response = client.post(f"/sessions/{sid}/assessment/submit",
                           json={"answers": {s["id"]: ANSWER for s in scenarios}})
    result = response.json()
    print("STATUS:", response.status_code)
    print("KEYS:", sorted(result.keys()))
    print("BODY:", result)
    assert result["total"] == 0
    assert result["weakest"] == "concept"
    assert result["feedback"]

    retest = client.post(f"/sessions/{sid}/retest").json()
    assert retest["category"] == "concept"
    outcome = client.post(f"/sessions/{sid}/retest/submit",
                          json={"scenario_id": retest["scenario_id"], "answer": ANSWER}).json()
    assert outcome["original"] == 0 and outcome["score"] == 0

    results = client.get(f"/sessions/{sid}/results").json()
    assert results["assessment"]["total"] == 0
    assert len(results["retests"]) == 1
    
    history = client.get("/history").json()
    assert history["stats"]["total_sessions"] == 1
    assert history["stats"]["completed_sessions"] == 1
    assert history["sessions"][0]["session_id"] == sid
    assert history["sessions"][0]["score"] == 0


def test_unknown_session_returns_404(client):
    assert client.get("/sessions/does-not-exist/results").status_code == 404


def test_retest_before_assessment_is_rejected(client):
    sid = client.post("/sessions", json={"topic_id": "dbms"}).json()["session_id"]
    assert client.post(f"/sessions/{sid}/retest").status_code == 400


def test_lessons_return_three_items(client):
    sid = client.post("/sessions", json={"topic_id": "dbms"}).json()["session_id"]
    lessons = client.post(f"/sessions/{sid}/lessons").json()["lessons"]
    assert len(lessons) == 3
    assert all(lesson["key_point"] for lesson in lessons)

def test_transfer_check_is_scored_separately(client):
    start = client.post("/sessions", json={"topic_id": "algorithms"}).json()
    sid = start["session_id"]
    client.post(f"/sessions/{sid}/challenge", json={"scenario_id": start["scenario_id"], "answer": ANSWER})
    scenarios = client.post(f"/sessions/{sid}/assessment").json()["scenarios"]
    client.post(f"/sessions/{sid}/assessment/submit", json={"answers": {s["id"]: ANSWER for s in scenarios}})

    transfer = client.post(f"/sessions/{sid}/transfer").json()
    outcome = client.post(f"/sessions/{sid}/transfer/submit",
                            json={"scenario_id": transfer["scenario_id"], "answer": ANSWER}).json()
    assert outcome["percent"] == 0

    results = client.get(f"/sessions/{sid}/results").json()
    assert results["baseline"]["percent"] == 0
    assert results["transfer"]["percent"] == 0
    assert results["assessment"]["total"] == 0


def test_transfer_scenario_is_never_used_as_an_assessment_scenario(client):
    sid = client.post("/sessions", json={"topic_id": "dbms"}).json()["session_id"]
    transfer = client.post(f"/sessions/{sid}/transfer").json()
    scenarios = client.post(f"/sessions/{sid}/assessment").json()["scenarios"]
    assert transfer["scenario_id"] not in [s["id"] for s in scenarios]


def test_transfer_submit_rejects_unknown_scenario(client):
    sid = client.post("/sessions", json={"topic_id": "dbms"}).json()["session_id"]
    response = client.post(f"/sessions/{sid}/transfer/submit", json={"scenario_id": "nope", "answer": ANSWER})
    assert response.status_code == 404

def test_feedback_uses_the_models_json_reply(client):
    def model(system, user):
    # Let the evaluator receive its normal mock response first.
        if "You are a strict but fair technical answer evaluator" in system:
            return fake_model(system, user)

    # Intercept only the feedback-generation request.
        if "Return JSON only" in system and "feedback" in system:
            return json.dumps({
            "feedback": "Your weakest area is concept. Name the structure first."
        })

        return fake_model(system, user)

    app.dependency_overrides[get_model_call] = lambda: model

    sid = client.post(
        "/sessions",
        json={"topic_id": "algorithms"}
    ).json()["session_id"]

    scenarios = client.post(
        f"/sessions/{sid}/assessment"
    ).json()["scenarios"]

    response = client.post(
        f"/sessions/{sid}/assessment/submit",
        json={"answers": {s["id"]: ANSWER for s in scenarios}}
    )

    print("FEEDBACK TEST STATUS:", response.status_code)
    print("FEEDBACK TEST RESPONSE:", response.text)

    result = response.json()

    assert result["feedback"] == "Your weakest area is concept. Name the structure first."

def test_reloading_the_transfer_page_keeps_the_same_situation(client):
    sid = client.post("/sessions", json={"topic_id": "algorithms"}).json()["session_id"]
    first = client.post(f"/sessions/{sid}/transfer").json()
    second = client.post(f"/sessions/{sid}/transfer").json()
    assert first["scenario_id"] == second["scenario_id"]


def test_subject_specific_mixed_practice_generates_three_integrated_scenarios(client):
    selected = ["Arrays", "Linked Lists", "Trees"]

    started = client.post(
        "/mixed-practice/start",
        json={
            "topic_id": "data-structures",
            "subtopics": selected,
        },
    )

    assert started.status_code == 200

    session = started.json()

    assert session["subtopics"] == selected
    assert session["scenario_count"] == 3

    assessment = client.post(
        f"/sessions/{session['session_id']}/assessment"
    )

    assert assessment.status_code == 200

    scenarios = assessment.json()["scenarios"]

    # Exactly three integrated scenarios.
    assert len(scenarios) == 3

    # Every scenario must cover all selected subtopics.
    for item in scenarios:
        assert item["subtopic"] is None
        assert item["subtopics"] == selected

    # Each scenario must have a unique question.
    assert len({
        item["question"] for item in scenarios
    }) == 3

    # Revisiting must reuse the same scenarios.
    reloaded_response = client.post(
        f"/sessions/{session['session_id']}/assessment"
    )

    assert reloaded_response.status_code == 200

    reloaded = reloaded_response.json()["scenarios"]

    assert [
        item["id"] for item in reloaded
    ] == [
        item["id"] for item in scenarios
    ]

    # Submit answers to all three integrated scenarios.
    submitted = client.post(
        f"/sessions/{session['session_id']}/assessment/submit",
        json={
            "answers": {
                item["id"]: ANSWER
                for item in scenarios
            }
        },
    )

    assert submitted.status_code == 200

    subtopic_scores = submitted.json()["subtopic_scores"]

    assert set(subtopic_scores) == set(selected)

    assert all(
        0 <= value <= 100
        for value in subtopic_scores.values()
    )

    # Results must retain all individual subtopic scores.
    results = client.get(
        f"/sessions/{session['session_id']}/results"
    )

    assert results.status_code == 200

    assert set(
        results.json()["subtopic_scores"]
    ) == set(selected)


def test_mixed_practice_rejects_fewer_than_two_subtopics(client):
    response = client.post("/mixed-practice/start", json={
        "topic_id": "dbms",
        "subtopics": ["SQL"],
    })
    assert response.status_code == 400


def test_mixed_practice_rejects_subtopics_from_another_subject(client):
    response = client.post("/mixed-practice/start", json={
        "topic_id": "dbms",
        "subtopics": ["SQL", "Arrays"],
    })
    assert response.status_code == 400
