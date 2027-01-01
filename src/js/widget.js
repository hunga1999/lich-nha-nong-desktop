// Sau loai widget tren man hinh. Bo cuc, co chu va thu tu uu tien lay theo cac lop *Widget.kt cua ban Android.
import * as L from './lich.js';
import * as kho from './kho.js';
import * as H from './hinh-nen.js';
import { advice } from './loi-nhac.js';
import { describe, iconUrl, iconName, airLevel, parseWeather } from './thoi-tiet.js';
import { onFill } from './mau.js';
import { readable } from './kieu.js';
import { $, el, text } from './dom.js';
import { skyStill } from './hieu-ung.js';
import { skyOf } from './troi.js';

await kho.open();
// Nhan cua so dang "w-<loai>-<so>"; mo bang trinh duyet thi lay tu dau thang: widget.html#bloc
const kind = kho.label.split('-')[1] ?? (location.hash.slice(1) || 'lich');
const root = $('root');
document.body.dataset.kind = kind;
const two = (n) => String(n).padStart(2, '0');
const upper = (s) => s.toLocaleUpperCase('vi');
const sentence = (s) => s[0].toUpperCase() + s.slice(1);
const open = (to) => kho.invoke('app_open', { to });
const openDay = (date, add = false) => open({ tab: 'calendar', date: L.key(date), add });
const button = (label, name, run, className = '') => el('button', { type: 'button', textContent: label, ariaLabel: name, title: name, className, onclick: run });

let weather = null, theme = {}, siblings = [], shownDay = L.key(L.today());

// ---------- Xem ngay khac roi tu ve hom nay sau 30 giay ----------
let home;
function browse(reset) {
  clearTimeout(home);
  home = setTimeout(reset, 30000);
}

// ---------- Thoi tiet ----------
const STALE = 2 * 60 * 60 * 1000;
let skyLayer = null;
function renderWeather() {
  const now = new Date(), today = L.today(now), zoom = [0.85, 1, 1.15][kho.settings().widgetText], large = zoom > 1;
  const tier = innerHeight < 150 ? 0 : innerHeight < 175 ? 1 : 2;
  const hasCalendar = siblings.some((k) => k !== 'thoitiet');
  const narrow = Math.min(1, innerWidth / 340);
  const size = (node, sizes, factor = zoom) => { node.style.fontSize = `${sizes[tier] * factor * narrow}px`; return node; };
  const big = Math.min(zoom, 1), w = weather && !weather.expired ? weather : null;
  const clock = size(text('div', `${two(now.getHours())}:${two(now.getMinutes())}`, 'thin'), large ? [32, 38, 38] : [34, 44, 50], large ? 1 : big);
  const left = el('div', { className: 'left' }, clock,
    size(text('div', `${L.WEEKDAYS[today.getDay()]}, ${two(today.getDate())}/${two(today.getMonth() + 1)}`, 'medium'), large ? [14, 17, 17] : [14, 17, 19]),
    !hasCalendar && size(text('div', L.lunarText(today), 'lunar'), large ? [11, 13, 13] : [11, 13, 15]));
  const right = el('div', { className: 'right' });
  if (w) {
    right.append(el('div', { className: 'now' }, el('img', { src: iconUrl(w.code, w.isDay, theme.skin?.light), alt: '' }), size(text('span', `${w.temp}°`, 'thin'), large ? [30, 38, 38] : [30, 38, 44], large ? 1 : big)),
      size(text('div', describe(w.code)), large ? [14, 14, 14] : [14, 14, 17]));
  }
  right.append(size(text('div', w?.place ?? 'Chạm để chọn nơi xem thời tiết', 'place'), large ? [12, 12, 12] : [12, 12, 15]));
  const box = el('div', { className: 'weather' }, el('div', { className: 'top' }, left, right));
  let tips = null;
  if (w) {
    const lines = advice(w, today, now.getHours());
    tips = size(text('div', '', 'tips medium'), [12, 12, 15]);
    tips.append(...lines.slice(0, 2).map((line) => text('div', line)));
    const air = size(el('div', { className: 'air' }), [11, 11, 13]);
    const at = new Date(w.at);
    if (Date.now() - w.at > STALE) air.append(`Số liệu cũ, cập nhật ${two(at.getHours())}:${two(at.getMinutes())} ${two(at.getDate())}/${two(at.getMonth() + 1)}${w.air ? ' · ' : ''}`);
    if (w.air) air.append(el('span', { textContent: `AQI ${w.air.aqi} · ${airLevel(w.air.aqi)[0]}`, style: { color: readable(theme.skin, airLevel(w.air.aqi)[1]) } }));
    box.append(tips, air);
  }
  box.onclick = () => open({ tab: 'weather' });
  const glass = el('div', { className: 'glass' }, box);
  root.replaceChildren(glass);
  // Giu canh cu cho toi khi ve xong canh moi, khoi nhay moi phut
  if (w && skyLayer) glass.prepend(skyLayer);
  if (w) skyStill(skyOf(w), theme.widgetBehind, glass.clientWidth, glass.clientHeight, Math.floor(w.at / 60000)).then((layer) => {
    if (!glass.isConnected) return;
    skyLayer?.remove();
    skyLayer = layer;
    if (layer) glass.prepend(layer);
  }, (error) => console.warn('Khong ve duoc hieu ung widget', error));
  // Thieu cho thi bot loi nhac truoc, khong de cau bi cat ngang
  const over = () => box.scrollHeight > box.clientHeight + 1;
  while (tips?.childNodes.length > 1 && over()) tips.lastChild.remove();
  if (over()) box.querySelector('.lunar')?.remove();
  if (over()) tips?.remove();
}

// ---------- Lich am duong ----------
let offset = 0, picked = null, pickYear = 0;
function toToday() {
  offset = 0;
  picked = null;
  pickYear = 0;
  clearTimeout(home);
  render();
}
function change(run) {
  run();
  render();
  if (offset || picked || pickYear) browse(toToday);
}
function renderCalendar() {
  const s = kho.settings(), today = L.today(), events = kho.events(), compact = innerHeight < 260;
  const month = L.day(today.getFullYear(), today.getMonth() + 1 + offset, 1), year = month.getFullYear(), number = month.getMonth() + 1;
  const shown = picked ?? today;
  const head = el('div', { className: 'head' }, button('‹', 'Tháng trước', () => change(() => { offset--; pickYear = 0; })),
    button(`Tháng ${number}, ${year} ▾`, 'Chọn tháng', () => change(() => { pickYear = pickYear ? 0 : year; }), 'title medium'),
    button('›', 'Tháng sau', () => change(() => { offset++; pickYear = 0; })), button('＋', 'Thêm ngày cần nhớ', () => openDay(shown, true), 'gold plus'));
  if (pickYear) {
    const months = Array.from({ length: 12 }, (_, i) => button(`Thg ${i + 1}`, `Tháng ${i + 1}`, () => change(() => {
      offset = (pickYear - today.getFullYear()) * 12 + i - today.getMonth();
      pickYear = 0;
    }), i + 1 === number && pickYear === year ? 'current' : ''));
    root.replaceChildren(el('div', { className: 'glass calendar' }, head,
      el('div', { className: 'year' }, button('‹', 'Năm trước', () => change(() => { pickYear--; }), 'gold'), text('span', pickYear, 'medium'), button('›', 'Năm sau', () => change(() => { pickYear++; }), 'gold')),
      el('div', { className: 'months' }, ...months), button('Về hôm nay', 'Về hôm nay', toToday, 'back gold')));
    return;
  }
  const blanks = (month.getDay() + 6) % 7, length = new Date(year, number, 0).getDate();
  const inMonth = shown.getMonth() + 1 === number && shown.getFullYear() === year;
  const focus = inMonth ? Math.floor((blanks + shown.getDate() - 1) / 7) : 0;
  const rows = [];
  for (let row = 0; row * 7 < blanks + length; row++) {
    if (compact && row !== focus) continue;
    const cells = [];
    for (let column = 0; column < 7; column++) {
      const d = row * 7 + column - blanks + 1;
      if (d < 1 || d > length) { cells.push(el('span')); continue; }
      const date = L.day(year, number, d), lunar = L.lunar(date), holiday = L.holidays(date)[0], isToday = +date === +today;
      const marked = events.some((e) => L.matches(date, e)), fill = isToday ? '' : H.dayFill(s, marked, holiday, theme.event);
      const names = ['cell', column >= 5 && 'weekend', holiday && (holiday.dayOff ? 'holiday' : 'festival'), [1, 15].includes(lunar.day) && 'special', marked && 'marked',
        picked && +date === +picked && 'chosen', fill && 'filled', isToday && 'now'].filter(Boolean).join(' ');
      cells.push(el('button', { type: 'button', className: names, style: fill ? { '--fill': fill, '--on': onFill(fill) } : {}, onclick: () => change(() => { picked = isToday ? null : date; }) },
        text('b', d), text('small', lunar.day === 1 ? `1/${lunar.month}` : lunar.day)));
    }
    rows.push(el('div', { className: 'week' }, ...cells));
  }
  const coming = picked ? [] : L.upcoming(events, s.remindDays, today);
  const now = picked ? events.filter((e) => L.matches(picked, e)).map((e) => `🔔 ${L.eventTitle(e)}`) : coming.filter(([, n]) => n === 0).map((c) => `🔔 ${L.upcomingLine(c)}`);
  const later = coming.filter(([, n]) => n > 0).map(L.upcomingLine);
  const lunar = L.lunar(shown), names = L.holidays(shown).map((h) => h.name).join(', ');
  const hours = L.luckyHours(shown), current = picked ? -1 : L.currentHour(hours, new Date().getHours());
  const lucky = el('div', { className: 'lucky' }, `${names ? `🎉 ${names}\n` : ''}Ngày ${L.dayName(shown)} · giờ hoàng đạo`,
    ...hours.flatMap((h, i) => [i % 3 === 0 ? '\n' : '  |  ', i === current ? text('b', h, 'gold') : h]));
  // Dang xem ngay hay thang khac thi cham cho trong la ve hom nay, khong thi mo app
  const blank = () => (picked || offset ? toToday() : openDay(today));
  const lines = (list, className) => list.length > 0 && el('div', { className, textContent: list.join('\n'), onclick: (e) => { e.stopPropagation(); openDay(shown); } });
  root.replaceChildren(el('div', { className: 'glass calendar', onclick: (e) => { if (!e.target.closest('button')) blank(); } }, head,
    el('div', { className: 'names' }, ...['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((n, i) => text('span', n, i > 4 ? 'gold' : ''))),
    ...rows, lines(now, 'reminder medium'), lines(later, 'upcoming'),
    text('div', `${picked ? `${shown.getDate()}/${shown.getMonth() + 1} · Âm` : 'Âm lịch'}: ${lunar.day} tháng ${lunar.month}${lunar.leap ? ' nhuận' : ''}`, 'lunarday medium'),
    !compact && lucky));
}

// ---------- Lich bloc ----------
const LUNAR_MONTHS = ['GIÊNG', 'HAI', 'BA', 'TƯ', 'NĂM', 'SÁU', 'BẢY', 'TÁM', 'CHÍN', 'MƯỜI', '11', 'CHẠP'];
/** Nhu lich giay: chu nhat va ngay nghi do, thu bay xanh la, ngay thuong xanh duong. */
const inkOf = (date) => (date.getDay() === 0 || L.holidays(date).some((h) => h.dayOff) ? '#d32f2f' : date.getDay() === 6 ? '#2e7d32' : '#1565c0');
const picture = (date) => el('img', { className: 'photo', src: H.dayPicture(date), alt: '', draggable: false });

function page(step) {
  const date = L.addDays(L.today(), step), id = L.key(date), lunar = L.lunar(date), a = L.almanac(date), w = weather && !weather.expired ? weather : null;
  const forecast = w?.days.find((d) => d.date === id), now = step === 0 ? w : null, code = now?.code ?? forecast?.code;
  const english = (options) => date.toLocaleDateString('en-US', options);
  const events = kho.events().filter((e) => L.matches(date, e)), hours = L.luckyHours(date).map((h) => h.replace(/h$/, '')), history = L.history(date);
  const names = L.holidays(date).map((h) => h.name).join(', ');
  const badge = code !== undefined && el('div', { className: 'badge' },
    el('div', { className: 'temp' }, el('i', { className: 'tint', style: { '--icon': `url("../${iconUrl(code, now?.isDay ?? true)}")` }, dataset: { icon: iconName(code) } }), now ? `${now.temp}°` : `${forecast.min}–${forecast.max}°`),
    text('div', describe(code) + (forecast ? ` · mưa ${forecast.rain}%` : '')), text('div', w.place.split(',')[0]));
  const row = (name, content) => text('div', content, `opt ${name}`);
  const dayBlock = el('div', { className: 'dayblock', onclick: (e) => { e.stopPropagation(); step ? flip(0) : openDay(date); } }, picture(date), el('div', { className: 'fade' }),
    el('div', { className: 'corners' }, el('div', {}, text('div', `Tháng ${date.getMonth() + 1}`, 'temp'), text('div', english({ month: 'long' })), text('div', date.getFullYear())), badge),
    text('div', date.getDate(), 'number'), step !== 0 && text('div', 'Về hôm nay', 'return'));
  return el('div', { className: 'paper', style: { '--c': inkOf(date) }, onclick: () => openDay(date) }, dayBlock,
    el('div', { className: 'body' },
      names && row('holidayname', names), row('quote', `“${L.proverb(date)}”`),
      el('div', { className: 'weekday' }, text('b', upper(L.WEEKDAYS[date.getDay()])), text('span', english({ weekday: 'long' }))),
      el('div', { className: 'boxes' },
        el('div', { className: 'cc' }, text('b', `Năm ${L.yearName(lunar.year)}\nTháng ${a.month}${lunar.leap ? ' (nhuận)' : ''}\nNgày ${a.day}\nGiờ ${a.hour}`)),
        el('div', { className: 'ld' }, text('div', lunar.day, 'big'), text('b', `THÁNG ${LUNAR_MONTHS[lunar.month - 1]}${lunar.leap ? ' NHUẬN' : ''}\n${L.lunarMonthDays(date) === 30 ? 'Đủ' : 'Thiếu'}`)),
        el('div', { className: 'gh' }, text('b', 'GIỜ HOÀNG ĐẠO', 'red'), [0, 2, 4].map((i) => hours.slice(i, i + 2).join(', ')).join('\n'), text('small', `${a.lucky ? 'Hoàng đạo' : 'Hắc đạo'} · Trực ${a.officer}`))),
      events.length > 0 && row('remind', events.slice(0, 2).map((e) => `🔔 ${L.eventTitle(e)}`).join('\n')),
      el('div', { className: 'opt advice' }, el('div', {}, text('b', 'NÊN LÀM', 'green'), sentence(a.good)), el('div', {}, text('b', 'NÊN TRÁNH', 'red'), sentence(a.bad))),
      row('way', `Hỷ thần: ${a.joy} · Tài thần: ${a.wealth}\nHợp: ${a.friends} · Xung: ${a.clash}`), row('term', L.solarTermLine(date)),
      row('sunmoon', `${forecast ? `Mặt trời ${forecast.sunrise} – ${forecast.sunset} · UV ${forecast.uv}\n` : ''}${L.moon(lunar.day)}`),
      history && row('history', `Ngày này ${history}`)));
}
/** Khong du cho thi an han muc kem quan trong truoc, khong de dong nao bi cat ngang. */
function fit(paper) {
  for (const name of ['sunmoon', 'history', 'way', 'term', 'advice', 'quote', 'remind', 'holidayname']) {
    if (paper.scrollHeight <= paper.clientHeight + 1) return;
    paper.querySelector(`.${name}`)?.remove();
  }
}
let turned = 0, flipping = false;
function renderTear() {
  if (flipping) return;
  document.documentElement.style.setProperty('--day', `${innerHeight - 46 < 330 ? 48 : innerHeight - 46 < 460 ? 72 : 96}px`);
  document.documentElement.style.setProperty('--fit', Math.min(1, Math.max(0.7, innerWidth / 370)));
  const sheet = page(turned);
  root.replaceChildren(el('div', { className: 'book' }, el('div', { className: 'spine' }, text('i', '●'), text('b', 'VẠN SỰ NHƯ Ý'), text('i', '●')),
    el('div', { className: 'sheets' }, sheet, button('‹', 'Ngày trước', () => flip(turned - 1), 'side before'), button('›', 'Ngày sau', () => flip(turned + 1), 'side after'))));
  fit(sheet);
}
async function flip(to) {
  if (flipping || to === turned) return;
  flipping = true;
  const sheets = root.querySelector('.sheets'), old = sheets.querySelector('.paper'), next = page(to), forward = to > turned;
  turned = to;
  // Sang ngay sau: to cu cuon len, lo to moi. Lui ngay: to truoc keo xuong de len to cu
  if (forward) old.before(next); else old.after(next);
  fit(next);
  const moving = forward ? old : next, frames = [{ transform: 'none' }, { transform: 'translateY(-102%)' }];
  moving.classList.add('moving');
  await Promise.race([next.querySelector('.photo').decode().catch(() => {}), new Promise((done) => setTimeout(done, 400))]);
  await moving.animate(forward ? frames : frames.reverse(), { duration: 700, easing: 'ease-in-out', fill: 'both' }).finished.catch(() => {});
  flipping = false;
  if (turned) browse(() => flip(0)); else clearTimeout(home);
  renderTear();
}

// ---------- Ba kieu lich nho ----------
function renderMini() {
  const date = L.today(), lunar = L.lunar(date), m = date.getMonth() + 1, y = date.getFullYear(), leap = lunar.leap ? ' nhuận' : '', name = L.WEEKDAYS[date.getDay()], year = L.yearName(lunar.year);
  const day = text('div', date.getDate(), 'number'), click = () => openDay(date);
  const lunarMonth = lunar.month === 1 ? 'Giêng' : lunar.month === 12 ? 'Chạp' : lunar.month;
  const node = {
    nho: () => el('div', { className: 'book', style: { '--c': inkOf(date) }, onclick: click }, el('div', { className: 'spine' }, text('b', '• VẠN SỰ NHƯ Ý •')),
      el('div', { className: 'paper' }, picture(date), el('div', { className: 'fade' }), el('div', { className: 'inner' }, text('b', `Tháng ${m} · ${y}`, 'month'), day,
        el('div', { className: 'lunarbox' }, text('b', upper(name)), el('div', {}, text('b', lunar.day, 'big'), el('span', {}, text('b', leap ? `Th.${lunarMonth} nhuận` : `Tháng ${lunarMonth}`), text('small', year))))))),
    do: () => el('div', { className: 'redcard', onclick: click }, text('b', `THÁNG ${m} · ${y}`, 'month'), day, text('i', name),
      el('div', { className: 'band' }, text('b', 'ÂM LỊCH'), text('div', `${lunar.day} · ${lunar.month}`, 'big'), text('div', `Năm ${year}${leap}`))),
    anh: () => el('div', { className: 'picture', onclick: click }, picture(date), el('div', { className: 'inner' }, text('div', `Tháng ${m}, ${y}`, 'month'), day, text('div', name, 'medium name'), el('hr'),
      text('b', `${lunar.day}/${lunar.month}${leap} âm lịch`), text('small', `Năm ${year}`))),
  }[kind]();
  root.replaceChildren(node);
  // So ngay to het cho trong, nhu autoSize cua Android
  day.style.fontSize = `${Math.max(30, Math.min(150, day.clientHeight * 0.95, day.clientWidth / 1.22))}px`;
}

// ---------- Chung ----------
const render = { thoitiet: renderWeather, lich: renderCalendar, bloc: renderTear }[kind] ?? renderMini;
async function refresh() {
  weather = parseWeather(kho.forecast());
  const s = kho.settings();
  theme = await H.look(weather, s);
  H.paint(theme, s);
  document.documentElement.style.setProperty('--zoom', [0.85, 1, 1.15][s.widgetText]);
  document.documentElement.style.setProperty('--back', theme.widget);
  document.documentElement.style.setProperty('--lunar', theme.skin?.gold ?? (theme.ink === '#ffffff' ? '#ffe9a8' : theme.ink));
  render();
}

// Nhan giu va keo thi doi cho ca widget; bam nha ngay moi tinh la cham
let press = null;
addEventListener('pointerdown', (e) => { press = e.button === 0 ? [e.screenX, e.screenY] : null; });
addEventListener('pointermove', (e) => {
  if (!press || !(e.buttons & 1) || Math.hypot(e.screenX - press[0], e.screenY - press[1]) < 5) return;
  press = null;
  kho.invoke('widget_drag');
});
addEventListener('contextmenu', (e) => { e.preventDefault(); kho.invoke('widget_menu'); });
addEventListener('dragstart', (e) => e.preventDefault());
addEventListener('resize', () => render());

async function readSiblings() { siblings = (await kho.invoke('widget_kinds')) ?? []; }
await readSiblings();
await refresh();
await kho.listen('widgets', () => readSiblings().then(refresh));
kho.watch((key) => { if (key !== 'sent' && key !== 'started') refresh(); });

function minute() {
  const today = L.key(L.today());
  if (today !== shownDay) {
    shownDay = today;
    offset = turned = pickYear = 0;
    picked = null;
    refresh();
  } else if (kind === 'thoitiet') render();
}
// Dong ho doi dung luc sang phut; nhip cua Rust la du phong khi trang bi ham
(function clock() { setTimeout(() => { minute(); clock(); }, 60050 - Date.now() % 60000); })();
let ticks = 0;
await kho.listen('tick', () => { minute(); if (++ticks % 30 === 0 && !picked && !offset && !turned && !pickYear) refresh(); });
