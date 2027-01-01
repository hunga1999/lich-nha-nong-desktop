import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { draw } from '../src/js/hieu-ung.js';
import { Rim } from '../src/js/khung-kinh.js';
import { RimPhysics, Card, Level, HOLD, COLUMN } from '../src/js/vat-ly.js';
import { relighter } from '../src/js/doi-sang.js';
import { DEN, TRANH_DEM } from '../src/js/den-tranh.js';
import { TRANH } from '../src/js/du-lieu.js';
import { eclipses, eclipseNow, covered, skyNotes, monthEvents } from '../src/js/nhat-thuc.js';
import { smoothed, slopes, curvePath } from '../src/js/bieu-do.js';
import { KIND, skyOf, isEmpty, isWarm, isWet, lowSun, moonOf, moonFrom, sunOf, lightning, moment } from '../src/js/troi.js';
import { SHADER } from '../src/js/troi-shader.js';

const at = (hour, minute = 0) => new Date(2026, 5, 1, hour, minute);
const day = { sunrise: '05:40', sunset: '18:20' };
const sky = (code, isDay = true, more = {}, date = at(isDay ? 10 : 22), lunarDay = 0) => skyOf({ code, isDay, wind: 5, days: [day], ...more }, { date, lunarDay });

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
  assert.ok(isEmpty(null) && isEmpty(sky(10)) && !isEmpty(sky(3)) && !isEmpty(sky(10, true, { temp: 5 })));
  assert.deepEqual([6, 7, 15, 16].map(isWarm), [true, false, false, true]);
});

test('cầu vồng: vừa tạnh, có nắng và mặt trời còn thấp', () => {
  const effect = (code, isDay, justRained, hour) => sky(code, isDay, { justRained }, at(hour, 30)).effect;
  assert.equal(effect(1, true, true, 16), 'rainbow');
  assert.equal(effect(1, true, false, 16), 'sun');
  assert.equal(effect(1, true, true, 12), 'sun');
  assert.equal(effect(3, true, true, 16), 'clouds');
  assert.equal(effect(1, false, true, 20), 'stars');
  assert.ok(sky(1, true, { justRained: true }).wet && !sky(61, true, { justRained: true }).wet);
  assert.ok(lowSun('6:5', '05:40', '18:20') && !lowSun('19:00', '05:40', '18:20') && !lowSun('7:00', undefined, ''));
});

test('trăng theo ngày âm, gió bão theo cấp gió', () => {
  assert.ok(moonOf(15, 19).path < 0.2 && moonOf(15, 12) === null);
  assert.ok(moonOf(4, 19) && !moonOf(4, 23) && !moonOf(26, 20) && moonOf(26, 4));
  assert.ok(moonOf(15, 21).lit > 0.98 && moonOf(4, 19).lit < 0.16);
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
  assert.match(SHADER, /if \(GALE\)[^]*if \(PANE\)[^]*if \(SNOW\)[^]*if \(FROST\)/);
  assert.doesNotMatch(SHADER, /\bhalf|\bfloat[234]\b|\.eval\(/);
  // Moi bien uniform (tru mau va kich thuoc may tu dat) deu phai duoc kinh-mua.js gan gia tri
  const painter = readFileSync(new URL('../src/js/kinh-mua.js', import.meta.url), 'utf8');
  for (const [, name] of SHADER.matchAll(/uniform \w+ (\w+);/g)) assert.ok(painter.includes(`'${name}'`), name);
  assert.equal(KIND.length, 9);
});

/** But ve gia, chi ghi lai toa do va mau. */
function pen() {
  const points = [], colors = [], g = { clearRect() {}, beginPath() {}, stroke() {}, fill() {}, save() {}, restore() {}, clip() {}, rect() {}, ellipse() {}, scale: (x, y) => points.push([x, y]), translate: (x, y) => points.push([x, y]),
    moveTo: (x, y) => points.push([x, y]), lineTo: (x, y) => points.push([x, y]), arc: (x, y) => points.push([x, y]), fillRect() { g.flash = true; },
    createRadialGradient: () => ({ addColorStop() {} }), set strokeStyle(c) { colors.push(c); }, set fillStyle(c) { colors.push(c); } };
  return { g, points, colors };
}

test('hạt luôn nằm quanh khung và màu hợp lệ ở mọi thời điểm', () => {
  for (const effect of ['rain', 'storm', 'snow', 'stars', 'fog']) for (const [w, h] of [[340, 216], [420, 860], [1600, 900]]) for (const time of [0, 1.234, 77.7, 3599.9]) {
    const { g, points, colors } = pen();
    draw(g, { effect, rain: 1, snow: 1 }, w, h, time);
    assert.ok(points.length > 0, effect);
    for (const [x, y] of points) assert.ok(x > -30 && x < w + 30 && y >= 0 && y < h + 36, `${effect} ${x} ${y}`);
    for (const c of colors) assert.doesNotMatch(String(c), /NaN|e-/);
  }
});

test('nắng: quầng theo chỗ mặt trời, sớm chiều ngả cam, không quá gắt', () => {
  const stops = (time, hour, cloud = 0) => { const out = [], p = pen(); p.g.createRadialGradient = (...a) => { out.push(a); return { addColorStop: (at, c) => out.push(c) }; }; draw(p.g, { effect: 'sun', sun: sunOf(hour * 60, day, cloud, true) }, 420, 860, time); return out; };
  assert.ok(stops(0, 8)[0][0] < 210 && stops(0, 16)[0][0] > 210);
  assert.match(stops(0, 12)[1], /^rgba\(255,248,230,/);
  assert.match(stops(0, 18)[1], /^rgba\(255,1[67]\d,\d\d,/);
  for (let t = 0; t < 30; t += 0.7) { const a = +stops(t, 12, 0.9)[1].match(/([\d.]+)\)$/)[1]; assert.ok(a > 0.25 && a <= 0.551, `${a}`); }
});

test('cầu vồng đơn giản: đỉnh vòng nằm trong khung, cả khung cao lẫn khung dẹt', () => {
  for (const [w, h] of [[420, 860], [500, 150], [1600, 900]]) {
    const p = pen(), made = [];
    p.g.createRadialGradient = (...a) => { made.push(a); return { addColorStop() {} }; };
    draw(p.g, { effect: 'rainbow' }, w, h, 1);
    const [[x, y, , , , radius]] = made;
    assert.ok(x > 0 && x < w && y - radius > 0 && y - radius < h * 0.5, `${w}x${h}`);
  }
});

test('mưa to nhiều hạt hơn, chớp chỉ lóe trong cơn dông', () => {
  const count = (rain) => { const p = pen(); draw(p.g, { effect: 'rain', rain }, 420, 400, 1); return p.points.length; };
  assert.ok(count(0.64) > 1.5 * count(0.2) && count(1) > 1.3 * count(0.64));
  const flash = (effect, time) => { const p = pen(); draw(p.g, { effect, rain: 1 }, 420, 400, time); return !!p.g.flash; };
  assert.deepEqual([flash('storm', 0.05), flash('storm', 0.2), flash('storm', 3), flash('rain', 0.05)], [true, true, false, false]);
});

test('mặt trời và trăng đi từ trái sang phải theo giờ, trăng theo giờ mọc lặn của dự báo', () => {
  const xs = [6, 9, 12, 15, 18].map((h) => sunOf(h * 60, day).x);
  assert.deepEqual(xs, [...xs].sort((a, b) => a - b));
  assert.ok(sunOf(12 * 60, day).low === 0 && sunOf(18 * 60, day).low > 0.9 && sunOf(12 * 60, day).y < 0);
  const full = [{ rise: '17:36', set: '06:36', phase: 0.506 }, { rise: '18:47', set: '07:39', phase: 0.545 }];
  assert.equal(moonFrom(full, 720), null);
  assert.ok(moonFrom(full, 1060).path < 0.02 && moonFrom(full, 300).path > 0.8 && moonFrom(full, 1200).lit > 0.98);
  const waning = [{ rise: '23:54', set: '11:15', phase: 0.73 }, { rise: null, set: '11:49', phase: 0.764 }, { rise: '00:48', set: '12:24', phase: 0.796 }];
  assert.ok(moonFrom(waning, 1380) === null && moonFrom(waning, 1438) && moonFrom(waning, 1440 + 1380) === null);
});

test('nhật thực, nguyệt thực khớp số liệu thiên văn, sai không quá 3 phút', () => {
  const near = (ms, text) => assert.ok(Math.abs(ms - Date.parse(`${text}+07:00`)) <= 180000, `${new Date(ms).toISOString()} ${text}`);
  const find = (from, to, lat, lon) => eclipses(Date.UTC(from, 0, 1), Date.UTC(to, 0, 1), lat, lon), hanoi = find(2027, 2031, 21.03, 105.85);
  assert.deepEqual(hanoi.map((e) => e.solar), [false, true, false, false, true, false]);
  assert.equal(hanoi[2].name, 'Nguyệt thực toàn phần');
  near(hanoi[2].start, '2028-12-31T22:08');
  near(hanoi[2].peak, '2028-12-31T23:52');
  near(hanoi[1].start, '2028-07-22T08:25');
  near(hanoi[1].end, '2028-07-22T08:59');
  const saigon = find(2027, 2028, 10.78, 106.7);
  assert.equal(saigon.length, 1);
  near(saigon[0].start, '2027-08-02T17:57');
  const luxor = find(2027, 2028, 25.69, 32.64).find((e) => e.solar);
  assert.equal(luxor.name, 'Nhật thực toàn phần');
  near(luxor.peak, '2027-08-02T17:05');
  const middle = Date.parse('2028-12-31T23:52+07:00'), full = eclipseNow(middle, 21.03, 105.85, false);
  assert.ok(full.cover === 1 && Math.abs(full.r - 2.7) < 0.1);
  assert.equal(eclipseNow(middle, 21.03, 105.85, true), null);
  assert.ok(Math.abs(covered(1, 0, 1) - 0.391) < 0.001 && covered(2.1, 0, 1) === 0);
});

test('hiện tượng trên trời: có trong tháng, báo trước 7 ngày, 1 ngày và trong ngày', () => {
  assert.deepEqual(monthEvents(2027, 8, null).map((e) => e.date.getDate()), [12]);
  const notes = (d) => skyNotes(new Date(2027, 11, d, 7), null, () => 'Trời quang');
  assert.match(notes(6)[0].title, /Geminids · tuần sau$/);
  assert.equal(notes(8).length, 0);
  assert.match(notes(12)[0].body, /Dự báo: trời quang\.$/);
  assert.match(notes(13)[0].title, /hôm nay$/);
});

/** Nguon ngau nhien co dinh de test on dinh. */
const dice = (seed = 7) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const calm = { rain: 0, snow: 0, damp: 0, frost: 0, wet: false, hail: false, wind: 0, gale: 0 };
function world(more, cards = 1) {
  const w = new RimPhysics(dice());
  w.sky = { ...calm, ...more };
  for (let i = 0; i < cards; i++) { const c = new Card(i * 100 + 1); w.cards.push(c); w.move(c, 20, 60 + i * 112, 320, 100, 24); c.seen = c.topSeen = true; }
  w.run = (seconds, each = () => {}) => { for (let i = 0; i < seconds * 30; i++) { w.advance(1 / 30); each(); } };
  return w;
}
const sum = (list) => list.reduce((a, b) => a + b, 0);

test('vật lý: tuyết đọng có trần, phân biệt được nhẹ vừa dày, góc tròn không giữ tuyết', () => {
  const volumes = [0.25, 0.6, 1].map((snow) => {
    const w = world({ snow });
    w.advance(0.02);
    const first = sum(w.cards[0].snow);
    w.run(30, () => assert.ok(w.cards[0].snow.every((s) => s >= 0 && s <= Level.depth(snow) + 1e-3)));
    assert.ok(first > 0.6 * 320 / COLUMN * Level.depth(snow) * 0.6);
    assert.ok(w.cards[0].snow[0] < 1e-3);
    return first;
  });
  assert.ok(volumes[1] > 1.7 * volumes[0] && volumes[2] > 1.4 * volumes[1], `${volumes}`);
});

test('vật lý: giọt chỉ đứt khi quá nặng, rơi xuống khung dưới thì tóe', () => {
  const w = world({}, 2), [card, lower] = w.cards;
  w.advance(0.02);
  w.pour(card, card.bottomAt(160), HOLD * 0.5);
  w.run(1);
  assert.deepEqual([w.particles.length, card.beads.length], [0, 1]);
  w.pour(card, card.bottomAt(160), HOLD);
  w.advance(0.02);
  assert.ok(w.particles.some((p) => p.kind === 'drop') && card.beads[0].mass < HOLD * 0.5);
  w.run(1);
  assert.ok(!w.particles.some((p) => p.kind === 'drop') && lower.beads.length > 0);
});

test('vật lý: mưa to nhỏ giọt nhiều hơn, mưa đá nảy thấp dần, nồm đọng rồi chảy', () => {
  const [light, middle, heavy] = [0.12, 0.5, 1].map((rain) => { const w = world({ rain }); let drops = 0; w.run(20, () => { drops += w.particles.filter((p) => p.kind === 'drop' && p.age <= 1 / 30).length; }); return drops; });
  assert.ok(middle > 2 * light && heavy > 1.8 * middle, `${light} ${middle} ${heavy}`);
  const w = world({}), peaks = [];
  w.spawn('hail', 180, 26, 0, 400, 2, 5);
  let before = -1;
  for (let i = 0; i < 180; i++) { w.advance(1.001 / 60); const p = w.particles.find((o) => o.kind === 'hail'); if (!p) continue; if (before < 0 && p.vy >= 0) peaks.push(60 - p.y); before = p.vy; }
  assert.ok(peaks.length >= 2 && peaks[0] > 5 && peaks.every((p, i) => !i || p <= peaks[i - 1] + 0.01), `${peaks}`);
  const damp = world({ damp: 1 });
  let ran = false;
  damp.run(40, () => { ran ||= damp.cards[0].runs.some((k) => k.r > 0); assert.ok(damp.cards[0].dews.every((d) => d.x >= 0 && d.x <= 320 && d.y >= 0 && d.y <= 100)); });
  assert.ok(ran);
});

test('nước trên mép thẻ chỉ nằm sát mép, không che chữ', () => {
  const seen = [], g = new Proxy({}, { get: (_, name) => (name === 'ellipse' ? (x, y, rx, ry) => { assert.ok(rx > 0 && ry > 0); seen.push([x, y]); } : () => {}), set: () => true });
  const rim = new Rim(dice()), box = { key: 'a', x: 20, y: 100, w: 380, h: 200, r: 24 }, rain = { ...sky(65), wind: 5 };
  for (let time = 1; time < 20; time += 0.033) rim.draw(g, rain, [box], { top: 0, bottom: 800, width: 420 }, time);
  assert.ok(seen.length > 1000);
  // Giot bam ve trong goc the nen toa do tinh tu goc the, hat bay thi tinh tu goc trang
  for (const p of rim.physics.particles) assert.ok(p.x < 46 || p.x > 374 || p.y < 105 || p.y > 290, `${p.kind} ${p.x} ${p.y}`);
  for (const b of rim.slots.get('a').card.beads) { const [x, y] = rim.slots.get('a').card.place(b.at); assert.ok(x < 25 || x > 355 || y < 25 || y > 175); }
});

/** Troi xanh nhat dan xuong, mat troi o (170, 60), nua duoi la dong lua. */
function field() {
  const w = 240, h = 400, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...((x - 170) ** 2 + (y - 60) ** 2 < 225 ? [255, 250, 225] : y < 220 ? [110 + y / 3, 170 + y / 5, 225] : [90, 130, 40]), 255], (y * w + x) * 4);
  return { data, w, h, light: (x, y) => { const i = (y * w + x) * 4; return 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]; } };
}
test('đổi sáng tranh: xóa mặt trời vẽ sẵn, ngày thành đêm rồi lại ngày', () => {
  const f = field(), work = relighter(f.data, f.w, f.h), ground = f.light(50, 300);
  work.erase(170, 60, 16);
  assert.ok(Math.abs(f.light(170, 60) - f.light(100, 60)) < 12 && f.light(50, 300) === ground);
  assert.ok(work.hasSky(false));
  work.turn(true);
  const at = (20 * f.w + 40) * 4;
  assert.ok(f.light(40, 20) < 50 && f.data[at + 2] > f.data[at] && f.light(40, 300) < ground * 0.7 && work.hasSky(true));
  work.turn(false);
  assert.ok(f.light(40, 20) > 110);
  const forest = new Uint8ClampedArray(240 * 400 * 4).map((_, i) => [40, 90 + (i % 7), 35, 255][i % 4]);
  assert.equal(relighter(forest, 240, 400).hasSky(false), false);
});

test('bảng mặt trời vẽ sẵn trỏ tới tranh có thật', () => {
  const lich = TRANH.map((t) => t[0]);
  for (const name of [...Object.keys(DEN), ...TRANH_DEM]) assert.ok(lich.includes(name) || existsSync(new URL(`../src/img/${name}.webp`, import.meta.url)), name);
  for (const [x, y, r] of Object.values(DEN)) assert.ok(x >= 0 && x <= 1000 && y >= 0 && y <= 1500 && r >= 5 && r <= 200);
});

test('đường nhiệt độ mượt, đi qua mọi giờ', () => {
  const y = smoothed([20, 21, 21, 24, 23, 19]);
  assert.equal(y[1], 20.75);
  const s = slopes(y);
  // Do cong hai ben moi diem bang nhau nen khong thay cho noi
  for (let i = 1; i < y.length - 1; i++) assert.ok(Math.abs((-6 * y[i - 1] + 6 * y[i] - 2 * s[i - 1] - 4 * s[i]) * -1 - (-6 * y[i] + 6 * y[i + 1] - 4 * s[i] - 2 * s[i + 1])) < 1e-9);
  const path = curvePath(y, (i) => i * 10, (i) => 100 - y[i], 1);
  assert.equal(path.match(/C/g).length, 5);
  assert.doesNotMatch(path, /NaN/);
});

test('chữ trên widget không dùng trùng tên lớp với lớp vẽ hiệu ứng', () => {
  const widget = readFileSync(new URL('../src/js/widget.js', import.meta.url), 'utf8');
  for (const name of ['sky', 'rim']) assert.doesNotMatch(widget, new RegExp(`(row\\(|className: |, )'${name}'`), name);
});
