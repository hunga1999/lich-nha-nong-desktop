import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWeather } from '../src/js/thoi-tiet.js';
import { due } from '../src/js/thong-bao.js';
import { advice } from '../src/js/loi-nhac.js';
import { accented, joinPlace } from '../src/js/dia-danh.js';
import * as L from '../src/js/lich.js';
import { pickRandom, LIBRARY, source } from '../src/js/hinh-nen.js';
import { existsSync } from 'node:fs';
import { TRANH, HINH, MAU, NHAC } from '../src/js/du-lieu.js';
import { eventFrom, luminance } from '../src/js/mau.js';

// Du bao gia 10 ngay tu 30/12/2026, gio Viet Nam
const START = Date.UTC(2026, 11, 29, 17); // 00:00 ngay 30/12 o Viet Nam
const HOUR = 3600000;
function record(over = {}) {
  const time = Array.from({ length: 240 }, (_, i) => new Date(START + i * HOUR + 7 * HOUR).toISOString().slice(0, 16));
  const fill = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const dates = fill(10, (i) => time[i * 24].slice(0, 10));
  return { name: 'Hà Nội', lat: 21, lon: 105.8, at: START + 7.5 * HOUR, air: { us_aqi: 60, pm2_5: 16 }, data: {
    utc_offset_seconds: 25200,
    current: { temperature_2m: 20.4, apparent_temperature: 21, relative_humidity_2m: 70, wind_speed_10m: 8, weather_code: 3, is_day: 1 },
    hourly: { time, temperature_2m: fill(240, (i) => i % 24), weather_code: fill(240, () => 2), is_day: fill(240, () => 1),
      precipitation_probability: fill(240, () => 0), relative_humidity_2m: fill(240, () => 55), apparent_temperature: fill(240, () => 19), wind_speed_10m: fill(240, () => 5) },
    daily: { time: dates, weather_code: fill(10, () => 3), temperature_2m_max: fill(10, () => 25), temperature_2m_min: fill(10, () => 17),
      precipitation_probability_max: fill(10, () => 0), apparent_temperature_max: fill(10, () => 26), wind_speed_10m_max: fill(10, () => 10),
      uv_index_max: fill(10, () => 5), sunrise: dates.map((d) => `${d}T06:30`), sunset: dates.map((d) => `${d}T17:23`) } }, ...over };
}

test('số đo mới dùng nguyên, quá 3 tiếng dùng dự báo của giờ này', () => {
  const now = parseWeather(record(), START + 8 * HOUR);
  assert.deepEqual([now.temp, now.humidity, now.isForecast, now.hours[0].time, now.hours.length, now.days.length], [20, 70, false, '08:00', 24, 10]);
  assert.deepEqual(now.air, { aqi: 60, pm25: 16 });
  const later = parseWeather(record(), START + 38 * HOUR);
  assert.deepEqual([later.temp, later.humidity, later.isForecast, later.air, later.days[0].date], [14, 55, true, null, '2026-12-31']);
  const old = parseWeather(record(), START + 300 * HOUR);
  assert.equal(old.expired, true);
  assert.equal(parseWeather(null), null);
});

const settings = { rainAlert: true, morningNews: true, lunarReminder: true, notifyMinutes: 390, remindDays: 1 };
const at = (h, m = 0) => new Date(2026, 11, 30, h, m);
const weather = (time, rain = 0) => {
  const day = { date: '2026-12-30', min: 17, max: 25, code: 3, rain: 0, wind: 5, uv: 3, feelsMax: 25, hours: [] };
  const hour = (r) => ({ time: '09:00', rain: r, code: 2 });
  return { place: 'Hà Nội', at: time.getTime() - 60000, code: 2, expired: false, air: null, hours: [hour(0), hour(0), hour(rain)], days: [day] };
};

test('thông báo gửi đúng giờ và không trùng', () => {
  const events = [{ name: 'Giỗ ông', day: 22, month: 11 }];
  assert.equal(due({ settings, events, weather: weather(at(6)), sent: {}, at: at(6) }).list.length, 0);
  const first = due({ settings, events, weather: weather(at(6, 31)), sent: {}, at: at(6, 31) });
  assert.deepEqual(first.list.map((n) => n.title), ['Chào buổi sáng! Hôm nay 17° – 25°', 'Đừng quên nhé']);
  assert.equal(due({ settings, events, weather: weather(at(7)), sent: first.sent, at: at(7) }).list.length, 0);
  // Mo may muon: het gio ban tin nhung van nhac ngay am
  assert.deepEqual(due({ settings, events, weather: weather(at(14)), sent: {}, at: at(14) }).list.map((n) => n.title), ['Đừng quên nhé']);
  // Mat mang van nhac duoc
  assert.equal(due({ settings, events, weather: null, sent: {}, at: at(8) }).list.length, 1);
});

test('báo sắp mưa, cách nhau 4 tiếng', () => {
  const off = { ...settings, morningNews: false, lunarReminder: false };
  const one = due({ settings: off, events: [], weather: weather(at(5), 80), sent: {}, at: at(5) });
  assert.match(one.list[0].body, /09:00 có thể mưa \(80%\) ở Hà Nội/);
  assert.equal(due({ settings: off, events: [], weather: weather(at(8), 80), sent: one.sent, at: at(8) }).list.length, 0);
  assert.equal(due({ settings: off, events: [], weather: weather(at(10), 80), sent: one.sent, at: at(10) }).list.length, 1);
});

test('lời nhắc báo mưa và mai lạnh', () => {
  const day = (date, min, max, hours = []) => ({ date, min, max, code: 0, rain: 0, wind: 5, uv: 3, feelsMax: max, hours });
  const lines = advice({ air: null, days: [day('2027-03-01', 22, 28, [{ time: '08:00', code: 0, rain: 0 }, { time: '15:00', code: 65, rain: 90 }]), day('2027-03-02', 15, 19)] }, L.day(2027, 3, 1), 12);
  assert.equal(lines.length, 2);
  assert.match(lines[0], /Chiều nay mưa/);
  assert.match(lines[1], / Mai /);
});

test('hình nền ngẫu nhiên đi hết kho mới lặp', () => {
  const size = LIBRARY.length;
  for (const seed of [0, 7, 99]) {
    const shown = Array.from({ length: size * 5 }, (_, i) => pickRandom(20000 * size + i, size, seed));
    for (let i = 0; i < 5; i++) assert.equal(new Set(shown.slice(i * size, (i + 1) * size)).size, size);
    assert.ok(shown.every((v, i) => !i || v !== shown[i - 1]));
  }
});

test('tên địa danh có dấu và không lặp', () => {
  assert.equal(accented('Hai Phong'), 'Hải Phòng');
  assert.equal(accented('Yindu'), 'Yindu');
  assert.equal(joinPlace(['Hà Nội', 'Hanoi', null]), 'Hà Nội');
  assert.equal(joinPlace(['Ðà Lạt', 'Lam Dong']), 'Đà Lạt, Lâm Đồng');
});

test('lời nhắc theo buổi: trưa chiều tối phải còn nóng, còn lạnh thật mới nhắc', () => {
  for (const name of ['HEAT', 'COLD', 'GAP', 'DUST', 'WIND', 'WALK', 'PLAIN']) assert.equal(NHAC[name].length, 4, name);
  const today = L.day(2026, 7, 6);
  const say = (min, max, hour, now) => advice({ air: null, wind: 5, ...now, days: [{ date: '2026-07-06', min, max, code: 3, rain: 0, wind: 5, uv: 3, feelsMax: max, hours: [] }] }, today, hour)[0];
  assert.match(say(27, 37, 7, { temp: 28, feels: 30 }), /^🥵/);
  assert.match(say(28, 37, 14, { temp: 36, feels: 39 }), /^🥵/);
  assert.doesNotMatch(say(28, 37, 20, { temp: 28, feels: 29 }), /^🥵/);
  assert.match(say(12, 18, 7, { temp: 12, feels: 11 }), /^❄️/);
  assert.doesNotMatch(say(15, 24, 14, { temp: 24, feels: 24 }), /^❄️/);
  const all = [7, 12, 15, 20].map((hour) => say(27, 37, hour, { temp: 36, feels: 40 }));
  assert.equal(new Set(all).size, 4);
  assert.ok(all.every((line) => !/[{}]|undefined/.test(line)));
});

test('nền ngày cần nhớ đủ sáng cho chữ tối và khác sắc vòng hôm nay', () => {
  for (const palette of [...Object.values(MAU), ...TRANH.map((t) => t[2])]) {
    const color = eventFrom(palette[4], palette[2]);
    assert.ok(luminance(color) > 0.3, `${palette} ${color}`);
    assert.notEqual(color, palette[2]);
  }
  assert.equal(eventFrom('#80deea', '#3d7bff'), eventFrom('#80deea', '#3d7bff').toLowerCase());
});

test('hình nền và tranh nào cũng có tệp và bộ màu', () => {
  for (const key of [...HINH.map((h) => h[0]), ...TRANH.map((_, i) => `lich:${i}`)]) {
    assert.ok(existsSync(new URL(`../src/${source(key)}`, import.meta.url)), key);
    if (!key.startsWith('lich:')) assert.ok(MAU[key], key);
  }
});
