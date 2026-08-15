/**
 * sensorRenderer.js
 * --------------------
 * The glowing orange-joint / green-skeleton hand visualization.
 */

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];
const FINGERTIPS = new Set([4, 8, 12, 16, 20]);

export const DEFAULT_SENSOR_CONFIG = {
  sensorColor: "#ff8c00",
  lineColor: "#3cff5a",
  sensorRadius: 5,
  fingertipRadius: 9,
  lineThickness: 2,
  glowBlur: 14,
  showNumbers: false,
};

export function drawHandSensors(ctx, hands, config = {}) {
  const cfg = { ...DEFAULT_SENSOR_CONFIG, ...config };

  for (const hand of hands) {
    const pts = hand.landmarks;

    ctx.save();
    ctx.shadowColor = cfg.lineColor;
    ctx.shadowBlur = cfg.glowBlur;
    ctx.strokeStyle = cfg.lineColor;
    ctx.lineWidth = cfg.lineThickness;
    ctx.lineCap = "round";
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(pts[a].x, pts[a].y);
      ctx.lineTo(pts[b].x, pts[b].y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.shadowColor = cfg.sensorColor;
    ctx.shadowBlur = cfg.glowBlur;
    ctx.fillStyle = cfg.sensorColor;
    pts.forEach((p, i) => {
      const r = FINGERTIPS.has(i) ? cfg.fingertipRadius : cfg.sensorRadius;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    if (cfg.showNumbers) {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.fillStyle = cfg.sensorColor;
      ctx.font = "10px monospace";
      pts.forEach((p, i) => ctx.fillText(String(i), p.x + 6, p.y - 6));
      ctx.restore();
    }
  }
}

export function drawHandLabel(ctx, hand, color = "#ffff66") {
  const wrist = hand.landmarks[0];
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.font = "600 14px 'JetBrains Mono', monospace";
  ctx.fillText(`${hand.label} Hand`, wrist.x - 30, wrist.y + 34);
  ctx.restore();
}

export function drawTrail(ctx, points, color = "#ffff66") {
  const n = points.length;
  if (n < 2) return;
  ctx.save();
  for (let i = 1; i < n; i++) {
    const alpha = i / n;
    ctx.globalAlpha = alpha * 0.8;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, 4 * alpha);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(points[i - 1].x, points[i - 1].y);
    ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  }
  ctx.restore();
}
