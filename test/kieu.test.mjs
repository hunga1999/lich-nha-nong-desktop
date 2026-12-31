import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { KIEU, NEO, CANH, TOI } from '../src/js/bo-mau.js';
import { skyPicture, anchorOf, cropAt, lightOf, readable, preview, skinOf } from '../src/js/kieu.js';
import { luminance } from '../src/js/mau.js';

const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('ba kiểu nền đặc: chữ đọc được trên mọi nền của nó', () => {
  assert.deepEqual(Object.keys(KIEU), ['paper', 'scene', 'lacquer']);
  for (const [name, k] of Object.entries(KIEU)) {
    for (const on of ['background', 'surface']) {
      for (const text of ['ink', 'dim', 'gold', 'weekend', 'holiday', 'festival', 'rain']) assert.ok(contrast(k[text], k[on]) >= 4.5, `${name} ${text} trên ${on}`);
    }
    assert.ok(contrast(k.onAccent, k.accent) >= 4.5, `${name} nút`);
    assert.ok(contrast(k.onTip, k.tip) >= 4.5, `${name} lời nhắc`);
    assert.ok(contrast(k.ink, k.selected) >= 4.5, `${name} ô chọn`);
    assert.match(preview(name), /^<svg/);
  }
  assert.equal(skinOf('clear'), null);
});

test('màu mức không khí đậm lại trên giấy, giữ nguyên trên nền tối', () => {
  for (const color of ['#8cf29a', '#ffe566', '#ffb866', '#ff8a80', '#e1a6ff']) {
    assert.ok(contrast(readable(KIEU.paper, color), KIEU.paper.surface) >= 4.5, color);
    assert.equal(readable(KIEU.scene, color), color);
    assert.equal(readable(undefined, color), color);
  }
});

test('chọn tranh theo trời và giờ, có đủ tệp', () => {
  const at = (hour) => new Date(2026, 11, 31, hour);
  assert.equal(skyPicture(0, false, at(21)), 'night');
  assert.equal(skyPicture(61, true, at(10)), 'forest');
  assert.equal(skyPicture(45, true, at(10)), 'trangan');
  assert.equal(skyPicture(1, true, at(6)), 'sunrise');
  assert.equal(skyPicture(1, true, at(17)), 'buffalo');
  assert.equal(skyPicture(3, true, at(10)), 'halong');
  assert.equal(skyPicture(1, true, at(10)), CANH[365 % CANH.length]);
  for (const key of [...CANH, ...Object.keys(NEO), ...TOI]) if (key !== 'photo' && !key.endsWith('3d')) assert.ok(existsSync(new URL(`../src/img/wall_${key}.webp`, import.meta.url)), key);
  for (const name of ['sunny', 'night', 'partly_day', 'partly_night', 'cloudy', 'fog', 'rain', 'snow', 'thunder']) {
    assert.match(readFileSync(new URL(`../src/img/ic_${name}_paper.svg`, import.meta.url), 'utf8'), /<path/);
  }
});

test('cắt tranh không hở mép và đổi ánh sáng đúng lúc', () => {
  assert.equal(anchorOf('lich:3'), 0.62);
  assert.equal(anchorOf('sea3d'), 0.74);
  assert.equal(cropAt(2, 0.5, 400, 300), 50);
  assert.equal(cropAt(2, 0.99, 400, 300), 100);
  assert.equal(cropAt(2, 0.01, 400, 300), 0);
  assert.equal(cropAt(0.3, 0.8, 400, 300), 50);
  assert.equal(lightOf('sea', false, 0, false, 21), 'night');
  assert.equal(lightOf('night', false, 0, false, 21), 'day');
  assert.equal(lightOf('tet', true, 61, true, 10), 'day');
  assert.equal(lightOf('sea', false, 61, true, 10), 'grey');
  assert.equal(lightOf('sea', false, 1, true, 17), 'warm');
});
