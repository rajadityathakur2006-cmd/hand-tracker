"""Tests for sign_language.py -- ASL fingerspelling classification and
word building."""

import numpy as np
import pytest

from sign_language import classify_asl_letter, ASLWordBuilder, speak
from conftest import FakeLandmark


def _base_hand():
    lm = [FakeLandmark(0.5, 0.5) for _ in range(21)]
    lm[0] = FakeLandmark(0.5, 0.9)
    lm[2] = FakeLandmark(0.42, 0.6)
    lm[5] = FakeLandmark(0.45, 0.55)
    lm[9] = FakeLandmark(0.50, 0.55)
    lm[13] = FakeLandmark(0.55, 0.55)
    lm[17] = FakeLandmark(0.60, 0.55)
    return lm


def _letter_A():
    lm = _base_hand()
    lm[4] = FakeLandmark(0.30, 0.5)
    lm[8], lm[6] = FakeLandmark(0.46, 0.58), FakeLandmark(0.45, 0.5)
    lm[12], lm[10] = FakeLandmark(0.50, 0.58), FakeLandmark(0.50, 0.5)
    lm[16], lm[14] = FakeLandmark(0.55, 0.58), FakeLandmark(0.55, 0.5)
    lm[20], lm[18] = FakeLandmark(0.60, 0.58), FakeLandmark(0.60, 0.5)
    return lm


def _letter_B():
    lm = _base_hand()
    lm[4] = FakeLandmark(0.48, 0.55)
    lm[8], lm[6] = FakeLandmark(0.45, 0.15), FakeLandmark(0.45, 0.5)
    lm[12], lm[10] = FakeLandmark(0.50, 0.12), FakeLandmark(0.50, 0.5)
    lm[16], lm[14] = FakeLandmark(0.55, 0.15), FakeLandmark(0.55, 0.5)
    lm[20], lm[18] = FakeLandmark(0.60, 0.18), FakeLandmark(0.60, 0.5)
    return lm


def _letter_D():
    lm = _base_hand()
    lm[8], lm[6] = FakeLandmark(0.45, 0.15), FakeLandmark(0.45, 0.5)
    lm[12], lm[10] = FakeLandmark(0.47, 0.60), FakeLandmark(0.50, 0.5)
    lm[16], lm[14] = FakeLandmark(0.55, 0.60), FakeLandmark(0.55, 0.5)
    lm[20], lm[18] = FakeLandmark(0.60, 0.60), FakeLandmark(0.60, 0.5)
    lm[4] = FakeLandmark(0.465, 0.59)  # thumb touching middle fingertip
    return lm


def _letter_F():
    lm = _base_hand()
    lm[4] = FakeLandmark(0.450, 0.16)
    lm[8], lm[6] = FakeLandmark(0.455, 0.16), FakeLandmark(0.45, 0.5)
    lm[12], lm[10] = FakeLandmark(0.50, 0.12), FakeLandmark(0.50, 0.5)
    lm[16], lm[14] = FakeLandmark(0.55, 0.15), FakeLandmark(0.55, 0.5)
    lm[20], lm[18] = FakeLandmark(0.60, 0.18), FakeLandmark(0.60, 0.5)
    return lm


def _letter_I():
    lm = _base_hand()
    lm[4] = FakeLandmark(0.48, 0.55)
    lm[8], lm[6] = FakeLandmark(0.46, 0.60), FakeLandmark(0.45, 0.5)
    lm[12], lm[10] = FakeLandmark(0.50, 0.60), FakeLandmark(0.50, 0.5)
    lm[16], lm[14] = FakeLandmark(0.55, 0.60), FakeLandmark(0.55, 0.5)
    lm[20], lm[18] = FakeLandmark(0.60, 0.15), FakeLandmark(0.60, 0.5)
    return lm


def _letter_Y():
    lm = _letter_I()
    lm[4] = FakeLandmark(0.30, 0.5)
    return lm


def _letter_L():
    lm = _base_hand()
    lm[4] = FakeLandmark(0.28, 0.55)
    lm[8], lm[6] = FakeLandmark(0.45, 0.15), FakeLandmark(0.45, 0.5)
    lm[12], lm[10] = FakeLandmark(0.50, 0.60), FakeLandmark(0.50, 0.5)
    lm[16], lm[14] = FakeLandmark(0.55, 0.60), FakeLandmark(0.55, 0.5)
    lm[20], lm[18] = FakeLandmark(0.60, 0.60), FakeLandmark(0.60, 0.5)
    return lm


def _letter_U():
    lm = _base_hand()
    lm[4] = FakeLandmark(0.48, 0.55)
    lm[8], lm[6] = FakeLandmark(0.47, 0.15), FakeLandmark(0.45, 0.5)
    lm[12], lm[10] = FakeLandmark(0.485, 0.15), FakeLandmark(0.50, 0.5)
    lm[16], lm[14] = FakeLandmark(0.55, 0.60), FakeLandmark(0.55, 0.5)
    lm[20], lm[18] = FakeLandmark(0.60, 0.60), FakeLandmark(0.60, 0.5)
    return lm


def _letter_V():
    lm = _base_hand()
    lm[4] = FakeLandmark(0.48, 0.55)
    lm[8], lm[6] = FakeLandmark(0.40, 0.15), FakeLandmark(0.45, 0.5)
    lm[12], lm[10] = FakeLandmark(0.60, 0.15), FakeLandmark(0.50, 0.5)
    lm[16], lm[14] = FakeLandmark(0.55, 0.60), FakeLandmark(0.55, 0.5)
    lm[20], lm[18] = FakeLandmark(0.60, 0.60), FakeLandmark(0.60, 0.5)
    return lm


def _letter_W():
    lm = _base_hand()
    lm[4] = FakeLandmark(0.48, 0.55)
    lm[8], lm[6] = FakeLandmark(0.42, 0.15), FakeLandmark(0.45, 0.5)
    lm[12], lm[10] = FakeLandmark(0.50, 0.12), FakeLandmark(0.50, 0.5)
    lm[16], lm[14] = FakeLandmark(0.58, 0.15), FakeLandmark(0.55, 0.5)
    lm[20], lm[18] = FakeLandmark(0.60, 0.60), FakeLandmark(0.60, 0.5)
    return lm


def _letter_O():
    lm = _base_hand()
    for idx in (4, 8, 12, 16, 20):
        lm[idx] = FakeLandmark(0.50, 0.45)
    return lm


LETTER_BUILDERS = {
    "A": _letter_A, "B": _letter_B, "D": _letter_D, "F": _letter_F,
    "I": _letter_I, "Y": _letter_Y, "L": _letter_L, "U": _letter_U,
    "V": _letter_V, "W": _letter_W, "O": _letter_O,
}


@pytest.mark.parametrize("expected_letter", sorted(LETTER_BUILDERS.keys()))
def test_classify_asl_letter(expected_letter):
    landmarks = LETTER_BUILDERS[expected_letter]()
    assert classify_asl_letter(landmarks) == expected_letter


def test_word_builder_confirms_held_letter_once():
    wb = ASLWordBuilder(stable_frames=4)
    confirmations = [wb.update("H") for _ in range(10)]
    confirmed = [c for c in confirmations if c]
    assert confirmed == ["H"]
    assert wb.text == "H"


def test_word_builder_allows_repeat_after_a_break():
    wb = ASLWordBuilder(stable_frames=4)
    for _ in range(4):
        wb.update("H")
    for _ in range(4):
        wb.update(None)
    confirmations = [wb.update("H") for _ in range(4)]
    confirmed = [c for c in confirmations if c]
    assert confirmed == ["H"]
    assert wb.text == "HH"


def test_word_builder_spells_multiple_letters():
    wb = ASLWordBuilder(stable_frames=3)
    for letter in ["H", "H", "H", None, "I", "I", "I"]:
        wb.update(letter)
    assert wb.text == "HI"


def test_word_builder_space_and_backspace():
    wb = ASLWordBuilder(stable_frames=3)
    for _ in range(3):
        wb.update("A")
    wb.add_space()
    assert wb.text == "A "
    wb.backspace()
    assert wb.text == "A"


def test_word_builder_flickering_confirms_nothing():
    wb = ASLWordBuilder(stable_frames=4)
    results = [wb.update(l) for l in ["A", "B", "A", "B"]]
    assert all(r is None for r in results)


def test_word_builder_clear():
    wb = ASLWordBuilder(stable_frames=3)
    for _ in range(3):
        wb.update("A")
    wb.clear()
    assert wb.text == ""


def test_speak_does_not_crash_without_pyttsx3():
    # Whether or not pyttsx3 is installed in the test environment, this
    # should never raise -- it should either speak or log and return False.
    result = speak("hello world")
    assert result in (True, False)


def test_speak_empty_string_returns_false():
    assert speak("") is False
    assert speak("   ") is False
