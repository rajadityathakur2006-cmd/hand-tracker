"""
body_tracker.py
------------------
Wraps MediaPipe's PoseLandmarker (Tasks API) for full-body tracking (33
landmarks), using the same jitter-smoothing approach as hand_tracker.py.

Returns a dict (or None if no person detected):
    {
        "landmarks": (33, 2) ndarray,  # SMOOTHED pixel coordinates
        "raw_landmarks": [...],         # original normalized landmarks
        "score": float,                 # average visibility score
    }
"""

from __future__ import annotations

import logging
import time
from pathlib import Path
from typing import Optional

import numpy as np

from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python.vision import PoseLandmarker, PoseLandmarkerOptions, RunningMode

from utils import EMASmoother
from config import BodyTrackerConfig

logger = logging.getLogger(__name__)


class BodyTracker:
    def __init__(self, model_path: str | Path, config: Optional[BodyTrackerConfig] = None) -> None:
        cfg = config or BodyTrackerConfig()
        options = PoseLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(model_path)),
            running_mode=RunningMode.VIDEO,
            num_poses=1,
            min_pose_detection_confidence=cfg.min_detection_confidence,
            min_tracking_confidence=cfg.min_tracking_confidence,
        )
        self.landmarker = PoseLandmarker.create_from_options(options)
        self.smoother = EMASmoother(alpha=cfg.smoothing_alpha)
        self._start_time = time.time()
        logger.info("BodyTracker ready.")

    def _timestamp_ms(self) -> int:
        return int((time.time() - self._start_time) * 1000)

    def detect(self, mp_image, w: int, h: int) -> Optional[dict]:
        result = self.landmarker.detect_for_video(mp_image, self._timestamp_ms())
        if not result.pose_landmarks:
            return None

        raw_lm = result.pose_landmarks[0]
        pixel_xy = np.array([[p.x * w, p.y * h] for p in raw_lm], dtype=np.float32)
        smoothed_xy = self.smoother.smooth("body", pixel_xy)

        visibilities = [getattr(p, "visibility", 1.0) for p in raw_lm]
        score = float(np.mean(visibilities)) if visibilities else 1.0

        return {"landmarks": smoothed_xy, "raw_landmarks": raw_lm, "score": score}
