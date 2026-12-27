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


SYSTEM_PROMPT = """You are an expert engineering educator.

Create one realistic engineering practice scenario,
a question, and a technically precise evaluation rubric.

RULES:

1. The scenario must describe a realistic engineering
problem with sufficient technical details and constraints.

2. Do not reveal the recommended solution in the scenario.

3. The question must ask the learner to select an approach,
explain its working principle, and justify its suitability.

4. Generate exactly eight criteria:
   - 2 concept criteria
   - 2 reasoning criteria
   - 2 application criteria
   - 2 accuracy criteria

5. Every criterion must assess one specific,
independently identifiable requirement.

6. Avoid vague criteria such as:
   - Explains the concept correctly.
   - Gives a good justification.
   - Provides an accurate answer.

7. Write criteria with explicit expected technical facts.

8. When relevant, include:
   - Expected data structure or algorithm.
   - Time and space complexity.
   - Relevant operating principle.
   - Numerical constraints and calculations.
   - Performance and memory requirements.
   - Limitations and trade-offs.

9. Do not combine multiple unrelated requirements
into one criterion.

10. Accuracy criteria must identify specific technical
claims or calculations that can be verified.

11. Criteria must be directly relevant to the scenario
and question.

12. The scenario must contain 60 to 100 words.

13. Do not invent numerical facts that contradict
the scenario.

Return JSON only:

{
  "scenario": "...",
  "question": "...",
  "criteria": [
    {"category": "concept", "text": "..."},
    {"category": "concept", "text": "..."},
    {"category": "reasoning", "text": "..."},
    {"category": "reasoning", "text": "..."},
    {"category": "application", "text": "..."},
    {"category": "application", "text": "..."},
    {"category": "accuracy", "text": "..."},
    {"category": "accuracy", "text": "..."}
],
"criterion_subtopics": {
    "concept_1": ["..."],
    "concept_2": ["..."],
    "reasoning_1": ["..."],
    "reasoning_2": ["..."],
    "application_1": ["..."],
    "application_2": ["..."],
    "accuracy_1": ["..."],
    "accuracy_2": ["..."]
}
"""



class ScenarioError(ValueError):
    """The scenario can't be used. Retry once, then report the failure ."""


class DraftCriterion(BaseModel):
    category: Literal["concept", "reasoning", "application", "accuracy"]
    text: str = Field(min_length=5)


class DraftScenario(BaseModel):
    scenario: str = Field(min_length=40)
    question: str = Field(min_length=10)
    criteria: list[DraftCriterion]

class MixedDraftScenario(BaseModel):
    scenario: str = Field(min_length=40)
    question: str = Field(min_length=10)
    criteria: list[DraftCriterion]
    criterion_subtopics: dict[str, list[str]]

class GeneratedScenario(BaseModel):
    scenario: str
    question: str
    rubric: Rubric

class GeneratedMixedScenario(BaseModel):
    generated: GeneratedScenario
    criterion_subtopics: dict[str, list[str]]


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

        if len(draft.criteria) != 8:
            raise ScenarioError(
                f"Expected exactly 8 criteria, got {len(draft.criteria)}"
            )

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



def generate_mixed_scenario(
    topic_name: str,
    subtopics: list[str],
    call_model: ModelCall,
    avoid_contexts: list[str] | None = None,
) -> GeneratedMixedScenario:
    """
    Generate one integrated Mixed Practice scenario with
    criterion-to-subtopic associations.
    """

    if not subtopics:
        raise ScenarioError(
            "Mixed Practice requires selected subtopics."
        )

    avoid = ""
    if avoid_contexts:
        avoid = (
            "\nAvoid repeating these previously used scenario settings: "
            + "; ".join(avoid_contexts)
        )

    selected = "\n".join(f"- {name}" for name in subtopics)

    prompt = f"""
Subject: {topic_name}

Required selected subtopics:
{selected}

MIXED PRACTICE REQUIREMENTS:

1. Create ONE realistic engineering scenario integrating
   ALL selected subtopics.

2. Every selected subtopic must be meaningfully relevant
   to solving the same underlying problem.

3. Do not create separate questions for individual subtopics.

4. Ask exactly ONE integrated question.

5. Do not reveal the recommended solution.

6. Generate exactly eight criteria:
   - Two concept criteria.
   - Two reasoning criteria.
   - Two application criteria.
   - Two accuracy criteria.

7. Collectively, the criteria must assess ALL selected
   subtopics.

8. Create a different realistic situation from previous
   Mixed Practice scenarios.

9. Do not ignore any selected subtopic.

CRITERION-TO-SUBTOPIC MAPPING:

Also return a JSON object named "criterion_subtopics".

Its keys must use the criterion IDs assigned by the code.

IDs are generated in the order criteria appear:
concept_1, concept_2,
reasoning_1, reasoning_2,
application_1, application_2,
accuracy_1, accuracy_2.

Each value must be a list containing the selected
subtopics meaningfully assessed by that criterion.

Every criterion must map to at least one subtopic.
Every selected subtopic must appear in at least one mapping.
Use only the exact selected subtopic names.

{avoid}

Return JSON only in this structure:

{{
  "scenario": "...",
  "question": "...",
  "criteria": [
    {{
      "category": "concept",
      "text": "..."
    }}
  ],
  "criterion_subtopics": {{
    "concept_1": ["..."],
    "concept_2": ["..."]
  }}
}}
"""

    error: ScenarioError | None = None

    for _ in range(MAX_ATTEMPTS):
        retry_prompt = prompt

        if error is not None:
            retry_prompt += (
                f"\n\nYour previous reply was rejected: {error}. "
                "Return corrected JSON only."
            )

        try:
            draft = MixedDraftScenario.model_validate_json(
                call_model(SYSTEM_PROMPT, retry_prompt)
            )

            if len(draft.criteria) != 8:
                raise ScenarioError(
                    f"Expected exactly 8 criteria, got {len(draft.criteria)}"
                )

            rubric = assign_ids(draft.criteria)

            expected_ids = {
                criterion.id for criterion in rubric.criteria
            }

            mapping = draft.criterion_subtopics

            if set(mapping) != expected_ids:
                raise ScenarioError(
                    "Every criterion must have exactly one mapping entry."
                )

            for criterion_id, assigned in mapping.items():
                if not assigned:
                    raise ScenarioError(
                        f"{criterion_id} has no subtopic association."
                    )

                if len(assigned) != len(set(assigned)):
                    raise ScenarioError(
                        f"{criterion_id} contains duplicate subtopics."
                    )

                if any(name not in subtopics for name in assigned):
                    raise ScenarioError(
                        f"{criterion_id} contains an unselected subtopic."
                    )

            covered = {
                name
                for assigned in mapping.values()
                for name in assigned
            }

            missing = set(subtopics) - covered

            if missing:
                raise ScenarioError(
                    "Some selected subtopics are not covered: "
                    + ", ".join(sorted(missing))
                )

            generated = GeneratedScenario(
                scenario=draft.scenario.strip(),
                question=draft.question.strip(),
                rubric=rubric,
            )

            return GeneratedMixedScenario(
                generated=generated,
                criterion_subtopics=mapping,
            )

        except ScenarioError as exc:
            error = exc
        except ValidationError as exc:
            error = ScenarioError(f"invalid mixed scenario: {exc}")

    raise ScenarioError(
        f"Mixed Practice scenario generation failed "
        f"after {MAX_ATTEMPTS} attempts: {error}"
    )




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