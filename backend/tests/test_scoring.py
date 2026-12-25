import pytest

from app.evidence import CheckedMark
from app.schemas import CATEGORIES
from app.scoring import score_assessment, score_retest


def scenario_marks(statuses=None):
    statuses = statuses or {}
    return [
        CheckedMark(f"{cat}_{i}", cat, statuses.get(f"{cat}_{i}", "present"), None)
        for cat in CATEGORIES
        for i in (1, 2)
    ]


def all_statuses(status):
    return {f"{cat}_{i}": status for cat in CATEGORIES for i in (1, 2)}


def test_all_present_scores_100():
    result = score_assessment([scenario_marks(), scenario_marks()])
    assert result.total == 100
    assert all(v == 25 for v in result.category_scores.values())
    assert result.provisional is False


def test_all_absent_scores_0():
    absent = all_statuses("absent")
    result = score_assessment([scenario_marks(absent), scenario_marks(absent)])
    assert result.total == 0


def test_partial_counts_as_half():
    partial = all_statuses("partial")
    result = score_assessment([scenario_marks(partial), scenario_marks(partial)])
    assert result.total == 50


def test_unclear_is_flagged_and_not_scored():
    result = score_assessment([scenario_marks({"concept_1": "unclear"}), scenario_marks()])
    assert result.provisional is True
    assert result.needs_review == ["concept_1"]
    assert result.total == 93.75
    assert result.category_scores["concept"] == 18.75


def test_weakest_category_is_the_lowest_total():
    accuracy_absent = {"accuracy_1": "absent", "accuracy_2": "absent"}
    result = score_assessment([scenario_marks(accuracy_absent), scenario_marks(accuracy_absent)])
    assert result.weakest == "accuracy"
    assert result.total == 75


def test_ties_resolve_in_fixed_category_order():
    result = score_assessment([scenario_marks(), scenario_marks()])
    assert result.weakest == "concept"


def test_assessment_needs_exactly_two_scenarios():
    with pytest.raises(ValueError):
        score_assessment([scenario_marks()])


def test_retest_reports_improvement_against_original():
    marks = [
        CheckedMark("reasoning_1", "reasoning", "present", None),
        CheckedMark("reasoning_2", "reasoning", "present", None),
    ]
    result = score_retest("reasoning", marks, original_category_score=18.75)
    assert result.score == 25
    assert result.improvement == 6.25


def test_retest_rejects_marks_from_another_category():
    marks = [
        CheckedMark("accuracy_1", "accuracy", "present", None),
        CheckedMark("accuracy_2", "accuracy", "present", None),
    ]
    with pytest.raises(ValueError):
        score_retest("reasoning", marks, original_category_score=10)
