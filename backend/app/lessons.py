"""Generates three short lessons for a topic, each with a real-world example and a check question."""
from pydantic import BaseModel, Field, ValidationError

from .evaluator import ModelCall

MAX_ATTEMPTS = 2

LESSON_SYSTEM_PROMPT = """You write three short lessons for an engineering student on one topic.

Rules:
- Start from the idea behind the opening scenario, but do not solve that scenario.
- explanation: 3 to 5 sentences in plain language. Define any technical term you use.
- real_example: one concrete real-world use, in 2 to 3 sentences.
- check_question: one scenario question that tests whether the learner can apply the lesson. Do not state the answer.
- key_point: the one idea a correct answer must contain, in one sentence. It is shown to the learner after they answer.
- The three lessons cover three different subtopics and build on each other.

Return JSON only, in this shape:
{"lessons": [{"title": "...", "explanation": "...", "real_example": "...", "check_question": "...", "key_point": "..."}]}"""


class LessonError(ValueError):
    """The lessons can't be used. Retry once, then report the failure."""


class Subtopic(BaseModel):
    title: str = Field(min_length=3)
    explanation: str = Field(min_length=40)
    real_example: str = Field(min_length=30)
    check_question: str = Field(min_length=10)
    key_point: str = Field(min_length=10)


class LessonSet(BaseModel):
    lessons: list[Subtopic] = Field(min_length=3, max_length=3)


def parse_lessons(raw: str) -> list[Subtopic]:
    try:
        return LessonSet.model_validate_json(raw).lessons
    except ValidationError as exc:
        raise LessonError(f"invalid lessons: {exc}") from exc



def generate_lessons(
    topic_name: str,
    scenario_text: str,
    call_model: ModelCall,
    subtopic_name: str | None = None,
) -> list[Subtopic]:
    focus = (
        f"\nRequired subtopic: {subtopic_name}."
        "\nAll three learning modules must teach this subtopic specifically."
        "\nDo not switch to other subtopics within the subject."
        if subtopic_name
        else ""
    )

    base_prompt = (
        f"Topic: {topic_name}{focus}\n"
        f"Opening scenario the learner just tried:\n"
        f"{scenario_text or 'none'}"
    )

    error: LessonError | None = None

    for _ in range(MAX_ATTEMPTS):
        prompt = base_prompt

        if error is not None:
            prompt += (
                f"\n\nYour previous reply was rejected: {error}. "
                "Return corrected JSON only."
            )

        try:
            return parse_lessons(
                call_model(LESSON_SYSTEM_PROMPT, prompt)
            )
        except LessonError as exc:
            error = exc

    raise LessonError(
        f"lesson generation failed after {MAX_ATTEMPTS} attempts: {error}"
    )
