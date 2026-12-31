// Cac ca kiem tra lay tu ban Android de hai ban tinh giong nhau
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as L from '../src/js/lich.js';
import { TRANH, HINH, MAU, TUC_NGU } from '../src/js/du-lieu.js';

test('tiết khí', () => {
  assert.equal(L.solarTermLine(L.day(2026, 12, 29)), 'Tiết Đông chí · Tiểu hàn từ 5/1');
  assert.equal(L.solarTerm(L.day(2027, 2, 4)), 'Lập xuân');
  assert.equal(L.solarTerm(L.day(2027, 3, 21)), 'Xuân phân');
});

test('âm lịch và giờ hoàng đạo', () => {
  assert.equal(L.lunarText(L.day(2026, 12, 29)), 'Âm lịch 21/11 Bính Ngọ');
  assert.equal(L.dayName(L.day(2026, 12, 29)), 'Đinh Sửu');
  assert.deepEqual(L.luckyHours(L.day(2026, 12, 28)).map((h) => h.split(' ')[0]), ['Tý', 'Sửu', 'Mão', 'Ngọ', 'Thân', 'Dậu']);
});

test('ngày lễ', () => {
  const names = (y, m, d) => L.holidays(L.day(y, m, d)).map((h) => h.name).join(', ');
  assert.equal(names(2027, 9, 2), 'Quốc khánh');
  assert.equal(names(2027, 2, 6), 'Mùng 1 Tết');
  assert.equal(names(2027, 2, 5), 'Giao thừa');
  assert.equal(names(2027, 9, 15), 'Tết Trung thu');
  assert.equal(names(2027, 3, 1), '');
});

test('hình nền ngày lễ', () => {
  const wall = (y, m, d) => L.holidayWallpaper(L.day(y, m, d));
  assert.equal(wall(2027, 2, 5), 'tet');
  assert.equal(wall(2027, 9, 15), 'midautumn');
  assert.equal(wall(2027, 10, 20), 'women');
  assert.equal(wall(2029, 2, 13), 'tet');
  assert.equal(wall(2026, 12, 29), null);
});

test('ngày cần nhớ', () => {
  const birthday = { name: 's', day: 29, month: 2, solar: true };
  assert.ok(L.matches(L.day(2028, 2, 29), birthday));
  assert.ok(L.matches(L.day(2027, 2, 28), birthday));
  assert.equal(L.key(L.nextDate({ day: 1, month: 1 }, L.day(2026, 12, 28))), '2027-02-06');
  const once = { day: 15, month: 3, solar: true, once: '2027-03-15' };
  assert.ok(!L.matches(L.day(2028, 3, 15), once));
  assert.equal(L.nextDate(once, L.day(2027, 3, 16)), null);
});

test('tờ lịch bloc 30/12/2026 giống ảnh chụp trên điện thoại', () => {
  const date = L.day(2026, 12, 30), a = L.almanac(date);
  assert.deepEqual([L.yearName(L.lunar(date).year), a.month, a.day, a.hour], ['Bính Ngọ', 'Canh Tý', 'Mậu Dần', 'Nhâm Tý']);
  assert.deepEqual([a.lucky, a.officer, a.good, a.bad], [false, 'Mãn', 'cầu tài, cúng lễ', 'chôn cất, kiện tụng']);
  assert.deepEqual([a.joy, a.wealth, a.friends, a.clash], ['Đông Nam', 'Bắc', 'Ngọ, Tuất, Hợi', 'Thân']);
  assert.equal(L.proverb(date), 'Chớ để nước đến chân mới nhảy');
  assert.equal(L.moon(L.lunar(date).day), 'Trăng hạ huyền');
  assert.equal(L.lunarMonthDays(date), 30);
  assert.deepEqual(L.luckyHours(date), ['Tý 23-1h', 'Sửu 1-3h', 'Thìn 7-9h', 'Tỵ 9-11h', 'Mùi 13-15h', 'Tuất 19-21h']);
});

test('can chi, hoàng đạo, trực', () => {
  const a = L.almanac(L.day(2000, 1, 1));
  assert.deepEqual([a.day, a.clash, a.joy, a.wealth, a.friends], ['Mậu Ngọ', 'Tý', 'Đông Nam', 'Bắc', 'Tuất, Dần, Mùi']);
  assert.equal(L.almanac(L.day(2026, 2, 17)).month, 'Canh Dần');
  for (let i = 0; i < 29; i++) {
    const b = L.almanac(L.addDays(L.day(2026, 2, 17), i));
    assert.equal(b.lucky, ['Tý', 'Sửu', 'Thìn', 'Tỵ', 'Mùi', 'Tuất'].includes(b.day.split(' ')[1]));
  }
  let date = L.day(2026, 2, 5);
  while (!L.dayName(date).endsWith('Dần')) date = L.addDays(date, 1);
  assert.equal(L.almanac(date).officer, 'Kiến');
  assert.equal(L.almanac(L.addDays(date, 1)).officer, 'Trừ');
});

test('tháng âm đủ thiếu', () => {
  let date = L.day(2026, 2, 17);
  for (let i = 0; i < 12; i++) {
    const expected = L.lunarMonthDays(date);
    let count = 0;
    do { date = L.addDays(date, 1); count++; } while (L.lunar(date).day !== 1);
    assert.equal(count, expected);
  }
});

test('ngày nghỉ mới', () => {
  const off = (y, m, d) => L.holidays(L.day(y, m, d)).some((h) => h.dayOff);
  assert.deepEqual([off(2026, 11, 24), off(2025, 11, 24), off(2027, 7, 27), off(2026, 7, 27)], [true, false, true, false]);
});

test('nhắc nhở', () => {
  const events = [{ name: 'Giỗ ông', day: 1, month: 1 }];
  const lines = (d, before) => L.reminders(events, L.day(2027, 2, d), before).join('\n');
  assert.match(lines(5, 1), /Ngày mai là mùng 1[^]*Ngày mai: Giỗ ông/);
  assert.match(lines(3, 3), /Còn 3 ngày nữa: Giỗ ông/);
  assert.doesNotMatch(lines(5, 3), /Giỗ ông/);
  assert.match(lines(6, 3), /Hôm nay: Giỗ ông/);
  const once = { name: 'x', day: 15, month: 3, solar: true };
  assert.equal(L.daysUntil({ ...once, once: '2029-03-15' }, L.day(2027, 3, 15)), 731);
  assert.equal(L.onceDate(once, L.day(2029, 3, 15), L.day(2027, 1, 10)), '2029-03-15');
  assert.equal(L.onceDate(once, L.day(2026, 3, 15), L.day(2027, 1, 10)), '2027-03-15');
  assert.equal(L.eventTitle({ name: 'Ngày cần nhớ', day: 21, month: 11 }), 'Ngày cần nhớ (21/11 âm lịch)');
});

test('giờ hoàng đạo đang diễn ra hoặc kế tiếp', () => {
  const hours = ['Tý 23-1h', 'Sửu 1-3h', 'Mão 5-7h', 'Dậu 17-19h'];
  assert.deepEqual([0, 18, 4, 20].map((h) => L.currentHour(hours, h)), [0, 3, 2, 0]);
});

test('câu thơ xuống dòng', () => {
  assert.equal(L.verse('Ai ơi giữ chí cho bền, dù ai xoay hướng đổi nền mặc ai'), 'Ai ơi giữ chí cho bền,\ndù ai xoay hướng đổi nền mặc ai');
  assert.equal(L.verse('Tấc đất, tấc vàng'), 'Tấc đất, tấc vàng');
});

test('kho tranh đủ tệp, đủ tên, đủ màu', () => {
  assert.equal(new Set(TRANH.map((t) => t[1])).size, TRANH.length);
  for (const [file, , colors] of TRANH) {
    assert.ok(existsSync(new URL(`../src/img/lich/${file}.webp`, import.meta.url)), file);
    assert.equal(colors.length, 6);
  }
  for (const [key] of HINH) {
    assert.ok(existsSync(new URL(`../src/img/wall_${key}.webp`, import.meta.url)), key);
    assert.equal(MAU[key].length, 5);
  }
  assert.ok(TUC_NGU.length >= 300);
});

/** Cung bo ngay voi LunarCalendarTest cua ban Android. */
test('Tết, tháng nhuận và ngày âm liên tục 1900-2100', () => {
  const check = (text, day, month, year, leap = false) =>
    assert.deepEqual(L.lunar(L.day(...text.split('-').map(Number))), { day, month, year, leap }, text);
  for (const text of ['2028-01-26', '2029-02-13', '2030-02-02', '2031-01-23', '2032-02-11', '2033-01-31',
    '2034-02-19', '2035-02-08', '2036-01-28', '2037-02-15']) check(text, 1, 1, +text.slice(0, 4));
  check('2028-06-23', 1, 5, 2028, true);
  check('2031-04-21', 1, 3, 2031, true);
  check('2033-12-22', 1, 11, 2033, true);
  check('2036-07-23', 1, 6, 2036, true);
  // Truoc day hai ngay nay ra ngay 0
  check('2054-05-07', 30, 3, 2054);
  check('2062-04-09', 30, 2, 2062);

  // Ngay am chi co the tang mot, hoac ve mung 1 sau ngay 29 hay 30
  let date = L.day(1900, 2, 1), last = L.lunar(date).day;
  while (date.getFullYear() <= 2100) {
    date = L.addDays(date, 1);
    const { day } = L.lunar(date);
    assert.equal(day, day === 1 && last >= 29 ? 1 : last + 1, L.key(date));
    last = day;
  }
});
