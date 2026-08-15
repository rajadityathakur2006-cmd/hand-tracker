import { test } from "node:test";
import assert from "node:assert/strict";
import { EMASmoother, FPSCounter, Trail } from "../src/utils.js";
import { checkBrowserSupport, formatSupportMessage } from "../src/browserSupport.js";
import { describeCameraError, describeModelLoadError } from "../src/errorMessages.js";

test("EMASmoother: first call returns raw values", () => {
  const sm = new EMASmoother(0.5);
  const p1 = [{ x: 0, y: 0 }, { x: 10, y: 10 }];
  assert.deepEqual(sm.smooth("Left", p1), p1);
});

test("EMASmoother: blends toward the new value", () => {
  const sm = new EMASmoother(0.5);
  sm.smooth("Left", [{ x: 0, y: 0 }, { x: 10, y: 10 }]);
  const out = sm.smooth("Left", [{ x: 10, y: 10 }, { x: 20, y: 20 }]);
  assert.equal(out[0].x, 5);
  assert.equal(out[1].x, 15);
});

test("EMASmoother: different keys have independent state", () => {
  const sm = new EMASmoother(0.5);
  sm.smooth("Left", [{ x: 0, y: 0 }]);
  const out = sm.smooth("Right", [{ x: 100, y: 100 }]);
  assert.equal(out[0].x, 100); // no history for "Right" yet -> raw
});

test("FPSCounter: reports 0 with fewer than 2 ticks", () => {
  const fc = new FPSCounter();
  assert.equal(fc.fps, 0);
});

test("FPSCounter: reports a positive, roughly-correct fps", () => {
  const fc = new FPSCounter(5);
  for (let i = 0; i < 5; i++) fc.tick(i * 0.033);
  assert.ok(fc.fps > 0);
  assert.ok(Math.abs(fc.fps - 1 / 0.033) < 1);
});

test("Trail: caps at maxLen", () => {
  const tr = new Trail(3);
  [[1, 1], [2, 2], [3, 3], [4, 4]].forEach(([x, y]) => tr.add({ x, y }));
  assert.equal(tr.points.length, 3);
  assert.equal(tr.points[0].x, 2);
});

test("Trail: clear empties it", () => {
  const tr = new Trail(5);
  tr.add({ x: 1, y: 1 });
  tr.clear();
  assert.equal(tr.points.length, 0);
});

test("browserSupport: fully supported env passes", () => {
  const result = checkBrowserSupport({ hasWebAssembly: true, hasMediaDevices: true, isSecureContext: true });
  assert.equal(result.supported, true);
  assert.equal(result.issues.length, 0);
});

test("browserSupport: flags missing WebAssembly", () => {
  const result = checkBrowserSupport({ hasWebAssembly: false, hasMediaDevices: true, isSecureContext: true });
  assert.equal(result.supported, false);
  assert.ok(result.issues.includes("WebAssembly"));
});

test("browserSupport: flags missing camera API and insecure context", () => {
  const noCam = checkBrowserSupport({ hasWebAssembly: true, hasMediaDevices: false, isSecureContext: true });
  assert.equal(noCam.supported, false);
  const notSecure = checkBrowserSupport({ hasWebAssembly: true, hasMediaDevices: true, isSecureContext: false });
  assert.equal(notSecure.supported, false);
});

test("formatSupportMessage: empty when supported, descriptive when not", () => {
  const supported = checkBrowserSupport({ hasWebAssembly: true, hasMediaDevices: true, isSecureContext: true });
  assert.equal(formatSupportMessage(supported), "");
  const unsupported = checkBrowserSupport({ hasWebAssembly: false, hasMediaDevices: true, isSecureContext: true });
  assert.match(formatSupportMessage(unsupported), /WebAssembly/);
});

test("describeCameraError: maps known DOMException names to actionable text", () => {
  assert.match(describeCameraError({ name: "NotAllowedError" }), /denied/);
  assert.match(describeCameraError({ name: "NotFoundError" }), /No camera/);
  assert.match(describeCameraError({ name: "NotReadableError" }), /already in use/);
});

test("describeCameraError: passes through a custom error message (e.g. our timeout)", () => {
  const msg = describeCameraError(new Error("Timed out waiting for the camera to start. Try reloading the page."));
  assert.match(msg, /Timed out/);
});

test("describeCameraError: never throws or returns empty, even with no error object", () => {
  assert.ok(describeCameraError(undefined).length > 0);
  assert.ok(describeCameraError({}).length > 0);
});

test("describeModelLoadError: distinguishes online vs offline failures", () => {
  assert.match(describeModelLoadError(new Error("x"), true), /Check your connection/);
  assert.match(describeModelLoadError(new Error("x"), false).toLowerCase(), /offline/);
});
