/**
 * activityDetector.js
 * ----------------------
 * Combines per-hand static poses with short-term motion history to
 * recognize richer activities. Heuristic, threshold-based rules.
 */

import { classifyStaticGesture } from "./gestureDetector.js";

const PALM_INDEXES = [0, 5, 17];

const DEFAULT_CONFIG = {
  historyLen: 20,
  clapCloseThresh: 90,
  apartThresh: 340,
  clapWindowSec: 0.5,
  clapClosingSpeed: 110,
  zoomWindowSec: 0.6,
  zoomDeltaThresh: 40,
  rotateWindowSec: 0.6,
  rotateAngleThresh: 25,
  swipeWindowSec: 0.5,
  swipeMinDx: 0.28,
  waveWindowSec: 1.0,
  waveMinReversals: 3,
};

export class ActivityDetector {
  constructor(config = {}) {
    this.cfg = { ...DEFAULT_CONFIG, ...config };
    this.handHistory = new Map();
    this.pairDistanceHistory = [];
    this.pairAngleHistory = [];
  }

  update(hands, w, h, drawingMode = false, now = performance.now() / 1000) {
    for (const hand of hands) {
      const wrist = hand.landmarks[0];
      const norm = { t: now, x: wrist.x / w, y: wrist.y / h };
      const hist = this.handHistory.get(hand.label) ?? [];
      hist.push(norm);
      while (hist.length > this.cfg.historyLen) hist.shift();
      this.handHistory.set(hand.label, hist);
    }

    if (hands.length === 2) {
      const dual = this._dualHandActivity(hands, now);
      if (dual) return dual;
    }

    if (hands.length > 0) {
      const motion = this._motionActivity(hands, now);
      if (motion) return motion;
    }

    if (hands.length > 0 && drawingMode) {
      for (const hand of hands) {
        if (classifyStaticGesture(hand.rawLandmarks) === "Pointing") return "Air Drawing";
      }
    }

    if (hands.length > 0) {
      const labels = new Set();
      for (const hand of hands) {
        const g = classifyStaticGesture(hand.rawLandmarks);
        if (g !== "Unknown") labels.add(g);
      }
      if (labels.size > 0) return [...labels].sort().join(" + ");
    }

    return "Idle";
  }

  _dualHandActivity(hands, now) {
    const cfg = this.cfg;
    const [a, b] = hands;
    const pa = palmCenter(a.landmarks);
    const pb = palmCenter(b.landmarks);
    const dist = Math.hypot(pa.x - pb.x, pa.y - pb.y);
    pushWindowed(this.pairDistanceHistory, { t: now, dist }, cfg.historyLen);

    const angle = (Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180) / Math.PI;
    pushWindowed(this.pairAngleHistory, { t: now, angle }, cfg.historyLen);

    const gestureA = classifyStaticGesture(a.rawLandmarks);
    const gestureB = classifyStaticGesture(b.rawLandmarks);

    const recentDist = this.pairDistanceHistory.filter((p) => now - p.t <= cfg.clapWindowSec);
    const closingFast =
      recentDist.length >= 2 && recentDist[0].dist - recentDist[recentDist.length - 1].dist > cfg.clapClosingSpeed;

    if (dist < cfg.clapCloseThresh) {
      if (gestureA === "Open Palm" && gestureB === "Open Palm") {
        return closingFast ? "Clapping" : "High Five";
      }
      return "Hands Together";
    }

    if (dist > cfg.apartThresh) return "Hands Apart";

    if (gestureA === "Pinch" && gestureB === "Pinch") {
      const recent = this.pairDistanceHistory.filter((p) => now - p.t <= cfg.zoomWindowSec);
      if (recent.length >= 2) {
        const delta = recent[recent.length - 1].dist - recent[0].dist;
        if (delta > cfg.zoomDeltaThresh) return "Zoom Gesture (Out)";
        if (delta < -cfg.zoomDeltaThresh) return "Zoom Gesture (In)";
      }
    }

    const recentAngles = this.pairAngleHistory.filter((p) => now - p.t <= cfg.rotateWindowSec);
    if (recentAngles.length >= 2) {
      let deltaAngle = recentAngles[recentAngles.length - 1].angle - recentAngles[0].angle;
      deltaAngle = ((deltaAngle + 180) % 360) - 180;
      if (Math.abs(deltaAngle) > cfg.rotateAngleThresh) return "Rotate Gesture";
    }

    return null;
  }

  _motionActivity(hands, now) {
    const cfg = this.cfg;
    for (const hand of hands) {
      const hist = this.handHistory.get(hand.label);
      if (!hist || hist.length < 3) continue;

      const recent = hist.filter((p) => now - p.t <= cfg.swipeWindowSec);
      if (recent.length >= 3) {
        const dxTotal = recent[recent.length - 1].x - recent[0].x;
        if (Math.abs(dxTotal) > cfg.swipeMinDx) return dxTotal > 0 ? "Swipe Right" : "Swipe Left";
      }

      const waveRecent = hist.filter((p) => now - p.t <= cfg.waveWindowSec);
      if (waveRecent.length >= 6) {
        const xs = waveRecent.map((p) => p.x);
        const diffs = xs.slice(1).map((v, i) => v - xs[i]);
        const signs = diffs.map((d) => Math.sign(d));
        let signChanges = 0;
        for (let i = 1; i < signs.length; i++) {
          if (signs[i] - signs[i - 1] !== 0) signChanges++;
        }
        const pose = classifyStaticGesture(hand.rawLandmarks);
        if (signChanges >= cfg.waveMinReversals && (pose === "Open Palm" || pose === "Unknown")) {
          return "Wave";
        }
      }
    }
    return null;
  }
}

function palmCenter(landmarksXY) {
  let x = 0,
    y = 0;
  for (const i of PALM_INDEXES) {
    x += landmarksXY[i].x;
    y += landmarksXY[i].y;
  }
  return { x: x / PALM_INDEXES.length, y: y / PALM_INDEXES.length };
}

function pushWindowed(arr, item, maxLen) {
  arr.push(item);
  while (arr.length > maxLen) arr.shift();
}
