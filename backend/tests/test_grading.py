import pytest

from vca.exercise import Exercise, grade, hint

EXERCISE = Exercise(
    questions=[
        {"id": f"q{i}", "prompt": f"Question {i}", "options": [{"id": x, "text": x} for x in "abcd"], "answer_id": "b"}
        for i in (1, 2, 3)
    ]
)


def test_all_right_answers_score_every_question():
    assert grade(EXERCISE, {"q1": "b", "q2": "b", "q3": "b"}) == 3


def test_all_wrong_answers_score_zero():
    assert grade(EXERCISE, {"q1": "a", "q2": "c", "q3": "d"}) == 0


def test_partial_answers_score_only_the_right_ones():
    assert grade(EXERCISE, {"q1": "b", "q3": "a"}) == 1


def test_an_unknown_question_is_rejected():
    with pytest.raises(ValueError, match="q9"):
        grade(EXERCISE, {"q1": "b", "q9": "b"})


def test_a_hint_keeps_the_right_option_and_another_wrong_one_in_order():
    assert hint(EXERCISE.questions[0], "a") == ["b", "c"]
    assert hint(EXERCISE.questions[0], "c") == ["a", "b"]
