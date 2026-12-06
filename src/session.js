import { MAX_TOWER_LEVEL, PADS, STEP, TOWERS, towerRange } from './config.js';
import { Game } from './game.js';
import { Meter, PRESETS } from './meter.js';
import { Renderer } from './render.js';

const CHIMES = {
  build: [430, .09, 'triangle'], sell: [230, .08, 'triangle'], wave: [198, .22, 'sine'],
  clear: [560, .18, 'triangle'], leak: [95, .18, 'triangle'], lost: [72, .45, 'sine'], won: [720, .45, 'triangle'],
};

export class Session {
  constructor() {
    this.campaign = new Game((event, type) => this.handleEvent(event, type));
    this.lab = new Game();
    this.mode = 'campaign';
    this.stage = 2;
    this.preset = 2;
    this.muted = true;
    this.selection = null;
    this.focusPad = null;
    this.hoverPad = null;
    this.combining = false;
    this.dragPad = null;
    this.notice = '';
    this.noticeUntil = 0;
    this.listeners = new Set();
    this.meter = new Meter();
    this.previous = null;
    this.accumulator = 0;
    this.lastPublish = -Infinity;
    this.lastChime = -Infinity;
    this.publish();
  }

  get game() {
    return this.mode === 'campaign' ? this.campaign : this.lab;
  }

  subscribe = listener => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.snapshot;

  publish(now = performance.now()) {
    const game = this.game;
    const tower = this.focusPad === null ? null : game.byPad[this.focusPad];
    const combinePads = tower ? PADS.filter(pad => game.canCombine(tower.pad, pad.id)).map(pad => pad.id) : [];
    this.snapshot = {
      mode: this.mode, stage: this.stage, preset: this.preset, muted: this.muted,
      phase: game.phase, paused: game.paused, speed: game.speed, wave: game.wave,
      credits: game.credits, health: game.health, score: game.score, canBuild: game.canBuild,
      occupants: game.byPad.map(item => item && { type: item.type, level: item.level, combined: item.combined }),
      selection: this.selection, focusPad: this.focusPad, tower: tower && { ...tower },
      combining: this.combining && game.canBuild, combinePads, dragPad: game.canBuild ? this.dragPad : null,
      remaining: game.enemies.active.length, spawned: game.spawned, intermission: game.intermission,
      count: { enemies: game.enemies.active.length, towers: game.towers.length, projectiles: game.shots.active.length },
      notice: now < this.noticeUntil ? this.notice : '', meter: game.benchmark ? this.meter.snapshot(now) : null,
    };
    for (const listener of this.listeners) listener();
    this.lastPublish = now;
  }

  attach(backdrop, canvas) {
    this.renderer = new Renderer(backdrop, canvas);
    const observer = new ResizeObserver(() => this.renderer.resize());
    observer.observe(canvas);
    const visibility = () => {
      this.previous = null;
      this.accumulator = 0;
      if (this.mode === 'lab') this.meter.reset();
    };
    document.addEventListener('visibilitychange', visibility);
    this.frameId = requestAnimationFrame(this.frame);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      cancelAnimationFrame(this.frameId);
      if (this.audio) this.audio.close();
    };
  }

  frame = now => {
    const game = this.game;
    const delta = this.previous === null ? 0 : now - this.previous;
    this.previous = now;
    const start = performance.now();
    if (!game.paused) {
      this.accumulator += Math.min(delta / 1000, .133) * game.speed;
      let steps = 0;
      while (this.accumulator >= STEP && steps < 24) {
        game.update();
        this.accumulator -= STEP;
        steps++;
      }
    }
    const updated = performance.now();
    this.renderer.draw(game, game.paused ? 1 : this.accumulator / STEP, this.range(), game.tick * STEP);
    if (game.benchmark && !game.paused && delta > 0) {
      this.meter.frame(now, delta, updated - start, performance.now() - updated);
    }
    if (now - this.lastPublish > 200) this.publish(now);
    this.frameId = requestAnimationFrame(this.frame);
  };

  range() {
    if (this.mode === 'lab') return null;
    if (this.combining || this.dragPad !== null) return null;
    const index = this.hoverPad ?? this.focusPad;
    const pad = PADS[index];
    if (!pad) return null;
    const built = this.campaign.byPad[index];
    const type = built?.type ?? this.selection;
    if (type === null) return null;
    return { x: pad.x, y: pad.y, radius: towerRange(type, built?.level ?? 1), color: TOWERS[type].color };
  }

  handleEvent(event, type) {
    if (event === 'leak') this.show('Reactor hit');
    if (event === 'clear') this.show(`Wave ${this.campaign.wave} cleared`);
    if (this.muted || !this.audio) return;
    const now = this.audio.currentTime;
    if (event === 'shot' && now - this.lastChime < .1) return;
    const [frequency, duration, shape] = event === 'shot' ? [type === 1 ? 90 : 290 + type * 200, .055, 'triangle'] : CHIMES[event];
    const oscillator = this.audio.createOscillator();
    const volume = this.audio.createGain();
    oscillator.type = shape;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * .63, now + duration);
    volume.gain.setValueAtTime(event === 'shot' ? .018 : .055, now);
    volume.gain.exponentialRampToValueAtTime(.001, now + duration);
    oscillator.connect(volume).connect(this.audio.destination);
    oscillator.start();
    oscillator.stop(now + duration);
    this.lastChime = now;
  }

  toggleSound() {
    if (this.muted && typeof AudioContext === 'function') {
      this.audio ??= new AudioContext();
      this.audio.resume().catch(() => {});
    }
    this.muted = !this.muted;
    if (!this.muted) this.handleEvent('build');
    this.publish();
  }

  show(message) {
    this.notice = message;
    this.noticeUntil = performance.now() + 2100;
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.combining = false;
    this.dragPad = null;
    this.previous = null;
    this.accumulator = 0;
    this.notice = '';
    if (mode === 'lab') this.resetLab();
    else this.publish();
  }

  resetLab(stage = this.stage, preset = this.preset) {
    this.stage = stage;
    this.preset = preset;
    const load = PRESETS[preset];
    this.lab.setupBenchmark(stage, load.enemies, load.towers, load.projectiles);
    this.previous = null;
    this.accumulator = 0;
    this.meter.reset();
    this.publish();
  }

  capture() {
    this.resetLab();
    this.meter.start(performance.now());
    this.publish();
  }

  resetCampaign() {
    this.campaign.reset();
    this.selection = null;
    this.focusPad = null;
    this.hoverPad = null;
    this.combining = false;
    this.dragPad = null;
    this.previous = null;
    this.accumulator = 0;
    this.notice = '';
    this.publish();
  }

  pickType(type) {
    if (!this.campaign.canBuild || this.mode !== 'campaign' || this.dragPad !== null) return;
    this.selection = this.selection === type ? null : type;
    this.focusPad = null;
    this.combining = false;
    this.publish();
  }

  setHover(index) {
    this.hoverPad = index;
  }

  pickPad(pad) {
    const game = this.campaign;
    if (this.mode !== 'campaign' || !game.canBuild || this.dragPad !== null) return;
    if (this.combining) {
      this.combineTowers(this.focusPad, pad);
      this.publish();
      return;
    }
    this.focusPad = pad;
    if (game.byPad[pad]) {
      this.selection = null;
    } else if (this.selection === null) {
      this.show('Choose a tower from the arsenal');
    } else if (game.place(pad, this.selection)) {
      this.show(`${TOWERS[this.selection].name} deployed`);
      this.focusPad = null;
    } else {
      this.show('Insufficient credits');
    }
    this.publish();
  }

  clearSelection() {
    if (this.dragPad !== null) {
      this.endTowerDrag();
      return;
    }
    if (this.combining) {
      this.cancelCombine();
      return;
    }
    this.selection = null;
    this.focusPad = null;
    this.hoverPad = null;
    this.publish();
  }

  beginCombine() {
    if (this.mode !== 'campaign' || !this.campaign.canBuild || this.dragPad !== null || !this.snapshot.combinePads.length) return;
    this.combining = true;
    this.hoverPad = null;
    this.notice = '';
    this.publish();
  }

  cancelCombine() {
    this.combining = false;
    this.hoverPad = null;
    this.publish();
  }

  beginTowerDrag(pad) {
    const tower = this.campaign.byPad[pad];
    if (this.mode !== 'campaign' || !this.campaign.canBuild || this.combining || !tower || tower.level >= MAX_TOWER_LEVEL) return false;
    this.dragPad = pad;
    this.focusPad = pad;
    this.hoverPad = null;
    this.selection = null;
    this.notice = '';
    this.publish();
    return true;
  }

  endTowerDrag(receiverPad = null) {
    if (this.dragPad === null) return;
    const donorPad = this.dragPad;
    this.dragPad = null;
    this.hoverPad = null;
    if (receiverPad !== null) this.combineTowers(receiverPad, donorPad);
    this.publish();
  }

  combineTowers(receiverPad, donorPad) {
    if (!this.campaign.combine(receiverPad, donorPad)) return;
    this.combining = false;
    this.hoverPad = null;
    this.focusPad = receiverPad;
    const tower = this.campaign.byPad[receiverPad];
    this.show(`${TOWERS[tower.type].name} combined · level ${tower.level}`);
  }

  upgrade() {
    if (this.dragPad !== null) return;
    if (this.campaign.upgrade(this.focusPad)) this.show('Tower upgraded');
    this.publish();
  }

  sell() {
    if (this.dragPad !== null) return;
    if (this.campaign.sell(this.focusPad)) this.show('Tower sold');
    this.focusPad = null;
    this.publish();
  }

  startWave() {
    if (this.campaign.startWave()) {
      this.show(`Wave ${this.campaign.wave} incoming`);
      this.publish();
    }
  }

  togglePause() {
    const game = this.game;
    if (game.phase === 'won' || game.phase === 'lost') return;
    game.paused = !game.paused;
    if (game.benchmark && this.meter.sweep) this.meter.reset();
    this.publish();
  }

  pauseCampaignForDialog() {
    const game = this.campaign;
    if (this.game !== game || game.paused || !['wave', 'intermission'].includes(game.phase)) return;
    this.togglePause();
    return () => {
      if (this.game === game && game.paused) this.togglePause();
    };
  }

  setSpeed(speed) {
    this.campaign.speed = speed;
    this.publish();
  }
}
