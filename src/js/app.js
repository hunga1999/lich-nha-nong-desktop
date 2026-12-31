import * as L from './lich.js';
import * as kho from './kho.js';
import * as H from './hinh-nen.js';
import { preview, readable, showArt } from './kieu.js';
import { showSky, pauseSky } from './hieu-ung.js';
import { skyOf } from './troi.js';
import { TRANH, HINH } from './du-lieu.js';
import { advice } from './loi-nhac.js';
import { describe, iconUrl, airLevel, fetchWeather, parseWeather, searchPlace } from './thoi-tiet.js';
import { onFill, toArgb, fromArgb } from './mau.js';
import { setUpPicker, pickColor } from './chon-mau.js';
import { due } from './thong-bao.js';
import { $, el, text } from './dom.js';

await kho.open();

let selected = L.today();
let month = L.day(selected.getFullYear(), selected.getMonth() + 1, 1);
let weather = null, theme = {}, busy = false, failure = '';
const dm = (date) => `${date.getDate()}/${date.getMonth() + 1}`;
const two = (n) => String(n).padStart(2, '0');
const icon = (code, isDay) => el('img', { src: iconUrl(code, isDay, theme.skin?.light), alt: describe(code) });

// ---------- Hop thoai ----------
let boxDone = null;
/** Mo hop thoai; [buttons] la [[chu, viec can lam, 'left'?]]. */
function ask(title, body, buttons) {
  $('box').close();
  $('boxTitle').textContent = title;
  $('boxTitle').hidden = !title;
  $('boxBody').replaceChildren(...[body].flat().map((b) => (typeof b === 'string' ? text('p', b) : b)));
  $('boxButtons').replaceChildren(...buttons.map(([label, run, side]) => el('button', { type: 'button', textContent: label, className: side ?? '',
    onclick: () => { $('box').close(); run?.(); } })));
  $('box').showModal();
}
const closeBox = () => $('box').close();
let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  // Dang mo hop thoai thi loi nhan phai nam trong do moi khong bi che
  (document.querySelector('dialog[open]') ?? document.body).append($('toast'));
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 3500);
}

// ---------- Giao dien ----------
async function applyTheme() {
  const s = kho.settings();
  theme = await H.look(weather, s);
  H.paint(theme, s);
  const root = document.documentElement.style;
  root.setProperty('--wall', theme.app);
  root.setProperty('--size', [0.85, 1, 1.3][s.appText]);
  const occasion = !!H.festive(s) || H.HOLIDAY_KEYS.includes(theme.key);
  document.body.classList.toggle('festive', occasion && !theme.skin);
  document.body.classList.toggle('tall', occasion && !!theme.skin);
  showArt(theme.art);
  // Tranh dem thuong da co trang san
  showSky(skyOf(weather, { lunarDay: theme.behind.url ? 0 : L.lunar(L.today()).day }), !!theme.skin, theme.behind);
}
async function renderAll() {
  weather = parseWeather(kho.forecast());
  await applyTheme();
  renderCalendar();
  renderWeather();
  renderSettings();
}
async function update(changes) {
  await kho.set('settings', { ...kho.settings(), ...changes });
  await renderAll();
}

// ---------- Lich ----------
function slide(node, from) {
  node.classList.remove('sliding');
  node.style.setProperty('--from', `${from}px`);
  void node.offsetWidth;
  node.classList.add('sliding');
}

function renderCalendar() {
  const s = kho.settings(), events = kho.events(), today = L.today();
  const year = month.getFullYear(), number = month.getMonth() + 1;
  $('monthTitle').textContent = `Tháng ${number}, ${year}  ▾`;
  $('showEvents').textContent = events.length ? `Danh sách (${events.length})` : 'Danh sách';
  const blanks = (month.getDay() + 6) % 7, length = new Date(year, number, 0).getDate();
  const cells = Array.from({ length: blanks }, () => el('span')), holidays = [];
  for (let d = 1; d <= length; d++) {
    const date = L.day(year, number, d), lunar = L.lunar(date), found = L.holidays(date), holiday = found[0];
    const saved = events.filter((e) => L.matches(date, e)), isToday = +date === +today;
    if (found.length) holidays.push(`${d}/${number}  ·  ${found.map((h) => h.name).join(', ')}`);
    const fill = !isToday && H.dayFill(s, saved.length, holiday, theme.event);
    const names = [(blanks + d - 1) % 7 >= 5 && 'weekend', holiday && (holiday.dayOff ? 'holiday' : 'festival'), [1, 15].includes(lunar.day) && 'special',
      saved.length && 'marked', +date === +selected && 'chosen', fill && 'filled', isToday && 'now'].filter(Boolean).join(' ');
    const button = el('button', { type: 'button', className: names, style: fill ? { '--fill': fill, '--on': onFill(fill) } : {},
      onclick: () => { selected = date; renderCalendar(); }, ondblclick: () => editEvent() },
    String(d), text('small', lunar.day === 1 ? `1/${lunar.month}` : lunar.day));
    button.setAttribute('aria-label', [`${L.WEEKDAYS[date.getDay()]}, ngày ${d} tháng ${number} năm ${year}`, `âm lịch ngày ${lunar.day} tháng ${lunar.month}`,
      ...found.map((h) => h.name), isToday && 'hôm nay', saved.length && `có ngày cần nhớ: ${saved.map(L.eventTitle).join(', ')}`].filter(Boolean).join(', '));
    cells.push(button);
  }
  $('grid').replaceChildren(...cells);
  $('goToday').hidden = +selected === +today && today.getMonth() + 1 === number && today.getFullYear() === year;

  const names = L.holidays(selected).map((h) => h.name).join(', ');
  const forecast = weather?.days.find((d) => d.date === L.key(selected));
  const hours = L.luckyHours(selected);
  $('detail').replaceChildren(
    text('b', `${L.WEEKDAYS[selected.getDay()]}, ${two(selected.getDate())}/${two(selected.getMonth() + 1)}/${selected.getFullYear()}`, 'title'),
    [`${L.lunarText(selected)} · Ngày ${L.dayName(selected)}`, names && `🎉 ${names}`,
      ...events.filter((e) => L.matches(selected, e)).map((e) => `⭕ ${L.eventTitle(e)}`),
      forecast && `Thời tiết: ${describe(forecast.code)}, ${forecast.min}° / ${forecast.max}°, mưa ${forecast.rain}%`].filter(Boolean).join('\n'),
    text('b', '\nGiờ hoàng đạo\n', 'gold'), `${hours.slice(0, 3).join('  ·  ')}\n${hours.slice(3).join('  ·  ')}`);
  $('addForDay').textContent = `+ Tạo nhắc cho ngày ${dm(selected)}`;
  // Kieu nen dac: nut tao nhac nam canh nut danh sach, ngay dang chon hien to o dau trang
  $('add').textContent = theme.skin ? `Tạo nhắc ngày ${dm(selected)}` : '+ Thêm ngày';
  const lunar = L.lunar(selected);
  $('bigDay').textContent = selected.getDate();
  $('bigWeekday').textContent = L.WEEKDAYS[selected.getDay()];
  $('bigMonth').textContent = `Tháng ${selected.getMonth() + 1}, ${selected.getFullYear()}`;
  $('bigLunar').textContent = lunar.day;
  $('bigLunarMonth').textContent = `tháng ${lunar.month}${lunar.leap ? ' nhuận' : ''}\nâm lịch`;
  $('monthHolidays').hidden = !holidays.length;
  $('monthHolidays').replaceChildren(text('b', 'Ngày lễ trong tháng', 'title'), holidays.join('\n'));
}

function showMonth(date, pick = date) {
  month = L.day(date.getFullYear(), date.getMonth() + 1, 1);
  selected = pick;
  renderCalendar();
}
function move(step) {
  showMonth(L.day(month.getFullYear(), month.getMonth() + 1 + step, 1));
  slide($('grid'), step * 60);
  slide($('monthTitle'), step * 20);
}
const goToday = () => showMonth(L.today());
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);
$('goToday').onclick = goToday;
let wheelAt = 0;
$('grid').addEventListener('wheel', (e) => {
  // Lan chuot ngang (ban di chuot) de doi thang, nhu vuot tren dien thoai
  if (Math.abs(e.deltaX) < 30 || Math.abs(e.deltaX) < 2 * Math.abs(e.deltaY) || Date.now() - wheelAt < 500) return;
  wheelAt = Date.now();
  move(e.deltaX > 0 ? 1 : -1);
}, { passive: true });
const range = (from, to, label) => Array.from({ length: to - from + 1 }, (_, i) => el('option', { value: from + i, textContent: `${label} ${from + i}` }));
$('monthTitle').onclick = () => {
  const m = el('select', { ariaLabel: 'Tháng' }, ...range(1, 12, 'Tháng')), y = el('select', { ariaLabel: 'Năm' }, ...range(1900, 2100, 'Năm'));
  m.value = month.getMonth() + 1;
  y.value = month.getFullYear();
  ask('Chọn tháng, năm', el('div', { className: 'row two' }, m, y), [['Hôm nay', goToday, 'left'], ['Hủy'], ['Xem', () => showMonth(L.day(+y.value, +m.value, 1))]]);
};

// ---------- Ngay can nho ----------
let editing = null, solar = false;
const PRESETS = [['Giỗ', 'Giỗ ', false, true], ['Sinh nhật', 'Sinh nhật ', true, true], ['Ngày cưới', 'Kỷ niệm ngày cưới', true, true], ['Hẹn', 'Hẹn ', true, false]];
$('month').append(...range(1, 12, 'Tháng'));
function onceDate() {
  const event = { day: +$('day').value, month: +$('month').value, solar };
  // Sua ma khong doi ngay thi giu ngay da hen
  if (editing?.once && editing.day === event.day && editing.month === event.month && !!editing.solar === solar) return editing.once;
  return L.onceDate(event, selected, L.today());
}
function showNote() {
  const date = $('yearly').checked ? null : onceDate();
  $('eventNote').textContent = date ? `Chỉ nhắc một lần vào ${L.shortDate(date)} (dương lịch)` : 'Năm nào cũng nhắc vào ngày này';
}
function showKind(isSolar, date) {
  solar = isSolar;
  $('kind').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.kind === 'solar') === solar));
  $('day').replaceChildren(...range(1, solar ? 31 : 30, 'Ngày'));
  const l = L.lunar(selected);
  $('day').value = date?.day ?? (solar ? selected.getDate() : l.day);
  $('month').value = date?.month ?? (solar ? selected.getMonth() + 1 : l.month);
  showNote();
}
$('kind').querySelectorAll('button').forEach((b) => { b.onclick = () => showKind(b.dataset.kind === 'solar'); });
for (const id of ['day', 'month', 'yearly']) $(id).onchange = showNote;
$('presets').append(...PRESETS.map(([label, name, isSolar, yearly]) => el('button', { type: 'button', className: 'choice', textContent: label, onclick: () => {
  // Chi thay ten khi o ten con trong hoac dang la goi y khac
  if (!$('name').value.trim() || PRESETS.some((p) => p[1] === $('name').value)) $('name').value = name;
  $('name').focus();
  $('yearly').checked = yearly;
  if (solar !== isSolar) showKind(isSolar); else showNote();
} })));

function editEvent(event = null) {
  editing = event;
  $('eventTitle').textContent = event ? 'Sửa ngày cần nhớ' : 'Thêm ngày cần nhớ';
  $('presets').hidden = !!event;
  $('name').value = event && event.name !== L.DEFAULT_NAME ? event.name : '';
  $('yearly').checked = !event?.once;
  showKind(!!event?.solar, event);
  $('eventDialog').showModal();
  $('name').focus();
}
$('eventCancel').onclick = () => $('eventDialog').close();
$('eventForm').onsubmit = async (submit) => {
  submit.preventDefault();
  const event = { name: $('name').value.trim() || L.DEFAULT_NAME, day: +$('day').value, month: +$('month').value, solar };
  if (!$('yearly').checked) event.once = onceDate() ?? undefined;
  const list = [...kho.events()];
  if (editing) list[list.indexOf(editing)] = event; else list.push(event);
  await kho.set('events', list);
  $('eventDialog').close();
  renderCalendar();
  toast(`Đã lưu “${event.name}” · ${L.countdown(L.daysUntil(event, L.today()))}`);
};
$('add').onclick = $('addForDay').onclick = () => editEvent();

function showEvents() {
  const today = L.today();
  const list = kho.events().map((e) => [e, L.daysUntil(e, today)]).sort((a, b) => (a[1] ?? Infinity) - (b[1] ?? Infinity));
  ask('Ngày cần nhớ', list.length ? list.map(([e, days]) => {
    const near = !e.solar && !e.once && days !== null ? `\nNhằm ${dm(L.addDays(today, days))} dương lịch` : '';
    const left = L.countdown(days);
    return el('button', { type: 'button', className: 'event', onclick: () => ask(L.eventTitle(e), L.dateLabel(e),
      [['Quay lại', showEvents, 'left'], ['Xóa', () => confirmRemove(e)], ['Sửa', () => editEvent(e)]]) },
    el('span', {}, text('b', e.name), text('small', L.dateLabel(e) + near)),
    el('span', {}, text('b', left[0].toUpperCase() + left.slice(1), 'gold'), text('small', 'Sửa, xóa ›')));
  }) : 'Chưa có ngày nào. Bấm “+ Thêm” để tạo.', [['+ Thêm', () => editEvent(), 'left'], ['Đóng']]);
}
const confirmRemove = (event) => ask('', `Xóa “${event.name}”?`, [['Giữ lại', showEvents], ['Xóa', async () => {
  await kho.set('events', kho.events().filter((e) => e !== event));
  renderCalendar();
  showEvents();
}]]);
$('showEvents').onclick = showEvents;

// ---------- Thoi tiet ----------
async function refresh() {
  const target = kho.place();
  if (!target || busy) return;
  busy = true;
  failure = '';
  renderWeather();
  try {
    const record = await fetchWeather(target);
    // Chi giu du bao cua noi dang xem va cac noi da luu
    const keep = new Set([target.name, kho.place()?.name, ...kho.get('places', []).map((p) => p.name)]);
    const all = Object.fromEntries(Object.entries(kho.get('forecasts', {})).filter(([name]) => keep.has(name)));
    await kho.set('forecasts', { ...all, [target.name]: record });
  } catch (error) {
    console.warn(error);
    failure = 'Không cập nhật được. Kiểm tra mạng.';
  }
  busy = false;
  await renderAll();
  if (kho.place()?.name !== target.name) refresh();
}

function renderClock() {
  const d = new Date(), today = L.today(d), term = L.solarTermLine(today);
  $('clock').textContent = `${L.WEEKDAYS[d.getDay()]}, ${two(d.getDate())}/${two(d.getMonth() + 1)} · ${two(d.getHours())}:${two(d.getMinutes())}`;
  $('lunar').textContent = `${L.lunarText(today)}\n${document.body.classList.contains('festive') ? term.replace(' · ', '\n') : term}`;
}

function drawChart(hours) {
  const svg = (tag, attrs, content) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    if (content) node.textContent = content;
    return node;
  };
  const temps = hours.map((h) => h.temp), low = Math.min(...temps), span = Math.max(1, Math.max(...temps) - low);
  const step = 340 / hours.length, x = (i) => 10 + step * (i + 0.5), y = (t) => 96 - (t - low) / span * 72;
  const nodes = hours.map((h, i) => svg('rect', { x: x(i) - step * 0.3, y: 128 - h.rain * 0.55, width: step * 0.6, height: h.rain * 0.55, rx: 2, fill: '#81d4fa88' }));
  nodes.push(svg('polyline', { points: hours.map((h, i) => `${x(i)},${y(h.temp)}`).join(' '), fill: 'none', stroke: '#ffe082', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
  hours.forEach((h, i) => {
    if (i % 3) return;
    nodes.push(svg('circle', { cx: x(i), cy: y(h.temp), r: 3 }), svg('text', { x: x(i), y: y(h.temp) - 8, 'text-anchor': 'middle' }, `${h.temp}°`),
      svg('text', { x: x(i), y: 145, 'text-anchor': 'middle' }, `${h.time.slice(0, 2)}h`));
  });
  $('chart').replaceChildren(...nodes);
  $('chart').setAttribute('aria-label', `Nhiệt độ 24 giờ tới từ ${low} đến ${Math.max(...temps)} độ`);
}

const hourItem = (h, i) => el('div', { className: i === 0 ? 'hour first' : 'hour' }, text('small', i === 0 ? 'Bây giờ' : h.time), icon(h.code, h.isDay), text('b', `${h.temp}°`), text('small', `${h.rain}%`));
function showDay(d) {
  const date = L.fromKey(d.date);
  ask(`${L.WEEKDAYS[date.getDay()]}, ${dm(date)}`, [
    text('p', `${L.lunarText(date)}\n${describe(d.code)}, ${d.min}° / ${d.max}°\nKhả năng mưa: ${d.rain}%\nCảm giác cao nhất: ${d.feelsMax}°\nGió mạnh nhất: ${d.wind} km/h\nChỉ số UV: ${d.uv}\nMặt trời mọc ${d.sunrise} · lặn ${d.sunset}`),
    el('div', { className: 'scroller' }, ...d.hours.map((h) => hourItem(h))),
  ], [['Đóng']]);
}

function renderWeather() {
  const place = kho.place(), w = weather;
  renderClock();
  $('place').textContent = place ? `${place.name} ▾` : 'Chọn địa điểm ▾';
  $('emptyBox').hidden = !!w;
  $('weatherBox').hidden = !w && !place;
  $('hero').hidden = $('description').hidden = !w;
  $('forecast').hidden = !w || w.expired;
  $('staleBox').hidden = !w || !(w.isForecast || w.expired);
  const at = w && new Date(w.at), time = at && `${two(at.getHours())}:${two(at.getMinutes())} ${two(at.getDate())}/${two(at.getMonth() + 1)}`;
  $('status').textContent = busy ? 'Đang cập nhật…' : failure || (w ? `Cập nhật lúc ${time}` : '');
  if (!w) return;
  $('staleText').textContent = w.expired ? 'Dự báo đã lưu hết hạn. Hãy kết nối mạng để cập nhật.' : `Chưa cập nhật được. Đang hiện dự báo tải lúc ${time}.`;
  $('icon').src = iconUrl(w.code, w.isDay, theme.skin?.light);
  $('temp').textContent = `${w.temp}°`;
  $('description').textContent = describe(w.code);
  const now = w.days.find((d) => d.date === L.key(L.today()));
  $('range').textContent = now ? `Cao ${now.max}° · Thấp ${now.min}°` : `Cảm giác ${w.feels}°`;
  if (w.expired) return;
  const today = L.today();
  const lines = advice(w, today, new Date().getHours());
  $('advice').hidden = !lines.length;
  $('advice').textContent = lines.join('\n');
  $('feels').textContent = `${w.feels}°`;
  $('humidity').textContent = `${w.humidity}%`;
  $('wind').textContent = w.wind;
  $('air').hidden = !w.air;
  if (w.air) {
    const [level, color, tip] = airLevel(w.air.aqi);
    $('air').replaceChildren(el('b', { textContent: `Không khí: ${level} · AQI ${w.air.aqi}`, style: { color: readable(theme.skin, color) } }), text('small', `Bụi mịn PM2.5: ${w.air.pm25} µg/m³`), text('small', tip));
  }
  const next = w.days.find((d) => d.date === L.key(L.addDays(today, 1)));
  $('tomorrow').hidden = !next;
  if (next) {
    $('tomorrow').onclick = () => showDay(next);
    $('tomorrow').replaceChildren(icon(next.code), el('span', {}, text('div', 'Ngày mai ›'), text('small', `${describe(next.code)} · Mưa ${next.rain}% · ÂL ${L.lunarShort(L.lunar(L.addDays(today, 1)))}`)), text('b', `${next.min}° / ${next.max}°`));
  }
  $('hours').replaceChildren(...w.hours.map(hourItem));
  drawChart(w.hours);
  $('days').replaceChildren(...w.days.slice(0, 7).map((d) => {
    const date = L.fromKey(d.date);
    return el('button', { type: 'button', className: 'line', onclick: () => showDay(d) },
      el('span', {}, +date === +today ? 'Hôm nay' : `${L.WEEKDAYS[date.getDay()]} ${two(date.getDate())}/${two(date.getMonth() + 1)}`, text('small', `ÂL ${L.lunarShort(L.lunar(date))}`)),
      icon(d.code), text('small', `${d.rain}%`), text('b', `${d.min}° / ${d.max}°`));
  }));
}
$('retry').onclick = refresh;
$('refresh').onclick = () => { show('weather'); if (kho.place()) refresh(); };

// ---------- Dia diem ----------
async function showPlace(target) {
  failure = '';
  await kho.set('place', target);
  await renderAll();
  refresh();
}
function useLocation() {
  toast('Đang lấy vị trí…');
  const fail = () => ask('Chưa lấy được vị trí', 'Máy này chưa cho app xem vị trí. Bạn gõ tên nơi mình ở cũng xem được như nhau.', [['Để sau'], ['Tự chọn địa điểm', findPlace]]);
  if (!navigator.geolocation) return fail();
  navigator.geolocation.getCurrentPosition(
    // Lam tron 2 so le (khoang 1 km): du cho du bao, khong gui vi tri chinh xac
    ({ coords }) => showPlace({ name: 'Vị trí của tôi', lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2) }), fail, { timeout: 15000 });
}
function findPlace() {
  const input = el('input', { placeholder: 'Ví dụ: Đà Lạt', ariaLabel: 'Tên địa điểm' }), results = el('div');
  const search = async () => {
    const query = input.value.trim();
    if (!query) return;
    results.replaceChildren(text('p', `Đang tìm “${query}”…`));
    try {
      const found = await searchPlace(query);
      results.replaceChildren(...(found.length ? found.map((p) => el('button', { type: 'button', className: 'option', textContent: p.name, onclick: async () => {
        closeBox();
        await kho.set('places', [...kho.get('places', []).filter((o) => o.name !== p.name), p]);
        showPlace(p);
      } })) : [text('p', `Không tìm thấy “${query}”. Thử gõ tên huyện hoặc tỉnh.`)]));
    } catch {
      results.replaceChildren(text('p', 'Không có mạng nên chưa tìm được. Bạn thử lại sau.'));
    }
  };
  input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); search(); } };
  ask('Thêm địa điểm', [input, results], [['Đóng']]);
  $('boxButtons').append(el('button', { type: 'button', textContent: 'Tìm', onclick: search }));
  input.focus();
}
$('place').onclick = () => {
  const current = kho.place(), saved = kho.get('places', []);
  const item = (label, run) => el('button', { type: 'button', className: 'option', textContent: label, onclick: () => { closeBox(); run(); } });
  const canRemove = current && saved.some((p) => p.name === current.name);
  ask('Xem thời tiết tại', [item('📍 Vị trí hiện tại', useLocation), ...saved.map((p) => item(p.name, () => showPlace(p))), item('＋  Thêm địa điểm', findPlace),
    ...(canRemove ? [item('✕  Xóa địa điểm đang xem', () => ask('Xóa địa điểm?', `Xóa “${current.name}” khỏi danh sách đã lưu.`, [['Không xóa'], ['Xóa', async () => {
      const rest = saved.filter((p) => p.name !== current.name);
      await kho.set('places', rest);
      if (rest.length) showPlace(rest[0]); else { await kho.set('place', null); renderAll(); }
    }]]))] : [])], [['Đóng']]);
};
$('useLocation').onclick = useLocation;
$('pickPlace').onclick = findPlace;

// ---------- Cai dat ----------
const pressed = (node, on) => node.setAttribute('aria-pressed', on);
/** Chon mot hinh; dang dip le thi tat tu doi de thay ngay. */
function useWallpaper(key) {
  const festive = H.festive(), changes = { wallpaper: key };
  if (festive && festive !== key) {
    changes.followHolidays = false;
    toast('Đã tắt tự đổi nền theo ngày lễ');
  }
  return update(changes);
}
const nextRandom = (s) => ({ randomStep: s.randomStep + 1, randomSeed: s.randomSeed || Math.floor(Math.random() * 1e9) + 1 });

function renderSettings() {
  const s = kho.settings(), chosen = H.chosen(s);
  document.querySelectorAll('[data-setting] button').forEach((b) => pressed(b, String(s[b.parentElement.dataset.setting]) === b.dataset.value));
  document.querySelectorAll('[data-switch]').forEach((input) => { input.checked = s[input.dataset.switch]; });
  $('notifyTime').textContent = `${two(Math.floor(s.notifyMinutes / 60))}:${two(s.notifyMinutes % 60)} ›`;
  $('remindDays').textContent = `${s.remindDays ? `${s.remindDays} ngày` : 'Không'} ›`;

  const row = $('wallpapers'), left = row.scrollLeft;
  row.replaceChildren(...[['auto', 'Thời tiết'], ...HINH, ['photo', kho.get('photo') ? 'Ảnh của bạn' : 'Chọn ảnh']].map(([key, name]) => {
    const picture = key === 'auto' ? 'linear-gradient(#1e3c9a, #2f6fdb, #3f8fe0)' : H.source(key) ? `url("${H.source(key)}")` : '';
    const button = el('button', { type: 'button', className: 'thumb', onclick: () => {
      // Cham lan dau thi dung anh da co, dang dung roi thi chon anh khac
      if (key === 'photo' && (!kho.get('photo') || H.effective() === 'photo')) $('photo').click(); else useWallpaper(key);
    } }, el('span', { textContent: picture ? '' : '＋', style: picture ? { 'background-image': picture } : {} }), name);
    pressed(button, key === chosen);
    return button;
  }));
  row.scrollLeft = left;
  const random = s.wallpaper === 'random', festive = !!H.festive(s);
  $('openGallery').textContent = 'Kho ảnh Việt Nam';
  $('random').checked = random;
  $('randomNext').hidden = random && festive;
  $('wallpaperHint').textContent = random && festive ? 'Đang dịp lễ nên dùng hình ngày lễ, hết lễ sẽ lại đổi ảnh ngẫu nhiên'
    : `Mỗi ngày một ảnh mới trong kho ${H.LIBRARY.length} ảnh, màu chữ đổi theo ảnh`;

  const fixed = [['auto', 'Tự động', theme.auto], ['#ffffff', 'Trắng'], ['#ffe082', 'Vàng'], ['#80deea', 'Xanh'], ['#ffb3c7', 'Hồng']];
  const custom = !fixed.some(([value]) => value === s.textColor);
  $('textColors').replaceChildren(...[...fixed, ['custom', 'Tự chọn', custom ? s.textColor : 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)']].map(([value, name, dot]) => {
    const button = el('button', { type: 'button', className: 'dot', textContent: name, dataset: { mark: value === 'auto' ? 'A' : '' }, style: { '--dot': dot ?? value }, onclick: () => {
      if (value === 'custom') pickColor('Tự chọn màu chữ', s.customColor, false, (color) => update({ textColor: color, customColor: color }));
      else update({ textColor: value });
    } });
    pressed(button, value === 'custom' ? custom : value === s.textColor);
    return button;
  }));
  const rows = [['weekday', 'Ngày thường', theme.weekday], ['weekend', 'Thứ 7, Chủ nhật', theme.weekend], ['todayColor', 'Vòng hôm nay', theme.today || '#5b78e0'],
    ['remember', 'Nền ngày cần nhớ', theme.event], ['major', 'Nền ngày lễ lớn', theme.holiday], ['minor', 'Nền ngày lễ thường', theme.festival]].slice(theme.skin ? 2 : 0);
  $('calendarColors').replaceChildren(...rows.map(([key, name, fallback]) => {
    const shown = s[key] || fallback;
    return el('button', { type: 'button', className: 'line', onclick: () => pickColor(name, fromArgb(toArgb(shown)), true, (color) => update({ [key]: color ?? '' })) },
      text('span', s[key] ? `${name}  ·  đã đổi` : name), el('span', { className: 'chip', style: { '--dot': shown } }));
  }));
}

document.querySelectorAll('.styles button').forEach((b) => b.insertAdjacentHTML('afterbegin', preview(b.dataset.value)));
document.querySelectorAll('[data-setting] button').forEach((b) => {
  const name = b.parentElement.dataset.setting;
  b.onclick = () => update({ [name]: typeof kho.DEFAULTS[name] === 'number' ? +b.dataset.value : b.dataset.value });
});
document.querySelectorAll('[data-switch]').forEach((input) => { input.onchange = () => update({ [input.dataset.switch]: input.checked }); });
$('random').onchange = () => {
  const s = kho.settings();
  update($('random').checked ? { wallpaper: 'random', beforeRandom: s.wallpaper, ...nextRandom(s) } : { wallpaper: s.beforeRandom });
};
$('randomNext').onclick = () => {
  const s = kho.settings(), next = nextRandom(s);
  // Dang tu doi moi ngay thi van tu doi tiep; khong thi giu mai anh vua boc
  if (s.wallpaper === 'random') update(next);
  else kho.set('settings', { ...s, ...next }).then(() => useWallpaper(H.randomKey({ ...s, ...next })));
};
$('openGallery').onclick = () => {
  const current = H.effective(), order = TRANH.map((t, i) => [i, ...t]).sort((a, b) => a[2].localeCompare(b[2], 'vi'));
  $('galleryTitle').textContent = 'Kho ảnh Việt Nam';
  $('gallery').replaceChildren(...order.map(([i, , name]) => {
    const button = el('button', { type: 'button', onclick: () => { $('galleryDialog').close(); useWallpaper(`lich:${i}`); } },
      el('img', { loading: 'lazy', decoding: 'async', src: H.source(`lich:${i}`), alt: '' }), name);
    pressed(button, current === `lich:${i}`);
    return button;
  }));
  $('galleryDialog').showModal();
};
$('galleryClose').onclick = () => $('galleryDialog').close();
// Giai phong anh khi dong kho
$('galleryDialog').onclose = () => $('gallery').replaceChildren();
$('photo').onchange = async () => {
  const [file] = $('photo').files;
  $('photo').value = '';
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file), scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = el('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    await kho.set('photo', canvas.toDataURL('image/jpeg', 0.85));
    useWallpaper('photo');
  } catch {
    toast('Không đọc được ảnh này');
  }
};
$('notifyTimeRow').onclick = () => {
  const { notifyMinutes: m } = kho.settings();
  const input = el('input', { type: 'time', value: `${two(Math.floor(m / 60))}:${two(m % 60)}`, ariaLabel: 'Giờ gửi thông báo' });
  ask('Giờ gửi thông báo', input, [['Hủy'], ['Lưu', async () => {
    if (!input.value) return;
    const [h, min] = input.value.split(':').map(Number);
    await resetSent();
    await update({ notifyMinutes: h * 60 + min });
    check();
  }]]);
};
$('remindDaysRow').onclick = () => {
  const input = el('input', { type: 'number', min: 0, max: 30, value: kho.settings().remindDays, ariaLabel: 'Số ngày' });
  ask('Nhắc trước mấy ngày? (0 = không)', input, [['Hủy'], ['Lưu', async () => {
    await resetSent();
    await update({ remindDays: Math.min(30, Math.max(0, Math.round(+input.value) || 0)) });
    check();
  }]]);
};
$('notifyTest').onclick = async () => {
  try {
    await kho.invoke('notify', { title: 'Lịch Nhà Nông', body: `Thông báo hoạt động tốt.\n${L.lunarText(L.today())}` });
    toast('Đã gửi. Nếu không thấy, hãy bật thông báo cho Lịch Nhà Nông trong cài đặt của máy.');
  } catch { toast('Máy đang chặn thông báo của app.'); }
};
$('reset').onclick = () => ask('Đưa về mặc định?', 'Màu chữ, hiệu ứng, màu lịch và cỡ chữ sẽ trở lại như ban đầu. Ngày cần nhớ và hình nền vẫn giữ nguyên.',
  [['Hủy'], ['Đồng ý', () => update(Object.fromEntries(kho.LOOK.map((k) => [k, kho.DEFAULTS[k]])))]]);

const KINDS = [['thoitiet', 'Thời tiết', 'weather'], ['lich', 'Lịch âm dương', 'calendar'], ['bloc', 'Lịch bloc', 'tear'],
  ['nho', 'Lịch bloc nhỏ', 'tear_mini'], ['do', 'Tờ lịch đỏ', 'tear_red'], ['anh', 'Lịch ảnh nhỏ', 'tear_photo']];
function addWidget() {
  ask('Thêm widget ra màn hình', el('div', { className: 'kinds' }, ...KINDS.map(([kind, name, picture]) => el('button', { type: 'button', onclick: async () => {
    closeBox();
    try {
      await kho.invoke('widget_add', { kind });
      toast(`Đã thêm “${name}”. Kéo widget để đổi chỗ.`);
    } catch (error) { toast(`Không thêm được widget: ${error}`); }
  } }, el('img', { src: `img/preview_${picture}.png`, alt: '' }), name))), [['Đóng']]);
}
$('addWidget').onclick = addWidget;

async function setAutostart(on) {
  try { await kho.invoke('autostart_set', { on }); } catch (error) { toast(`Máy không cho đổi: ${error}`); }
  $('autostart').checked = !!(await kho.invoke('autostart_get'));
}
$('autostart').onchange = () => setAutostart($('autostart').checked);

// ---------- Thong bao ----------
const resetSent = () => kho.set('sent', { rainAt: kho.get('sent', {}).rainAt });
let checking = false;
async function check() {
  if (checking) return;
  checking = true;
  try {
    const sent = kho.get('sent', {});
    const result = due({ settings: kho.settings(), events: kho.events(), weather: parseWeather(kho.forecast()), sent });
    // Luu truoc khi gui: thong bao loi cung khong gui lap di lap lai moi phut
    if (JSON.stringify(result.sent) !== JSON.stringify(sent)) await kho.set('sent', result.sent);
    for (const item of result.list) await kho.invoke('notify', item).catch(console.warn);
  } finally { checking = false; }
}

// ---------- Chung ----------
const TABS = ['calendar', 'weather', 'settings'];
let tab = null;
function show(next) {
  if (tab === next) return;
  const from = tab && $(tab), to = $(next), side = TABS.indexOf(next) > TABS.indexOf(tab) ? 1 : -1;
  tab = next;
  document.querySelectorAll('.page').forEach((p) => { p.getAnimations().forEach((a) => a.cancel()); p.classList.toggle('shown', p === to || p === from); });
  document.querySelectorAll('nav button').forEach((b) => (b.dataset.tab === next ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  if (!from) return;
  // Hai tab truot ngang cung nhau nhu lat trang
  const options = { duration: 300, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' };
  to.animate([{ transform: `translateX(${100 * side}%)` }, { transform: 'none' }], options);
  from.animate([{ transform: 'none' }, { transform: `translateX(${-100 * side}%)` }], options).onfinish = () => { if (tab !== from.id) from.classList.remove('shown'); };
}
document.querySelectorAll('nav button').forEach((b) => { b.onclick = () => show(b.dataset.tab); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.querySelector('dialog[open]') && tab !== 'calendar') show('calendar');
});
addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });

setUpPicker();
await renderAll();
show(location.hash.slice(1) || 'calendar');
setInterval(renderClock, 5000);
// Dong cua so la an vao khay: ngung hieu ung cho nhe may, mo lai thi chay tiep
const checkWindow = () => kho.windowShown().then((shown) => pauseSky(!shown)).catch(() => {});
kho.listen('hidden', () => pauseSky(true));
addEventListener('focus', checkWindow);
setInterval(checkWindow, 5000);
checkWindow();

let shownDay = L.key(L.today());
async function tick() {
  const today = L.key(L.today());
  if (today !== shownDay) {
    // Sang ngay moi: dang dung o hom qua thi theo sang hom nay
    if (L.key(selected) === shownDay) goToday();
    shownDay = today;
    await renderAll();
  }
  const record = kho.forecast(), age = Date.now() - (record?.at ?? 0);
  // Vua loi thi doi 2 phut roi thu lai, khong goi mang lien tuc
  if (kho.place() && age > kho.settings().interval * 60000 && Date.now() - tried > 120000) {
    tried = Date.now();
    await refresh();
  }
  await check();
}
let tried = 0;
await kho.listen('tick', tick);
await kho.listen('refresh', refresh);
await kho.listen('open', ({ tab: target, date, add } = {}) => {
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  show(target ?? 'calendar');
  if (date) showMonth(L.fromKey(date));
  if (add) editEvent();
});
await kho.listen('hidden', () => {
  const started = kho.get('started', {});
  if (started.told) return;
  kho.set('started', { ...started, told: true });
  kho.invoke('notify', { title: 'Lịch Nhà Nông vẫn chạy nền', body: 'Bấm biểu tượng ở khay hệ thống để mở lại, hoặc chọn “Thoát hẳn” để tắt.' }).catch(() => {});
});
kho.watch(() => renderAll());
if (!kho.inApp) setInterval(tick, 30000);
if (kho.inApp) $('autostart').checked = !!(await kho.invoke('autostart_get'));
await kho.invoke('app_ready');
tick();

// Lan dau mo app: hoi cho khoi dong cung may, roi hoi noi xem thoi tiet
if (!kho.get('started', {}).asked && kho.inApp) {
  const next = () => { if (!kho.place()) { show('weather'); findPlace(); } };
  await kho.set('started', { ...kho.get('started', {}), asked: true });
  ask('Cho app khởi động cùng máy?', 'Bật lên thì mỗi lần mở máy, widget và lời nhắc có sẵn ngay. Đổi lại được trong Cài đặt.',
    [['Để sau', next], ['Cho phép', async () => { await setAutostart(true); next(); }]]);
}
