// Nang, mua, dong, tuyet, sao, suong chay tren tranh cua tab thoi tiet, theo ArtView.kt cua ban Android.
// Co GPU thi ve bang kinh-mua.js; khong co, hoac GPU khong kip, thi dung cac net don gian trong draw().
// Vi tri moi hat tinh thang tu thoi gian nen khong phai luu trang thai. Ban web chep nguyen tep nay, dung sua ben do.

import { painter } from './kinh-mua.js';
import { isEmpty, moment, noise } from './troi.js';

const part = (value) => value - Math.floor(value);
/** Mo dan o mep tren va duoi de hat khong hien ra hay bien mat dot ngot. */
const fade = (y) => Math.max(0, Math.min(1, y * 7, (1 - y) * 7));
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** Ve mot khung hinh len vung [w] x [h] tai giay thu [time]; [warm] la nang cam. */
export function draw(g, effect, heavy, w, h, time, warm = false) {
  g.clearRect(0, 0, w, h);
  // Cua so rong thi them hat cho khoi thua
  const wide = clamp(w / 420, 1, 3);
  if (effect === 'sun') {
    // Quang nang o goc tren phai, sang len roi diu xuong cham rai
    const x = w * 0.88, radius = Math.min(w * 0.95, 640), color = warm ? '255,194,122' : '255,243,196', power = (205 + 50 * Math.sin(time * 0.7)) / 255;
    const glow = g.createRadialGradient(x, 0, 0, x, 0, radius);
    [[0, 0.55], [0.4, 0.18], [1, 0]].forEach(([at, a]) => glow.addColorStop(at, `rgba(${color},${(a * power).toFixed(3)})`));
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
  } else if (effect === 'rainbow') {
    // Khung det thi tam vong nam duoi chan khung, khong thi ra ca vong tron
    const tall = h > w, x = w * (tall ? 0.3 : 0.42), y = h * (tall ? 0.62 : 1.18), radius = tall ? Math.min(w, h * 0.56) : Math.min(w * 0.66, h), bow = g.createRadialGradient(x, y, radius * 0.9, x, y, radius);
    ['138,92,255,0', '138,92,255,0.25', '61,139,255,0.31', '70,201,107,0.31', '255,224,74,0.35', '255,154,60,0.35', '255,75,75,0.31', '255,75,75,0'].forEach((c, i, all) => bow.addColorStop(i / (all.length - 1), `rgba(${c})`));
    g.fillStyle = bow;
    g.fillRect(0, 0, w, h);
  } else if (effect === 'stars') {
    for (let i = 0; i < 38 * wide; i++) {
      const twinkle = 0.55 + 0.45 * Math.sin(time * (0.6 + noise(i, 3)) + i);
      g.fillStyle = `rgba(255,248,220,${(0.745 * twinkle).toFixed(3)})`;
      g.beginPath();
      g.arc(noise(i, 1) * w, noise(i, 2) * h * 0.42, 0.7 + noise(i, 4), 0, 7);
      g.fill();
    }
  } else if (effect === 'rain' || effect === 'storm') {
    const count = (heavy ? 120 : 60) * clamp(h / 400, 0.5, 2) * wide;
    g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const near = noise(i, 5), y = part(noise(i, 2) + time * (0.9 + near * 0.7) * 400 / h);
      const x = part(noise(i, 1) - y * 0.06) * w, top = y * h, length = 9 + 13 * near;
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
    for (let i = 0; i < 56 * wide; i++) {
      const near = noise(i, 5), y = part(noise(i, 2) + time * (0.05 + near * 0.05));
      g.fillStyle = `rgba(255,255,255,${(0.82 * fade(y)).toFixed(3)})`;
      g.beginPath();
      g.arc(noise(i, 1) * w + Math.sin(time * 0.8 + i) * 10, y * h, 1.2 + 1.8 * near, 0, 7);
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
}

/** Nuoc tren mep cac the (RimView.kt): hat ban toe o mep tren, giot dong o mep duoi roi roi xuong. */
export function drawRim(g, sky, boxes, time) {
  const dot = (x, y, rx, ry, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const drop = (x, y, size, a) => {
    dot(x, y + size * 0.2, size, size * 1.1, `rgba(226,238,248,${(0.37 * a).toFixed(3)})`);
    dot(x, y - size * 0.2, size * 0.7, size * 0.5, `rgba(20,32,48,${(0.31 * a).toFixed(3)})`);
    dot(x + size * 0.15, y + size * 0.72, size * 0.34, size * 0.34, `rgba(255,255,255,${(0.88 * a).toFixed(3)})`);
  };
  const power = sky.rain || 0.3, FALL = 0.22, GRAVITY = 620;
  boxes.forEach((box, card) => {
    const left = box.left + 20, width = box.right - box.left - 40, count = Math.floor(width / 24);
    for (let i = 0; i < count; i++) {
      const id = card * 100 + i;
      if (noise(id, 1) > 0.35 + 0.5 * power) continue;
      const period = (9 - 5 * power) * (0.6 + 0.9 * noise(id, 2)), phase = part(time / period + noise(id, 3));
      const x = left + (i + 0.2 + 0.6 * noise(id, 4)) / count * width, size = 1.8 + 1.7 * noise(id, 5), fall = (phase - 1) * period + FALL;
      if (fall < 0) drop(x, box.bottom, size * (0.35 + 0.65 * phase), 1);
      else drop(x, box.bottom + 0.5 * GRAVITY * fall * fall, size * 0.85, 1 - fall / FALL);
    }
    for (let i = 0; sky.rain && i < Math.floor(width / 360 * (5 + 17 * sky.rain)); i++) {
      const id = 5000 + card * 100 + i, period = 0.45 + 0.7 * noise(id, 1), turn = time / period + noise(id, 2), age = part(turn) * period;
      if (age > 0.3) continue;
      const hit = id * 31 + Math.floor(turn), x = left + noise(hit, 3) * width;
      for (let k = 0; k < 4; k++) {
        const up = (38 + 52 * noise(hit, 20 + k)) * age - 0.5 * GRAVITY * age * age, r = 0.5 + 0.5 * noise(hit, 30 + k);
        if (up >= 0) dot(x + (noise(hit, 10 + k) - 0.5) * 95 * age, box.top - up, r, r, `rgba(235,243,250,${(0.75 * (1 - age / 0.3)).toFixed(3)})`);
      }
    }
  });
}

let canvas = null, rim = null, paint = null, simple = false;
let now = null, back = null, inside = false, paused = false, frame = 0, last = 0, timer = 0, still = false, late = 0, drawn = false;
const page = () => document.getElementById('weather');
const layer = (name) => { const c = document.createElement('canvas'); c.className = name; c.setAttribute('aria-hidden', 'true'); return c; };
const hour = () => new Date().getHours();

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
/** Chi chay khi that su nhin thay: dung tab, cua so dang mo, khong bi hop thoai che, tranh chua cuon khuat. */
function seen() {
  if (isEmpty(now) || paused || document.hidden || document.querySelector('dialog[open]')) return false;
  const tab = page();
  if (!tab.clientHeight || getComputedStyle(tab).visibility === 'hidden') return false;
  return canvas.clientHeight > 0 && canvas.getBoundingClientRect().bottom > 0;
}
function rims(time) {
  const [w, h, scale] = fit(rim, 2e6), g = rim.getContext('2d'), tab = page().getBoundingClientRect();
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, w, h);
  g.save();
  g.beginPath();
  g.rect(tab.left, Math.max(0, tab.top), tab.width, Math.min(h, tab.bottom) - Math.max(0, tab.top));
  g.clip();
  drawRim(g, now, [...page().querySelectorAll('.card')].map((c) => c.getBoundingClientRect()).filter((b) => b.width > 60 && b.bottom > 0 && b.top < h), time);
  g.restore();
}
function tick(at) {
  frame = 0;
  const tab = page(), shown = tab.clientHeight > 0 && getComputedStyle(tab).visibility !== 'hidden';
  canvas.style.visibility = shown && !isEmpty(now) ? 'visible' : 'hidden';
  const wetRim = !inside && !simple && now && (now.rain > 0 || now.wet);
  rim.style.visibility = shown && wetRim ? 'visible' : 'hidden';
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
      done = drawn = paint(now, back, w, h, time, { full: !inside, light: inside ? canvas.parentElement.dataset.light : 'day', ready: () => { last = 0; wake(); } });
    } else {
      const [w, h, scale] = fit(canvas, 4e6), g = canvas.getContext('2d');
      g.setTransform(scale, 0, 0, scale, 0, 0);
      draw(g, now.effect, now.heavy, w, h, time, now.warm);
    }
    if (wetRim) rims(time);
    if (still && done) return;
  }
  // Nang, suong, may doi cham nen ve thua hon
  if (['sun', 'fog', 'clouds'].includes(now.effect) && !now.gale && !now.wet) { clearTimeout(timer); timer = setTimeout(wake, 50); } else wake();
}
function wake() {
  if (canvas && !frame) frame = requestAnimationFrame(tick);
}

/** Dat hieu ung [sky] (tu skyOf, null la khong co gi). Kieu nen dac ve trong o tranh, kieu nen anh ve kin man hinh sau cac the; [behind] la canh phia sau, xem kinh-mua.js. */
export function showSky(sky, framed, behind) {
  if (!canvas) {
    rim = layer('rim');
    document.body.append(rim);
    newCanvas(true);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const judge = () => { still = calm.matches || (navigator.hardwareConcurrency ?? 8) <= 2 || (navigator.deviceMemory ?? 8) <= 2; last = 0; wake(); };
    calm.addEventListener('change', judge);
    judge();
    new MutationObserver(wake).observe(page(), { attributes: true, attributeFilter: ['class', 'hidden'] });
    document.addEventListener('visibilitychange', wake);
    document.addEventListener('close', wake, true); // hop thoai vua dong
    document.addEventListener('scroll', () => { if (still) last = 0; wake(); }, true);
    addEventListener('resize', () => { last = 0; wake(); });
  }
  const home = framed ? page().querySelector('.art') : document.body;
  if (canvas.parentElement !== home) home.append(canvas);
  now = sky;
  inside = framed;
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
  const fewer = { ...sky, rain: sky.rain * 0.6 }, time = moment(sky, seed), scale = Math.min(2, Math.max(1, devicePixelRatio || 1));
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
  draw(g, sky.effect, sky.heavy, w, h, time, sky.warm);
  return out;
}
