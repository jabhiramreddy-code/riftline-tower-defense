import { ENEMIES, HEIGHT, ROUTE, TOWERS, WIDTH } from './config.js';

const TAU = Math.PI * 2;
const SPRITE_SIZE = 40;
const ATLAS_SCALE = 2;
const ENEMY_SPRITE_BOUNDS = [12, 11, 14, 13, 18];
const SHOT_SPRITE_BOUNDS = [6, 8, 6];

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function circle(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
}

function outline(ctx, x, y, radius, color, lineWidth = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.stroke();
}

function polygon(ctx, points, color, stroke) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index++) ctx.lineTo(points[index][0], points[index][1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function hex(ctx, x, y, radius, color, stroke) {
  const points = [];
  for (let side = 0; side < 6; side++) {
    const angle = (side + .5) * TAU / 6;
    points.push([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]);
  }
  polygon(ctx, points, color, stroke);
}

function makeMap() {
  const canvas = canvasOf(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d', { alpha: false });
  let seed = 92487;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const ground = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  ground.addColorStop(0, '#1b3033');
  ground.addColorStop(.53, '#192c2e');
  ground.addColorStop(1, '#101e24');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (let index = 0; index < 24; index++) {
    const x = random() * WIDTH;
    const y = random() * HEIGHT;
    const radius = 35 + random() * 170;
    const mist = ctx.createRadialGradient(x, y, 0, x, y, radius);
    mist.addColorStop(0, index % 3 === 0 ? '#65856a31' : '#10191ec9');
    mist.addColorStop(1, '#10191e00');
    ctx.fillStyle = mist;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const ridges = [
    [45, 127, 116, 76], [248, 80, 110, 64], [112, 241, 52, 35],
    [6, 359, 56, 100], [326, 465, 68, 67], [466, 434, 88, 108],
    [522, 320, 44, 47], [824, 98, 138, 78], [1046, 62, 83, 57],
    [939, 506, 90, 71], [1064, 442, 68, 112], [585, 651, 214, 125],
    [153, 614, 115, 62], [853, 664, 132, 89],
  ];
  for (const [x, y, rx, ry] of ridges) {
    const nodes = Array.from({ length: 13 }, () => .79 + random() * .27);
    for (let layer = 0; layer < 6; layer++) {
      const scale = 1 - layer * .125;
      const points = nodes.map((node, index) => {
        const angle = index / nodes.length * TAU;
        return [x + Math.cos(angle) * rx * scale * node - layer * 2, y + Math.sin(angle) * ry * scale * node - layer * 2];
      });
      polygon(ctx, points, ['#111c22', '#1c282e', '#213237', '#28383a', '#2d403f', '#314341'][layer], '#50646043');
      if (layer > 1) polygon(ctx, [points[2], points[3], points[4], points[5], [x, y]], '#0a181c42');
    }
  }

  for (let index = 0; index < 11000; index++) {
    const x = Math.floor(random() * WIDTH);
    const y = Math.floor(random() * HEIGHT);
    ctx.fillStyle = index % 3 ? '#8fac9a13' : '#060e1a40';
    ctx.fillRect(x, y, index % 9 ? 1 : 3, 1);
  }
  for (let index = 0; index < 205; index++) {
    const x = random() * WIDTH;
    const y = random() * HEIGHT;
    const size = 1 + random() * 5;
    polygon(ctx, [[x - size, y], [x, y - size], [x + size * 1.7, y - size * .45], [x + size, y + size * .6]],
      index % 2 ? '#2e4544' : '#3b5049', '#142126');
    ctx.fillStyle = '#5970655c';
    ctx.fillRect(x, y - size, size, 1);
  }

  ctx.strokeStyle = '#8cbaaa0b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 26; x < WIDTH; x += 48) {
    ctx.moveTo(x + .5, 0);
    ctx.lineTo(x + .5, HEIGHT);
  }
  for (let y = 27; y < HEIGHT; y += 48) {
    ctx.moveTo(0, y + .5);
    ctx.lineTo(WIDTH, y + .5);
  }
  ctx.stroke();

  ctx.save();
  const route = new Path2D();
  route.moveTo(...ROUTE[0]);
  for (let index = 1; index < ROUTE.length - 1; index++) route.lineTo(...ROUTE[index]);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [width, color] of [[55, '#0a1218'], [46, '#775747'], [42, '#292b2b'], [34, '#35312d'], [20, '#3e372f']]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke(route);
  }
  ctx.strokeStyle = '#db99675d';
  ctx.lineWidth = 2;
  ctx.lineCap = 'butt';
  ctx.setLineDash([7, 11]);
  ctx.stroke(route);
  ctx.restore();

  // Direction marks sit just beyond the bends and at both route endpoints.
  for (const [x, y, angle] of [[58, 518, 0], [157, 399, -Math.PI / 2], [272, 277, 0], [415, 187, -Math.PI / 2],
    [529, 97, 0], [659, 258, Math.PI / 2], [765, 411, 0], [862, 309, -Math.PI / 2], [967, 226, 0]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#d09362b5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(2, 0);
    ctx.lineTo(-6, 6);
    ctx.moveTo(2, -6);
    ctx.lineTo(10, 0);
    ctx.lineTo(2, 6);
    ctx.stroke();
    ctx.restore();
  }

  const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 220, WIDTH / 2, HEIGHT / 2, 667);
  vignette.addColorStop(0, '#07101600');
  vignette.addColorStop(1, '#070e16c4');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  gate(ctx);
  return canvas;
}

function gate(ctx) {
  const x = 39;
  const y = 518;
  ctx.fillStyle = '#fd77441f';
  ctx.fillRect(x - 14, y - 25, 28, 50);
  for (const side of [-1, 1]) {
    const offset = y + side * 23;
    hex(ctx, x + 2, offset + 3, 14, '#090e14');
    hex(ctx, x, offset, 13, '#2c2527', '#875c56');
    hex(ctx, x, offset, 8, '#674144', '#e88969');
    circle(ctx, x, offset, 3, '#ffab81');
  }
  ctx.fillStyle = '#fc936580';
  ctx.fillRect(x - 1, y - 15, 2, 30);
}

function reactor(ctx, time, lost) {
  const x = 1009;
  const y = 226;
  const color = lost ? '#ef6c69' : '#65f6e2';
  circle(ctx, x, y, 41, '#2fdcd51f');
  hex(ctx, x, y + 5, 35, '#071217');
  hex(ctx, x, y, 33, '#13292d', '#577a75');
  hex(ctx, x, y, 25, '#214047', '#6f9a93');
  hex(ctx, x, y, 18, '#0b272e', color);
  outline(ctx, x, y, 38 + Math.sin(time * 2.4) * 3, `${color}4f`);
  for (let side = 0; side < 4; side++) {
    const angle = side * TAU / 4 + .6;
    circle(ctx, x + Math.cos(angle) * 25, y + Math.sin(angle) * 25, 2, color);
  }
  polygon(ctx, [[x, y - 13], [x + 8, y], [x, y + 13], [x - 8, y]], color);
  polygon(ctx, [[x, y - 10], [x + 4, y], [x, y + 7], [x - 3, y]], '#d6fff6');
}

// The baseline and atlas call the same artwork routines.
function drawEnemy(ctx, x, y, type, status) {
  const { color, radius } = ENEMIES[type];
  ctx.save();
  ctx.translate(x, y);
  circle(ctx, 0, 2, radius + 2, '#0a0f18bb');
  if (type === 0) {
    polygon(ctx, [[0, -9], [8, -2], [6, 6], [-6, 6], [-8, -2]], '#663a42', color);
    polygon(ctx, [[0, -5], [4, 0], [0, 4], [-4, 0]], color);
  } else if (type === 1) {
    polygon(ctx, [[0, -8], [9, 6], [0, 3], [-9, 6]], '#644d31', color);
    circle(ctx, 0, 0, 2, '#fff0ac');
  } else if (type === 2) {
    hex(ctx, 0, 0, radius, '#503343', color);
    ctx.fillStyle = color;
    ctx.fillRect(-5, -3, 10, 2);
    ctx.fillRect(-3, 1, 6, 2);
  } else if (type === 3) {
    circle(ctx, 0, 0, radius, '#274e49');
    outline(ctx, 0, 0, radius - 1, color);
    ctx.fillStyle = color;
    ctx.fillRect(-4, -1, 8, 2);
    ctx.fillRect(-1, -4, 2, 8);
  } else {
    hex(ctx, 0, 0, radius + 1, '#493055', color);
    hex(ctx, 0, 0, radius - 5, '#6b4c8e', '#f1b5ff');
    circle(ctx, 0, 0, 3, '#f8d3ff');
  }
  if (status === 1) outline(ctx, 0, 0, radius + 3, '#83eef0d8', 1.5);
  if (status === 2) circle(ctx, 0, 0, radius - 2, '#fff2daaa');
  ctx.restore();
}

function drawProjectile(ctx, x, y, type) {
  const color = TOWERS[type].color;
  const radius = type === 1 ? 4 : 2.5;
  circle(ctx, x, y, radius + 3, `${color}35`);
  circle(ctx, x, y, radius, color);
  if (type !== 0) circle(ctx, x, y, radius * .47, '#fff7d7');
}

export function drawTower(ctx, x, y, type, angle, level = 1, flash = false, combined = false) {
  const color = TOWERS[type].color;
  ctx.save();
  ctx.translate(x, y);
  if (combined) outline(ctx, 0, 0, 18, '#8ce8df', 2.6);
  circle(ctx, 0, 3, 15, '#081117da');
  hex(ctx, 0, 0, 14, '#202b33', `${color}a0`);
  circle(ctx, 0, 0, 10, `${color}2a`);
  outline(ctx, 0, 0, 9, `${color}72`);
  ctx.save();
  ctx.rotate(angle);
  ctx.strokeStyle = '#0b1218';
  ctx.lineWidth = 2;
  ctx.fillStyle = color;
  if (type === 0) {
    ctx.fillRect(-5, -4, 17, 8);
    ctx.strokeRect(-5, -4, 17, 8);
    ctx.fillRect(10, -2, 7, 4);
    ctx.fillStyle = '#ffe7bf';
    ctx.fillRect(1, -2, 9, 1);
  } else if (type === 1) {
    ctx.fillRect(-4, -6, 15, 12);
    ctx.strokeRect(-4, -6, 15, 12);
    ctx.fillStyle = '#6c5337';
    ctx.fillRect(8, -5, 4, 10);
    ctx.fillStyle = '#ffebae';
    ctx.fillRect(1, -3, 5, 6);
  } else {
    polygon(ctx, [[-8, -5], [3, -7], [13, 0], [3, 7], [-8, 5]], color, '#17323d');
    ctx.fillStyle = '#d2ffff';
    ctx.fillRect(0, -1, 9, 2);
  }
  if (flash) circle(ctx, 16, 0, 4, '#fff2cc');
  ctx.restore();
  for (let index = 0; index < level; index++) {
    ctx.fillStyle = color;
    ctx.fillRect((index - (level - 1) / 2) * 5 - 1, 16, 3, 2);
  }
  ctx.restore();
}

function makeAtlas() {
  const tile = SPRITE_SIZE * ATLAS_SCALE;
  const canvas = canvasOf(tile * ENEMIES.length, tile * 4);
  const ctx = canvas.getContext('2d');
  ctx.scale(ATLAS_SCALE, ATLAS_SCALE);
  const middle = SPRITE_SIZE / 2;
  for (let type = 0; type < ENEMIES.length; type++) {
    for (let status = 0; status < 3; status++) {
      drawEnemy(ctx, type * SPRITE_SIZE + middle, status * SPRITE_SIZE + middle, type, status);
    }
  }
  for (let type = 0; type < TOWERS.length; type++) drawProjectile(ctx, type * SPRITE_SIZE + middle, 3 * SPRITE_SIZE + middle, type);
  return canvas;
}

export class Renderer {
  constructor(backdrop, canvas) {
    this.backdrop = backdrop;
    this.canvas = canvas;
    this.staticContext = backdrop.getContext('2d', { alpha: false });
    this.ctx = canvas.getContext('2d');
    this.map = makeMap();
    this.atlas = makeAtlas();
    this.resize();
  }

  resize() {
    const bounds = this.canvas.getBoundingClientRect();
    if (!bounds.width) return;
    const scale = Math.min(1.5, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(bounds.width * scale));
    const height = Math.max(1, Math.round(bounds.height * scale));
    if (this.canvas.width === width && this.canvas.height === height && this.scaleX) return;
    this.canvas.width = this.backdrop.width = width;
    this.canvas.height = this.backdrop.height = height;
    this.scaleX = width / WIDTH;
    this.scaleY = height / HEIGHT;
    this.staticContext.drawImage(this.map, 0, 0, width, height);
    this.ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);
  }

  sprite(x, y, col, row, half) {
    const inset = SPRITE_SIZE / 2 - half;
    const size = half * 2;
    this.ctx.drawImage(this.atlas, (col * SPRITE_SIZE + inset) * ATLAS_SCALE, (row * SPRITE_SIZE + inset) * ATLAS_SCALE,
      size * ATLAS_SCALE, size * ATLAS_SCALE, x - half, y - half, size, size);
  }

  draw(game, alpha, range, time) {
    const { ctx } = this;
    const optimized = game.stage > 0;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    reactor(ctx, time, game.phase === 'lost');
    if (range) {
      circle(ctx, range.x, range.y, range.radius, `${range.color}12`);
      outline(ctx, range.x, range.y, range.radius, `${range.color}82`, 1.4);
    }
    for (const enemy of game.enemies.active) {
      const x = enemy.lastX + (enemy.x - enemy.lastX) * alpha;
      const y = enemy.lastY + (enemy.y - enemy.lastY) * alpha;
      if (optimized && (x < -20 || x > WIDTH + 20 || y < -20 || y > HEIGHT + 20)) continue;
      const status = enemy.flash > 0 ? 2 : enemy.slow > 0 ? 1 : 0;
      if (optimized) this.sprite(x, y, enemy.type, status, ENEMY_SPRITE_BOUNDS[enemy.type]);
      else drawEnemy(ctx, x, y, enemy.type, status);
      if (enemy.hp < enemy.maxHp || (!game.benchmark && enemy.type === 4)) {
        const width = ENEMIES[enemy.type].radius * 2;
        ctx.fillStyle = '#131923';
        ctx.fillRect(x - width / 2, y - width / 2 - 6, width, 3);
        ctx.fillStyle = ENEMIES[enemy.type].color;
        ctx.fillRect(x - width / 2, y - width / 2 - 6, width * Math.max(0, enemy.hp / enemy.maxHp), 2);
      }
    }
    for (const tower of game.towers) drawTower(ctx, tower.x, tower.y, tower.type, tower.angle, tower.level, tower.flash > 0, tower.combined);
    for (const shot of game.shots.active) {
      const x = shot.lastX + (shot.x - shot.lastX) * alpha;
      const y = shot.lastY + (shot.y - shot.lastY) * alpha;
      if (optimized && (x < -8 || x > WIDTH + 8 || y < -8 || y > HEIGHT + 8)) continue;
      if (optimized) this.sprite(x, y, shot.type, 3, SHOT_SPRITE_BOUNDS[shot.type]);
      else drawProjectile(ctx, x, y, shot.type);
    }
    for (const effect of game.effects.active) {
      const progress = 1 - effect.life / effect.start;
      ctx.globalAlpha = (1 - progress) * .75;
      outline(ctx, effect.x, effect.y, Math.max(3, effect.radius * progress), TOWERS[effect.type].color, 2);
    }
    ctx.globalAlpha = 1;
  }
}
