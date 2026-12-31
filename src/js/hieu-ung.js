// Nang, mua, dong, tuyet, sao, suong chay tren tranh cua tab thoi tiet, theo ArtView.kt cua ban Android.
// Vi tri moi hat tinh thang tu thoi gian nen khong phai luu trang thai. Ban web chep nguyen tep nay, dung sua ben do.

/** Hieu ung theo ma troi; troi nhieu may thi khong co gi de ve. */
export function effectOf(code, isDay) {
  if (code >= 95 && code <= 99) return 'storm';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code === 45 || code === 48) return 'fog';
  return code <= 2 ? (isDay ? 'sun' : 'stars') : null;
}
/** Sang som va chieu muon nang nga cam. */
export const isWarm = (hour) => hour < 7 || hour >= 16;
export const isHeavy = (code) => code === 65 || code === 67 || code === 82 || code >= 95;

const part = (value) => value - Math.floor(value);
const noise = (index, salt) => part(Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453);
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

let canvas = null, now = { effect: null, heavy: false }, paused = false, frame = 0, last = 0, timer = 0, still = false;
const page = () => document.getElementById('weather');
/** Chi chay khi that su nhin thay: dung tab, cua so dang mo, khong bi hop thoai che, tranh chua cuon khuat. */
function seen() {
  if (!now.effect || paused || document.hidden || document.querySelector('dialog[open]')) return false;
  const tab = page();
  if (!tab.clientHeight || getComputedStyle(tab).visibility === 'hidden') return false;
  return canvas.clientHeight > 0 && canvas.getBoundingClientRect().bottom > 0;
}
function tick(at) {
  frame = 0;
  const tab = page(), shown = tab.clientHeight > 0 && getComputedStyle(tab).visibility !== 'hidden';
  canvas.style.visibility = shown && now.effect ? 'visible' : 'hidden';
  if (!seen()) return;
  // 30 khung hinh moi giay la du muot ma do ton may
  if (at - last >= 30) {
    last = at;
    const w = canvas.clientWidth, h = canvas.clientHeight, scale = Math.min(devicePixelRatio || 1, 1.5);
    const width = Math.round(w * scale), height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const g = canvas.getContext('2d');
    g.setTransform(scale, 0, 0, scale, 0, 0);
    // May yeu hoac nguoi dung tat chuyen dong thi ve mot khung hinh dung yen, tranh nhip chop
    draw(g, now.effect, now.heavy, w, h, still ? 3 : (at % 3600000) / 1000, isWarm(new Date().getHours()));
    if (still) return;
  }
  // Nang chi sang diu cham nen 10 khung hinh moi giay la du
  if (now.effect === 'sun') { clearTimeout(timer); timer = setTimeout(wake, 90); } else wake();
}
function wake() {
  if (canvas && !frame) frame = requestAnimationFrame(tick);
}

/** Dat hieu ung theo troi; [weather] null la khong co gi. Kieu nen dac ve trong o tranh, kieu nen anh ve kin man hinh sau cac the. */
export function showSky(weather, framed) {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'sky';
    canvas.setAttribute('aria-hidden', 'true');
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const judge = () => { still = calm.matches || (navigator.hardwareConcurrency ?? 8) <= 2 || (navigator.deviceMemory ?? 8) <= 2; wake(); };
    calm.addEventListener('change', judge);
    judge();
    new MutationObserver(wake).observe(page(), { attributes: true, attributeFilter: ['class', 'hidden'] });
    document.addEventListener('visibilitychange', wake);
    document.addEventListener('close', wake, true); // hop thoai vua dong
    document.addEventListener('scroll', wake, true);
    addEventListener('resize', () => { last = 0; wake(); });
  }
  const home = framed ? page().querySelector('.art') : document.body;
  if (canvas.parentElement !== home) home.append(canvas);
  now = weather ? { effect: effectOf(weather.code, weather.isDay), heavy: isHeavy(weather.code) } : { effect: null, heavy: false };
  last = 0;
  wake();
}
/** Cua so dang an thi dung han. */
export function pauseSky(value) {
  paused = value;
  wake();
}
