import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyStaticGesture, fingersUp, pinchDistance } from "../src/gestureDetector.js";

function makeHand({ thumbOut = false, indexUp = false, middleUp = false, ringUp = false, pinkyUp = false, pinch = false } = {}) {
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

test("Fist", () => {
  assert.equal(classifyStaticGesture(makeHand({})), "Fist");
});

test("Open Palm", () => {
  assert.equal(
    classifyStaticGesture(makeHand({ thumbOut: true, indexUp: true, middleUp: true, ringUp: true, pinkyUp: true })),
    "Open Palm"
  );
});

test("Peace Sign", () => {
  assert.equal(classifyStaticGesture(makeHand({ indexUp: true, middleUp: true })), "Peace Sign");
});

test("Rock Sign", () => {
  assert.equal(classifyStaticGesture(makeHand({ indexUp: true, pinkyUp: true })), "Rock Sign");
});

test("Pointing", () => {
  assert.equal(classifyStaticGesture(makeHand({ indexUp: true })), "Pointing");
});

test("Thumbs Up", () => {
  assert.equal(classifyStaticGesture(makeHand({ thumbOut: true })), "Thumbs Up");
});

test("OK Sign", () => {
  assert.equal(
    classifyStaticGesture(makeHand({ middleUp: true, ringUp: true, pinkyUp: true, pinch: true })),
    "OK Sign"
  );
});

test("Pinch", () => {
  assert.equal(classifyStaticGesture(makeHand({ pinch: true })), "Pinch");
});

test("pinchDistance is small when thumb and index touch", () => {
  assert.ok(pinchDistance(makeHand({ pinch: true })) < 0.06);
});

test("fingersUp returns five booleans", () => {
  const result = fingersUp(makeHand({ indexUp: true, middleUp: true }));
  assert.equal(result.length, 5);
  assert.equal(result[1], true);
  assert.equal(result[2], true);
  assert.equal(result[3], false);
});
