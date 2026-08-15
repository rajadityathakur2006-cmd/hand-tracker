/**
 * utils.js
 * ---------
 * Small, pure-logic helpers.
 */

export class EMASmoother {
  constructor(alpha = 0.5) {
    this.alpha = alpha;
    this.state = new Map();
  }

  smooth(key, points) {
    const prev = this.state.get(key);
    if (!prev || prev.length !== points.length) {
      const copy = points.map((p) => ({ x: p.x, y: p.y }));
      this.state.set(key, copy);
      return copy;
    }
    const smoothed = points.map((p, i) => ({
      x: this.alpha * p.x + (1 - this.alpha) * prev[i].x,
      y: this.alpha * p.y + (1 - this.alpha) * prev[i].y,
    }));
    this.state.set(key, smoothed);
    return smoothed;
  }

  forget(key) {
    this.state.delete(key);
  }
}

export class FPSCounter {
  constructor(windowSize = 30) {
    this.windowSize = windowSize;
    this.times = [];
  }

  tick(now = performance.now() / 1000) {
    this.times.push(now);
    while (this.times.length > this.windowSize) this.times.shift();
  }

  get fps() {
    if (this.times.length < 2) return 0;
    const span = this.times[this.times.length - 1] - this.times[0];
    if (span <= 0) return 0;
    return (this.times.length - 1) / span;
  }
}

export class Trail {
  constructor(maxLen = 20) {
    this.maxLen = maxLen;
    this.points = [];
  }

  add(point) {
    this.points.push({ x: point.x, y: point.y });
    while (this.points.length > this.maxLen) this.points.shift();
  }

  clear() {
    this.points = [];
  }
}
