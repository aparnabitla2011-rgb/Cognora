"""Deterministic scoring. The model never sets points; this code does.

Assessment: at least two scenarios, four categories, and two criteria per
category per scenario. Each category is weighted to 25 points total, divided
evenly across all scenarios, so the assessment total is out of 100.

Retest: one scenario on the weakest category, two criteria worth 12.5 each,
so the retest score is out of 25 and is directly comparable to the original
category score. The original score is kept and never overwritten.
"""
from dataclasses import dataclass, field
from fractions import Fraction

from .evidence import CheckedMark
from .schemas import CATEGORIES

ASSESSMENT_CRITERION = Fraction(25, 4)   # legacy two-scenario weight; dynamic assessments calculate weight per scenario
RETEST_CRITERION = Fraction(25, 2)       # 12.5
STATUS_FACTOR = {
    "present": Fraction(1),
    "partial": Fraction(1, 2),
    "absent": Fraction(0),
    "unclear": Fraction(0),  # not scored until a person reviews it
}


def _points(mark: CheckedMark, weight: Fraction) -> Fraction:
    return weight * STATUS_FACTOR[mark.status]


@dataclass
class AssessmentResult:
    category_scores: dict[str, float]
    total: float
    weakest: str
    needs_review: list[str] = field(default_factory=list)
    flags: list[str] = field(default_factory=list)

    @property
    def provisional(self) -> bool:
        return bool(self.needs_review)


def score_assessment(scenarios: list[list[CheckedMark]]) -> AssessmentResult:
    if len(scenarios) < 2:
        raise ValueError("an assessment needs at least two scenarios")

    # Every scenario has two criteria per category. Divide each category's 25 points evenly across all scenarios.
    criterion_weight = Fraction(25, 2 * len(scenarios))
    totals = {cat: Fraction(0) for cat in CATEGORIES}
    needs_review: list[str] = []
    flags: list[str] = []
    for marks in scenarios:
        for mark in marks:
            totals[mark.category] += _points(mark, criterion_weight)
            if mark.status == "unclear":
                needs_review.append(mark.criterion_id)
            flags.extend(f"{mark.criterion_id}:{flag}" for flag in mark.flags)

    # Ties go to the earlier category in the fixed order, so results are repeatable.
    weakest = min(CATEGORIES, key=lambda c: (totals[c], CATEGORIES.index(c)))
    return AssessmentResult(
        category_scores={c: float(totals[c]) for c in CATEGORIES},
        total=float(sum(totals.values())),
        weakest=weakest,
        needs_review=needs_review,
        flags=flags,
    )


@dataclass
class RetestResult:
    category: str
    score: float
    original: float
    improvement: float
    needs_review: list[str] = field(default_factory=list)

    @property
    def provisional(self) -> bool:
        return bool(self.needs_review)


def score_retest(category: str, marks: list[CheckedMark], original_category_score: float) -> RetestResult:
    if len(marks) != 2 or any(m.category != category for m in marks):
        raise ValueError("a retest has exactly two criteria, all in the weakest category")
    points = sum((_points(m, RETEST_CRITERION) for m in marks), Fraction(0))
    score = float(points)
    return RetestResult(
        category=category,
        score=score,
        original=original_category_score,
        improvement=round(score - original_category_score, 2),
        needs_review=[m.criterion_id for m in marks if m.status == "unclear"],
    )

def score_scenario(marks: list[CheckedMark]) -> dict[str, float]:
    """Category points for one scenario: each category is out of 12.5, so the scenario is out of 50."""
    totals = {cat: Fraction(0) for cat in CATEGORIES}
    for mark in marks:
        totals[mark.category] += _points(mark, ASSESSMENT_CRITERION)
    return {cat: float(totals[cat]) for cat in CATEGORIES}