"""Generates a scenario, a question, and a fixed rubric for a topic.

The rubric is created together with the scenario and saved with it. The
evaluator later uses only the saved rubric, so it can't invent criteria.
"""
import uuid
from typing import Literal

from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session

from .evaluator import ModelCall
from .models import Scenario
from .schemas import CATEGORIES, Criterion, Rubric

MAX_ATTEMPTS = 2

SYSTEM_PROMPT = """You write one practice scenario for an engineering student.

Rules:
- The scenario is a realistic problem an engineer could face at work. It must not name the concept or hint at which method to use.
- The question asks the learner to choose, decide, or explain, and to give reasons.
- Write exactly eight criteria: two for each category.
  - concept: names the right principle or structure and one key property.
  - reasoning: connects that property to this situation.
  - application: uses the scenario's numbers, constraints, or context.
  - accuracy: calculations, units, and factual claims are correct.
- Each criterion must be checkable in a written answer, in one sentence.
- Each criterion must name something specific the answer has to say. Do not use general qualities such as "is accurate", "is clear", or "avoids errors".
- The scenario is 60 to 100 words.

Return JSON only, in this shape:
{"scenario": "...", "question": "...", "criteria": [{"category": "concept|reasoning|application|accuracy", "text": "..."}]}"""


class ScenarioError(ValueError):
    """The scenario can't be used. Retry once, then report the failure."""


class DraftCriterion(BaseModel):
    category: Literal["concept", "reasoning", "application", "accuracy"]
    text: str = Field(min_length=5)


class DraftScenario(BaseModel):
    scenario: str = Field(min_length=40)
    question: str = Field(min_length=10)
    criteria: list[DraftCriterion]


class GeneratedScenario(BaseModel):
    scenario: str
    question: str
    rubric: Rubric


def assign_ids(criteria: list[DraftCriterion]) -> Rubric:
    """The code assigns IDs (concept_1, concept_2, ...), so the model never chooses them."""
    counts = {cat: 0 for cat in CATEGORIES}
    built = []
    for c in criteria:
        counts[c.category] += 1
        built.append(Criterion(id=f"{c.category}_{counts[c.category]}", category=c.category, text=c.text))
    return Rubric(criteria=built)  # fails unless each category has exactly two


def parse_draft(raw: str) -> GeneratedScenario:
    try:
        draft = DraftScenario.model_validate_json(raw)
        rubric = assign_ids(draft.criteria)
    except ValidationError as exc:
        raise ScenarioError(f"invalid scenario: {exc}") from exc
    return GeneratedScenario(
        scenario=draft.scenario.strip(),
        question=draft.question.strip(),
        rubric=rubric,
    )


def generate_scenario(
    topic_name: str,
    call_model: ModelCall,
    avoid_contexts: list[str] | None = None,
    subtopic_name: str | None = None,
) -> GeneratedScenario:
    avoid = ""
    if avoid_contexts:
        avoid = "\nAvoid these settings, which are already used: " + "; ".join(avoid_contexts)
    focus = f"\nRequired subtopic: {subtopic_name}. The scenario must specifically test this subtopic, not another area of the subject." if subtopic_name else ""
    base_prompt = f"Subject: {topic_name}{focus}{avoid}"

    error: ScenarioError | None = None
    for _ in range(MAX_ATTEMPTS):
        prompt = base_prompt
        if error is not None:
            prompt += f"\n\nYour previous reply was rejected: {error}. Return corrected JSON only."
        try:
            return parse_draft(call_model(SYSTEM_PROMPT, prompt))
        except ScenarioError as exc:
            error = exc
    raise ScenarioError(f"scenario generation failed after {MAX_ATTEMPTS} attempts: {error}")


def save_scenario(
    db: Session,
    session_id: str,
    scenario_type: str,
    generated: GeneratedScenario,
    category: str | None = None,
    subtopic_name: str | None = None,
) -> Scenario:
    row = Scenario(
        id=str(uuid.uuid4()),
        session_id=session_id,
        scenario_type=scenario_type,
        category=category,
        text=generated.scenario,
        question=generated.question,
        rubric={**generated.rubric.model_dump(), **({"_subtopic": subtopic_name} if subtopic_name else {})},
    )
    db.add(row)
    db.commit()
    return row