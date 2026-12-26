
"""Validates evidence returned by the AI evaluator.

The model classifies criteria. This module verifies that quoted evidence
actually exists in the learner's answer. Scoring remains separate.
"""

import re
import unicodedata
from dataclasses import dataclass

from .schemas import EvaluatorOutput, Rubric, Status


_QUOTE_MAP = {
    "\u2018": "'",
    "\u2019": "'",
    "\u201c": '"',
    "\u201d": '"',
}


class EvaluationError(ValueError):
    """The evaluator output cannot be safely used."""


@dataclass(frozen=True)
class CheckedMark:
    criterion_id: str
    category: str
    status: Status
    quote: str | None
    flags: tuple[str, ...] = ()


def normalize(text: str) -> str:
    """Normalize Unicode, quotation marks, case and whitespace."""

    text = unicodedata.normalize("NFKC", text)

    for src, dst in _QUOTE_MAP.items():
        text = text.replace(src, dst)

    return re.sub(r"\s+", " ", text).strip().lower()


def quote_supported(quote: str | None, answer: str) -> bool:
    """Accept only non-empty evidence that actually occurs in the answer."""

    if not quote or not quote.strip():
        return False

    normalized_quote = normalize(quote)
    normalized_answer = normalize(answer)

    if not normalized_quote:
        return False

    return normalized_quote in normalized_answer


def check_marks(
    rubric: Rubric,
    output: EvaluatorOutput,
    answer: str,
) -> list[CheckedMark]:

    expected = {criterion.id: criterion for criterion in rubric.criteria}
    returned = [mark.id for mark in output.marks]

    # Reject duplicate criterion IDs.
    if len(returned) != len(set(returned)):
        raise EvaluationError(
            "Duplicate criterion IDs in evaluator output."
        )

    # Every rubric criterion must receive exactly one mark.
    unknown = set(returned) - set(expected)
    missing = set(expected) - set(returned)

    if unknown or missing:
        raise EvaluationError(
            f"Criteria mismatch: unknown={sorted(unknown)}, "
            f"missing={sorted(missing)}"
        )

    checked = []

    for mark in output.marks:
        criterion = expected[mark.id]
        status: Status = mark.status
        flags: tuple[str, ...] = ()

        # Evidence must genuinely appear in the learner's answer.
        if status in ("present", "partial"):

            if not quote_supported(mark.quote, answer):
                status = "absent"
                flags = ("evidence_not_found",)

        quote = (
            mark.quote
            if status in ("present", "partial")
            else None
        )

        checked.append(
            CheckedMark(
                criterion_id=mark.id,
                category=criterion.category,
                status=status,
                quote=quote,
                flags=flags,
            )
        )

    return checked
