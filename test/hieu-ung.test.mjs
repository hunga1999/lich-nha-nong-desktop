import test from 'node:test';
import assert from 'node:assert/strict';
import { effectOf, isHeavy, draw } from '../src/js/hieu-ung.js';

test('hiệu ứng theo mã trời', () => {
  const cases = [[0, true, null], [2, false, 'stars'], [3, false, null], [45, true, 'fog'], [48, false, 'fog'], [51, true, 'rain'], [67, true, 'rain'],
    [80, true, 'rain'], [71, true, 'snow'], [86, true, 'snow'], [95, true, 'storm'], [99, false, 'storm']];
  for (const [code, isDay, effect] of cases) assert.equal(effectOf(code, isDay), effect, `${code}`);
  assert.ok(isHeavy(65) && isHeavy(95) && !isHeavy(61));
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

test('mưa to nhiều hạt hơn, chớp chỉ lóe trong cơn dông', () => {
  const count = (heavy) => { const p = pen(); draw(p.g, 'rain', heavy, 420, 400, 1); return p.points.length; };
  assert.equal(count(true), 2 * count(false));
  const flash = (effect, time) => { const p = pen(); draw(p.g, effect, true, 420, 400, time); return !!p.g.flash; };
  assert.deepEqual([flash('storm', 0.05), flash('storm', 0.2), flash('storm', 3), flash('rain', 0.05)], [true, true, false, false]);
});
