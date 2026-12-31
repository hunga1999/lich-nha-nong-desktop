// Ba kieu nen dac: Giay do, Toan canh, Son mai. Mau chu co dinh, tranh co cho rieng o dau trang.
// Ban web chep nguyen tep nay cung kieu.css, dung sua ben do.
import { KIEU, NEO, CANH, TOI } from './bo-mau.js';
import { toArgb, fromArgb, luminance } from './mau.js';

export const skinOf = (style) => KIEU[style] ?? null;

/** De nen "Thoi tiet" thi chon canh hop voi troi va gio luc nay (SkyArt.pick). */
export function skyPicture(code, isDay, date = new Date()) {
  if (!isDay) return 'night';
  if (code >= 51) return 'forest';
  if (code === 45 || code === 48) return 'trangan';
  const hour = date.getHours();
  if (hour < 7) return 'sunrise';
  if (hour >= 16) return 'buffalo';
  if (code === 3) return 'halong';
  const day = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(date.getFullYear(), 0, 1)) / 86400000) + 1;
  return CANH[day % CANH.length];
}

/** Vi tri doc cua vat chinh trong tranh, tu 0 den 1. */
export const anchorOf = (key) => (key.startsWith('lich:') ? 0.62 : NEO[key] ?? (key.endsWith('3d') ? 0.74 : 0.8));

/** background-position doc (%) de vat chinh nam giua o tranh ma khong ho mep; [ratio] la cao chia rong cua tranh. */
export function cropAt(ratio, anchor, width, height) {
  const tall = (ratio * width) / height;
  return tall <= 1 ? 50 : Math.min(1, Math.max(0, (tall * anchor - 0.5) / (tall - 1))) * 100;
}

/** Anh sang phu len tranh. Hinh ngay le, anh rieng va canh dem giu nguyen mau. */
export function lightOf(key, holiday, code, isDay, hour = new Date().getHours()) {
  if (key === 'photo' || holiday || TOI.includes(key)) return 'day';
  return !isDay ? 'night' : code > 2 ? 'grey' : hour < 7 || hour >= 16 ? 'warm' : 'day';
}

/** Mau sang dat len giay thi lam dam lai cho doc duoc, giu nguyen sac. */
export function readable(skin, color) {
  if (!skin?.light || luminance(color) < 0.2) return color;
  const rgb = toArgb(color).slice(1).map((v) => v / 255), max = Math.max(...rgb), min = Math.min(...rgb), d = max - min;
  let l = (max + min) / 2;
  const [r, g, b] = rgb, s = Math.max(0.6, d ? d / (1 - Math.abs(2 * l - 1)) : 0);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  let out;
  do {
    l -= 0.04;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => { const k = (n + h * 2) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
    out = fromArgb([255, f(0), f(8), f(4)]);
  } while (l > 0.1 && luminance(out) > 0.13);
  return out;
}

const NAMES = { bg: 'background', surface: 'surface', selected: 'selected', line: 'line', muted: 'dim', soft: 'dim', accent: 'accent', 'on-accent': 'onAccent',
  bar: 'bar', tip: 'tip', 'on-tip': 'onTip', gold: 'gold', rain: 'rain', warm: 'warm' };
/** Dat bien mau va dau hieu kieu len trang; [skin] null la ba kieu tren nen anh. */
export function paintSkin(skin) {
  const root = document.documentElement.style, body = document.body;
  for (const [name, from] of Object.entries(NAMES)) skin ? root.setProperty(`--${name}`, skin[from]) : root.removeProperty(`--${name}`);
  if (skin) root.setProperty('--radius', `${skin.radius / 16}rem`); else root.removeProperty('--radius');
  body.classList.toggle('skin', !!skin);
  body.classList.toggle('light', !!skin?.light);
  body.classList.toggle('serif', !!skin?.serif);
  for (const art of ['edge', 'sheet', 'frame']) body.classList.toggle(art, skin?.art === art);
}

let anchor = 0.5;
const fit = (box) => {
  const image = box.firstElementChild;
  if (image?.naturalWidth && box.clientHeight) image.style.objectPosition = `50% ${cropAt(image.naturalHeight / image.naturalWidth, anchor, box.clientWidth, box.clientHeight)}%`;
};
const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => entries.forEach((e) => fit(e.target)));
/** Dat tranh vao cac o .art cua trang; [art] la { url, anchor, light, sunny }. */
export function showArt(art) {
  document.querySelectorAll('.art').forEach((box) => {
    if (!box.firstElementChild) {
      const image = new Image();
      image.alt = '';
      image.draggable = false;
      image.onload = () => fit(box);
      box.append(image);
      watch?.observe(box);
    }
    if (!art) return;
    anchor = art.anchor;
    box.dataset.light = art.light;
    box.classList.toggle('sunny', art.sunny);
    const image = box.firstElementChild;
    if (image.getAttribute('src') !== art.url) image.src = art.url; else fit(box);
  });
}

/** Man hinh thu nho cua mot kieu, ve trong bang chon o Cai dat. */
export function preview(style) {
  const skin = skinOf(style), id = `canh-${style}`;
  const bar = (x, y, w, h, fill, r = 3, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
  const scene = (top, bottom, left = 0, right = 62) => {
    const ground = bottom - (bottom - top) * 0.28;
    return `<svg x="${left}" y="${top}" width="${right - left}" height="${bottom - top}" viewBox="${left} ${top} ${right - left} ${bottom - top}">${bar(left, top, right - left, bottom - top, `url(#${id})`, 0)}
<circle cx="45" cy="${ground - 12}" r="4" fill="#ffe9a8"/><path fill="#4f8a6b" d="M-4 ${ground}L14 ${ground - 15}L26 ${ground - 4}L38 ${ground - 11}L66 ${ground}z"/>${bar(left, ground, right - left, bottom - ground, '#3c7f8c', 0)}</svg>`;
  };
  let inside;
  if (!skin) {
    const fill = { normal: '#101a2ba6', clear: '#ffffff33', frost: '#ffffff80' }[style], edge = style === 'clear' ? 'stroke="#ffffffb3" stroke-width="0.8"' : '';
    inside = scene(0, 92) + bar(0, 0, 62, 92, '#00000040', 0) + bar(7, 9, 22, 10, '#fff') + bar(6, 38, 50, 16, fill, 5, edge) + bar(6, 58, 50, 16, fill, 5, edge) + bar(6, 79, 50, 9, fill, 4.5);
  } else {
    inside = bar(0, 0, 62, 92, skin.background, 0) + {
      edge: () => scene(0, 32) + bar(7, 36, 20, 9, skin.accent),
      sheet: () => scene(0, 48) + bar(7, 9, 22, 10, skin.ink) + bar(0, 40, 62, 60, skin.background, 8),
      frame: () => bar(6, 7, 50, 27, skin.accent, 1) + scene(8, 33, 7, 55) + bar(7, 38, 20, 8, skin.gold),
    }[skin.art]() + bar(7, 50, 48, 9, skin.tip, skin.radius / 5) + bar(7, 64, 48, 3, skin.line, 1.5) + bar(7, 71, 48, 3, skin.line, 1.5) + bar(0, 80, 62, 12, skin.bar, 0) + bar(8, 83, 12, 5, skin.accent, 2.5);
  }
  return `<svg viewBox="0 0 62 92" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#5b9bc8"/><stop offset="1" stop-color="#f6d9a0"/></linearGradient></defs>${inside}</svg>`;
}
