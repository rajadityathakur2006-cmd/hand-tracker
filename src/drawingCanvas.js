/**
 * drawingCanvas.js
 * -------------------
 * A persistent drawing layer for "Air Drawing" mode.
 */

export class DrawingCanvas {
  constructor(width, height, { color = "#ffe600", thickness = 4 } = {}) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext("2d");
    this.color = color;
    this.thickness = thickness;
    this.prevPoint = null;
  }

  setColor(color) {
    this.color = color;
  }

  setThickness(px) {
    this.thickness = Math.max(2, Math.min(60, px));
  }

  lift() {
    this.prevPoint = null;
  }

  strokeTo(point) {
    if (!point) {
      this.lift();
      return;
    }
    const ctx = this.ctx;
    ctx.strokeStyle = this.color;
    ctx.fillStyle = this.color;
    ctx.lineWidth = this.thickness;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (this.prevPoint) {
      ctx.beginPath();
      ctx.moveTo(this.prevPoint.x, this.prevPoint.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(point.x, point.y, this.thickness / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    this.prevPoint = point;
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.prevPoint = null;
  }

  compositeOnto(targetCtx) {
    targetCtx.drawImage(this.canvas, 0, 0);
  }
}
