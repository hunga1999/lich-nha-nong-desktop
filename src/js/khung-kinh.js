// Ve nuoc, tuyet, suong gia, hoi am va anh phan chieu tren cac the kinh, theo RimView.kt cua ban Android.
// Chuyen dong do vat-ly.js tinh. Lop nay nam de len chu nen chi vat sat mep the moi ro. Ban web chep nguyen tep nay, dung sua ben do.
import { RimPhysics, Card, Level, HOLD, COLUMN, MAX_GAP } from './vat-ly.js';
import { noise } from './troi.js';

const { PI, cbrt, cos, floor, log, max, min, sin } = Math;
const clamp = (v, low, high) => min(high, max(low, v));
const MARGIN = 40, TILE = 96, DEEP = 26, CORNER = 66;
/** Suong gia it hon muc nay thi khong thay duoc. */
const LEAST = 0.04;
/** Do vong cua canh kinh: cang nho thi diem loe chay cang xa. */
const CAMBER = 0.42;
const alpha = (v) => clamp(v, 0, 1).toFixed(3);

// Cac manh tinh the va hat am ve san mot lan, dung chung cho moi the
const art = {};
function tile(name, count, w, h, color, paint) {
  return art[name] ??= Array.from({ length: count }, (_, k) => {
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    let index = k * 5000;
    canvas.width = w * 2;
    canvas.height = h * 2;
    g.scale(2, 2);
    g.lineCap = 'round';
    paint(g, color, () => noise(index++, 77));
    return canvas;
  });
}
/** Mot nhanh tinh the: than thang, nhanh con toe hai ben 60 do va ngan dan ve ngon. */
function fern(g, color, random, x, y, angle, length, width, depth) {
  const dx = cos(angle * PI / 180), dy = sin(angle * PI / 180);
  for (let at = 0; at < length; at += 2.8) {
    const next = min(length, at + 2.8), rest = 1 - at / length, px = x + dx * at, py = y + dy * at;
    // Cang xa mep cang nhat de khong lan voi chu
    const fade = clamp(1 - max(0, min(px, py, Math.hypot(px, py) * 0.5)) / 34, 0.2, 1);
    g.lineWidth = width * (0.4 + 0.6 * rest);
    g.strokeStyle = `rgba(${color},${alpha(0.92 * fade * (0.35 + 0.65 * rest))})`;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(x + dx * next, y + dy * next);
    g.stroke();
    const branch = length * 0.36 * rest * (0.6 + 0.6 * random());
    if (depth > 0 && at > 0 && branch > 1.2) for (const turn of [58, -58]) fern(g, color, random, px, py, angle + turn, branch, width * 0.65, branch > 8 ? depth - 1 : 0);
  }
}
const ICE = '238,246,255';
const frostTiles = () => tile('frost', 2, TILE, DEEP, ICE, (g, color, random) => {
  for (let x = 4; x < TILE - 4; x += 3 + 4 * random()) fern(g, color, random, x, 0, 90 + 70 * (random() - 0.5), 4 + 20 * random() ** 2, 0.8, 1);
});
const cornerTiles = () => tile('corner', 3, CORNER, CORNER, ICE, (g, color, random) => {
  const r = 24;
  for (let i = 0; i < 11; i++) {
    const turn = (i + random()) / 11, angle = turn * PI / 2;
    // Giua goc moc dai nhat
    fern(g, color, random, r - r * sin(angle), r - r * cos(angle), 90 - turn * 90 + 30 * (random() - 0.5), (18 + 42 * random()) * (0.45 + 0.55 * sin(turn * PI)), 1, 2);
  }
});
const mistTiles = () => tile('mist', 2, TILE, DEEP, '236,243,248', (g, color, random) => {
  for (let i = 0; i < 340; i++) {
    const y = -4.2 * log(1 - 0.985 * random());
    g.fillStyle = `rgba(${color},${alpha((60 + 150 * random() * clamp(1 - y / DEEP, 0, 1)) / 255)})`;
    g.beginPath();
    g.arc(1 + random() * (TILE - 2), y, 0.2 + 0.45 * random() ** 2, 0, 7);
    g.fill();
  }
});

/** Anh phan chieu: do manh 0..1 va mau. */
export function shineOf(sky) {
  const power = { sun: 1, rainbow: 0.8, stars: sky?.moon ? 0.15 + 0.55 * sky.moon.lit : 0 }[sky?.effect] ?? 0, low = sky?.sun?.low ?? 0;
  return { power: power * (1 - 0.95 * (sky?.shade?.cover ?? 0)), color: sky?.night ? '207,220,242' : `255,${Math.round(251 - 70 * low)},${Math.round(240 - 130 * low)}` };
}
/** Co gi de ve tren khung khong. */
export const rimBusy = (sky) => !!sky && (sky.rain > 0 || sky.wet || sky.snow > 0 || sky.hail || sky.frost > LEAST || sky.damp > 0 || sky.effect === 'stars' || shineOf(sky).power > 0);

export class Rim {
  constructor(random) {
    this.physics = new RimPhysics(random);
    this.slots = new Map();
    this.last = 0;
  }
  /**
   * Ve mot khung hinh. [boxes] la [{ key, x, y, w, h, r }] theo toa do trang, [view] la { top, bottom, width } phan dang nhin thay;
   * [g] da doi goc toa do ve goc trang. [time] tinh bang giay.
   */
  draw(g, sky, boxes, view, time) {
    const { physics } = this, old = this.slots;
    this.slots = new Map(boxes.map((b, i) => [b.key, old.get(b.key) ?? { card: new Card(1 + i * 131 + floor(physics.random() * 100)), grown: 0.55 }]));
    physics.cards = [...this.slots.values()].map((s) => s.card);
    if (physics.sky !== sky) physics.sky = sky;
    this.view = view;
    this.shine = shineOf(sky);
    for (const b of boxes) {
      const { card } = this.slots.get(b.key);
      physics.move(card, b.x, b.y, b.w, b.h, b.r);
      card.seen = card.y < view.bottom + MARGIN && card.y + card.h > view.top - MARGIN;
      card.topSeen = card.seen && card.y > view.top - MARGIN;
      if (card.seen) physics.prime(card);
    }
    const passed = clamp(time - this.last, 0, MAX_GAP);
    this.last = time;
    physics.advance(passed);
    for (const slot of this.slots.values()) {
      if (!slot.card.seen) continue;
      slot.grown += (1 - slot.grown) * passed / 5;
      g.save();
      g.translate(slot.card.x, slot.card.y);
      this.card(g, slot, sky);
      g.restore();
    }
    for (const p of physics.particles) this.particle(g, p);
  }

  card(g, slot, sky) {
    const { card } = slot, { power } = this.shine;
    if (power || sky.frost > LEAST || sky.damp > 0) {
      g.save();
      this.outline(g, card, 0);
      g.clip();
      if (power) this.sheen(g, card, sky);
      if (sky.damp > 0) {
        this.haze(g, card, '230,238,242', (20 + 22 * sky.damp) / 255, 5 + 5 * sky.damp);
        g.globalAlpha = (70 + 130 * sky.damp) / 255;
        this.border(g, card, mistTiles(), 0.6 + 0.5 * sky.damp);
      }
      if (sky.frost > LEAST) this.frost(g, slot, sky.frost);
      g.restore();
    }
    if (power) this.glints(g, card, sky);
    if (sky.effect === 'stars') this.sparkles(g, card);
    if (card.dews.length) this.dew(g, card);
    const ice = Level.icicles(sky.frost);
    if (ice > 0) this.icicles(g, slot, ice);
    if (card.snow.length && card.topSeen) this.snow(g, card);
    for (const b of card.beads) {
      const [x, y, tx, ty] = card.place(b.at), r = cbrt(min(b.mass, HOLD * 1.2)), load = min(1.2, b.mass / HOLD) ** 2;
      // Giot nang dan thi that lai va dai ra truoc khi dut
      if (-tx > 0.7) this.droplet(g, x, y + r * (0.1 + 0.35 * load), r * (1 - 0.1 * load), r * (0.85 + 0.4 * load), 1);
      else this.droplet(g, x + ty * r * 0.2, y - tx * r * 0.2, r * 0.85, r * (tx > 0.7 ? 0.65 : 1.05), 1);
    }
  }
  outline(g, { w, h, r }, inset) {
    g.beginPath();
    g.roundRect(inset, inset, max(0, w - 2 * inset), max(0, h - 2 * inset), max(0, r - inset));
  }
  inView(y, spare) { return y > this.view.top - spare && y < this.view.bottom + spare; }
  dot(g, x, y, rx, ry, color) { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); }
  line(g, x1, y1, x2, y2, width, color) { g.lineCap = 'round'; g.lineWidth = width; g.strokeStyle = color; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }

  /** Mot giot nuoc: vien sang, phan tren toi vi thay canh lon nguoc, dom sang o day. */
  droplet(g, x, y, wide, tall, a) {
    this.dot(g, x, y, wide, tall, `rgba(226,238,248,${alpha(0.41 * a)})`);
    if (wide < 0.9) return;
    this.dot(g, x, y - tall * 0.29, wide * 0.7, tall * 0.49, `rgba(20,32,48,${alpha(0.31 * a)})`);
    this.dot(g, x + wide * 0.15, y + tall * 0.55, wide * 0.33, wide * 0.33, `rgba(255,255,255,${alpha(0.89 * a)})`);
  }
  particle(g, p) {
    const { x, y, size, vx, vy } = p, rest = 1 - p.age / p.life, round = (r, color, up = 0) => this.dot(g, x, y - up, r, r, color);
    if (p.kind === 'rain') this.line(g, x - vx * 0.018, y - vy * 0.018, x, y, 0.5 + 0.6 * size, `rgba(226,238,248,${alpha((70 + 90 * size) / 255)})`);
    else if (p.kind === 'splash') round(size, `rgba(236,244,251,${alpha(0.84 * rest)})`);
    else if (p.kind === 'drop') {
      this.line(g, x - vx * 0.03, y - min(vy * 0.035, 11) - size * 0.8, x, y, size * 0.5, 'rgba(226,238,248,0.29)');
      this.droplet(g, x, y, size * 0.86, size * (1 + min(vy / 900, 0.35)), 1);
    } else if (p.kind === 'hail') {
      const a = min(1, rest * 5);
      round(size * 1.08, `rgba(40,60,90,${alpha(0.27 * a)})`, size - 0.5);
      round(size, `rgba(236,243,250,${alpha(0.94 * a)})`, size);
      this.dot(g, x - size * 0.25, y - size * 1.3, size * 0.42, size * 0.42, `rgba(255,255,255,${alpha(a)})`);
    } else if (p.kind === 'flake') {
      const a = min(1, p.age * 3);
      round(size * 1.7, `rgba(255,255,255,${alpha(0.24 * a)})`);
      round(size, `rgba(255,255,255,${alpha(0.88 * a)})`);
    } else if (p.kind === 'clump') round(size * (0.6 + 0.4 * rest), `rgba(246,250,255,${alpha(0.88 * rest)})`);
    else round(size * (1.15 - 0.25 * rest), `rgba(255,255,255,${alpha(0.75 * rest * rest)})`);
  }

  /** Lop mo trang day o mep, nhat dan vao trong: nhieu lop rat mong chong len nhau de khong thay bac. */
  haze(g, card, color, a, step) {
    const layers = 12, deep = min(3.6 * step, card.r);
    g.strokeStyle = `rgba(${color},${alpha(a * 3 / layers)})`;
    for (let k = 1; k <= layers; k++) { g.lineWidth = 2 * deep * (k / layers) ** 1.4; this.outline(g, card, 0); g.stroke(); }
  }
  /** Sat mep thi ro, vao vung co chu thi chi con thoang thay. */
  clear(card, x, y) { return clamp(1 - (min(x, card.w - x, y, card.h - y) - 6) / 18, 0.14, 1); }
  dew(g, card) {
    for (const d of card.dews) if (this.inView(card.y + d.y, 4)) this.droplet(g, d.x, d.y, d.r, d.r * 1.08, this.clear(card, d.x, d.y));
    for (const k of card.runs) {
      const n = k.trail.length;
      for (let i = 1; i < n; i++) this.line(g, ...k.trail[i - 1], ...k.trail[i], 0.7 + 1.5 * i / n, `rgba(232,242,250,${alpha(0.37 * k.fade * this.clear(card, ...k.trail[i]) * i / n)})`);
      if (k.r > 0) this.droplet(g, k.x, k.y, k.r * 0.9, k.r * 1.25, this.clear(card, k.x, k.y));
    }
  }

  frost(g, slot, frost) {
    const { card } = slot, amount = frost * slot.grown, corners = cornerTiles();
    this.haze(g, card, '232,242,252', (8 + 26 * amount) / 255, 2 + 6 * amount);
    g.globalAlpha = (50 + 130 * amount) / 255;
    this.border(g, card, frostTiles(), 0.3 + 0.75 * amount);
    for (let corner = 0; corner < 4; corner++) {
      const scale = min((0.35 + 0.65 * amount) * (0.75 + 0.35 * noise(card.seed + corner, 22)), card.h * 0.62 / CORNER, card.w * 0.5 / CORNER);
      g.save();
      g.translate(corner === 1 || corner === 2 ? card.w : 0, corner >= 2 ? card.h : 0);
      g.rotate(corner * PI / 2);
      g.scale(scale, scale);
      g.drawImage(corners[floor(noise(card.seed + corner, 21) * corners.length)], 0, 0, CORNER, CORNER);
      g.restore();
    }
  }
  /** Rai cac manh hinh doc bon canh, moi the mot cach xep; [reach] co gian be sau. */
  border(g, card, tiles, reach) {
    for (let side = 0; side < 4; side++) {
      const length = side % 2 ? card.h : card.w;
      if ((side === 0 && !this.inView(card.y, DEEP)) || (side === 2 && !this.inView(card.y + card.h, DEEP))) continue;
      for (let at = -40 * noise(card.seed + side, 23), k = 0; at < length; at += TILE - 6, k++) {
        if (side % 2 && !this.inView(card.y + (side === 1 ? at : card.h - at), TILE)) continue;
        const id = card.seed + side * 40 + k;
        g.save();
        g.translate(...[[at, 0], [card.w, at], [card.w - at, card.h], [0, card.h - at]][side]);
        g.rotate(side * PI / 2);
        g.drawImage(tiles[floor(noise(id, 24) * tiles.length)], 0, 0, TILE, DEEP * reach * (0.8 + 0.3 * noise(id, 25)));
        g.restore();
      }
    }
  }
  icicles(g, slot, level) {
    const { card } = slot;
    if (!this.inView(card.y + card.h, 20)) return;
    for (let i = 0; i < floor((card.w - 2 * card.r) / 15); i++) {
      if (noise(card.seed + i, 31) > 0.2 + 0.4 * level) continue;
      const x = card.r + (i + noise(card.seed + i, 32)) * 15, long = noise(card.seed + i, 33), length = (2.5 + 9 * long * long) * (0.4 + 0.6 * level) * slot.grown, wide = 1 + 1.1 * long, y = card.h - 0.6;
      g.fillStyle = '#dcebfaa8';
      g.beginPath();
      g.moveTo(x - wide, y);
      g.quadraticCurveTo(x - 0.4 * wide, y + 0.35 * length, x, y + length);
      g.quadraticCurveTo(x + 0.4 * wide, y + 0.35 * length, x + wide, y);
      g.fill();
      this.line(g, x - 0.35, card.h, x - 0.05, card.h + length * 0.7, 0.5, '#ffffffc8');
    }
  }

  snow(g, card) {
    const trace = (down) => {
      g.beginPath();
      let ox = 0, oy = card.edge(0) + down;
      g.moveTo(ox, oy);
      const go = (x, y) => { g.quadraticCurveTo(ox, oy, (ox + x) / 2, (oy + y) / 2); ox = x; oy = y; };
      card.snow.forEach((s, i) => { const x = (i + 0.5) * COLUMN; go(x, card.edge(x) - s + down); });
      // Mep duoi trum xuong mat the, cho nhieu cho it
      for (let i = card.snow.length - 1; i >= 0; i--) { const x = (i + 0.5) * COLUMN; go(x, card.edge(x) + min(card.snow[i] * 0.35, 3.2) * (card.drift[i] - 0.74) / 0.26 + down); }
      g.closePath();
    };
    trace(1.8);
    g.fillStyle = '#5a7fb048';
    g.fill();
    trace(0);
    // Vien mo lam lop tuyet trong xop
    g.lineWidth = 2.2;
    g.strokeStyle = '#ffffff46';
    g.stroke();
    const fill = g.createLinearGradient(0, -11, 0, 3);
    [[0, '#fffffffa'], [0.6, '#f6fafff5'], [1, '#cfddf0eb']].forEach(([at, c]) => fill.addColorStop(at, c));
    g.fillStyle = fill;
    g.fill();
  }

  /** Cho phan sang tren canh tren cua the: nguon sang o rat xa nen moi the sang o cung mot cho. */
  spot(card, sky) {
    const high = this.view.bottom - this.view.top, from = sky.sun ?? sky.moon ?? { x: 0.8, y: 0 };
    const slope = (from.x - 0.5) * this.view.width / max(1, (0.5 - from.y) * high) + this.physics.sway * 0.5, low = card.r * 0.3;
    return clamp(card.w / 2 * (1 + slope / CAMBER), low, max(low, card.w - low));
  }
  /** Nang bi may che thi anh phan chieu cung nhat theo. */
  steady(sky) { return 1 - 0.5 * (sky.sun?.cloud ?? 0) * (0.5 + 0.5 * sin(this.physics.time * 0.45)); }
  /** Quang tron tam (0, 0) ban kinh [r]. */
  halo(g, r, power, stops = [[0, 0.88], [0.3, 0.28], [1, 0]]) {
    const light = g.createRadialGradient(0, 0, 0, 0, 0, r);
    stops.forEach(([at, a]) => light.addColorStop(at, `rgba(${this.shine.color},${alpha(a * power)})`));
    return light;
  }
  sheen(g, card, sky) {
    const reach = min(card.w * 0.055, 16);
    g.save();
    g.translate(this.spot(card, sky), 0);
    g.scale(reach, min(reach, card.h / 11));
    this.dot(g, 0, 0, 10, 10, this.halo(g, 10, 0.24 * this.shine.power * this.steady(sky)));
    g.restore();
  }
  /** Diem loe tren vien quay ve nguon sang, va vet sang tu lai o canh doi dien do tia di xuyen qua tam kinh. */
  glints(g, card, sky) {
    const at = this.spot(card, sky), power = this.shine.power * this.steady(sky);
    for (const [x, y, p] of [[at, card.edge(at), power], [card.w - at, card.h - card.edge(card.w - at), power * 0.45]]) {
      g.save();
      g.translate(x, y);
      g.lineWidth = 1.6;
      g.strokeStyle = this.halo(g, 84, p, [[0, 0.94], [0.4, 0.38], [1, 0]]);
      g.beginPath();
      g.roundRect(0.8 - x, 0.8 - y, max(0, card.w - 1.6), max(0, card.h - 1.6), card.r);
      g.stroke();
      g.restore();
    }
    if (!this.inView(card.y, 20)) return;
    // Quang tron va hai tia manh cat nhau
    g.save();
    g.translate(at, card.edge(at) + 0.8);
    for (const [sx, sy] of [[0.9, 0.9], [1.8, 0.081], [0.054, 1.134]]) { g.save(); g.scale(sx, sy); this.dot(g, 0, 0, 10, 10, this.halo(g, 10, power)); g.restore(); }
    g.restore();
  }
  /** Sao lap lanh vai diem tren vien, moi diem mot nhip. */
  sparkles(g, card) {
    const count = clamp(floor(card.around / 130), 3, 9);
    for (let i = 0; i < count; i++) {
      const id = card.seed + i, beat = sin(this.physics.time * (0.5 + 0.9 * noise(id, 41)) + 6.28 * noise(id, 42));
      if (beat <= 0.2) continue;
      const power = beat ** 3, [x, y] = card.place(card.around * (i + noise(id, 43)) / count + this.physics.sway * 16), long = (2.5 + 3.5 * noise(id, 44)) * power;
      if (!this.inView(card.y + y, 8)) continue;
      this.dot(g, x, y, long * 0.7, long * 0.7, `rgba(214,228,255,${alpha(0.24 * power)})`);
      for (const [dx, dy] of [[long, 0], [0, long]]) this.line(g, x - dx, y - dy, x + dx, y + dy, 0.7, `rgba(240,246,255,${alpha(0.84 * power)})`);
      this.dot(g, x, y, 0.9, 0.9, `rgba(255,255,255,${alpha(0.94 * power)})`);
    }
  }
}
