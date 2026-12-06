export const STAGES = [
  { name: 'Baseline', detail: 'Vector drawing · linear scan' },
  { name: 'Sprite cache', detail: 'Cached sprites · culling · linear scan' },
  { name: 'Final build', detail: 'Cached sprites · culling · spatial grid' },
];

export const PRESETS = [
  { label: 'Light', enemies: 500, towers: 100, projectiles: 1000 },
  { label: 'Medium', enemies: 2500, towers: 100, projectiles: 1000 },
  { label: 'Required', enemies: 5000, towers: 100, projectiles: 1000 },
  { label: 'Elevated', enemies: 7500, towers: 100, projectiles: 1000 },
  { label: 'Overload', enemies: 10000, towers: 100, projectiles: 1000 },
  { label: 'Maximum', enemies: 20000, towers: 100, projectiles: 1000 },
];

export const WARM_UP_MS = 1500;
export const SAMPLE_MS = 8000;
const FRAME_BUDGET = 1000 / 45;

class Frames {
  constructor(capacity) {
    this.intervals = new Float64Array(capacity);
    this.updates = new Float64Array(capacity);
    this.renders = new Float64Array(capacity);
    this.clear();
  }

  clear() {
    this.count = 0;
    this.index = 0;
  }

  push(interval, update, render) {
    this.intervals[this.index] = interval;
    this.updates[this.index] = update;
    this.renders[this.index] = render;
    this.index = (this.index + 1) % this.intervals.length;
    this.count = Math.min(this.count + 1, this.intervals.length);
  }

  summary() {
    if (!this.count) return null;
    let elapsed = 0;
    let over33 = 0;
    let at45 = 0;
    let update = 0;
    let render = 0;
    for (let index = 0; index < this.count; index++) {
      const frame = this.intervals[index];
      elapsed += frame;
      if (frame > 33) over33++;
      if (frame <= FRAME_BUDGET) at45++;
      update += this.updates[index];
      render += this.renders[index];
    }
    const ordered = this.intervals.slice(0, this.count).sort();
    return {
      frames: this.count,
      fps: this.count * 1000 / elapsed,
      at45: at45 * 100 / this.count,
      over33: over33 * 100 / this.count,
      p95: ordered[Math.ceil(this.count * .95) - 1],
      update: update / this.count,
      render: render / this.count,
    };
  }
}

export class Meter {
  constructor() {
    this.live = new Frames(60);
    this.sample = new Frames(8000);
    this.sweep = null;
    this.result = null;
  }

  reset() {
    this.live.clear();
    this.sample.clear();
    this.sweep = null;
    this.result = null;
  }

  start(now) {
    this.sample.clear();
    this.result = null;
    this.sweep = { start: now + WARM_UP_MS, end: now + WARM_UP_MS + SAMPLE_MS };
  }

  frame(now, interval, update, render) {
    this.live.push(interval, update, render);
    if (!this.sweep || now - interval < this.sweep.start) return;
    this.sample.push(interval, update, render);
    if (now >= this.sweep.end) {
      this.result = this.sample.summary();
      this.sweep = null;
    }
  }

  snapshot(now) {
    const remaining = this.sweep ? this.sweep.end - now : 0;
    return { live: this.live.summary(), result: this.result, remaining: Math.max(0, remaining) };
  }
}
