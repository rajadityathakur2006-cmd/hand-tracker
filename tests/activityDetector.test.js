import { test } from "node:test";
import assert from "node:assert/strict";
import { ActivityDetector } from "../src/activityDetector.js";

function makeHandLandmarks({ thumbOut = false, indexUp = false, middleUp = false, ringUp = false, pinkyUp = false, pinch = false } = {}) {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  lm[0] = { x: 0.5, y: 0.9 };
  lm[2] = { x: 0.42, y: 0.6 };
  if (pinch) {
    lm[4] = { x: 0.5, y: 0.5 };
    lm[8] = { x: 0.505, y: 0.5 };
  } else {
    lm[4] = { x: thumbOut ? 0.3 : 0.45, y: 0.5 };
    lm[8] = { x: 0.5, y: indexUp ? 0.1 : 0.7 };
  }
  lm[6] = { x: 0.5, y: 0.5 };
  lm[12] = { x: 0.5, y: middleUp ? 0.1 : 0.7 };
  lm[10] = { x: 0.5, y: 0.5 };
  lm[16] = { x: 0.5, y: ringUp ? 0.1 : 0.7 };
  lm[14] = { x: 0.5, y: 0.5 };
  lm[20] = { x: 0.5, y: pinkyUp ? 0.1 : 0.7 };
  lm[18] = { x: 0.5, y: 0.5 };
  return lm;
}

function makeHand(label, [wx, wy], rawLandmarks) {
  const pts = Array.from({ length: 21 }, () => ({ x: wx, y: wy }));
  return { label, score: 0.9, landmarks: pts, rawLandmarks };
}

const openPalm = () => makeHandLandmarks({ thumbOut: true, indexUp: true, middleUp: true, ringUp: true, pinkyUp: true });
const pinch = () => makeHandLandmarks({ pinch: true });
const fist = () => makeHandLandmarks({});
const pointing = () => makeHandLandmarks({ indexUp: true });

const W = 640, H = 480;

test("Hands Apart", () => {
  const ad = new ActivityDetector();
  const r = ad.update([makeHand("Left", [50, 240], fist()), makeHand("Right", [590, 240], fist())], W, H, false, 100.0);
  assert.equal(r, "Hands Apart");
});

test("High Five (open palms close, no rapid approach)", () => {
  const ad = new ActivityDetector();
  const r = ad.update([makeHand("Left", [310, 240], openPalm()), makeHand("Right", [330, 240], openPalm())], W, H, false, 200.0);
  assert.equal(r, "High Five");
});

test("Clapping (open palms close rapidly)", () => {
  const ad = new ActivityDetector();
  ad.update([makeHand("Left", [150, 240], openPalm()), makeHand("Right", [490, 240], openPalm())], W, H, false, 300.0);
  const r = ad.update([makeHand("Left", [310, 240], openPalm()), makeHand("Right", [330, 240], openPalm())], W, H, false, 300.2);
  assert.equal(r, "Clapping");
});

test("Zoom Gesture (both pinching, hands moving apart)", () => {
  const ad = new ActivityDetector();
  ad.update([makeHand("Left", [300, 240], pinch()), makeHand("Right", [340, 240], pinch())], W, H, false, 400.0);
  const r = ad.update([makeHand("Left", [200, 240], pinch()), makeHand("Right", [440, 240], pinch())], W, H, false, 400.3);
  assert.match(r, /Zoom/);
});

test("Rotate Gesture (hand-pair angle changes fast)", () => {
  const ad = new ActivityDetector();
  ad.update([makeHand("Left", [250, 240], fist()), makeHand("Right", [390, 240], fist())], W, H, false, 500.0);
  const r = ad.update([makeHand("Left", [320, 170], fist()), makeHand("Right", [320, 310], fist())], W, H, false, 500.3);
  assert.equal(r, "Rotate Gesture");
});

test("Swipe Right (fast horizontal single-hand move)", () => {
  const ad = new ActivityDetector();
  const positions = [[50, 240], [150, 240], [250, 240], [400, 240], [560, 240]];
  let r = null;
  positions.forEach((pos, i) => {
    r = ad.update([makeHand("Left", pos, fist())], W, H, false, 600.0 + i * 0.08);
  });
  assert.equal(r, "Swipe Right");
});

test("Idle when no hands", () => {
  const ad = new ActivityDetector();
  assert.equal(ad.update([], W, H, false, 700.0), "Idle");
});

test("Air Drawing (pointing + drawing mode on)", () => {
  const ad = new ActivityDetector();
  const r = ad.update([makeHand("Right", [300, 240], pointing())], W, H, true, 800.0);
  assert.equal(r, "Air Drawing");
});
