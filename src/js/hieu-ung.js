// Nang, mua, dong, tuyet, sao, suong chay o ca ba tab, theo ArtView.kt cua ban Android.
// Co GPU thi ve bang kinh-mua.js; khong co, hoac GPU khong kip, thi dung cac net don gian trong draw().
// Vi tri moi hat tinh thang tu thoi gian nen khong phai luu trang thai. Ban web chep nguyen tep nay, dung sua ben do.

import { painter } from './kinh-mua.js';
import { isEmpty, moment, noise } from './troi.js';
import { Rim, rimBusy } from './khung-kinh.js';

const part = (value) => value - Math.floor(value);
/** Mo dan o mep tren va duoi de hat khong hien ra hay bien mat dot ngot. */
const fade = (y) => Math.max(0, Math.min(1, y * 7, (1 - y) * 7));
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** Trang cho may khong chay duoc shader: chi phan sang theo pha, phan nam trong bong trai dat thanh mau dong. */
function drawMoon(g, moon, shade, w, h) {
  const r = 24, x = w * moon.x, y = h * moon.y, bulge = Math.cos(moon.phase * 2 * Math.PI) * r, right = moon.phase < 0.5;
  g.fillStyle = `rgba(220,230,255,${(0.24 * moon.lit).toFixed(3)})`;
  g.beginPath();
  g.arc(x, y, r * 1.6, 0, 7);
  g.fill();
  // Nua dia sang, khep lai bang nua elip o duong ranh sang toi
  g.save();
  g.beginPath();
  g.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !right);
  g.ellipse(x, y, Math.abs(bulge), r, 0, Math.PI / 2, -Math.PI / 2, right === bulge > 0);
  g.fillStyle = '#f5f0e0';
  g.fill();
  if (shade) {
    g.clip();
    g.fillStyle = '#a04a2af0';
    g.beginPath();
    g.arc(x + shade.x * r, y - shade.y * r, shade.r * r, 0, 7);
    g.fill();
  }
  g.restore();
}

/** Ve mot khung hinh don gian cua [sky] len vung [w] x [h] tai giay thu [time]; [full] la kin man hinh (co dia mat troi, mat trang). */
export function draw(g, sky, w, h, time, full = true) {
  const { effect, sun, moon, shade } = sky, rain = sky.rain ?? 0, fall = sky.snow ?? 0;
  g.clearRect(0, 0, w, h);
  // Cua so rong thi them hat cho khoi thua
  const wide = clamp(w / 420, 1, 3);
  if (effect === 'sun') {
    const low = sun?.low ?? 0, cover = shade?.cover ?? 0, x = w * (sun?.x ?? 0.88), y = h * (sun?.y ?? 0), radius = Math.min(w * 0.95, 640);
    if (cover) { g.fillStyle = `rgba(4,8,22,${(0.75 * cover ** 3).toFixed(3)})`; g.fillRect(0, 0, w, h); }
    // Chi khi co may troi ngang thi nang moi luc dam luc nhat
    const color = `255,${Math.round(248 - 85 * low)},${Math.round(230 - 148 * low)}`, power = (225 - 90 * (sun?.cloud ?? 0) * (0.5 + 0.5 * Math.sin(time * 0.25))) / 255 * (1 - 0.9 * cover);
    const glow = g.createRadialGradient(x, y, 0, x, y, radius);
    [[0, 0.55], [0.4, 0.18], [1, 0]].forEach(([at, a]) => glow.addColorStop(at, `rgba(${color},${(a * power).toFixed(3)})`));
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    if (sun?.disc && full) {
      const r = shade ? 22 : 15;
      g.save();
      if (shade) { g.beginPath(); g.rect(0, -60, w, h + 60); g.arc(x + shade.x * r, y - shade.y * r, shade.r * r, 0, 7); g.clip('evenodd'); }
      g.fillStyle = `rgb(255,${Math.round(255 - 36 * low)},${Math.round(255 - 97 * low)})`;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.restore();
    }
  } else if (effect === 'rainbow') {
    // Khung det thi tam vong nam duoi chan khung, khong thi ra ca vong tron
    const tall = h > w, x = w * (tall ? 0.3 : 0.42), y = h * (tall ? 0.62 : 1.18), radius = tall ? Math.min(w, h * 0.56) : Math.min(w * 0.66, h), bow = g.createRadialGradient(x, y, radius * 0.9, x, y, radius);
    ['138,92,255,0', '138,92,255,0.25', '61,139,255,0.31', '70,201,107,0.31', '255,224,74,0.35', '255,154,60,0.35', '255,75,75,0.31', '255,75,75,0'].forEach((c, i, all) => bow.addColorStop(i / (all.length - 1), `rgba(${c})`));
    g.fillStyle = bow;
    g.fillRect(0, 0, w, h);
  } else if (effect === 'stars') {
    for (let i = 0; i < (38 - 26 * (moon?.lit ?? 0)) * wide; i++) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * (0.6 + noise(i, 3)) + i);
      g.fillStyle = `rgba(255,248,220,${(0.745 * twinkle).toFixed(3)})`;
      g.beginPath();
      g.arc(noise(i, 1) * w, noise(i, 2) * h * 0.42, 0.7 + noise(i, 4), 0, 7);
      g.fill();
    }
  } else if (effect === 'rain' || effect === 'storm') {
    const count = (18 + 130 * rain) * clamp(h / 400, 0.5, 2) * wide;
    g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const near = noise(i, 5), y = part(noise(i, 2) + time * (0.9 + near * 0.7) * (0.55 + 0.6 * rain) * 400 / h);
      const x = part(noise(i, 1) - y * 0.06) * w, top = y * h, length = 4 + 20 * rain * (0.5 + near);
      g.lineWidth = 0.7 + 0.8 * near;
      g.strokeStyle = `rgba(222,238,250,${((60 + 90 * near) / 255 * fade(y)).toFixed(3)})`;
      g.beginPath();
      g.moveTo(x, top);
      g.lineTo(x - length * 0.14, top + length);
      g.stroke();
    }
    // Chop loe hai nhip ngan, cach nhau vai giay
    const beat = part(time / 7) * 7;
    if (effect === 'storm' && (beat < 0.09 || (beat >= 0.17 && beat <= 0.24))) {
      g.fillStyle = '#ffffff40';
      g.fillRect(0, 0, w, h);
    }
  } else if (effect === 'snow') {
    for (let i = 0; i < (16 + 110 * fall) * wide; i++) {
      const near = noise(i, 5), y = part(noise(i, 2) + time * (0.05 + near * 0.05));
      g.fillStyle = `rgba(255,255,255,${(0.82 * fade(y)).toFixed(3)})`;
      g.beginPath();
      g.arc(noise(i, 1) * w + Math.sin(time * 0.8 + i) * 10, y * h, 1.1 + (1.2 + 1.4 * fall) * near, 0, 7);
      g.fill();
    }
  } else if (effect === 'fog') {
    for (let i = 0; i < 4; i++) {
      const radius = w * (0.55 + 0.2 * noise(i, 3));
      g.save();
      g.translate(w / 2 + Math.cos(time * 0.08 + i * Math.PI / 2) * w * 0.4, h * (0.42 + 0.14 * i));
      // Moi dai suong la mot vet tron ep det
      g.scale(radius / 100, Math.min(radius, h) / 420);
      const mist = g.createRadialGradient(0, 0, 0, 0, 0, 100);
      [[0, 0.45], [0.5, 0.24], [1, 0]].forEach(([at, a]) => mist.addColorStop(at, `rgba(242,246,248,${a})`));
      g.fillStyle = mist;
      g.fillRect(-100, -100, 200, 200);
      g.restore();
    }
  }
  if (moon && full) drawMoon(g, moon, shade, w, h);
}

let canvas = null, rim = null, water = null, paint = null, simple = false;
let paper = { colors: [''] };
let now = null, back = null, inside = false, paused = false, frame = 0, last = 0, timer = 0, still = false, late = 0, drawn = false;
/** Tab dang mo. */
const page = () => document.getElementById(document.querySelector('nav [aria-current=page]')?.dataset.tab ?? 'weather');
const layer = (name) => { const c = document.createElement('canvas'); c.className = name; c.setAttribute('aria-hidden', 'true'); return c; };
/** Kieu nen dac ve trong o tranh cua tab do; tab cai dat khong co tranh thi troi chay tren nen giay. */
const framed = () => inside && canvas.parentElement !== document.body;
function settle() {
  const home = (inside && page().querySelector('.art')) || document.body;
  if (canvas.parentElement !== home) home.append(canvas);
}

/** Canvas da dung cho GPU thi khong ve 2D duoc nua nen doi cach ve la phai thay canvas. */
function newCanvas(gpu) {
  const old = canvas;
  canvas = layer('sky');
  paint = gpu ? painter(canvas) : null;
  if (gpu && !paint) { canvas = layer('sky'); simple = true; }
  // GPU bi thu hoi (ngu may, doi card) thi dung lai tu dau
  if (paint) canvas.addEventListener('webglcontextlost', () => { newCanvas(true); wake(); }, { once: true });
  old?.replaceWith(canvas);
}
/** Dat so diem anh cua canvas theo co that tren man hinh. */
function fit(target, limit) {
  const w = target.clientWidth, h = target.clientHeight, scale = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(limit / (w * h)));
  const width = Math.round(w * scale), height = Math.round(h * scale);
  if (target.width !== width || target.height !== height) { target.width = width; target.height = height; }
  return [w, h, scale];
}
/** Chi chay khi that su nhin thay: cua so dang mo, khong bi hop thoai che, tranh chua cuon khuat. */
function seen() {
  if (isEmpty(now) || paused || document.hidden || document.querySelector('dialog[open]')) return false;
  return canvas.clientHeight > 0 && canvas.getBoundingClientRect().bottom > 0;
}
let corners = new WeakMap();
function corner(card) {
  if (!corners.has(card)) corners.set(card, parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0);
  return corners.get(card);
}
/** Cac the tren trang dang mo, toa do tinh tu goc trang nen cuon thi giot nuoc di theo. */
function rims(time) {
  const [w, h, scale] = fit(rim, 2e6), g = rim.getContext('2d'), tab = page(), area = tab.getBoundingClientRect(), nav = document.querySelector('nav');
  const left = area.left, top = area.top - tab.scrollTop, floor = getComputedStyle(nav).position === 'fixed' ? nav.getBoundingClientRect().top : h;
  const from = Math.max(0, area.top), to = Math.min(h, area.bottom, floor);
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, w, h);
  const boxes = [...tab.querySelectorAll('.card')].filter((c) => !c.parentElement.closest('.card')).map((card) => [card, card.getBoundingClientRect()]).filter(([, b]) => b.width > 60 && b.height > 10)
    .map(([key, b]) => ({ key, x: b.left - left, y: b.top - top, w: b.width, h: b.height, r: corner(key) }));
  g.save();
  g.beginPath();
  g.rect(left, from, area.width, Math.max(0, to - from));
  g.clip();
  g.translate(left, top);
  water.draw(g, now, boxes, { top: from - top, bottom: to - top, width: w }, time);
  g.restore();
}
function tick(at) {
  frame = 0;
  settle();
  canvas.style.visibility = isEmpty(now) ? 'hidden' : 'visible';
  const wetRim = !inside && !simple && rimBusy(now);
  rim.style.visibility = wetRim ? 'visible' : 'hidden';
  if (!seen()) return;
  // 30 khung hinh moi giay la du muot ma do ton may
  if (at - last >= 30) {
    const gap = at - last;
    last = at;
    // Dung yen thi chon luc khong co chop
    const time = still ? 3 : (at % 3600000) / 1000;
    let done = true;
    if (paint) {
      // GPU khong theo kip thi doi han sang net don gian; khoang nghi dai la do doi tab, khong tinh
      late = drawn && gap > 90 && gap < 400 ? late + 1 : Math.max(0, late - 1);
      if (late > 60 || drawn === null) { simple = true; newCanvas(false); return wake(); }
      const [w, h] = fit(canvas, 1.4e6);
      const boxed = framed();
      done = drawn = paint(now, inside && !boxed ? paper : back, w, h, time, { full: !boxed, light: boxed ? canvas.parentElement.dataset.light : 'day', ready: () => { last = 0; wake(); } });
    } else {
      const [w, h, scale] = fit(canvas, 4e6), g = canvas.getContext('2d');
      g.setTransform(scale, 0, 0, scale, 0, 0);
      draw(g, now, w, h, time, !framed());
    }
    if (wetRim) rims(at / 1000);
    if (still && done) return;
  }
  // Nang, suong, may doi cham nen ve thua hon
  if (['sun', 'fog', 'clouds'].includes(now.effect) && !now.gale && !now.wet && !now.damp) { clearTimeout(timer); timer = setTimeout(wake, 50); } else wake();
}
function wake() {
  if (canvas && !frame) frame = requestAnimationFrame(tick);
}

/** Dat hieu ung [sky] (tu skyOf, null la khong co gi). [skinned] la kieu nen dac; [behind] la canh phia sau, xem kinh-mua.js. */
export function showSky(sky, skinned, behind) {
  if (!canvas) {
    rim = layer('rim');
    water = new Rim();
    document.body.append(rim);
    newCanvas(true);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const judge = () => { still = calm.matches || (navigator.hardwareConcurrency ?? 8) <= 2 || (navigator.deviceMemory ?? 8) <= 2; last = 0; wake(); };
    calm.addEventListener('change', judge);
    judge();
    new MutationObserver(() => { last = 0; wake(); }).observe(document.querySelector('nav'), { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
    document.addEventListener('visibilitychange', wake);
    document.addEventListener('close', wake, true); // hop thoai vua dong
    document.addEventListener('scroll', () => { if (still) last = 0; wake(); }, true);
    addEventListener('resize', () => { last = 0; wake(); });
  }
  now = sky;
  inside = skinned;
  corners = new WeakMap(); // kieu giao dien co the vua doi
  const ground = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (paper.colors[0] !== ground) paper = { colors: [ground, ground] };
  settle();
  if (JSON.stringify(back) !== JSON.stringify(behind)) back = behind; // cung canh thi khong nap lai anh len GPU
  last = 0;
  wake();
}
/** Cua so dang an thi dung han. */
export function pauseSky(value) {
  paused = value;
  wake();
}

let still2d = null, stillPaint = null;
/** Mot khung hinh dung yen cho widget, ve lai moi lan widget cap nhat. Tra ve canvas, hoac null neu troi khong co gi de ve. */
export async function skyStill(sky, behind, w, h, seed) {
  if (isEmpty(sky)) return null;
  // Chu tren widget nho nen giot thua hon trong app cho de doc
  const fewer = { ...sky, rain: sky.rain * 0.75 }, time = moment(sky, seed), scale = Math.min(2, Math.max(1, devicePixelRatio || 1));
  const out = layer('sky-still');
  out.width = Math.round(w * scale);
  out.height = Math.round(h * scale);
  const g = out.getContext('2d');
  if (!still2d) { still2d = layer(''); stillPaint = painter(still2d); }
  if (stillPaint) {
    still2d.width = out.width;
    still2d.height = out.height;
    const scene = { ...behind };
    // Cho anh tai va shader dich xong; qua 15 giay thi ve net don gian
    for (let i = 0; i < 150; i++) {
      const done = stillPaint?.(fewer, scene, w, h, time);
      if (done) { g.drawImage(still2d, 0, 0); return out; }
      if (done === null) break;
      await new Promise((next) => setTimeout(next, 100));
    }
    stillPaint = null;
  }
  g.scale(scale, scale);
  draw(g, sky, w, h, time, false);
  return out;
}
