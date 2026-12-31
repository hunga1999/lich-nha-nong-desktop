// Am lich, tiet khi, ngay le, lich van nien va ngay can nho. Chuyen tu ban Android, thuat toan am lich cua Ho Ngoc Duc.
import { TUC_NGU } from './du-lieu.js';

export const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
export const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
const TERMS = ['Xuân phân', 'Thanh minh', 'Cốc vũ', 'Lập hạ', 'Tiểu mãn', 'Mang chủng', 'Hạ chí', 'Tiểu thử',
  'Đại thử', 'Lập thu', 'Xử thử', 'Bạch lộ', 'Thu phân', 'Hàn lộ', 'Sương giáng', 'Lập đông', 'Tiểu tuyết',
  'Đại tuyết', 'Đông chí', 'Tiểu hàn', 'Đại hàn', 'Lập xuân', 'Vũ thủy', 'Kinh trập'];
const ZONE = 7;
const MONTH = 29.530588853;
const RAD = Math.PI / 180;
const div = (a, b) => Math.floor(a / b);

/** Ngay luc 12h trua de cong tru ngay khong bi lech gio. */
export const day = (y, m, d) => new Date(y, m - 1, d, 12);
export const addDays = (date, n) => day(date.getFullYear(), date.getMonth() + 1, date.getDate() + n);
export const key = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const shortDate = (k) => k.split('-').reverse().map(Number).join('/');

function julianDay(date) {
  const d = date.getDate(), month = date.getMonth() + 1;
  const a = div(14 - month, 12), y = date.getFullYear() + 4800 - a, m = month + 12 * a - 3;
  return d + div(153 * m + 2, 5) + 365 * y + div(y, 4) - div(y, 100) + div(y, 400) - 32045;
}

function newMoonDay(k) {
  const t = k / 1236.85, t2 = t * t, t3 = t2 * t;
  let jd = 2415020.75933 + 29.53058868 * k + 0.0001178 * t2 - 0.000000155 * t3;
  jd += 0.00033 * Math.sin((166.56 + 132.87 * t - 0.009173 * t2) * RAD);
  const m = 359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3;
  const mpr = 306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3;
  const f = 21.2964 + 390.67050646 * k - 0.0016528 * t2 - 0.00000239 * t3;
  const s = (x) => Math.sin(x * RAD);
  let c = (0.1734 - 0.000393 * t) * s(m) + 0.0021 * s(2 * m) - 0.4068 * s(mpr) + 0.0161 * s(2 * mpr) - 0.0004 * s(3 * mpr);
  c += 0.0104 * s(2 * f) - 0.0051 * s(m + mpr) - 0.0074 * s(m - mpr) + 0.0004 * s(2 * f + m);
  c += -0.0004 * s(2 * f - m) - 0.0006 * s(2 * f + mpr) + 0.0010 * s(2 * f - mpr) + 0.0005 * s(2 * mpr + m);
  const deltaT = t < -11
    ? 0.001 + 0.000839 * t + 0.0002261 * t2 - 0.00000845 * t3 - 0.000000081 * t * t3
    : -0.000278 + 0.000265 * t + 0.000262 * t2;
  return Math.floor(jd + c - deltaT + 0.5 + ZONE / 24);
}

/** Kinh do mat troi (radian) luc 0h cua ngay. */
function sunAngle(number) {
  const t = (number - 0.5 - ZONE / 24 - 2451545) / 36525, t2 = t * t;
  const m = 357.5291 + 35999.0503 * t - 0.0001559 * t2 - 0.00000048 * t * t2;
  const l0 = 280.46645 + 36000.76983 * t + 0.0003032 * t2;
  let dl = (1.9146 - 0.004817 * t - 0.000014 * t2) * Math.sin(RAD * m);
  dl += (0.019993 - 0.000101 * t) * Math.sin(RAD * 2 * m) + 0.00029 * Math.sin(RAD * 3 * m);
  const l = (l0 + dl) * RAD;
  return l - Math.PI * 2 * Math.floor(l / (Math.PI * 2));
}

const sector = (number) => Math.floor(sunAngle(number) / Math.PI * 6);

function month11(year) {
  const k = Math.floor((julianDay(day(year, 12, 31)) - 2415021) / MONTH);
  const moon = newMoonDay(k);
  return sector(moon) >= 9 ? newMoonDay(k - 1) : moon;
}

function leapOffset(a11) {
  const k = Math.floor((a11 - 2415021.076998695) / MONTH + 0.5);
  let i = 1, arc = sector(newMoonDay(k + i)), last;
  do {
    last = arc;
    i++;
    arc = sector(newMoonDay(k + i));
  } while (arc !== last && i < 14);
  return i - 1;
}

const cache = new Map();

/** Ngay am cua mot ngay duong: {day, month, year, leap}. */
export function lunar(date) {
  const id = key(date);
  if (cache.has(id)) return cache.get(id);
  const number = julianDay(date), year = date.getFullYear();
  let k = Math.floor((number - 2415021.076998695) / MONTH) + 1;
  let start = newMoonDay(k);
  // Co khi phai lui hai ky trang: lui mot thi 7/5/2054 va 9/4/2062 ra ngay 0
  while (start > number) start = newMoonDay(--k);
  let a11 = month11(year), b11 = a11, lunarYear;
  if (a11 >= start) {
    lunarYear = year;
    a11 = month11(year - 1);
  } else {
    lunarYear = year + 1;
    b11 = month11(year + 1);
  }
  const diff = div(start - a11, 29);
  let month = diff + 11, leap = false;
  if (b11 - a11 > 365) {
    const offset = leapOffset(a11);
    if (diff >= offset) {
      month = diff + 10;
      leap = diff === offset;
    }
  }
  if (month > 12) month -= 12;
  if (month >= 11 && diff < 4) lunarYear -= 1;
  const result = { day: number - start + 1, month, year: lunarYear, leap };
  cache.set(id, result);
  return result;
}

export const yearName = (year) => `${CAN[(year + 6) % 10]} ${CHI[(year + 8) % 12]}`;
export const dayName = (date) => `${CAN[(julianDay(date) + 9) % 10]} ${CHI[(julianDay(date) + 1) % 12]}`;
export function lunarText(date) {
  const l = lunar(date);
  return `Âm lịch ${l.day}/${l.month}${l.leap ? ' nhuận' : ''} ${yearName(l.year)}`;
}

/** Sau gio hoang dao cua ngay. */
export function luckyHours(date) {
  const table = ['110100101100', '001101001011', '110011010010', '101100110100', '001011001101', '010010110011'];
  const row = table[((julianDay(date) + 1) % 12) % 6];
  return CHI.map((name, i) => {
    const start = (23 + i * 2) % 24;
    return row[i] === '1' ? `${name} ${start}-${(start + 2) % 24}h` : null;
  }).filter(Boolean);
}

export const solarTerm = (date) => TERMS[Math.floor(sunAngle(julianDay(date) + 1) / Math.PI * 12) % 24];

export function solarTermLine(today) {
  const current = solarTerm(today);
  let next = addDays(today, 1);
  while (solarTerm(next) === current) next = addDays(next, 1);
  return `Tiết ${current} · ${solarTerm(next)} từ ${next.getDate()}/${next.getMonth() + 1}`;
}

// Khoa la thang * 100 + ngay; ten bat dau bang * la ngay duoc nghi
const SOLAR = { 101: '*Tết Dương lịch', 203: 'Thành lập Đảng', 214: 'Lễ Tình nhân', 227: 'Thầy thuốc Việt Nam',
  308: 'Quốc tế Phụ nữ', 326: 'Thành lập Đoàn', 430: '*Giải phóng miền Nam', 501: '*Quốc tế Lao động',
  507: 'Chiến thắng Điện Biên Phủ', 519: 'Sinh nhật Bác Hồ', 601: 'Quốc tế Thiếu nhi', 621: 'Báo chí Cách mạng',
  628: 'Gia đình Việt Nam', 727: 'Thương binh Liệt sĩ', 819: 'Cách mạng tháng Tám', 902: '*Quốc khánh',
  1010: 'Giải phóng Thủ đô', 1013: 'Doanh nhân Việt Nam', 1020: 'Phụ nữ Việt Nam', 1120: 'Nhà giáo Việt Nam', 1124: 'Ngày Văn hóa Việt Nam',
  1222: 'Quân đội Nhân dân', 1224: 'Lễ Giáng sinh' };
const LUNAR = { 101: '*Mùng 1 Tết', 102: '*Mùng 2 Tết', 103: '*Mùng 3 Tết', 115: 'Tết Nguyên tiêu',
  303: 'Tết Hàn thực', 310: '*Giỗ Tổ Hùng Vương', 415: 'Lễ Phật đản', 505: 'Tết Đoan ngọ', 715: 'Lễ Vu lan',
  815: 'Tết Trung thu', 909: 'Tết Trùng cửu', 1223: 'Ông Công Ông Táo' };

// Ngay moi duoc nghi, tinh tu nam co hieu luc: 24/11 theo Nghi quyet 28/2026/QH16, 27/7 theo Luat 52/2026/QH16
const DAY_OFF_SINCE = { 1124: 2026, 727: 2027 };

/** Cac le cua ngay, ngay nghi xep truoc: [{name, dayOff}]. */
export function holidays(date) {
  const found = [];
  const add = (text) => text && found.push({ name: text.replace('*', ''), dayOff: text.startsWith('*') });
  const id = (date.getMonth() + 1) * 100 + date.getDate();
  add((date.getFullYear() >= DAY_OFF_SINCE[id] ? '*' : '') + (SOLAR[id] ?? ''));
  const today = lunar(date);
  if (!today.leap) {
    add(LUNAR[today.month * 100 + today.day]);
    const next = lunar(addDays(date, 1));
    if (today.month === 12 && next.day === 1 && next.month === 1) add('*Giao thừa');
  }
  return found.sort((a, b) => b.dayOff - a.dayOff);
}

/** Hinh nen theo dip le, null la ngay thuong. */
export function holidayWallpaper(date) {
  const s = (date.getMonth() + 1) * 100 + date.getDate();
  if ((s >= 429 && s <= 501) || (s >= 901 && s <= 903)) return 'national';
  const l = lunar(date), k = l.leap ? 0 : l.month * 100 + l.day;
  if ((k >= 1223 && k <= 1230) || (k >= 101 && k <= 105)) return 'tet';
  if (k >= 308 && k <= 310) return 'hungking';
  if (k >= 714 && k <= 715) return 'vulan';
  if (k >= 813 && k <= 815) return 'midautumn';
  if (s === 1231 || s === 101) return 'newyear';
  if (s === 213 || s === 214) return 'valentine';
  if ([307, 308, 1019, 1020].includes(s)) return 'women';
  if (s === 601) return 'children';
  if (s === 1119 || s === 1120) return 'teacher';
  if (s >= 1223 && s <= 1225) return 'christmas';
  return null;
}

/** Ngay [date] co dung ngay can nho {name, day, month, solar, once} khong. */
export function matches(date, event) {
  if (event.once) return key(date) === event.once;
  if (event.solar) {
    if (date.getMonth() + 1 !== event.month) return false;
    const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    return date.getDate() === Math.min(event.day, last); // 29/2 nam thuong nhac ngay 28/2
  }
  const l = lunar(date);
  if (l.leap || l.month !== event.month) return false;
  // Thang thieu khong co ngay 30 thi lay ngay 29
  return l.day === event.day || (event.day === 30 && l.day === 29 && lunar(addDays(date, 1)).day === 1);
}

/** Lan ke tiep cua ngay can nho tinh tu [from]; null neu ngay mot lan da qua. */
export function nextDate(event, from) {
  if (event.once) {
    if (event.once < key(from)) return null;
    const [y, m, d] = event.once.split('-').map(Number);
    return day(y, m, d);
  }
  for (let i = 0; i <= 400; i++) {
    const date = addDays(from, i);
    if (matches(date, event)) return date;
  }
  return null;
}

export const DEFAULT_NAME = 'Ngày cần nhớ';
export const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const today = (at = new Date()) => day(at.getFullYear(), at.getMonth() + 1, at.getDate());
export const fromKey = (text) => day(...text.split('-').map(Number));
export const lunarShort = (l) => `${l.day}/${l.month}${l.leap ? ' nhuận' : ''}`;

export const dateLabel = (e) => `${e.day}/${e.month} ${e.solar ? 'dương lịch' : 'âm lịch'}${e.once ? `, một lần ${shortDate(e.once)}` : ''}`;
/** Ngay khong dat ten thi kem ngay thang cho de phan biet. */
export const eventTitle = (e) => (e.name === DEFAULT_NAME ? `${e.name} (${dateLabel(e)})` : e.name);

export function daysUntil(event, from) {
  const next = nextDate(event, from);
  return next && Math.round((next - from) / 86400000);
}
export const countdown = (days) => (days === null ? 'đã qua' : days === 0 ? 'hôm nay' : days === 1 ? 'ngày mai' : `còn ${days} ngày`);

/** Ngay nhac khi khong lap: ngay dang chon neu no khop va chua qua, khong thi lan ke tiep. */
export function onceDate(event, picked, from) {
  const yearly = { ...event, once: undefined };
  if (key(picked) >= key(from) && matches(picked, yearly)) return key(picked);
  const next = nextDate(yearly, from);
  return next && key(next);
}

/** Ngay can nho cua hom nay va trong [before] ngay toi: [[event, so ngay]], gan nhat truoc. */
export const upcoming = (events, before, from) => events.map((e) => [e, daysUntil(e, from)])
  .filter(([, n]) => n !== null && n <= before).sort((a, b) => a[1] - b[1]);
export const upcomingLine = ([event, days]) =>
  `${days === 0 ? 'Hôm nay' : days === 1 ? 'Ngày mai' : `Còn ${days} ngày`}: ${eventTitle(event)}`;

/** Loi nhac cua ngay [date]: mung 1, ram hom nay va hom sau; ngay can nho dung hom do va truoc [before] ngay. */
export function reminders(events, date, before) {
  const text = (label, e) => `${label}: ${e.name} (${dateLabel(e)})`;
  const lines = [];
  for (const [label, d] of [['Hôm nay', date], ['Ngày mai', addDays(date, 1)]]) {
    const l = lunar(d);
    if (l.day === 1) lines.push(`${label} là mùng 1 tháng ${l.month} âm lịch`);
    if (l.day === 15) lines.push(`${label} là rằm tháng ${l.month} âm lịch`);
    if (d === date) events.filter((e) => matches(d, e)).forEach((e) => lines.push(text(label, e)));
  }
  if (before > 0) {
    const later = addDays(date, before);
    events.filter((e) => matches(later, e)).forEach((e) => lines.push(text(before === 1 ? 'Ngày mai' : `Còn ${before} ngày nữa`, e)));
  }
  return lines;
}

/** Vi tri khung gio hoang dao dang dien ra, khong co thi khung ke tiep; -1 la het. */
export function currentHour(hours, hour) {
  const starts = hours.map((h) => parseInt(h.split(' ')[1], 10));
  const now = starts.findIndex((s) => (hour - s + 24) % 24 < 2);
  if (now >= 0) return now;
  // Gio Ty (23h) dung dau danh sach nhung la khung muon nhat trong ngay
  const next = starts.filter((s) => s > hour);
  return next.length ? starts.indexOf(Math.min(...next)) : -1;
}

// ---------- Lich van nien tren to lich bloc ----------
const OFFICERS = ['Kiến', 'Trừ', 'Mãn', 'Bình', 'Định', 'Chấp', 'Phá', 'Nguy', 'Thành', 'Thu', 'Khai', 'Bế'];
const GOOD = ['xuất hành, khai trương', 'dọn dẹp, chữa bệnh', 'cầu tài, cúng lễ', 'sửa nhà, làm đường',
  'cưới hỏi, mua gia súc', 'trồng trọt, xây dựng', 'phá dỡ, chữa bệnh', 'cúng lễ, kê giường',
  'khai trương, cưới hỏi', 'thu hoạch, cất lúa', 'gieo trồng, động thổ', 'đắp bờ, làm chuồng'];
const BAD = ['động thổ, đào giếng', 'cưới hỏi, đi xa', 'chôn cất, kiện tụng', 'đào ao, khơi mương',
  'kiện tụng, đi xa', 'chuyển nhà, xuất kho', 'cưới hỏi, khai trương', 'đi thuyền, trèo cao',
  'kiện tụng, tranh cãi', 'chôn cất, xuất hành', 'chôn cất', 'khai trương, đi xa'];
const JOY = ['Đông Bắc', 'Tây Bắc', 'Tây Nam', 'Nam', 'Đông Nam', 'Đông Bắc', 'Tây Bắc', 'Tây Nam', 'Nam', 'Đông Nam'];
const WEALTH = ['Đông Nam', 'Đông Nam', 'Đông', 'Đông', 'Bắc', 'Nam', 'Tây Nam', 'Tây Nam', 'Tây', 'Tây Bắc'];
const LUCKY_GODS = [0, 1, 4, 5, 7, 10];

/** Chi cua thang tinh theo tiet khi, de tinh truc. */
const termMonth = (date) => (Math.floor(((sunAngle(julianDay(date) + 1) * 180 / Math.PI + 45) % 360) / 30) + 2) % 12;

export function almanac(date) {
  const can = (julianDay(date) + 9) % 10, chi = (julianDay(date) + 1) % 12, l = lunar(date);
  const officer = (chi - termMonth(date) + 12) % 12, god = (chi - (l.month - 1) % 6 * 2 + 12) % 12;
  return {
    day: dayName(date),
    month: `${CAN[(l.year * 12 + l.month + 3) % 10]} ${CHI[(l.month + 1) % 12]}`,
    hour: `${CAN[can % 5 * 2]} Tý`,
    officer: OFFICERS[officer],
    lucky: LUCKY_GODS.includes(god),
    friends: [(chi + 4) % 12, (chi + 8) % 12, (13 - chi) % 12].map((i) => CHI[i]).join(', '),
    clash: CHI[(chi + 6) % 12],
    joy: JOY[can],
    wealth: WEALTH[can],
    good: GOOD[officer],
    bad: BAD[officer],
  };
}

/** 30 la thang du, 29 la thang thieu. */
export const lunarMonthDays = (date) => (lunar(addDays(date, 30 - lunar(date).day)).day === 30 ? 30 : 29);

export const moon = (d) => (d === 1 ? 'Trăng non' : d <= 6 ? 'Trăng lưỡi liềm' : d <= 9 ? 'Trăng thượng huyền' : d <= 13 ? 'Trăng gần tròn'
  : d <= 16 ? 'Trăng tròn' : d <= 20 ? 'Trăng khuyết dần' : d <= 23 ? 'Trăng hạ huyền' : 'Trăng tàn');

const HISTORY = { 106: '1946: Tổng tuyển cử bầu Quốc hội đầu tiên', 127: '1973: Ký Hiệp định Paris',
  203: '1930: Thành lập Đảng Cộng sản Việt Nam', 430: '1975: Giải phóng miền Nam, thống nhất đất nước',
  507: '1954: Chiến thắng Điện Biên Phủ', 519: '1890: Ngày sinh Chủ tịch Hồ Chí Minh', 605: '1911: Bác Hồ ra đi tìm đường cứu nước',
  819: '1945: Cách mạng tháng Tám thành công ở Hà Nội', 902: '1945: Bác Hồ đọc Tuyên ngôn Độc lập', 1010: '1954: Giải phóng Thủ đô',
  1219: '1946: Toàn quốc kháng chiến', 1222: '1944: Thành lập Quân đội Nhân dân Việt Nam' };
export const history = (date) => HISTORY[(date.getMonth() + 1) * 100 + date.getDate()] ?? null;

/** Cau theo the tho thi xuong dong: luc bat, hai cap luc bat, hoac hai ve dai bang nhau. */
export function verse(text) {
  const words = text.split(' '), n = words.length;
  const breaks = [6, 14, 20].filter((i) => i < n && words[i - 1].endsWith(','));
  const at = n >= 14 && n <= 16 && breaks.includes(6) ? [6] : n === 28 && breaks.length === 3 ? breaks
    : n % 2 === 0 && n >= 12 && words[n / 2 - 1].endsWith(',') ? [n / 2] : [];
  return words.map((w, i) => w + (i === n - 1 ? '' : at.includes(i + 1) ? '\n' : ' ')).join('');
}
export const dayOfYear = (date) => Math.round((date - day(date.getFullYear(), 1, 1)) / 86400000) + 1;
export const proverb = (date) => verse(TUC_NGU[(date.getFullYear() * 366 + dayOfYear(date)) * 7919 % TUC_NGU.length]);
