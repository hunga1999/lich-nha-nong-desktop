// Doi tranh canh ngay thanh canh dem va nguoc lai, xoa mat troi, mat trang ve san; theo Relight.kt cua ban Android.
// Ban web chep nguyen tep nay, dung sua ben do.
import { DEN, TRANH_DEM } from './den-tranh.js';

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const smooth = (from, to, x) => { const t = clamp((x - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const SW = 120;

/** [data] la mang RGBA cua anh, sua ngay tai cho. */
export function relighter(data, width, height) {
  const sh = Math.max(2, Math.floor(height * SW / width)), light = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];

  /** Xoa dia sang tam ([cx], [cy]) ban kinh [r] bang mau troi quanh no; cay, nui che ngang thi giu nguyen. */
  function erase(cx, cy, r) {
    const reach = r * 1.75, ring = Array.from({ length: 32 }, (_, k) => {
      const x = clamp(Math.trunc(cx + reach * Math.cos(k * Math.PI / 16)), 0, width - 1), y = clamp(Math.trunc(cy + reach * Math.sin(k * Math.PI / 16)), 0, height - 1), i = (y * width + x) * 4;
      return [x, y, data[i], data[i + 1], data[i + 2], light(data, i)];
    });
    const bright = ring.map((p) => p[5]).sort((a, b) => a - b)[24], sky = ring.filter((p) => p[5] > bright * 0.86);
    for (let y = Math.max(0, Math.trunc(cy - reach)); y <= Math.min(height - 1, Math.trunc(cy + reach)); y++) for (let x = Math.max(0, Math.trunc(cx - reach)); x <= Math.min(width - 1, Math.trunc(cx + reach)); x++) {
      const far = Math.hypot(x - cx, y - cy) / reach;
      if (far >= 1) continue;
      let red = 0, green = 0, blue = 0, sum = 0;
      for (const [px, py, pr, pg, pb] of sky) {
        const weight = 1 / ((x - px) ** 2 + (y - py) ** 2 + reach * reach * 0.02);
        red += weight * pr; green += weight * pg; blue += weight * pb; sum += weight;
      }
      const i = (y * width + x) * 4, around = (0.3 * red + 0.59 * green + 0.11 * blue) / sum;
      const part = smooth(0.78, 0.92, light(data, i) / Math.max(around, 1)) * (1 - smooth(0.86, 1, far));
      data[i] = mix(data[i], red / sum, part); data[i + 1] = mix(data[i + 1], green / sum, part); data[i + 2] = mix(data[i + 2], blue / sum, part);
    }
  }

  function shrink() {
    const sums = new Float32Array(SW * sh * 3), count = new Float32Array(SW * sh);
    for (let y = 0; y < height; y++) {
      const row = Math.floor(y * sh / height) * SW;
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4, n = row + Math.floor(x * SW / width);
        sums[n * 3] += data[i]; sums[n * 3 + 1] += data[i + 1]; sums[n * 3 + 2] += data[i + 2]; count[n]++;
      }
    }
    return sums.map((v, i) => Math.trunc(v / Math.max(1, count[Math.floor(i / 3)])));
  }
  /** Chay [run] tren tung hang roi tung cot. */
  const both = (from, run) => [[1, 0], [0, 1]].reduce((map, [dx, dy]) => map.map((_, i) => {
    const x = i % SW, y = Math.floor(i / SW);
    return run((k) => map[clamp(y + k * dy, 0, sh - 1) * SW + clamp(x + k * dx, 0, SW - 1)]);
  }), from);
  const spread = (from, r, most) => both(from, (at) => { let best = at(0); for (let k = -r; k <= r; k++) best = most ? Math.max(best, at(k)) : Math.min(best, at(k)); return best; });
  const blurOnce = (from, r) => both(from, (at) => { let sum = 0; for (let k = -r; k <= r; k++) sum += at(k); return sum / (2 * r + 1); });
  const blur = (from, r) => blurOnce(blurOnce(blurOnce(from, r), r), r);

  /** Vung troi tren ban thu nho, 0..1. [dark] la tranh canh dem. */
  function skyMask(small, dark) {
    const size = SW * sh, found = new Uint8Array(size), stack = [], limit = Math.trunc(sh * 0.72), step = dark ? 16 : 13;
    const good = (n) => { const i = n * 3, l = light(small, i); return small[i + 1] - Math.max(small[i], small[i + 2]) < 14 && (dark ? l < 150 : l > 88); };
    const apart = (a, b) => Math.max(Math.abs(small[a * 3] - small[b * 3]), Math.abs(small[a * 3 + 1] - small[b * 3 + 1]), Math.abs(small[a * 3 + 2] - small[b * 3 + 2]));
    for (let i = 0; i < Math.max(2, Math.floor(sh / 12)) * SW; i++) if (good(i)) { found[i] = 1; stack.push(i); }
    // Loang dan, chi di qua cho mau doi tu tu nen dung lai o mep nui, mep cay
    while (stack.length) {
      const i = stack.pop(), x = i % SW, y = Math.floor(i / SW);
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const n = ny * SW + nx;
        if (nx < 0 || nx >= SW || ny < 0 || ny >= limit || found[n] || !good(n) || apart(n, i) >= step) continue;
        found[n] = 1;
        stack.push(n);
      }
    }
    // Lap lo thung nho nhu canh chim, may sac canh; cang gan dat thi nhat dan
    return spread(spread(Float32Array.from(found), 3, true), 3, false).map((v, i) => v * (1 - smooth(0.58, 0.72, Math.floor(i / SW) / sh)));
  }

  /** Phan dau tranh co phai bau troi khong: trong nha, duoi tan rung thi khong ve mat troi, mat trang len. */
  function hasSky(dark) {
    const mask = skyMask(shrink(), dark), count = Math.trunc(sh * 0.25) * SW;
    return mask.subarray(0, count).filter((v) => v > 0.5).length > count * 0.5;
  }

  /** [night] doi sang dem, khong thi doi tranh dem sang ngay. */
  function turn(night) {
    const small = shrink(), mask = skyMask(small, !night), lights = mask.map((_, i) => light(small, i * 3));
    // Do sang cua troi o quanh moi diem, de biet diem nao la troi, diem nao la la cay chen vao
    const weight = blur(mask, 3), around = blur(mask.map((v, i) => v * lights[i]), 3).map((v, i) => v / (weight[i] + 0.001));
    const wide = blur(spread(mask, 2, true), 1), cloud = night ? null : blur(lights, 1);
    const last = mask.findLastIndex((v) => v > 0.3), horizon = Math.max((last < 0 ? Math.floor(sh / 2) : Math.floor(last / SW)) / sh, 0.2);
    const curve = Float32Array.from({ length: 256 }, (_, i) => 255 * (i / 255) ** (night ? 1.35 : 0.6));
    const [gain, top, low, detail] = night ? [[0.44, 0.51, 0.72], [15, 23, 54], [56, 76, 122], [0.34, 0.38, 0.46]] : [[1.06, 1, 0.88], [72, 138, 206], [206, 228, 240], [0.5, 0.5, 0.5]];
    const keep = night ? 0.55 : 1, left = new Int32Array(width), part = new Float32Array(width);
    for (let x = 0; x < width; x++) { const at = clamp((x + 0.5) * SW / width - 0.5, 0, SW - 1.001); left[x] = at; part[x] = at - left[x]; }
    for (let y = 0; y < height; y++) {
      const at = clamp((y + 0.5) * sh / height - 0.5, 0, sh - 1.001), row = Math.trunc(at) * SW, down = at - Math.trunc(at);
      const read = (map, x) => { const i = row + left[x]; return mix(mix(map[i], map[i + 1], part[x]), mix(map[i + SW], map[i + SW + 1], part[x]), down); };
      const v = clamp(y / height / horizon, 0, 1) ** (night ? 1.3 : 1.1);
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4, lit = light(data, i), cover = read(wide, x);
        let share = 0, shape = 0;
        if (cover > 0.004) {
          const ref = read(around, x);
          share = cover * (night ? smooth(0.55, 0.82, lit / Math.max(ref, 1)) : smooth(0.3, 0.6, lit / Math.max(ref, 8)));
          shape = ((cloud ? read(cloud, x) : lit) - ref) * share;
          shape = night ? clamp(shape, -30, 40) : clamp(shape, -10, 60);
        }
        for (let c = 0; c < 3; c++) {
          const ground = curve[clamp(Math.trunc(mix(lit, data[i + c], keep)), 0, 255)] * gain[c];
          data[i + c] = share ? mix(ground, mix(top[c], low[c], v) + shape * detail[c], share) : ground;
        }
      }
    }
  }
  return { erase, hasSky, turn };
}

const done = new Map();
/**
 * Tranh [url] hop voi buoi nay: { url, sky }, sky la tranh co bau troi de ve mat troi, mat trang that khong.
 * Hinh ngay le thi dung goi ham nay; anh cua nguoi dung ([own]) thi giu nguyen, chi xem co bau troi khong.
 */
export async function suited(url, night, own = false) {
  const id = own ? url : `${url}|${night}`;
  if (done.has(id)) { const kept = done.get(id); done.delete(id); done.set(id, kept); return kept; }
  const image = new Image();
  // Khong dung decode(): trang dang bi cua so khac che thi no treo mai
  await new Promise((ready, fail) => { image.onload = ready; image.onerror = fail; image.src = url; });
  const scale = own ? Math.min(1, 480 / image.naturalWidth) : 1, canvas = document.createElement('canvas');
  const w = canvas.width = Math.round(image.naturalWidth * scale), h = canvas.height = Math.round(image.naturalHeight * scale), g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0, w, h);
  const pixels = g.getImageData(0, 0, w, h), work = relighter(pixels.data, w, h), name = url.split('/').at(-1).replace('.webp', ''), dark = TRANH_DEM.includes(name);
  const result = { url, sky: own ? work.hasSky(false) || work.hasSky(true) : work.hasSky(dark) }, lamp = own ? null : DEN[name];
  if (lamp) work.erase(lamp[0] * w / 1000, lamp[1] * w / 1000, lamp[2] * w / 1000);
  if (!own && night !== dark) work.turn(night);
  if (lamp || (!own && night !== dark)) {
    g.putImageData(pixels, 0, 0);
    const blob = await new Promise((ready) => canvas.toBlob(ready, 'image/jpeg', 0.92));
    if (blob) result.url = URL.createObjectURL(blob);
  }
  // Giu vai buc gan nhat; buc bi bo thi doi mot luc moi thu hoi vi co the con dang hien
  if (done.size > 5) { const [old, { url: blobUrl }] = done.entries().next().value; done.delete(old); if (blobUrl.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(blobUrl), 60000); }
  done.set(id, result);
  return result;
}
