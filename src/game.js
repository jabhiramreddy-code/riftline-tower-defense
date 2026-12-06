import {
  BASE_HEALTH, ENEMIES, HEIGHT, LAST_WAVE, MAX_TOWER_LEVEL, PADS, ROUTE, START_CREDITS, STEP,
  TOWERS, UPGRADE_FACTORS, WIDTH, enemyType, towerCooldown, towerRange, upgradeCost,
  waveBounty, waveCount, waveDifficulty, waveInterval,
} from './config.js';

const segments = [];
let routeLength = 0;
for (let index = 1; index < ROUTE.length; index++) {
  const [x, y] = ROUTE[index - 1];
  const dx = ROUTE[index][0] - x;
  const dy = ROUTE[index][1] - y;
  const length = Math.hypot(dx, dy);
  segments.push({ x, y, length, dx: dx / length, dy: dy / length, start: routeLength });
  routeLength += length;
}

const ENTRY = 162;
const BASE = segments.at(-1).start;
const CELL = 64;
const GRID_LEFT = -256;
const GRID_TOP = -128;
const COLS = Math.ceil((WIDTH - GRID_LEFT + 256) / CELL);
const ROWS = Math.ceil((HEIGHT - GRID_TOP + 128) / CELL);
const MAX_PARTICLES = 220;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function positionEnemy(enemy) {
  while (enemy.segment < segments.length - 1 && enemy.distance >= segments[enemy.segment + 1].start) {
    enemy.segment++;
  }
  const segment = segments[enemy.segment];
  const progress = enemy.distance - segment.start;
  enemy.x = segment.x + progress * segment.dx - enemy.lane * segment.dy;
  enemy.y = segment.y + progress * segment.dy + enemy.lane * segment.dx;
}

// Swap-removal keeps active arrays dense. Projectile IDs guard against reused enemies.
class Pool {
  constructor() {
    this.active = [];
    this.free = [];
  }

  take() {
    const item = this.free.pop() ?? {};
    this.active.push(item);
    return item;
  }

  remove(index) {
    const item = this.active[index];
    const last = this.active.pop();
    if (index < this.active.length) this.active[index] = last;
    this.free.push(item);
  }

  clear() {
    while (this.active.length) this.remove(this.active.length - 1);
  }
}

class TargetGrid {
  constructor() {
    this.head = new Int32Array(COLS * ROWS);
    this.front = new Float64Array(COLS * ROWS);
    this.next = new Int32Array(256);
  }

  rebuild(enemies) {
    this.head.fill(-1);
    this.front.fill(-1);
    if (enemies.length > this.next.length) {
      this.next = new Int32Array(2 ** Math.ceil(Math.log2(enemies.length)));
    }
    for (let index = 0; index < enemies.length; index++) {
      const enemy = enemies[index];
      const x = Math.floor((enemy.x - GRID_LEFT) / CELL);
      const y = Math.floor((enemy.y - GRID_TOP) / CELL);
      const cell = y * COLS + x;
      this.next[index] = this.head[cell];
      this.head[cell] = index;
      if (enemy.distance > this.front[cell]) this.front[cell] = enemy.distance;
    }
  }

  select(enemies, x, y, range) {
    const left = Math.max(0, Math.floor((x - range - GRID_LEFT) / CELL));
    const right = Math.min(COLS - 1, Math.floor((x + range - GRID_LEFT) / CELL));
    const top = Math.max(0, Math.floor((y - range - GRID_TOP) / CELL));
    const bottom = Math.min(ROWS - 1, Math.floor((y + range - GRID_TOP) / CELL));
    const limit = range * range;
    let best = null;
    let bestDistance = -1;
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        const cell = row * COLS + col;
        if (this.front[cell] < bestDistance) continue;
        for (let index = this.head[cell]; index !== -1; index = this.next[index]) {
          const enemy = enemies[index];
          if (enemy.distance < bestDistance || enemy.hp <= 0) continue;
          const dx = enemy.x - x;
          const dy = enemy.y - y;
          if (dx * dx + dy * dy <= limit && (enemy.distance > bestDistance || enemy.id < best.id)) {
            best = enemy;
            bestDistance = enemy.distance;
          }
        }
      }
    }
    return best;
  }
}

function linearTarget(enemies, x, y, range) {
  const limit = range * range;
  let best = null;
  let bestDistance = -1;
  for (let index = 0; index < enemies.length; index++) {
    const enemy = enemies[index];
    if (enemy.distance < bestDistance || enemy.hp <= 0) continue;
    const dx = enemy.x - x;
    const dy = enemy.y - y;
    if (dx * dx + dy * dy <= limit && (enemy.distance > bestDistance || enemy.id < best.id)) {
      best = enemy;
      bestDistance = enemy.distance;
    }
  }
  return best;
}

export class Game {
  constructor(onEvent = () => {}) {
    this.enemies = new Pool();
    this.shots = new Pool();
    this.effects = new Pool();
    this.grid = new TargetGrid();
    this.onEvent = onEvent;
    this.reset();
  }

  reset() {
    this.health = BASE_HEALTH;
    this.credits = START_CREDITS;
    this.score = 0;
    this.wave = 0;
    this.phase = 'ready';
    this.paused = false;
    this.speed = 1;
    this.stage = 2;
    this.towers = [];
    this.byPad = Array(PADS.length).fill(null);
    this.enemies.clear();
    this.shots.clear();
    this.effects.clear();
    this.spawned = 0;
    this.spawnIn = 0;
    this.intermission = 0;
    this.tick = 0;
    this.enemyId = 0;
    this.randomState = 13745825;
    this.benchmark = null;
  }

  random() {
    this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
    return this.randomState / 4294967296;
  }

  get canBuild() {
    return this.phase === 'ready' || this.phase === 'wave' || this.phase === 'intermission';
  }

  place(pad, type) {
    const config = TOWERS[type];
    if (!this.canBuild || !PADS[pad] || !config || this.byPad[pad] || this.credits < config.cost) return false;
    const tower = this.addTower(PADS[pad].x, PADS[pad].y, type, pad);
    this.byPad[pad] = tower;
    this.credits -= config.cost;
    this.onEvent('build');
    return true;
  }

  addTower(x, y, type, pad = -1) {
    const tower = { x, y, type, pad, level: 1, range: towerRange(type, 1), cost: TOWERS[type].cost,
      combined: false, cooldown: towerCooldown(type, 1), angle: -Math.PI / 2, reload: 0, flash: 0 };
    this.towers.push(tower);
    return tower;
  }

  upgrade(pad) {
    const tower = this.byPad[pad];
    if (!this.canBuild || !tower || tower.level >= MAX_TOWER_LEVEL) return false;
    const cost = upgradeCost(tower.type, tower.level);
    if (this.credits < cost) return false;
    this.credits -= cost;
    this.levelUp(tower, cost);
    this.burst(tower.x, tower.y, tower.type, 24);
    this.onEvent('build');
    return true;
  }

  levelUp(tower, cost) {
    tower.cost += cost;
    tower.level++;
    tower.range = towerRange(tower.type, tower.level);
    tower.cooldown = towerCooldown(tower.type, tower.level, tower.combined);
    tower.reload = Math.min(tower.reload, tower.cooldown);
  }

  canCombine(receiverPad, donorPad) {
    const receiver = this.byPad[receiverPad];
    const donor = this.byPad[donorPad];
    if (!this.canBuild || !receiver || !donor || receiver === donor || receiver.level >= MAX_TOWER_LEVEL) return false;
    return receiver.type === donor.type && receiver.level === donor.level;
  }

  combine(receiverPad, donorPad) {
    if (!this.canCombine(receiverPad, donorPad)) return false;
    const receiver = this.byPad[receiverPad];
    const donor = this.byPad[donorPad];
    receiver.combined = true;
    this.levelUp(receiver, donor.cost);
    this.removeTower(donor);
    this.burst(donor.x, donor.y, donor.type, 22);
    this.burst(receiver.x, receiver.y, receiver.type, 32);
    this.onEvent('build');
    return true;
  }

  removeTower(tower) {
    this.towers.splice(this.towers.indexOf(tower), 1);
    this.byPad[tower.pad] = null;
  }

  sell(pad) {
    const tower = this.byPad[pad];
    if (!this.canBuild || !tower) return false;
    this.credits += Math.floor(tower.cost * .7);
    this.removeTower(tower);
    this.onEvent('sell');
    return true;
  }

  startWave() {
    if (this.paused || (this.phase !== 'ready' && this.phase !== 'intermission')) return false;
    this.wave++;
    this.phase = 'wave';
    this.spawned = 0;
    this.spawnIn = 0;
    this.onEvent('wave');
    return true;
  }

  spawnEnemy(type, distance, lane) {
    const config = ENEMIES[type];
    const enemy = this.enemies.take();
    const difficulty = waveDifficulty(this.wave);
    enemy.id = ++this.enemyId;
    enemy.type = type;
    enemy.maxHp = config.health * difficulty.health;
    enemy.hp = enemy.maxHp;
    enemy.speed = config.speed * difficulty.speed;
    enemy.distance = distance;
    enemy.lane = lane;
    enemy.segment = 0;
    enemy.slow = 0;
    enemy.flash = 0;
    positionEnemy(enemy);
    enemy.lastX = enemy.x;
    enemy.lastY = enemy.y;
    return enemy;
  }

  setupBenchmark(stage, enemies, towers, projectiles) {
    this.reset();
    this.stage = stage;
    this.phase = 'lab';
    this.benchmark = { enemies, towers, projectiles };
    const columns = 14;
    for (let index = 0; index < towers; index++) {
      const tower = this.addTower(43 + index % columns * 76, 62 + Math.floor(index / columns) * 76, index % 3);
      tower.reload = this.random() * .45;
    }
    for (let index = 0; index < enemies; index++) {
      this.spawnEnemy(index % 20 === 0 ? 4 : index % 4, this.random() * routeLength, (this.random() - .5) * 82);
    }
    this.refillBenchmarkShots(true);
  }

  refillBenchmarkShots(scatter = false) {
    const enemies = this.enemies.active;
    while (this.shots.active.length < this.benchmark.projectiles) {
      const tower = this.towers[Math.floor(this.random() * this.towers.length)];
      const enemy = enemies[Math.floor(this.random() * enemies.length)];
      const shot = this.fire(tower, enemy, Math.atan2(enemy.y - tower.y, enemy.x - tower.x));
      if (scatter) {
        const fraction = this.random() * .8;
        shot.x += (enemy.x - shot.x) * fraction;
        shot.y += (enemy.y - shot.y) * fraction;
        shot.lastX = shot.x;
        shot.lastY = shot.y;
      }
    }
  }

  fire(tower, enemy, angle) {
    const shot = this.shots.take();
    shot.x = tower.x + Math.cos(angle) * 11;
    shot.y = tower.y + Math.sin(angle) * 11;
    shot.lastX = shot.x;
    shot.lastY = shot.y;
    shot.goalX = enemy.x;
    shot.goalY = enemy.y;
    shot.target = enemy;
    shot.targetId = enemy.id;
    shot.type = tower.type;
    shot.level = tower.level;
    shot.ttl = 5;
    return shot;
  }

  burst(x, y, type, radius) {
    if (this.effects.active.length >= MAX_PARTICLES || this.benchmark) return;
    const effect = this.effects.take();
    effect.x = x;
    effect.y = y;
    effect.type = type;
    effect.radius = radius;
    effect.life = radius > 20 ? .33 : .19;
    effect.start = effect.life;
  }

  impact(shot, target) {
    const config = TOWERS[shot.type];
    const power = config.damage * UPGRADE_FACTORS[shot.level - 1];
    if (config.splash) {
      const limit = config.splash ** 2;
      for (const enemy of this.enemies.active) {
        const dx = enemy.x - shot.goalX;
        const dy = enemy.y - shot.goalY;
        if (dx * dx + dy * dy <= limit && enemy.hp > 0) {
          enemy.hp -= power * (enemy === target ? 1 : .68);
          enemy.flash = .13;
        }
      }
    } else if (target) {
      const armor = shot.type === 0 ? (ENEMIES[target.type].armor ?? 0) : 0;
      target.hp -= Math.max(2, power - armor);
      target.flash = .12;
      if (config.slow) target.slow = 1.25 + shot.level * .35;
    }
    this.burst(shot.goalX, shot.goalY, shot.type, config.splash ?? 12);
  }

  advanceEnemies(dt) {
    const enemies = this.enemies.active;
    for (let index = enemies.length - 1; index >= 0; index--) {
      const enemy = enemies[index];
      const config = ENEMIES[enemy.type];
      if (enemy.hp <= 0) {
        this.credits += config.reward;
        this.score += config.reward * 10 + this.wave;
        this.burst(enemy.x, enemy.y, enemy.type === 4 ? 1 : 0, config.radius * 2);
        this.enemies.remove(index);
        continue;
      }
      enemy.lastX = enemy.x;
      enemy.lastY = enemy.y;
      enemy.distance += enemy.speed * (enemy.slow > 0 ? TOWERS[2].slow : 1) * dt;
      enemy.slow = Math.max(0, enemy.slow - dt);
      enemy.flash = Math.max(0, enemy.flash - dt);
      if (config.regen) enemy.hp = Math.min(enemy.maxHp, enemy.hp + config.regen * dt);
      if (enemy.distance >= (this.benchmark ? routeLength : BASE)) {
        if (this.benchmark) {
          enemy.distance -= routeLength;
          enemy.segment = 0;
          positionEnemy(enemy);
          enemy.lastX = enemy.x;
          enemy.lastY = enemy.y;
          continue;
        }
        this.health = Math.max(0, this.health - config.leak);
        enemy.hp = 0;
        this.enemies.remove(index);
        this.onEvent('leak');
        if (this.health === 0) {
          this.phase = 'lost';
          this.onEvent('lost');
          return;
        }
        continue;
      }
      positionEnemy(enemy);
    }
  }

  advanceTowers(dt) {
    const enemies = this.enemies.active;
    if (enemies.length && this.stage === 2) this.grid.rebuild(enemies);
    for (const tower of this.towers) {
      tower.flash = Math.max(0, tower.flash - dt);
      tower.reload = Math.max(0, tower.reload - dt);
      if (!enemies.length) continue;
      // Keep aim live between shots, including when the projectile cap is occupied.
      const enemy = this.stage === 2
        ? this.grid.select(enemies, tower.x, tower.y, tower.range)
        : linearTarget(enemies, tower.x, tower.y, tower.range);
      if (!enemy) continue;
      tower.angle = Math.atan2(enemy.y - tower.y, enemy.x - tower.x);
      if (tower.reload > 0 || (this.benchmark && this.shots.active.length >= this.benchmark.projectiles)) continue;
      tower.reload = tower.cooldown;
      tower.flash = .08;
      this.fire(tower, enemy, tower.angle);
      if (!this.benchmark) this.onEvent('shot', tower.type);
    }
  }

  advanceShots(dt) {
    const shots = this.shots.active;
    for (let index = shots.length - 1; index >= 0; index--) {
      const shot = shots[index];
      const target = shot.target.id === shot.targetId && shot.target.hp > 0 ? shot.target : null;
      if (target && shot.type !== 1) {
        shot.goalX = target.x;
        shot.goalY = target.y;
      }
      const dx = shot.goalX - shot.x;
      const dy = shot.goalY - shot.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const travel = TOWERS[shot.type].projectile * dt;
      shot.ttl -= dt;
      if (distance <= travel || shot.ttl <= 0) {
        if (distance <= travel && !this.benchmark) this.impact(shot, target);
        this.shots.remove(index);
        continue;
      }
      shot.lastX = shot.x;
      shot.lastY = shot.y;
      shot.x += dx / distance * travel;
      shot.y += dy / distance * travel;
    }
  }

  update(dt = STEP) {
    if (this.paused || this.phase === 'lost' || this.phase === 'won') return;
    this.tick++;
    if (this.phase === 'intermission') {
      this.intermission -= dt;
      if (this.intermission <= 0) this.startWave();
    }
    if (this.phase === 'wave') {
      this.spawnIn -= dt;
      const total = waveCount(this.wave);
      if (this.spawnIn <= 0 && this.spawned < total) {
        this.spawnEnemy(enemyType(this.wave, this.spawned), ENTRY, (this.spawned % 3 - 1) * 5);
        this.spawned++;
        this.spawnIn += waveInterval(this.wave);
      }
    }
    this.advanceEnemies(dt);
    if (this.phase === 'lost') return;
    this.advanceShots(dt);
    this.advanceTowers(dt);
    if (this.benchmark) this.refillBenchmarkShots();

    const effects = this.effects.active;
    for (let index = effects.length - 1; index >= 0; index--) {
      effects[index].life -= dt;
      if (effects[index].life <= 0) this.effects.remove(index);
    }
    if (this.phase === 'wave' && this.spawned === waveCount(this.wave) && !this.enemies.active.length) {
      this.credits += waveBounty(this.wave);
      this.score += this.wave * 100;
      this.phase = this.wave === LAST_WAVE ? 'won' : 'intermission';
      this.intermission = 5;
      this.onEvent(this.phase === 'won' ? 'won' : 'clear');
    }
  }
}
