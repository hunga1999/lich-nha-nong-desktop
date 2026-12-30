// Doi va chon mau
export const SWATCHES = [
  ['#ffffff', 'Trắng'], ['#ffe082', 'Vàng'], ['#ffb74d', 'Cam'], ['#ff8a80', 'Đỏ nhạt'], ['#ffb3c7', 'Hồng nhạt'],
  ['#f48fb1', 'Hồng'], ['#b39ddb', 'Tím'], ['#9fa8da', 'Xanh tím'], ['#81d4fa', 'Xanh da trời'], ['#80deea', 'Xanh ngọc'],
  ['#a5d6a7', 'Xanh lá'], ['#e6ee9c', 'Vàng chanh'],
];

/** Mau dang "#rrggbb" hoac "#rrggbbaa" sang [a, r, g, b]. */
export function toArgb(color) {
  const n = (i) => parseInt(color.slice(i, i + 2), 16);
  return [color.length === 9 ? n(7) : 255, n(1), n(3), n(5)];
}
const two = (v) => Math.round(v).toString(16).padStart(2, '0');
export const fromArgb = ([a, r, g, b]) => `#${two(r)}${two(g)}${two(b)}${a < 255 ? two(a) : ''}`;

export function luminance(color) {
  const [, r, g, b] = toArgb(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Chu toi tren nen sang, chu trang tren nen toi hoac trong. */
export const onFill = (fill) => (toArgb(fill)[0] >= 140 && luminance(fill) >= 0.35 ? '#1f2440' : '#ffffff');

export function toHsv([, r, g, b]) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, max ? d / max : 0, max / 255];
}
export function fromHsv([h, s, v]) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [f(5), f(3), f(1)];
}
