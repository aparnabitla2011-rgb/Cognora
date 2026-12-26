
"""Validates evidence returned by the AI evaluator.

The model classifies criteria and provides explanations.
This module verifies quoted evidence locally.
Scoring remains separate and deterministic.
"""

import re
import unicodedata
from dataclasses import dataclass, replace

from .schemas import EvaluatorOutput, Rubric, Status, ErrorType


_QUOTE_MAP = {
    "\u2018": "'",
    "\u2019": "'",
    "\u201c": '"',
    "\u201d": '"',
}

MAX_SHARED_PRESENT_EVIDENCE = 2


class EvaluationError(ValueError):
    """The evaluator output cannot be safely used."""


@dataclass(frozen=True)
class CheckedMark:
    criterion_id: str
    category: str
    status: Status
    quote: str | None
    flags: tuple[str, ...] = ()

    explanation: str = ""
    demonstrated: str = ""
    missing: str = ""
    error_type: ErrorType = "none"
    suggestion: str = ""
    improved_example: str = ""


def normalize(text: str) -> str:
    """Normalize Unicode, quotation marks, case and whitespace."""

    text = unicodedata.normalize("NFKC", text)

    for src, dst in _QUOTE_MAP.items():
        text = text.replace(src, dst)

    return re.sub(r"\s+", " ", text).strip().lower()



def quote_supported(quote: str | None, answer: str) -> bool:
    """Accept only evidence containing at least three words."""

    if not quote or not quote.strip():
        return False

    normalized_quote = normalize(quote)
    normalized_answer = normalize(answer)

    if not normalized_quote:
        return False

    # Reject quotes containing fewer than three words.
    if len(normalized_quote.split()) < 3:
        return False

    return normalized_quote in normalized_answer



def _limit_shared_evidence(
    marks: list[CheckedMark],
) -> list[CheckedMark]:
    """Limit one identical evidence quote to two fully supported criteria.

    Additional present marks using the same quote are downgraded to partial.
    The original order of marks is preserved.
    """

    shared_counts: dict[str, int] = {}
    limited = []

    for mark in marks:
        if mark.status != "present" or not mark.quote:
            limited.append(mark)
            continue

        evidence_key = normalize(mark.quote)

        if not evidence_key:
            limited.append(mark)
            continue

        count = shared_counts.get(evidence_key, 0)

        if count < MAX_SHARED_PRESENT_EVIDENCE:
            shared_counts[evidence_key] = count + 1
            limited.append(mark)
        else:
            flags = tuple(
                dict.fromkeys(
                    (*mark.flags, "shared_evidence_limited")
                )
            )

            limited.append(
                replace(
                    mark,
                    status="partial",
                    flags=flags,
                )
            )

    return limited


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

        explanation = mark.explanation
        demonstrated = mark.demonstrated
        missing_detail = mark.missing
        error_type = mark.error_type
        suggestion = mark.suggestion
        improved_example = mark.improved_example

        # Evidence must genuinely appear in the learner's answer.
        if status in ("present", "partial"):
            if not quote_supported(mark.quote, answer):
                status = "absent"
                flags = ("evidence_not_found",)

                explanation = (
                    "The evaluator could not verify a supporting sentence "
                    "in your answer, so this criterion was not credited."
                )
                demonstrated = ""
                missing_detail = (
                    "A clear, verifiable explanation addressing this "
                    "criterion is needed."
                )
                error_type = "incomplete"

        quote = (
            mark.quote
            if status in ("present", "partial")
            else None
        )

        # An absent or unclear criterion cannot claim verified evidence.
        if status in ("absent", "unclear"):
            quote = None

        checked.append(
            CheckedMark(
                criterion_id=criterion.id,
                category=criterion.category,
                status=status,
                quote=quote,
                flags=flags,
                explanation=explanation,
                demonstrated=demonstrated,
                missing=missing_detail,
                error_type=error_type,
                suggestion=suggestion,
                improved_example=improved_example,
            )
        )

    return _limit_shared_evidence(checked)
