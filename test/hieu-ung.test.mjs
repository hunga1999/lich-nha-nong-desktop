import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { draw, drawRim } from '../src/js/hieu-ung.js';
import { KIND, skyOf, isEmpty, isWarm, isWet, lowSun, moonOf, lightning, moment } from '../src/js/troi.js';
import { SHADER } from '../src/js/troi-shader.js';

const at = (hour, minute = 0) => new Date(2026, 5, 1, hour, minute);
const day = { sunrise: '05:40', sunset: '18:20' };
const sky = (code, isDay = true, more = {}, date = at(10), lunarDay = 0) => skyOf({ code, isDay, wind: 5, days: [day], ...more }, { date, lunarDay });

test('hiệu ứng theo mã trời', () => {
  const cases = [[0, true, 'sun'], [2, true, 'sun'], [2, false, 'stars'], [3, false, 'clouds'], [45, true, 'fog'], [48, false, 'fog'], [51, true, 'rain'], [67, true, 'rain'],
    [80, true, 'rain'], [71, true, 'snow'], [86, true, 'snow'], [95, true, 'storm'], [99, false, 'storm']];
  for (const [code, isDay, effect] of cases) assert.equal(sky(code, isDay).effect, effect, `${code}`);
  assert.ok(sky(65).heavy && sky(95).heavy && !sky(61).heavy);
  const rain = [51, 53, 61, 63, 65].map((c) => sky(c).rain);
  assert.deepEqual(rain, [...new Set(rain)].sort());
  for (const c of [0, 3, 45, 71, 86]) assert.equal(sky(c).rain, 0);
  for (let c = 0; c < 100; c++) assert.equal(isWet(c), sky(c).rain > 0 || (c > 50 && isWet(c)), `${c}`);
  assert.equal(skyOf(null), null);
  assert.equal(skyOf({ code: 61, isDay: true, expired: true }), null);
  assert.ok(isEmpty(null) && isEmpty(sky(10)) && !isEmpty(sky(3)));
  assert.deepEqual([6, 7, 15, 16].map(isWarm), [true, false, false, true]);
});

test('cầu vồng: vừa tạnh, có nắng và mặt trời còn thấp', () => {
  const effect = (code, isDay, justRained, hour) => sky(code, isDay, { justRained }, at(hour, 30)).effect;
  assert.equal(effect(1, true, true, 16), 'rainbow');
  assert.equal(effect(1, true, false, 16), 'sun');
  assert.equal(effect(1, true, true, 12), 'sun');
  assert.equal(effect(3, true, true, 16), 'clouds');
  assert.equal(effect(1, false, true, 16), 'stars');
  assert.ok(sky(1, true, { justRained: true }).wet && !sky(61, true, { justRained: true }).wet);
  assert.ok(lowSun('6:5', '05:40', '18:20') && !lowSun('19:00', '05:40', '18:20') && !lowSun('7:00', undefined, ''));
});

test('trăng theo ngày âm, gió bão theo cấp gió', () => {
  assert.ok(moonOf(15, 19).path < 0.2 && moonOf(15, 12) === null);
  assert.ok(moonOf(4, 19) && !moonOf(4, 23) && !moonOf(26, 20) && moonOf(26, 4));
  assert.ok(moonOf(15, 21).lit > 0.98 && moonOf(4, 19).lit < 0.15);
  assert.equal(sky(0, false, {}, at(21), 0).moon, null);
  assert.ok(sky(0, false, {}, at(21), 15).moon);
  const gale = (wind, gust) => sky(65, true, { wind, gust }).gale;
  assert.deepEqual([gale(38), gale(110), gale(20, 135)], [0, 1, 1]);
  assert.ok(gale(62) > 0.3 && gale(62) < 0.6);
});

test('sét: thưa, không nhấp nháy liên tục; ảnh đứng yên chọn đúng lúc có tia', () => {
  let bright = 0;
  for (let i = 0; i < 36000; i++) { const f = lightning(i / 10)?.flash ?? 0; assert.ok(f >= 0 && f <= 1); if (f > 0.25) bright++; }
  assert.ok(bright / 36000 > 0.01 && bright / 36000 < 0.08, `${bright}`);
  for (const seed of [0, 777, 29700000]) assert.ok(lightning(moment(sky(95), seed)).bolt >= 0.6);
});

test('shader sinh từ Android: đủ hiệu ứng, không sót cú pháp Android', () => {
  assert.match(SHADER, /if \(GALE\)[^]*if \(PANE\)/);
  assert.doesNotMatch(SHADER, /\bhalf|\bfloat[234]\b|\.eval\(/);
  // Moi bien uniform (tru mau va kich thuoc may tu dat) deu phai duoc kinh-mua.js gan gia tri
  const painter = readFileSync(new URL('../src/js/kinh-mua.js', import.meta.url), 'utf8');
  for (const [, name] of SHADER.matchAll(/uniform \w+ (\w+);/g)) assert.ok(painter.includes(`'${name}'`), name);
  assert.equal(KIND.length, 9);
});

test('nước trên mép thẻ chỉ nằm sát mép, không che chữ', () => {
  const box = { left: 20, right: 400, top: 100, bottom: 300, width: 380 };
  for (let time = 0; time < 12; time += 0.37) {
    const seen = [], g = { beginPath() {}, fill() {}, ellipse: (x, y, rx, ry) => { assert.ok(rx > 0 && ry > 0); seen.push([x, y]); } };
    drawRim(g, sky(65), [box], time);
    for (const [x, y] of seen) assert.ok(x > 10 && x < 410 && (Math.abs(y - 100) < 20 || (y > 295 && y < 325)), `${x} ${y}`);
  }
});

/** But ve gia, chi ghi lai toa do va mau. */
function pen() {
  const points = [], colors = [], g = { clearRect() {}, beginPath() {}, stroke() {}, fill() {}, save() {}, restore() {}, scale: (x, y) => points.push([x, y]), translate: (x, y) => points.push([x, y]),
    moveTo: (x, y) => points.push([x, y]), lineTo: (x, y) => points.push([x, y]), arc: (x, y) => points.push([x, y]), fillRect() { g.flash = true; },
    createRadialGradient: () => ({ addColorStop() {} }), set strokeStyle(c) { colors.push(c); }, set fillStyle(c) { colors.push(c); } };
  return { g, points, colors };
}

test('hạt luôn nằm quanh khung và màu hợp lệ ở mọi thời điểm', () => {
  for (const effect of ['rain', 'storm', 'snow', 'stars', 'fog']) for (const [w, h] of [[340, 216], [420, 860], [1600, 900]]) for (const time of [0, 1.234, 77.7, 3599.9]) {
    const { g, points, colors } = pen();
    draw(g, effect, true, w, h, time);
    assert.ok(points.length > 0, effect);
    for (const [x, y] of points) assert.ok(x > -30 && x < w + 30 && y >= 0 && y < h + 30, `${effect} ${x} ${y}`);
    for (const c of colors) assert.doesNotMatch(String(c), /NaN|e-/);
  }
});

test('nắng: chói dần từ góc phải, chiều ngả cam, không quá gắt', () => {
  const stops = (time, warm) => { const out = [], p = pen(); p.g.createRadialGradient = (...a) => { out.push(a); return { addColorStop: (at, c) => out.push(c) }; }; draw(p.g, 'sun', false, 420, 860, time, warm); return out; };
  const [circle, ...colors] = stops(0, false);
  assert.ok(circle[0] > 210 && circle[1] === 0 && circle[5] < 420);
  assert.match(colors[0], /^rgba\(255,243,196,/);
  assert.match(stops(0, true)[1], /^rgba\(255,194,122,/);
  for (let t = 0; t < 10; t += 0.3) { const a = +stops(t, false)[1].match(/([\d.]+)\)$/)[1]; assert.ok(a > 0.3 && a <= 0.551, `${a}`); }
});

test('cầu vồng đơn giản: đỉnh vòng nằm trong khung, cả khung cao lẫn khung dẹt', () => {
  for (const [w, h] of [[420, 860], [500, 150], [1600, 900]]) {
    const p = pen(), made = [];
    p.g.createRadialGradient = (...a) => { made.push(a); return { addColorStop() {} }; };
    draw(p.g, 'rainbow', false, w, h, 1);
    const [[x, y, , , , radius]] = made;
    assert.ok(x > 0 && x < w && y - radius > 0 && y - radius < h * 0.5, `${w}x${h}`);
  }
});

test('mưa to nhiều hạt hơn, chớp chỉ lóe trong cơn dông', () => {
  const count = (heavy) => { const p = pen(); draw(p.g, 'rain', heavy, 420, 400, 1); return p.points.length; };
  assert.equal(count(true), 2 * count(false));
  const flash = (effect, time) => { const p = pen(); draw(p.g, effect, true, 420, 400, time); return !!p.g.flash; };
  assert.deepEqual([flash('storm', 0.05), flash('storm', 0.2), flash('storm', 3), flash('rain', 0.05)], [true, true, false, false]);
});
