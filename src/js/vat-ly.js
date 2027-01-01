// Chuyen dong cua nuoc, tuyet, mua da va hoi am tren cac the kinh, theo RimPhysics.kt cua ban Android.
// Do dai tinh bang px CSS, thoi gian bang giay, khoi luong nuoc la lap phuong ban kinh giot. Hat dang bay dung toa do trang,
// thu bam tren the dung toa do trong the nen di theo khi the doi cho. Ban web chep nguyen tep nay, dung sua ben do.
import { noise } from './troi.js';

const { PI, abs, asin, cbrt, cos, exp, floor, log, max, min, sin, sqrt } = Math;
const clamp = (v, low, high) => min(high, max(low, v));
export const STEP = 1 / 60, MAX_GAP = 0.1, PARTICLES = 320, BEADS = 44, DEWS = 90, RUNS = 3, TRAIL = 22, COLUMN = 3;
/** Khoi luong giot ma suc cang mat ngoai con giu duoc, ung voi ban kinh 3.4px. */
export const HOLD = 38;
const GRAVITY = 620, BOUNCE = 0.5, FASTEST = 900, STICK = 2.8, ABOVE = 34, DEW_FULL = 2.1, RUN_FULL = 30;
/** Do doc lon nhat cua tuyet; hon 45 do vi tuyet moi con dinh. */
const REPOSE = 1.2;

/** Cac muc nhe, vua, manh chinh o day. Luong mua va tuyet tinh cho the rong 360px, moi giay. */
export const Level = {
  hits: (rain) => (rain <= 0 ? 0 : 1.5 + 58 * rain ** 1.7),
  inflow: (rain) => (rain <= 0 ? 0 : 5 + 290 * rain ** 1.6),
  leftover: (age) => 3 + 42 * exp(-age / 45),
  /** Lop tuyet day nhat. Khe giua hai the la 12px nen khong nen hon 13. */
  depth: (snow) => (snow <= 0 ? 0 : 1 + 11.5 * snow ** 1.25),
  flakes: (snow) => (snow <= 0 ? 0 : 1.5 + 14 * snow),
  stones: (hail) => (hail ? 5 : 0),
  dew: (damp) => (damp <= 0 ? 0 : 0.03 + 0.09 * damp),
  /** Bang nhu chi co khi quanh 0 do. */
  icicles: (frost) => clamp((frost - 0.8) / 0.2, 0, 1),
};

export class Card {
  constructor(seed) {
    Object.assign(this, { seed, x: 0, y: 0, w: 0, h: 0, r: 1, seen: false, topSeen: false, primed: false, slideIn: 0 });
    /** Giot bam vien: { at, mass, speed, hold }, at la quang duong theo chieu kim dong ho tu dau trai cua mep tren. */
    this.beads = [];
    /** Do day tuyet o tung cot, va do nhap nho rieng cua cot. */
    this.snow = [];
    this.drift = [];
    /** Hat suong { x, y, r } va giot nom dang chay { x, y, r, speed, turn, fade, trail }. */
    this.dews = [];
    this.runs = [];
  }
  get flat() { return this.w - 2 * this.r; }
  get side() { return this.h - 2 * this.r; }
  get bend() { return this.r * PI / 2; }
  get around() { return 2 * (this.flat + this.side) + 4 * this.bend; }
  /** Goc bo lam mep tren (va mep duoi) lui vao bao nhieu tai [at]. */
  edge(at) {
    const inside = at < this.r ? this.r - at : at > this.w - this.r ? at - (this.w - this.r) : 0;
    return inside ? this.r - sqrt(max(0, this.r * this.r - inside * inside)) : 0;
  }
  snowAt(at) { return this.snow.length ? this.snow[clamp(floor(at / COLUMN), 0, this.snow.length - 1)] : 0; }
  topAt(at) {
    const x = clamp(at, 0, this.w), { r, w } = this;
    return x < r ? this.around - r * asin((r - x) / r) : x > w - r ? this.flat + r * asin(min(1, (x - (w - r)) / r)) : x - r;
  }
  bottomAt(at) {
    const x = clamp(at, 0, this.w), { r, w } = this, start = this.flat + 2 * this.bend + this.side;
    return x > w - r ? start - r * asin(min(1, (x - (w - r)) / r)) : x < r ? start + this.flat + r * asin((r - x) / r) : start + (w - r - x);
  }
  wrap(at) { const s = at % this.around; return s < 0 ? s + this.around : s; }
  /** Diem tren vien cach goc [at]: [x, y, huong x, huong y] theo chieu kim dong ho. */
  place(at) {
    const { r, w, h, flat, side, bend } = this;
    let s = this.wrap(at);
    const arc = () => [sin(s / r), cos(s / r)];
    if (s < flat) return [r + s, 0, 1, 0];
    s -= flat;
    if (s < bend) { const [a, b] = arc(); return [w - r + r * a, r - r * b, b, a]; }
    s -= bend;
    if (s < side) return [w, r + s, 0, 1];
    s -= side;
    if (s < bend) { const [a, b] = arc(); return [w - r + r * b, h - r + r * a, -a, b]; }
    s -= bend;
    if (s < flat) return [w - r - s, h, -1, 0];
    s -= flat;
    if (s < bend) { const [a, b] = arc(); return [r - r * a, h - r + r * b, -b, -a]; }
    s -= bend;
    if (s < side) return [0, h - r - s, 0, -1];
    s -= side;
    const [a, b] = arc();
    return [r - r * b, r - r * a, a, -b];
  }
}

export class RimPhysics {
  /** [random] thay duoc de thu cho ket qua on dinh. */
  constructor(random = Math.random) {
    Object.assign(this, { random, cards: [], particles: [], time: 0, sway: 0, swaySpeed: 0, left: 0, wetAge: 0, gravityX: 0, gravityY: 1, wind: 0, now: null });
  }
  get sky() { return this.now; }
  set sky(value) {
    const old = this.now;
    this.now = value;
    if (old?.wet !== value?.wet) this.wetAge = 0;
    // Gio hay anh sang doi thi giu nguyen nuoc va tuyet dang co
    if (!old || !value || ['rain', 'wet', 'snow', 'hail', 'damp'].some((k) => old[k] !== value[k])) {
      this.cards.forEach((c) => { c.primed = false; });
      this.particles = [];
    }
  }

  /** Kich thuoc va cho dung moi cua the; giot o nua phai va nua duoi bam theo mep cua minh. */
  move(card, x, y, w, h, radius) {
    card.x = x;
    card.y = y;
    if (w === card.w && h === card.h) return;
    const { w: oldW, h: oldH } = card, dw = w - oldW, dh = h - oldH, fresh = oldW <= 0 || oldH <= 0;
    const spots = fresh ? [] : card.beads.map((b) => card.place(b.at));
    card.w = w;
    card.h = h;
    card.r = max(0.5, min(radius, w / 2, h / 2));
    if (fresh) return;
    const { r } = card;
    spots.forEach(([bx, by], i) => {
      const nx = bx > oldW / 2 ? bx + dw : bx;
      card.beads[i].at = by > oldH - r ? card.bottomAt(nx) : by < r ? card.topAt(nx) : bx > oldW / 2 ? card.flat + card.bend + clamp(by - r, 0, card.side) : card.around - card.bend - clamp(by - r, 0, card.side);
    });
    for (const d of card.dews) { if (d.x > oldW / 2) d.x += dw; if (d.y > oldH / 2) d.y += dh; }
    card.runs = [];
    if (dw && card.snow.length) this.pile(card);
  }

  /** Tra ve so buoc da tinh. Khoang nghi dai (doi tab, an cua so) bi cat bot, khong tinh bu. */
  advance(seconds) {
    if (!(seconds > 0)) return 0;
    this.left += min(seconds, MAX_GAP);
    let steps = 0;
    for (; this.left >= STEP; steps++) { this.left -= STEP; this.step(STEP); }
    return steps;
  }

  /** Dat san nuoc, tuyet, hoi am hop voi troi luc nay de vua mo da thay. */
  prime(card) {
    if (card.primed || card.w <= 0 || card.h <= 0) return;
    Object.assign(card, { primed: true, beads: [], dews: [], runs: [] });
    const { sky, random } = this;
    if (!sky) return;
    const water = sky.rain > 0 ? sky.rain : sky.wet ? 0.45 : 0;
    if (water) for (let i = floor(card.w / 360 * (6 + 26 * water)); i > 0; i--) this.pour(card, card.bottomAt(random() * card.w), HOLD * (0.03 + 0.75 * random() ** 2 * (0.3 + 0.7 * water)));
    if (sky.snow > 0) this.pile(card); else card.snow = [];
    for (let i = min(DEWS, floor(card.around * Level.dew(sky.damp))); i > 0; i--) card.dews.push({ ...this.condense(card), r: 0.4 + (DEW_FULL - 0.5) * random() ** 1.6 });
  }

  pile(card) {
    const columns = max(1, floor(card.w / COLUMN)), depth = Level.depth(this.now?.snow ?? 0);
    const smooth = (seed, at) => { const cell = floor(at), t = at - cell, ease = t * t * (3 - 2 * t); return noise(seed + cell, 7) * (1 - ease) + noise(seed + cell + 1, 7) * ease; };
    // Mat tuyet nhap nho: hai lop nhieu rong hep khac nhau
    if (card.snow.length !== columns) card.drift = Array.from({ length: columns }, (_, i) => 0.74 + 0.18 * smooth(card.seed, i / 9) + 0.08 * smooth(card.seed + 50, i / 3));
    card.snow = card.drift.map((d) => depth * d * 0.9);
    // Vai luot de cho thua o goc truot het ra ngoai
    for (let i = 0; i < 12; i++) this.settle(card, depth);
    card.slideIn = 4 + 9 * this.random();
  }

  step(dt) {
    const sky = this.now;
    if (!sky) return;
    this.time += dt;
    this.wetAge += dt;
    const { time } = this;
    // Trong shader gio thoi sang trai
    this.wind = -min(110, sky.wind) * 2.6 * (1 + (0.25 + 0.25 * sky.gale) * (0.6 * sin(time * 0.9) + 0.4 * sin(time * 2.3 + 1)));
    this.gravityX = clamp(this.wind * 0.0009, -0.95, 0.95);
    this.gravityY = sqrt(1 - this.gravityX ** 2);
    // Anh phan chieu dao dong cham nhu co quan tinh
    const drift = (0.6 * sin(time * 0.31) + 0.4 * sin(time * 0.73 + 2)) * 0.25;
    this.swaySpeed += ((drift - this.sway) * 16 - this.swaySpeed * 5) * dt;
    this.sway += this.swaySpeed * dt;
    // Nhieu the cung hien thi chia nhau so hat
    const share = min(1, 3.5 / max(1, this.cards.filter((c) => c.seen && c.topSeen).length));
    for (const card of this.cards) {
      if (!card.seen || card.w <= 0) continue;
      this.prime(card);
      this.feed(card, sky, share, dt);
      this.flow(card, sky, dt);
      if (card.snow.length) this.snowfall(card, sky, dt);
      if (card.dews.length) this.sweat(card, sky, dt);
    }
    this.fly(dt);
  }

  times(rate, run) { for (let i = floor(rate) + (this.random() < rate % 1 ? 1 : 0); i > 0; i--) run(); }

  feed(card, sky, share, dt) {
    const width = card.w / 360 * dt, { random } = this;
    if (card.topSeen) {
      this.times(Level.hits(sky.rain) * width * share, () => this.above(card, 'rain', 540 + 160 * random(), 0.5 + 0.5 * sky.rain, 1));
      this.times(Level.flakes(sky.snow) * width * share, () => { const near = random(); this.above(card, 'flake', 26 + 26 * near, 0.9 + 1.1 * near * (0.5 + 0.5 * sky.snow), 0.35); });
      this.times(Level.stones(sky.hail) * width * share, () => this.above(card, 'hail', 400, 1.5 + 1.3 * random(), 0.6));
      // Bong tuyet cham thang vao mat kinh gan mep roi tan
      if (random() < sky.snow * 1.6 * width) { const at = random() * card.w; this.spawn('melt', card.x + at, card.y + card.edge(at) + 3 + 9 * random(), 0, 0, 1 + random(), 3.5); }
    }
    const water = sky.rain > 0 ? Level.inflow(sky.rain) : sky.wet ? Level.leftover(this.wetAge) : 0;
    this.times(water * width / 3, () => this.pour(card, card.bottomAt(random() * card.w), 1 + 4 * random()));
  }

  /** Tha mot hat o tren the sao cho roi trung mep tren; hat truot ra ngoai goc thi het ngay, khong roi qua cho co chu. */
  above(card, kind, speed, size, carried) {
    const side = this.wind * carried, target = card.x + this.random() * card.w;
    this.spawn(kind, target - side * ABOVE / speed, card.y - ABOVE, side, speed, size, kind === 'hail' ? 5 : (ABOVE + card.r + 4) / speed);
  }
  spawn(kind, x, y, vx, vy, size, life) {
    if (this.particles.length < PARTICLES) this.particles.push({ kind, x, y, vx, vy, size, life, age: 0, hits: 0 });
  }

  fly(dt) {
    const { gravityX, gravityY, wind } = this, list = this.particles;
    this.particles = [];
    const kept = [];
    for (const p of list) {
      p.age += dt;
      if (p.age > p.life) continue;
      if (p.kind !== 'melt') {
        if (p.kind === 'splash') {
          p.vy += GRAVITY * gravityY * dt;
          p.vx += (GRAVITY * gravityX + (wind - p.vx) * 0.8) * dt;
        } else if (p.kind === 'flake') p.vx = wind * 0.35 + 13 * sin(p.age * 2.4 + p.size * 40);
        else if (p.kind !== 'rain') {
          // Suc can khong khi giu toc do khong vuot muc toi han
          const pull = p.kind === 'clump' ? 0.6 : 1;
          p.vy = min(p.vy + GRAVITY * pull * gravityY * dt, FASTEST);
          p.vx = clamp(p.vx + GRAVITY * pull * gravityX * dt, -FASTEST, FASTEST);
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        // Mang tuyet truot sat canh ben nen khong tinh va cham, khong thi no mac ngay o the cua minh
        if (p.kind !== 'clump' && this.land(p, dt)) continue;
      }
      kept.push(p);
    }
    // Hat moi sinh ra khi va cham nam san trong this.particles
    this.particles = kept.concat(this.particles).slice(0, PARTICLES);
  }
  /** Tra ve true neu hat het. */
  land(p, dt) {
    for (const card of this.cards) {
      const at = p.x - card.x;
      if (!card.seen || at < 0 || at > card.w) continue;
      const top = card.y + card.edge(at) - card.snowAt(at), deep = p.y - top;
      if (deep < 0 || deep > max(0, p.vy) * dt + 3) continue;
      return this.hit(p, card, at, top, dt);
    }
    return false;
  }
  hit(p, card, at, top, dt) {
    const { random } = this;
    if (p.kind === 'rain') {
      this.splash(p.x, top, p.size, floor(1 + 3.4 * p.size * random()) + 1);
      this.pour(card, card.topAt(at), 0.5 + p.size * random());
    } else if (p.kind === 'drop') {
      this.splash(p.x, top, 0.45 + p.size * 0.16, 3 + floor(p.size));
      this.pour(card, card.topAt(at), p.size ** 3);
    } else if (p.kind === 'splash') {
      if (p.hits || p.vy < 45) return true;
      p.hits++;
      p.y = top;
      p.vy *= -0.35;
      p.vx *= 0.6;
      return false;
    } else if (p.kind === 'flake') this.drop(card, at, p.size * p.size * 2.4);
    else if (p.kind === 'hail') { this.bounce(p, card, at, top, dt); return false; }
    return true;
  }
  bounce(p, card, at, top, dt) {
    const { r, w } = card, { random } = this, nx = at < r ? (at - r) / r : at > w - r ? (at - w + r) / r : 0, ny = -sqrt(max(0.02, 1 - nx * nx));
    p.y = top;
    const into = p.vx * nx + p.vy * ny;
    if (into >= 0) return;
    const give = -into < 35 ? 0 : BOUNCE * (0.75 + 0.25 * random());
    p.vx -= (1 + give) * into * nx;
    p.vy -= (1 + give) * into * ny;
    if (give) {
      // Vien da khong tron nen moi lan nay lech mot chut
      p.vx += (random() - 0.5) * -into * 0.25;
      if (!p.hits++) this.splash(p.x, top, 0.4, 2);
    } else p.vx *= 1 - 0.9 * dt;
  }
  splash(x, y, power, pieces) {
    const { random } = this;
    for (let i = 0; i < pieces; i++) this.spawn('splash', x, y - 0.5, (random() - 0.5) * (90 + 110 * power) + this.wind * 0.25, -(45 + 95 * random()) * (0.45 + 0.65 * power), 0.4 + (0.3 + 0.4 * power) * random(), 0.7);
  }

  /** Do nuoc vao vien tai [at]: nhap vao giot gan do, khong co thi thanh giot moi. */
  pour(card, at, mass) {
    const s = card.wrap(at);
    let near = null, gap = Infinity;
    for (const b of card.beads) { const d = abs(b.at - s); if (d < gap) { gap = d; near = b; } }
    if (near && (card.beads.length >= BEADS || gap < cbrt(near.mass) + cbrt(mass))) {
      // O day cho thi giot nhan nuoc dung yen, khong nhay toi cho xa
      if (gap < 12) near.at += (s - near.at) * mass / (near.mass + mass);
      near.mass += mass;
    } else card.beads.push({ at: s, mass, speed: 0, hold: 0.65 + 0.5 * this.random() });
  }
  flow(card, sky, dt) {
    const { gravityX, gravityY } = this;
    for (const b of card.beads) {
      const [px, py, tx, ty] = card.place(b.at);
      // Luc doc vien keo giot chay, luc vuong goc voi vien keo giot dut ra
      let along = tx * gravityX + ty * gravityY;
      const off = ty * gravityX - tx * gravityY, r = cbrt(b.mass);
      // Nuoc tren mat phang day nhau dat ra hai dau
      if (tx > 0.9) along += b.at > card.flat / 2 ? 0.6 : -0.6;
      if (abs(along) * r * r > STICK) b.speed += (GRAVITY * along - b.speed * 13 / max(1, r)) * dt;
      else b.speed = abs(b.speed) < 4 ? 0 : b.speed * (1 - 8 * dt);
      b.at = card.wrap(b.at + b.speed * dt);
      if (off > 0.35 && b.mass * off > HOLD * b.hold * (1 - 0.35 * sky.gale)) this.fallOff(card, b, px, py, tx);
      else b.mass -= 0.06 * dt;
    }
    const kept = [];
    for (const b of card.beads) {
      if (b.mass < 0.03) continue;
      const near = kept.find((o) => abs(o.at - b.at) < (cbrt(o.mass) + cbrt(b.mass)) * 0.8);
      if (!near) { kept.push(b); continue; }
      const sum = near.mass + b.mass;
      near.at = (near.at * near.mass + b.at * b.mass) / sum;
      near.speed = (near.speed * near.mass + b.speed * b.mass) / sum;
      near.mass = sum;
    }
    card.beads = kept;
  }
  /** Giot qua nang: phan lon roi xuong, mot it nuoc con bam lai. */
  fallOff(card, b, px, py, tx) {
    // Nuoc don ve mot cho qua nhieu thi cung chi dut tung giot
    const mass = min(b.mass * 0.88, HOLD * 1.3), x = card.x + px, y = card.y + py;
    this.spawn('drop', x, y + 2, tx * b.speed * 0.5, 12, cbrt(mass), 1.6);
    if (this.random() < 0.4) this.spawn('drop', x, y, tx * b.speed * 0.4, 0, 0.9, 1.6);
    Object.assign(b, { mass: b.mass - mass, speed: 0, hold: 0.65 + 0.5 * this.random() });
  }

  /** Bong tuyet dap xuong cot tai [at]. */
  drop(card, at, volume) {
    const middle = floor(at / COLUMN), depth = Level.depth(this.now?.snow ?? 0);
    for (let k = -2; k <= 2; k++) if (middle + k in card.snow) card.snow[middle + k] = min(depth * card.drift[middle + k], card.snow[middle + k] + volume / COLUMN * (0.3 - 0.1 * abs(k)));
  }
  snowfall(card, sky, dt) {
    this.settle(card, Level.depth(sky.snow));
    card.slideIn -= dt * (0.5 + sky.snow);
    if (card.slideIn < 0) { card.slideIn = 5 + 9 * this.random(); this.slide(card, sky); }
  }
  /** Tuyet khong dung vung tren suon doc hon goc nghi: quet tu hai dau vao, cho nao cao qua thi truot ra phia dau. */
  settle(card, depth) {
    const { snow, drift } = card, last = snow.length - 1, lean = clamp(this.gravityX, -1, 1) * 0.7;
    const rest = (i, next, most) => {
      const edge = card.edge((i + 0.5) * COLUMN), allowed = min(max(0, most + edge), depth * drift[i]), spare = snow[i] - allowed;
      if (spare > 0) { snow[i] = allowed; if (next in snow) snow[next] = min(snow[next] + spare * 0.5, depth * drift[next]); }
      return snow[i] - edge;
    };
    let outer = -card.r;
    for (let i = 0; i <= last; i++) outer = rest(i, i - 1, outer + REPOSE * (1 + lean) * COLUMN);
    outer = -card.r;
    for (let i = last; i >= 0; i--) outer = rest(i, i + 1, outer + REPOSE * (1 - lean) * COLUMN);
  }
  /** Mot mang tuyet o dau thap hon tuot khoi goc the. */
  slide(card, sky) {
    if (!card.topSeen || sky.snow < 0.15) return;
    const { random } = this, right = random() - 0.5 + this.gravityX * 2 > 0, columns = min(floor((24 + 34 * random()) / COLUMN), floor(card.snow.length / 2));
    let volume = 0;
    for (let k = 0; k < columns; k++) {
      const i = right ? card.snow.length - 1 - k : k, gone = card.snow[i] * 0.8 * (1 - (k / columns) ** 3);
      card.snow[i] -= gone;
      volume += gone * COLUMN;
    }
    const pieces = min(9, floor(3 + volume / 45)), each = clamp(sqrt(volume / pieces / PI), 0.8, 4);
    for (let k = 0; k < pieces; k++) {
      const inside = 14 * random(), out = 14 + 50 * random();
      this.spawn('clump', right ? card.x + card.w - inside : card.x + inside, card.y + card.edge(inside) - 2, right ? out : -out, -20 * random(), each * (0.6 + 0.7 * random()), 0.9 + 0.4 * random());
    }
  }

  /** Hat suong moi, cang gan vien va goc cang day. */
  condense(card) {
    const { random } = this, { flat, side, bend } = card, corner = floor(random() * 4);
    const s = random() < 0.35 ? [0, bend + side, 2 * bend + side + flat, 3 * bend + 2 * side + flat][corner] + flat + bend * (random() * 1.6 - 0.3) : random() * card.around;
    const [x, y, tx, ty] = card.place(s), inward = min(1.2 - 5.5 * log(1 - 0.97 * random()), 19);
    return { x: clamp(x - ty * inward, 0.5, max(0.5, card.w - 0.5)), y: clamp(y + tx * inward, 0.5, max(0.5, card.h - 0.5)), r: 0.25 };
  }
  sweat(card, sky, dt) {
    const { random } = this;
    card.dews.forEach((d, i) => {
      if (d.r < DEW_FULL) d.r += (0.02 + 0.05 * sky.damp) * (0.3 + 1.2 * random()) * dt;
      else if (card.runs.length < RUNS && random() < 0.25 * dt) {
        card.runs.push({ ...d, speed: 0, turn: 0, fade: 1, trail: [], seed: card.seed + floor(random() * 50) });
        card.dews[i] = this.condense(card);
      }
    });
    for (const k of card.runs) if (k.r > 0) this.run(card, k, dt); else k.fade -= dt / 2.5;
    card.runs = card.runs.filter((k) => k.fade > 0);
  }
  /** Giot nom chay giat cuc, uon eo, nuot cac hat tren duong di va de lai vet. */
  run(card, k, dt) {
    const pace = noise(k.seed, floor(k.y / 7));
    k.speed += ((6 + 64 * pace * pace) * (k.r / DEW_FULL) ** 2 * this.gravityY - k.speed) * 6 * dt;
    k.turn += ((this.random() - 0.5) * 420 - k.turn * 3) * dt;
    const dy = k.speed * dt;
    // Di ngang theo quang duong da roi, dung lai thi khong truot ngang
    k.x = clamp(k.x + dy * clamp(k.turn * 0.06 + this.gravityX * 1.1, -1.3, 1.3), 1.5, max(1.5, card.w - 1.5));
    k.y += dy;
    let mass = k.r ** 3 - dy * 0.05;
    card.dews.forEach((d, i) => { if ((d.x - k.x) ** 2 + (d.y - k.y) ** 2 < (k.r + d.r) ** 2) { mass += d.r ** 3; card.dews[i] = this.condense(card); } });
    k.r = cbrt(clamp(mass, 0.01, RUN_FULL));
    if (!k.trail.length || k.y - k.trail.at(-1)[1] >= 3) { k.trail.push([k.x, k.y]); if (k.trail.length > TRAIL) k.trail.shift(); }
    if (k.y >= card.h - card.edge(k.x) - 1) { this.pour(card, card.bottomAt(k.x), max(0.1, mass)); k.r = 0; } else if (k.r < 0.9) k.r = 0;
  }
}
