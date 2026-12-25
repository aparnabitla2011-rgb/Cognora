import json

import pytest

from app.lessons import LessonError, generate_lessons

LESSON = {
    "title": "Hash tables",
    "explanation": "A hash table computes a position for each key. Lookups jump straight to that position. The cost stays roughly the same as the table grows.",
    "real_example": "A login system checks whether a username exists among millions of accounts on every sign-in.",
    "check_question": "Which structure would you choose for a login system, and why?",
    "key_point": "Hash tables give average constant-time lookup, which doesn't grow with the number of items.",
}


def reply(count=3):
    return json.dumps({"lessons": [LESSON] * count})


class FakeModel:
    def __init__(self, replies):
        self.replies = list(replies)
        self.prompts = []

    def __call__(self, system, user):
        self.prompts.append(user)
        return self.replies.pop(0)


def test_three_lessons_are_returned():
    lessons = generate_lessons("DBMS", "A scenario.", FakeModel([reply()]))
    assert len(lessons) == 3


def test_wrong_count_is_retried_then_rejected():
    model = FakeModel([reply(2), reply(2)])
    with pytest.raises(LessonError):
        generate_lessons("DBMS", "A scenario.", model)
    assert len(model.prompts) == 2


def test_malformed_reply_is_retried_once():
    model = FakeModel(["not json", reply()])
    assert len(generate_lessons("DBMS", "A scenario.", model)) == 3
    assert "previous reply was rejected" in model.prompts[1]