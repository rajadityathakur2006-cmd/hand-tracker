/**
 * gestureDetector.js
 * --------------------
 * Classifies a SINGLE hand's current pose from its normalized landmarks.
 * No time history needed -- dynamic / multi-frame / two-hand activities
 * live in activityDetector.js.
 */

/** Returns [thumb, index, middle, ring, pinky] booleans. */
export function fingersUp(landmarks) {
  const wrist = landmarks[0];
  const thumbOut = Math.abs(landmarks[4].x - wrist.x) > Math.abs(landmarks[2].x - wrist.x) * 1.1;

  const fingers = [thumbOut];
  const tips = [8, 12, 16, 20];
  const pips = [6, 10, 14, 18];
  for (let i = 0; i < tips.length; i++) {
    fingers.push(landmarks[tips[i]].y < landmarks[pips[i]].y);
  }
  return fingers;
}

/** Normalized (0..1-ish) distance between thumb tip and index tip. */
export function pinchDistance(landmarks) {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  return Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
}

/**
 * Returns one of: 'OK Sign', 'Pinch', 'Fist', 'Open Palm', 'Peace Sign',
 * 'Rock Sign', 'Pointing', 'Thumbs Up', or 'Unknown'.
 */
export function classifyStaticGesture(landmarks) {
  const [thumb, index, middle, ring, pinky] = fingersUp(landmarks);
  const pd = pinchDistance(landmarks);

  if (pd < 0.06 && middle && ring && pinky) return "OK Sign";
  if (pd < 0.06 && !middle && !ring && !pinky) return "Pinch";

  if (!thumb && !index && !middle && !ring && !pinky) return "Fist";
  if (thumb && index && middle && ring && pinky) return "Open Palm";
  if (index && middle && !ring && !pinky) return "Peace Sign";
  if (index && pinky && !middle && !ring) return "Rock Sign";
  if (index && !middle && !ring && !pinky) return "Pointing";
  if (thumb && !index && !middle && !ring && !pinky) return "Thumbs Up";

  return "Unknown";
}
