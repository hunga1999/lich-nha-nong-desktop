// Hinh nen va bo mau: cung cach chon voi Wallpaper.kt cua ban Android.
import * as L from './lich.js';
import { TRANH, HINH, MAU, NEN } from './du-lieu.js';
import { luminance, toArgb, fromArgb, toHsv, fromHsv, eventFrom } from './mau.js';
import { skinOf, skyPicture, anchorOf, cropAt, lightOf, paintSkin } from './kieu.js';
import * as kho from './kho.js';
import { sky } from './thoi-tiet.js';
import { suited } from './doi-sang.js';

export const HOLIDAY_KEYS = ['tet', 'hungking', 'national', 'midautumn', 'newyear', 'valentine', 'women', 'children', 'vulan', 'teacher', 'christmas'];
/** Kho cua che do ngau nhien: hinh nen ve san (tru ngay le) va tranh lich bloc. */
export const LIBRARY = [...HINH.map((h) => h[0]).filter((k) => !HOLIDAY_KEYS.includes(k)), ...TRANH.map((_, i) => `lich:${i}`)];

function shuffled(size, seed) {
  const order = Array.from({ length: size }, (_, i) => i);
  let state = (seed ^ 0x9e3779b9) >>> 0;
  const next = () => { // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = size - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Di het kho moi lap lai; anh dau vong moi khong trung anh cuoi vong truoc. */
export function pickRandom(position, size, seed) {
  const round = Math.floor(position / size), order = shuffled(size, seed * 31 + round);
  if (size > 2 && order[0] === shuffled(size, seed * 31 + round - 1).at(-1)) [order[0], order[1]] = [order[1], order[0]];
  return order[position - round * size];
}

const epochDay = (date) => Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);

export const festive = (s = kho.settings(), date = L.today()) => (s.followHolidays ? L.holidayWallpaper(date) : null);
export const chosen = (s = kho.settings()) => festive(s) ?? s.wallpaper;
export const randomKey = (s, date = L.today()) => LIBRARY[pickRandom(epochDay(date) + s.randomStep, LIBRARY.length, s.randomSeed)];
/** Hinh dang hien that su. */
export const effective = (s = kho.settings()) => { const key = chosen(s); return key === 'random' ? randomKey(s) : key; };

const tranh = (key) => (key.startsWith('lich:') ? TRANH[+key.slice(5)] : null);
export function source(key) {
  if (key === 'auto') return null;
  if (key === 'photo') return kho.get('photo');
  // Khoa "<ten>3d" la ban dung 3D cua cung canh do
  return tranh(key) ? `img/lich/${tranh(key)[0]}.webp` : key.endsWith('3d') ? `img/wall3_${key.slice(0, -2)}.webp` : `img/wall_${key}.webp`;
}
const dim = (key) => (key === 'photo' ? 90 : tranh(key)?.[2][5] ?? 55);
const paletteOf = (key) => MAU[key] ?? tranh(key)?.[2] ?? null;

/** Tranh cua to lich ngay [date]: ngay le dung hinh dung chu de, ngay thuong lan luot tung tranh. */
export function dayPicture(date) {
  const occasion = { national: 'wall_national', tet: 'wall_tet_lich', hungking: 'wall_hungking', vulan: 'wall_vulan', midautumn: 'lich/lich_trang_ram',
    newyear: 'wall_newyear', women: 'wall_women', children: 'wall_children', teacher: 'wall_teacher' }[L.holidayWallpaper(date)];
  return `img/${occasion ?? `lich/${TRANH[epochDay(date) % TRANH.length][0]}`}.webp`;
}

// Ba tong mau (tren, giua, duoi) va mau chu rut tu hinh, de widget va hop thoai cung tong voi nen
const measured = new Map();
export async function measure(key, url = source(key)) {
  if (!url) return null;
  const id = url;
  if (measured.has(id)) return measured.get(id);
  const image = new Image();
  // Khong dung decode(): trang dang bi cua so khac che thi no treo mai
  await new Promise((done, fail) => { image.onload = done; image.onerror = fail; image.src = url; });
  const width = 24, height = 48, canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, width, height);
  g.fillStyle = `rgba(0,0,0,${dim(key) / 255})`;
  g.fillRect(0, 0, width, height);
  const shade = g.createLinearGradient(0, 0, 0, height * 0.45);
  [[0, 125], [0.4, 105], [1, 0]].forEach(([at, a]) => shade.addColorStop(at, `rgba(0,0,0,${a / 255})`));
  g.fillStyle = shade;
  g.fillRect(0, 0, width, height * 0.45);
  const average = (from, to) => {
    const { data } = g.getImageData(0, from, width, to - from), sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c];
    return sum.map((v) => v / (data.length / 4));
  };
  const [h, s] = toHsv([255, ...average(0, height / 2)]);
  const ink = s < 0.15 ? '#ffffff' : h < 45 || h > 335 ? '#ffe082' : fromArgb([255, ...fromHsv([(h + 180) % 360, 0.32, 1])]);
  const result = { ratio: image.naturalHeight / image.naturalWidth, bands: [0, 1, 2].map((i) => average(height * i / 3, height * (i + 1) / 3)), ink };
  if (measured.size > 8) measured.clear();
  measured.set(id, result);
  return result;
}

/** Ban ngay hay dem o noi dang xem; chua co thoi tiet thi theo dong ho. */
const dayNow = (weather) => weather?.isDay ?? (new Date().getHours() >= 6 && new Date().getHours() < 18);

/** Moi thu can de ve: mau chu, mau lich, nen app, nen widget. */
export async function look(weather, s = kho.settings()) {
  let key = effective(s);
  if (skinOf(s.style)) return skinLook(weather, s, key);
  let info = null, url = null, open = true;
  if (key !== 'auto') {
    url = source(key);
    // Tranh hop voi buoi nay: canh ngay thanh canh dem va nguoc lai; hinh ngay le giu nguyen
    const fit = HOLIDAY_KEYS.includes(key) ? { url, sky: false } : await suited(url, !dayNow(weather), key === 'photo').catch(() => null);
    url = fit?.url ?? url;
    open = !!fit?.sky;
    info = await measure(key, url).catch(() => null);
    if (!info) { key = 'auto'; open = true; } // anh hong hoac da xoa thi ve nen theo thoi tiet
  }
  const own = paletteOf(key), auto = own?.[0] ?? info?.ink ?? '#ffffff';
  const palette = s.textColor === 'auto' ? own : null;
  const ink = s.textColor === 'auto' ? auto : s.textColor;
  const now = sky(weather), blobs = NEN.app[now];
  const top = [125, 105, 0].map((a) => `rgba(0,0,0,${a / 255})`), d = `rgba(0,0,0,${dim(key) / 255})`;
  const alpha = { normal: 1, clear: 170 / 255, frost: 215 / 255 }[s.style];
  const rgba = (c, a) => `rgba(${c.map(Math.round).join(',')},${a})`;
  const today = s.todayColor || palette?.[2] || (ink === '#ffffff' ? '' : ink);
  // Vat chinh cua hinh ngay le nam o 27% den 54% chieu cao, cua so ngang phai keo hinh len moi thay tron
  return {
    key, ink, auto, today,
    // Troi co cho de ve mat troi, mat trang chay theo gio
    open, disc: open && key !== 'photo',
    // Theo bo mau cua anh dang hien, ke ca khi nguoi dung tu chon mau chu
    event: eventFrom(own?.[4] ?? '#80deea', today || '#3d7bff'),
    weekday: s.weekday || ink,
    weekend: s.weekend || palette?.[1] || (ink === '#ffe9a8' ? '#ffffff' : '#ffe9a8'),
    holiday: palette?.[3] ?? '#ff8a80',
    festival: palette?.[4] ?? '#80deea',
    bands: info?.bands ?? null,
    // Canh cho giot nuoc be cong, phai khop voi app va widget ben duoi
    behind: key !== 'auto' ? { url, y: HOLIDAY_KEYS.includes(key) ? 0.36 : 0.5, dim: d, veil: [[0, top[0]], [0.18, top[1]], [0.45, top[2]]] }
      : s.style === 'normal' ? { colors: NEN.tron[now] }
        : { colors: blobs.slice(0, 3), blobs: [[0.82, 0.82, 220, blobs[7], blobs[8]], [0.06, 0.48, 230, blobs[5], blobs[6]], [0.88, 0.14, 260, blobs[3], blobs[4]]] },
    widgetBehind: { colors: info ? info.bands.map((b) => rgba(b, 1)) : NEN[s.style][now] },
    app: key !== 'auto' ? `linear-gradient(${top[0]}, ${top[1]} 18%, ${top[2]} 45%), linear-gradient(${d}, ${d}), url("${url}") center ${HOLIDAY_KEYS.includes(key) ? '36%' : '50%'} / cover`
      : s.style === 'normal' ? `linear-gradient(${NEN.tron[now].join(',')})`
        : `radial-gradient(circle 260px at 88% 14%, ${blobs[3]}, ${blobs[4]}), radial-gradient(circle 230px at 6% 48%, ${blobs[5]}, ${blobs[6]}), radial-gradient(circle 220px at 82% 82%, ${blobs[7]}, ${blobs[8]}), linear-gradient(${blobs.slice(0, 3).join(',')})`,
    widget: info ? `linear-gradient(${info.bands.map((b) => rgba(b, alpha)).join(',')})`
      : `linear-gradient(135deg, ${NEN[s.style][now].join(',')})`,
  };
}

/** Kieu nen dac: mau lay theo bo mau cua kieu, luon can mot buc tranh. */
async function skinLook(weather, s, key) {
  const skin = skinOf(s.style), { code = 0, isDay = new Date().getHours() >= 6 && new Date().getHours() < 18 } = weather ?? {};
  if (key === 'auto') key = skyPicture(code, isDay);
  let info = await measure(key).catch(() => null);
  if (!info) info = await measure(key = 'halong').catch(() => null); // anh cua nguoi dung hong hoac bi mat
  const own = paletteOf(key), today = s.todayColor || skin.accent, anchor = anchorOf(key), url = source(key);
  const holiday = HOLIDAY_KEYS.includes(key), veil = `${skin.background}a8`;
  return {
    key, skin, today, bands: null, ink: skin.ink, auto: skin.ink, weekday: skin.ink, weekend: skin.weekend, holiday: skin.holiday, festival: skin.festival,
    onToday: s.todayColor ? '' : skin.onAccent,
    // Toan canh lay mau ngay can nho theo anh; Giay do va Son mai co mau rieng
    event: s.style === 'scene' ? eventFrom(own?.[4] ?? '#80deea', today) : skin.event,
    art: { url, anchor, light: lightOf(key, holiday, code, isDay) },
    behind: { url, anchor },
    widgetBehind: s.style === 'scene' && info ? { url, anchor, dim: veil } : { colors: [skin.background, skin.background] },
    app: skin.background,
    widget: s.style === 'scene' && info ? `linear-gradient(${veil}, ${veil}), url("${url}") 50% ${cropAt(info.ratio, anchor, innerWidth, innerHeight)}% / cover` : skin.background,
  };
}

/** Dat cac bien mau len trang. */
export function paint(theme, s = kho.settings()) {
  const root = document.documentElement.style, white = theme.ink === '#ffffff';
  for (const name of ['ink', 'weekday', 'weekend', 'holiday', 'festival', 'event']) root.setProperty(`--${name}`, theme[name]);
  root.setProperty('--today', theme.today || '#2979ff');
  root.setProperty('--on-today', theme.onToday ? theme.onToday : theme.today && luminance(theme.today) >= 0.35 ? '#1f2440' : '#ffffff');
  root.setProperty('--top', white ? '#ffffff' : `color-mix(in srgb, ${theme.ink} 25%, white)`);
  root.setProperty('--bottom', white ? '#9cc4ff' : theme.ink);
  root.setProperty('--on-ink', luminance(theme.ink) > 0.35 ? '#1d2030' : '#ffffff');
  root.setProperty('--panel', theme.bands ? `linear-gradient(${theme.bands.map((b) => `rgba(${b.map(Math.round).join(',')},${{ normal: 1, clear: 0.78, frost: 0.86 }[s.style]})`).join(',')})` : 'linear-gradient(#2a3272, #151a40)');
  document.body.dataset.style = s.style;
  // Hieu ung chu chi danh cho chu nam tren hinh
  document.body.dataset.effect = !theme.skin ? s.effect : theme.skin.art === 'sheet' ? 'shadow' : 'none';
  paintSkin(theme.skin);
}

/** Nen rieng cua mot ngay; ngay can nho duoc uu tien hon ngay le. */
export const dayFill = (s, marked, holiday, event) => (marked && (s.remember || event)) || (holiday ? (holiday.dayOff ? s.major : s.minor) : '');
export { luminance, toArgb, fromArgb };
