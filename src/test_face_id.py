"""Tests for face_id.py (local face recognition) and enroll_from_photo.py."""

import numpy as np
import pytest

from face_id import KnownFaces
import enroll_from_photo as efp


def _pattern(kind: str, rng, noise: int = 5):
    if kind == "horizontal":
        base = np.tile(np.linspace(0, 255, 150, dtype=np.uint8), (150, 1))
    else:
        base = np.tile(np.linspace(0, 255, 150, dtype=np.uint8), (150, 1)).T
    return np.clip(base.astype(int) + rng.integers(-noise, noise, base.shape), 0, 255).astype(np.uint8)


def test_enroll_and_recognize_two_people(tmp_path):
    rng = np.random.default_rng(0)
    kf = KnownFaces(tmp_path)

    label_a = kf.enroll(_pattern("horizontal", rng), "Alex", "college friend, likes coffee")
    label_b = kf.enroll(_pattern("vertical", rng), "Sam", "sister")
    kf.add_sample(_pattern("horizontal", rng), label_a)
    kf.add_sample(_pattern("vertical", rng), label_b)

    assert kf.trained
    assert kf.names() == {label_a: "Alex", label_b: "Sam"}

    result_a = kf.recognize(_pattern("horizontal", rng))
    assert result_a is not None and result_a["name"] == "Alex"

    result_b = kf.recognize(_pattern("vertical", rng))
    assert result_b is not None and result_b["name"] == "Sam"


def test_recognize_rejects_unknown_face(tmp_path):
    rng = np.random.default_rng(0)
    kf = KnownFaces(tmp_path)
    kf.enroll(_pattern("horizontal", rng), "Alex")

    random_face = rng.integers(0, 255, (200, 200), dtype=np.uint8)
    result = kf.recognize(random_face, max_distance=40)
    assert result is None


def test_known_faces_persist_across_reload(tmp_path):
    rng = np.random.default_rng(0)
    kf = KnownFaces(tmp_path)
    kf.enroll(_pattern("horizontal", rng), "Alex")

    kf_reloaded = KnownFaces(tmp_path)
    assert kf_reloaded.trained
    result = kf_reloaded.recognize(_pattern("horizontal", rng))
    assert result is not None and result["name"] == "Alex"


def test_find_face_gray_raises_on_no_face(tmp_path):
    import cv2
    blank_path = tmp_path / "blank.png"
    cv2.imwrite(str(blank_path), np.zeros((200, 200, 3), dtype=np.uint8))
    with pytest.raises(ValueError):
        efp.find_face_gray(str(blank_path))


def test_find_face_gray_raises_on_missing_file(tmp_path):
    with pytest.raises(FileNotFoundError):
        efp.find_face_gray(str(tmp_path / "does_not_exist.png"))


def test_enroll_from_photo_new_and_add_mode(tmp_path, monkeypatch):
    rng = np.random.default_rng(1)
    pattern = _pattern("horizontal", rng)
    monkeypatch.setattr(efp, "find_face_gray", lambda path: pattern)

    kf = efp.enroll_from_photo("fake1.jpg", "Alex", "note", known_faces_dir=tmp_path)
    assert kf.names() == {1: "Alex"}

    kf = efp.enroll_from_photo("fake2.jpg", "Alex", add_mode=True, known_faces_dir=tmp_path)
    assert kf.names() == {1: "Alex"}  # still one person, just another sample
