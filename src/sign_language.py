"""
sign_language.py
-------------------
Recognizes a subset of the ASL (American Sign Language) fingerspelling
alphabet from a single hand's static pose, and helps build up words from
a held sequence of letters -- a lightweight communication aid.

SCOPE, HONESTLY: this recognizes FINGERSPELLING (spelling English words
letter-by-letter with your hand), which is one small corner of ASL. Real
ASL is a full, distinct language with its own grammar and thousands of
signs that also rely on facial expression, body position, and motion --
this is not "full sign language recognition." It covers letters that are
reliably distinguishable from a single static hand pose:

    A, B, D, F, I, L, O, U, V, W, Y

Not included: J and Z (they require motion, not a static pose), C (its
handshape is a soft curl that's genuinely hard to separate reliably from
a relaxed hand using simple geometry -- included as a best-effort guess,
flagged as lower-confidence), and the rest of the alphabet, which either
needs finer geometry than 21 landmarks reliably give or would need a
trained classifier rather than hand-written rules.

If you need full ASL/BSL support, a trained sequence model (e.g. an
LSTM/Transformer over landmark sequences) is genuinely the right tool --
this hand-rules approach is meant as a solid, dependency-free starting
point, not a final answer.
"""

from __future__ import annotations

import logging
import collections
from typing import Optional

import numpy as np

from gesture_detector import fingers_up, pinch_distance

logger = logging.getLogger(__name__)

SUPPORTED_LETTERS = "ABCDFILOUVWY"


def _landmark_dist(raw_landmarks, i: int, j: int) -> float:
    a, b = raw_landmarks[i], raw_landmarks[j]
    return float(np.hypot(a.x - b.x, a.y - b.y))


def _curl_ratio(raw_landmarks) -> float:
    """~1.0 = fingers fully extended, lower = more curled toward the palm."""
    wrist = raw_landmarks[0]
    tips = [8, 12, 16, 20]
    mcps = [5, 9, 13, 17]
    tip_dist = np.mean([np.hypot(raw_landmarks[t].x - wrist.x, raw_landmarks[t].y - wrist.y) for t in tips])
    mcp_dist = np.mean([np.hypot(raw_landmarks[m].x - wrist.x, raw_landmarks[m].y - wrist.y) for m in mcps])
    if mcp_dist < 1e-6:
        return 1.0
    return float(tip_dist / mcp_dist)


def classify_asl_letter(raw_landmarks) -> Optional[str]:
    """Returns one uppercase letter from SUPPORTED_LETTERS if the hand
    matches a known handshape, else None."""
    thumb, index, middle, ring, pinky = fingers_up(raw_landmarks)
    pd = pinch_distance(raw_landmarks)
    curl = _curl_ratio(raw_landmarks)

    tip_ids = [4, 8, 12, 16, 20]
    tip_pts = np.array([[raw_landmarks[i].x, raw_landmarks[i].y] for i in tip_ids])
    fingertip_spread = float(np.std(tip_pts, axis=0).mean())

    # O: a closed circle -- all five fingertips gathered close together.
    if fingertip_spread < 0.035:
        return "O"

    # F: thumb+index pinched into a circle, other three fingers extended.
    if pd < 0.06 and middle and ring and pinky:
        return "F"

    # index up, others down: D (thumb touches middle fingertip) or L
    # (thumb extended out to the side, forming an L).
    if index and not middle and not ring and not pinky:
        if _landmark_dist(raw_landmarks, 4, 12) < 0.08:
            return "D"
        if thumb:
            return "L"
        return None

    # closed hand: A (thumb resting alongside, out) or C (partial curl,
    # lower-confidence guess) or an unmatched plain fist.
    if not index and not middle and not ring and not pinky:
        if thumb:
            return "A"
        if curl < 0.75:
            return "C"
        return None

    # index + middle up: U (fingers together) or V (fingers spread).
    if index and middle and not ring and not pinky:
        spread_im = _landmark_dist(raw_landmarks, 8, 12)
        return "U" if spread_im < 0.05 else "V"

    # index + middle + ring up, pinky down: W.
    if index and middle and ring and not pinky:
        return "W"

    # all four fingers up, thumb tucked in (not out): B.
    if index and middle and ring and pinky and not thumb:
        return "B"

    # pinky up only: I (thumb tucked) or Y (thumb extended, "hang loose").
    if pinky and not index and not middle and not ring:
        return "Y" if thumb else "I"

    return None


class ASLWordBuilder:
    """Turns a per-frame stream of classified letters (or None) into a
    stable, spelled-out string -- requires a letter to hold steady for
    `stable_frames` in a row before committing it, and requires a brief
    break (a different letter, or no hand) before the same letter can be
    committed again, so holding a pose doesn't spam the same letter."""

    def __init__(self, stable_frames: int = 8) -> None:
        self.stable_frames = stable_frames
        self.history: collections.deque = collections.deque(maxlen=stable_frames)
        self.text = ""
        self._last_confirmed: Optional[str] = None

    def update(self, letter: Optional[str]) -> Optional[str]:
        """Feed this frame's classified letter (or None). Returns the
        letter that was just confirmed this call, or None."""
        self.history.append(letter)

        if len(self.history) < self.stable_frames:
            return None

        window_is_stable_letter = (
            letter is not None and all(h == letter for h in self.history)
        )

        if window_is_stable_letter:
            if letter != self._last_confirmed:
                self.text += letter
                self._last_confirmed = letter
                self.history.clear()
                logger.debug("Confirmed letter: %s (word so far: %r)", letter, self.text)
                return letter
            return None

        # Window isn't a stable repeat of the last confirmed letter -- the
        # pose changed or the hand left, so a future repeat is allowed again.
        if letter is None or letter != self._last_confirmed:
            self._last_confirmed = None
        return None

    def add_space(self) -> None:
        self.text += " "
        self.history.clear()
        self._last_confirmed = None

    def backspace(self) -> None:
        self.text = self.text[:-1]

    def clear(self) -> None:
        self.text = ""
        self.history.clear()
        self._last_confirmed = None


def speak(text: str) -> bool:
    """Speaks `text` aloud via offline TTS if pyttsx3 is installed.
    Returns True if it actually spoke, False if it just logged instead."""
    if not text.strip():
        return False
    try:
        import pyttsx3
        engine = pyttsx3.init()
        engine.say(text)
        engine.runAndWait()
        return True
    except Exception as e:
        logger.info("(pyttsx3 not available or failed - would have spoken: %r) [%s]", text, e)
        return False
