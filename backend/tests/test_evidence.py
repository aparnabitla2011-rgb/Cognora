import pytest
from pydantic import ValidationError

from app.evidence import EvaluationError, check_marks
from app.schemas import CATEGORIES, Criterion, EvaluatorOutput, Rubric
from app.evidence import _limit_shared_evidence
ANSWER = (
    "A hash map gives average O(1) lookup, so it is fast for IDs. "
    "Ordered range queries need a balanced tree."
)


def make_rubric() -> Rubric:
    criteria = [
        Criterion(id=f"{cat}_{i}", category=cat, text=f"{cat} point {i}")
        for cat in CATEGORIES
        for i in (1, 2)
    ]
    return Rubric(criteria=criteria)


def marks_list(overrides=None) -> list[dict]:
    overrides = overrides or {}
    return [
        {"id": f"{cat}_{i}", **overrides.get(f"{cat}_{i}", {"status": "absent", "quote": None})}
        for cat in CATEGORIES
        for i in (1, 2)
    ]


def checked(overrides=None):
    return check_marks(make_rubric(), EvaluatorOutput(marks=marks_list(overrides)), ANSWER)


def find(marks, cid):
    return next(m for m in marks if m.criterion_id == cid)


def test_supported_quote_keeps_present_status():
    marks = checked({"concept_1": {"status": "present", "quote": "A hash map gives average O(1) lookup"}})
    assert find(marks, "concept_1").status == "present"


def test_case_and_spacing_differences_are_ignored():
    marks = checked({"concept_1": {"status": "present", "quote": "a hash   MAP gives average o(1) LOOKUP"}})
    assert find(marks, "concept_1").status == "present"


def test_curly_apostrophe_matches_straight_one():
    answer = "The list doesn’t scale well."
    out = EvaluatorOutput(marks=marks_list({"reasoning_1": {"status": "present", "quote": "the list doesn't scale well"}}))
    marks = check_marks(make_rubric(), out, answer)
    assert find(marks, "reasoning_1").status == "present"


def test_unsupported_quote_is_downgraded_to_absent():
    marks = checked({"concept_1": {"status": "present", "quote": "a balanced tree keeps keys sorted"}})
    mark = find(marks, "concept_1")
    assert mark.status == "absent"
    assert "evidence_not_found" in mark.flags
    assert mark.quote is None


def test_one_or_two_word_quotes_are_rejected():
    marks = checked({"concept_1": {"status": "partial", "quote": "O(1) lookup"}})
    assert find(marks, "concept_1").status == "absent"


def test_absent_mark_drops_its_quote():
    marks = checked({"concept_1": {"status": "absent", "quote": "A hash map gives average O(1) lookup"}})
    assert find(marks, "concept_1").quote is None


def test_missing_criterion_is_rejected():
    out = EvaluatorOutput(marks=marks_list()[:-1])
    with pytest.raises(EvaluationError):
        check_marks(make_rubric(), out, ANSWER)


def test_unknown_criterion_is_rejected():
    marks = marks_list() + [{"id": "extra_1", "status": "absent", "quote": None}]
    with pytest.raises(EvaluationError):
        check_marks(make_rubric(), EvaluatorOutput(marks=marks), ANSWER)


def test_duplicate_criterion_is_rejected():
    marks = marks_list() + [{"id": "concept_1", "status": "absent", "quote": None}]
    with pytest.raises(EvaluationError):
        check_marks(make_rubric(), EvaluatorOutput(marks=marks), ANSWER)


def test_invalid_status_is_rejected_by_schema():
    with pytest.raises(ValidationError):
        EvaluatorOutput(marks=[{"id": "concept_1", "status": "maybe", "quote": None}])


def test_rubric_needs_exactly_two_criteria_per_category():
    from pydantic import ValidationError

    from app.schemas import Criterion, Rubric

    three_concept_criteria = [
        Criterion(id=f"concept_{i}", category="concept", text="names the principle")
        for i in (1, 2, 3)
    ]
    with pytest.raises(ValidationError):
        Rubric(criteria=three_concept_criteria)

def test_one_sentence_cannot_fully_support_more_than_two_criteria():
    from app.evidence import CheckedMark, _limit_shared_evidence

    quote = "I would use a hash table, because it gives constant time lookup on average."
    marks = [CheckedMark(f"concept_{i}", "concept", "present", quote) for i in range(1, 5)]
    limited = _limit_shared_evidence(marks)
    assert [m.status for m in limited] == ["present", "present", "partial", "partial"]
    assert "shared_evidence_limited" in limited[2].flags