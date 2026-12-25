import json

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.models import Base, LearningSession, Scenario, Topic
from app.scenario_generator import ScenarioError, generate_scenario, save_scenario
from app.schemas import CATEGORIES


def draft(counts=None):
    counts = counts or {}
    criteria = []
    for c in CATEGORIES:
        n = counts.get(c, 2)
        criteria += [{"category": c, "text": f"{c} criterion number {i} is checked"} for i in range(1, n + 1)]
    return json.dumps({
        "scenario": "A food delivery app stores fifty thousand restaurants and users search them by ID every second.",
        "question": "Which structure would you choose, and why?",
        "criteria": criteria,
    })


class FakeModel:
    def __init__(self, replies):
        self.replies = list(replies)
        self.prompts = []

    def __call__(self, system, user):
        self.prompts.append(user)
        return self.replies.pop(0)


def test_valid_draft_gets_code_assigned_ids():
    generated = generate_scenario("Algorithms", FakeModel([draft()]))
    ids = [c.id for c in generated.rubric.criteria]
    assert ids == [f"{c}_{i}" for c in CATEGORIES for i in (1, 2)]


def test_wrong_criteria_counts_are_retried_then_rejected():
    bad = draft({"concept": 4, "accuracy": 0})
    model = FakeModel([bad, bad])
    try:
        generate_scenario("Algorithms", model)
        assert False, "expected ScenarioError"
    except ScenarioError:
        pass
    assert len(model.prompts) == 2


def test_malformed_reply_is_retried_once():
    model = FakeModel(["not json", draft()])
    generated = generate_scenario("Algorithms", model)
    assert len(model.prompts) == 2
    assert "previous reply was rejected" in model.prompts[1]
    assert len(generated.rubric.criteria) == 8


def test_avoided_contexts_are_passed_to_the_model():
    model = FakeModel([draft()])
    generate_scenario("Algorithms", model, avoid_contexts=["food delivery app"])
    assert "Avoid these settings" in model.prompts[0]
    assert "food delivery app" in model.prompts[0]


def test_saved_scenario_keeps_its_rubric():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    db = sessionmaker(bind=engine, expire_on_commit=False)()
    db.add(Topic(id="algorithms", name="Algorithms", description=""))
    db.add(LearningSession(id="s1", topic_id="algorithms"))
    db.commit()
    generated = generate_scenario("Algorithms", FakeModel([draft()]))
    row = save_scenario(db, "s1", "assessment", generated)
    saved = db.get(Scenario, row.id)
    assert len(saved.rubric["criteria"]) == 8
