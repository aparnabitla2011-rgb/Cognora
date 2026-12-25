"""Checks the AI evaluator's output before any points are awarded.

A present or partial mark counts only if its quote appears in the learner's
answer, and one sentence can't fully support more than two criteria.
The model's word is never enough on its own.
"""
import re
import unicodedata
from dataclasses import dataclass

from .schemas import EvaluatorOutput, Rubric, Status

MIN_QUOTE_WORDS = 4
MAX_CRITERIA_PER_SENTENCE = 2
_QUOTE_MAP = {"\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"'}


class EvaluationError(ValueError):
    """The evaluator output can't be used. Retry once, or ask the learner to try again."""


@dataclass(frozen=True)
class CheckedMark:
    criterion_id: str
    category: str
    status: Status
    quote: str | None
    flags: tuple[str, ...] = ()


def normalize(text: str) -> str:
    """Lowercase, unify curly quotes and Unicode forms, and collapse whitespace."""
    text = unicodedata.normalize("NFKC", text)
    for src, dst in _QUOTE_MAP.items():
        text = text.replace(src, dst)
    return re.sub(r"\s+", " ", text).strip().lower()


def quote_supported(quote: str | None, answer: str) -> bool:
    if not quote:
        return False
    normalized = normalize(quote)
    if len(normalized.split()) < MIN_QUOTE_WORDS:
        return False  # short fragments can't prove reasoning
    return normalized in normalize(answer)


def _limit_shared_evidence(checked: list[CheckedMark]) -> list[CheckedMark]:
    """A sentence can support at most two criteria. Extra criteria that rely on it become partial."""
    counts: dict[str, int] = {}
    result: list[CheckedMark] = []
    for mark in checked:
        if mark.status == "present" and mark.quote:
            key = normalize(mark.quote)
            counts[key] = counts.get(key, 0) + 1
            if counts[key] > MAX_CRITERIA_PER_SENTENCE:
                mark = CheckedMark(
                    mark.criterion_id,
                    mark.category,
                    "partial",
                    mark.quote,
                    mark.flags + ("shared_evidence_limited",),
                )
        result.append(mark)
    return result


def check_marks(rubric: Rubric, output: EvaluatorOutput, answer: str) -> list[CheckedMark]:
    expected = {c.id: c for c in rubric.criteria}
    returned = [m.id for m in output.marks]

    if len(returned) != len(set(returned)):
        raise EvaluationError("duplicate criterion IDs in evaluator output")
    unknown = set(returned) - set(expected)
    missing = set(expected) - set(returned)
    if unknown or missing:
        raise EvaluationError(
            f"criteria mismatch: unknown={sorted(unknown)}, missing={sorted(missing)}"
        )

    checked = []
    for mark in output.marks:
        criterion = expected[mark.id]
        status: Status = mark.status
        flags: tuple[str, ...] = ()
        if status in ("present", "partial") and not quote_supported(mark.quote, answer):
            status = "absent"
            flags = ("evidence_not_found",)
        quote = mark.quote if status in ("present", "partial") else None
        checked.append(CheckedMark(mark.id, criterion.category, status, quote, flags))
    return _limit_shared_evidence(checked)