/**
 * main.js
 * --------
 * Orchestrates the whole app: browser support check, webcam access,
 * MediaPipe HandLandmarker (loaded from CDN, runs fully client-side via
 * WASM), the render loop, all UI controls, and the PWA install prompt.
 */

import { FilesetResolver, HandLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35";

import { classifyStaticGesture } from "./gestureDetector.js";
import { ActivityDetector } from "./activityDetector.js";
import { EMASmoother, FPSCounter, Trail } from "./utils.js";
import { DrawingCanvas } from "./drawingCanvas.js";
import { drawHandSensors, drawHandLabel, drawTrail, DEFAULT_SENSOR_CONFIG } from "./sensorRenderer.js";
import { drawStatusPanel, drawActivityBanner, drawCornerBrackets } from "./hudPanels.js";
import { checkBrowserSupport, formatSupportMessage } from "./browserSupport.js";
import { describeCameraError, describeModelLoadError } from "./errorMessages.js";

const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const video = document.getElementById("video");
const canvas = document.getElementById("output");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status-message");
const statusDot = document.getElementById("status-dot");
const startBtn = document.getElementById("start-btn");
const retryBtn = document.getElementById("retry-btn");
const installBtn = document.getElementById("install-btn");
const introOverlay = document.getElementById("intro-overlay");
const introEyebrow = document.getElementById("intro-eyebrow");
const introBody = document.getElementById("intro-body");
const spinner = document.getElementById("spinner");
const drawToggle = document.getElementById("draw-toggle");
const clearBtn = document.getElementById("clear-btn");
const snapshotBtn = document.getElementById("snapshot-btn");
const colorSwatches = document.querySelectorAll(".swatch");
const thicknessSlider = document.getElementById("thickness-slider");
const numbersToggle = document.getElementById("numbers-toggle");
const toastEl = document.getElementById("toast");

let handLandmarker = null;
let running = false;
let drawingMode = false;
let sensorConfig = { ...DEFAULT_SENSOR_CONFIG };

const smoother = new EMASmoother(0.5);
const activityDetector = new ActivityDetector();
const fpsCounter = new FPSCounter();
const trails = { Left: new Trail(20), Right: new Trail(20) };
let drawingCanvas = null;

// ---- UI state machine -------------------------------------------------------
// 'idle' | 'loading' | 'error' | 'running'
function setUiState(state, { message = "", detail = "" } = {}) {
  spinner.hidden = state !== "loading";
  startBtn.hidden = state === "loading" || state === "running";
  retryBtn.hidden = state !== "error";
  introOverlay.classList.toggle("hidden", state === "running");

  if (state === "loading") {
    introEyebrow.textContent = "CALIBRATING";
    introBody.textContent = message || "Loading the tracking model\u2026";
  } else if (state === "error") {
    introEyebrow.textContent = "COULD NOT START";
    introBody.textContent = detail || message;
  } else if (state === "idle") {
    introEyebrow.textContent = "CALIBRATION REQUIRED";
    introBody.textContent = message || "Your video never leaves this browser tab \u2014 all tracking runs locally on your device. Nothing is uploaded anywhere.";
  }
}

function setStatus(text, live = false) {
  statusEl.textContent = text;
  statusDot.classList.toggle("live", live);
}

function showToast(text, duration = 4000) {
  toastEl.textContent = text;
  toastEl.classList.add("visible");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove("visible"), duration);
}

// ---- startup ----------------------------------------------------------------
async function initModel() {
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm"
  );
  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: "GPU" },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.7,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.6,
  });
}

async function startCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
    audio: false,
  });
  video.srcObject = stream;
  await waitForVideoReady(video);
  await video.play();

  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  drawingCanvas = new DrawingCanvas(canvas.width, canvas.height);
}

/**
 * Waits for the video element to actually have frame data, with a
 * timeout -- so a stuck video element (e.g. a browser quirk, or a
 * camera driver issue) produces a clear error instead of hanging the
 * "Start Camera" flow forever with no feedback.
 */
function waitForVideoReady(videoEl, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      resolve();
      return;
    }

    const cleanup = () => {
      clearTimeout(timer);
      videoEl.removeEventListener("loadedmetadata", onReady);
      videoEl.removeEventListener("error", onError);
    };
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("The camera video stream failed to load."));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("Timed out waiting for the camera to start. Try reloading the page."));
    }, timeoutMs);

    videoEl.addEventListener("loadedmetadata", onReady);
    videoEl.addEventListener("error", onError);
  });
}

async function start() {
  const support = checkBrowserSupport();
  if (!support.supported) {
    setUiState("error", { detail: formatSupportMessage(support) });
    setStatus("Unsupported browser");
    return;
  }

  setUiState("loading", { message: "Loading the tracking model\u2026" });
  setStatus("Loading model\u2026");

  try {
    if (!handLandmarker) await initModel();
  } catch (err) {
    console.error(err);
    setUiState("error", { detail: describeModelLoadError(err) });
    setStatus("Model load failed");
    return;
  }

  setUiState("loading", { message: "Requesting camera access\u2026" });
  setStatus("Requesting camera\u2026");

  try {
    await startCamera();
  } catch (err) {
    console.error(err);
    setUiState("error", { detail: describeCameraError(err) });
    setStatus("Camera access failed");
    return;
  }

  running = true;
  setUiState("running");
  setStatus("Running \u2014 show your hands to the camera.", true);
  requestAnimationFrame(renderFrame);
}

// ---- per-frame processing ----------------------------------------------------
function pixelLandmarks(normLandmarks, w, h) {
  return normLandmarks.map((p) => ({ x: (1 - p.x) * w, y: p.y * h })); // mirrored (selfie view)
}

function processHands(result, w, h) {
  const hands = [];
  const handednesses = result.handedness ?? [];
  result.landmarks.forEach((rawLandmarks, i) => {
    const label = handednesses[i]?.[0]?.categoryName ?? "Unknown";
    const pixelXY = pixelLandmarks(rawLandmarks, w, h);
    const smoothed = smoother.smooth(label, pixelXY);
    hands.push({ label, score: handednesses[i]?.[0]?.score ?? 0, landmarks: smoothed, rawLandmarks });
  });
  return hands;
}

function renderFrame(now) {
  if (!running) return;

  const w = canvas.width;
  const h = canvas.height;
  fpsCounter.tick(now / 1000);

  let result;
  try {
    result = handLandmarker.detectForVideo(video, now);
  } catch (err) {
    console.error("Detection error:", err);
    requestAnimationFrame(renderFrame);
    return;
  }
  const hands = processHands(result, w, h);

  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, w, h);
  ctx.restore();

  for (const label of ["Left", "Right"]) {
    const match = hands.find((hd) => hd.label === label);
    if (match) trails[label].add(match.landmarks[8]);
    else trails[label].clear();
  }

  if (drawingMode) {
    const pointingHand = hands.find((hd) => classifyStaticGesture(hd.rawLandmarks) === "Pointing");
    if (pointingHand) {
      drawingCanvas.strokeTo(pointingHand.landmarks[8]);
    } else {
      drawingCanvas.lift();
    }
  } else {
    drawingCanvas.lift();
  }
  drawingCanvas.compositeOnto(ctx);

  const activity = activityDetector.update(hands, w, h, drawingMode, now / 1000);

  for (const trail of Object.values(trails)) drawTrail(ctx, trail.points);
  drawHandSensors(ctx, hands, sensorConfig);
  hands.forEach((hd) => drawHandLabel(ctx, hd));

  drawCornerBrackets(ctx, w, h);

  const leftDetected = hands.some((hd) => hd.label === "Left");
  const rightDetected = hands.some((hd) => hd.label === "Right");
  const avgConfidence = hands.length ? hands.reduce((s, hd) => s + hd.score, 0) / hands.length : 0;

  drawStatusPanel(ctx, [
    `STATUS: ${hands.length ? "VISIBLE" : "NOT VISIBLE"}`,
    `LEFT HAND: ${leftDetected ? "Detected" : "-"}`,
    `RIGHT HAND: ${rightDetected ? "Detected" : "-"}`,
    `CONFIDENCE: ${avgConfidence.toFixed(2)}`,
    `FPS: ${fpsCounter.fps.toFixed(1)}`,
    `SENSORS: ${hands.length * 21}`,
    `DRAWING: ${drawingMode ? "ON" : "OFF"}`,
  ]);

  drawActivityBanner(ctx, `ACTIVITY: ${activity}`, w, h);

  requestAnimationFrame(renderFrame);
}

// ---- UI wiring -------------------------------------------------------------
startBtn.addEventListener("click", () => {
  startBtn.disabled = true;
  start().finally(() => (startBtn.disabled = false));
});

retryBtn.addEventListener("click", () => start());

drawToggle.addEventListener("click", () => {
  drawingMode = !drawingMode;
  drawToggle.classList.toggle("active", drawingMode);
  drawToggle.textContent = drawingMode ? "Drawing: ON" : "Drawing: OFF";
});

clearBtn.addEventListener("click", () => {
  if (drawingCanvas) drawingCanvas.clear();
});

snapshotBtn.addEventListener("click", () => {
  const link = document.createElement("a");
  link.download = `sensor-tracker-${Date.now()}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
});

colorSwatches.forEach((swatch) => {
  swatch.addEventListener("click", () => {
    colorSwatches.forEach((s) => s.classList.remove("selected"));
    swatch.classList.add("selected");
    if (drawingCanvas) drawingCanvas.setColor(swatch.dataset.color);
  });
});

thicknessSlider.addEventListener("input", (e) => {
  if (drawingCanvas) drawingCanvas.setThickness(Number(e.target.value));
});

numbersToggle.addEventListener("change", (e) => {
  sensorConfig = { ...sensorConfig, showNumbers: e.target.checked };
});

window.addEventListener("keydown", (e) => {
  if (!running) return;
  if (e.key === "d" || e.key === "D") drawToggle.click();
  if (e.key === "c" || e.key === "C") clearBtn.click();
  if (e.key === "s" || e.key === "S") snapshotBtn.click();
});

// ---- PWA install prompt -----------------------------------------------------
let deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installBtn.hidden = false;
});

installBtn.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBtn.hidden = true;
});

window.addEventListener("appinstalled", () => {
  installBtn.hidden = true;
  showToast("Installed \u2014 you can now launch this from your home screen or app list.");
});

// ---- service worker registration (with update/offline-ready toasts) ------------
if ("serviceWorker" in navigator) {
  import("virtual:pwa-register")
    .then(({ registerSW }) => {
      const updateSW = registerSW({
        onNeedRefresh() {
          showToast("An update is ready. Reloading\u2026", 2000);
          setTimeout(() => updateSW(true), 1200);
        },
        onOfflineReady() {
          showToast("Ready to work offline.");
        },
      });
    })
    .catch(() => {
      /* virtual:pwa-register only exists in the built app, not `vite dev` -- that's expected. */
    });
}

// initial state
setUiState("idle");
