/**
 * hudPanels.js
 * -------------
 * The dark-theme status panel and activity banner drawn onto the canvas.
 */

export function drawStatusPanel(ctx, lines, { x = 14, y = 14, color = "#00ffc8", panelW = 300 } = {}) {
  const lineH = 22;
  const panelH = lineH * lines.length + 14;

  ctx.save();
  ctx.fillStyle = "rgba(10, 12, 12, 0.55)";
  ctx.fillRect(x - 6, y - 6, panelW, panelH);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 6, y - 6, panelW, panelH);

  ctx.fillStyle = color;
  ctx.font = "500 13px 'JetBrains Mono', monospace";
  lines.forEach((text, i) => ctx.fillText(text, x, y + lineH * (i + 1)));
  ctx.restore();
}

export function drawActivityBanner(ctx, text, canvasW, canvasH, color = "#00ffc8") {
  const bannerW = 340;
  const x = (canvasW - bannerW) / 2;
  const y = canvasH - 54;

  ctx.save();
  ctx.fillStyle = "rgba(10, 12, 12, 0.55)";
  ctx.fillRect(x, y, bannerW, 38);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, bannerW, 38);

  ctx.fillStyle = color;
  ctx.font = "600 16px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText(text, x + bannerW / 2, y + 25);
  ctx.textAlign = "left";
  ctx.restore();
}

export function drawCornerBrackets(ctx, canvasW, canvasH, color = "#00ffc8", length = 28, margin = 12) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  const corners = [
    [margin, margin, 1, 1],
    [canvasW - margin, margin, -1, 1],
    [margin, canvasH - margin, 1, -1],
    [canvasW - margin, canvasH - margin, -1, -1],
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx * length, y);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + dy * length);
    ctx.stroke();
  }
  ctx.restore();
}
