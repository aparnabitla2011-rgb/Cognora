
"""Data shapes for rubrics and for the AI evaluator's output."""
from typing import Literal

from pydantic import BaseModel, Field, model_validator

CATEGORIES = ("concept", "reasoning", "application", "accuracy")

Category = Literal["concept", "reasoning", "application", "accuracy"]
Status = Literal["present", "partial", "absent", "unclear"]

ErrorType = Literal[
    "none",
    "incomplete",
    "technically_incorrect",
    "unclear",
]


class Criterion(BaseModel):
    id: str = Field(min_length=1)
    category: Category
    text: str = Field(min_length=1)


class Rubric(BaseModel):
    """Fixed criteria stored with a scenario when it is generated.

    Each category has exactly two criteria, so a scenario has eight in total.
    """
    criteria: list[Criterion]

    @model_validator(mode="after")
    def check_structure(self):
        ids = [c.id for c in self.criteria]

        if len(ids) != len(set(ids)):
            raise ValueError("criterion IDs must be unique")

        counts = {cat: 0 for cat in CATEGORIES}

        for criterion in self.criteria:
            counts[criterion.category] += 1

        if any(counts[cat] != 2 for cat in CATEGORIES):
            raise ValueError("each category needs exactly two criteria")

        return self


class RawMark(BaseModel):
    """AI evaluation and learner-facing explanation for one criterion."""

    id: str
    status: Status
    quote: str | None = None

    # Explanation of the evaluation.
    explanation: str = Field(default="", max_length=1200)

    # What the learner demonstrated correctly.
    demonstrated: str = Field(default="", max_length=800)

    # What was missing or technically incorrect.
    missing: str = Field(default="", max_length=800)

    # Distinguishes incomplete answers from technical errors.
    error_type: ErrorType = "none"

    # Actionable improvement guidance.
    suggestion: str = Field(default="", max_length=800)

    # A stronger example explanation.
    improved_example: str = Field(default="", max_length=1200)


class EvaluatorOutput(BaseModel):
    """What the AI evaluator returns for one answer."""
    marks: list[RawMark]
