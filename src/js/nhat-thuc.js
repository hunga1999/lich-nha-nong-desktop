// Nhat thuc, nguyet thuc nhin thay o mot noi va mua sao bang hang nam, theo Eclipse.kt va SkyEvents.kt cua ban Android.
// Tinh ngay trong may theo thuat toan rut gon cua Jean Meeus, gio lech khoang mot phut. Ban web chep nguyen tep nay, dung sua ben do.

const { PI, sin, cos, tan, asin, acos, atan, sqrt, abs, floor } = Math;
const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, MONTH = 29.530588861 * DAY, NEW_MOON = (2451550.09766 - 2440587.5) * DAY;
const SUN = 695700, MOON = 1737.4, EARTH = 6378.14;
/** Moi bo: boi so cua D, M, M', F roi he so kinh do (phan trieu do) va khoang cach (met). */
const LON = [
  0, 0, 1, 0, 6288774, -20905355, 2, 0, -1, 0, 1274027, -3699111, 2, 0, 0, 0, 658314, -2955968, 0, 0, 2, 0, 213618, -569925, 0, 1, 0, 0, -185116, 48888,
  0, 0, 0, 2, -114332, -3149, 2, 0, -2, 0, 58793, 246158, 2, -1, -1, 0, 57066, -152138, 2, 0, 1, 0, 53322, -170733, 2, -1, 0, 0, 45758, -204586,
  0, 1, -1, 0, -40923, -129620, 1, 0, 0, 0, -34720, 108743, 0, 1, 1, 0, -30383, 104755, 2, 0, 0, -2, 15327, 10321, 0, 0, 1, 2, -12528, 0,
  0, 0, 1, -2, 10980, 79661, 4, 0, -1, 0, 10675, -34782, 0, 0, 3, 0, 10034, -23210, 4, 0, -2, 0, 8548, -21636, 2, 1, -1, 0, -7888, 24208,
  2, 1, 0, 0, -6766, 30824, 1, 0, -1, 0, -5163, -8379, 1, 1, 0, 0, 4987, -16675, 2, -1, 1, 0, 4036, -12831, 2, 0, 2, 0, 3994, -10445,
  4, 0, 0, 0, 3861, -11650, 2, 0, -3, 0, 3665, 14403, 0, 1, -2, 0, -2689, -7003, 2, 0, -1, 2, -2602, 0, 2, -1, -2, 0, 2390, 10056,
  1, 0, 1, 0, -2348, 6322, 2, -2, 0, 0, 2236, -9884, 0, 1, 2, 0, -2120, 5751, 0, 2, 0, 0, -2069, 0, 2, -2, -1, 0, 2048, -4950,
  2, 0, 1, -2, -1773, 4130, 2, 0, 0, 2, -1595, 0, 4, -1, -1, 0, 1215, -3958, 0, 0, 2, 2, -1110, 0,
];
/** Nhu tren, he so vi do. */
const LAT = [
  0, 0, 0, 1, 5128122, 0, 0, 1, 1, 280602, 0, 0, 1, -1, 277693, 2, 0, 0, -1, 173237, 2, 0, -1, 1, 55413,
  2, 0, -1, -1, 46271, 2, 0, 0, 1, 32573, 0, 0, 2, 1, 17198, 2, 0, 1, -1, 9266, 0, 0, 2, -1, 8822,
  2, -1, 0, -1, 8216, 2, 0, -2, -1, 4324, 2, 0, 1, 1, 4200, 2, 1, 0, -1, -3359, 2, -1, -1, 1, 2463,
  2, -1, 0, 1, 2211, 2, -1, -1, -1, 2065, 0, 1, -1, -1, -1870, 4, 0, -1, -1, 1828, 0, 1, 0, 1, -1794,
  0, 0, 0, 3, -1749, 0, 1, -1, 1, -1565, 1, 0, 0, 1, -1491, 0, 1, 1, 1, -1475, 0, 1, 1, -1, -1410,
  0, 1, 0, -1, -1344, 1, 0, 0, -1, -1335,
];

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const rad = (degrees) => (degrees % 360) * PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const minus = (a, b) => a.map((v, i) => v - b[i]);
const length = (a) => sqrt(dot(a, a));
const unit = (a) => { const l = length(a); return a.map((v) => v / l); };

/** Doi tu toa do hoang dao sang xich dao, km. */
function equator(lon, lat, far, tip) {
  const x = far * cos(lat) * cos(lon), y = far * cos(lat) * sin(lon), z = far * sin(lat);
  return [x, y * cos(tip) - z * sin(tip), y * sin(tip) + z * cos(tip)];
}
function sunPlace(t, nutation, tip) {
  const m = rad(357.5291092 + 35999.0502909 * t);
  const center = (1.914602 - 0.004817 * t) * sin(m) + 0.019993 * sin(2 * m) + 0.000289 * sin(3 * m), e = 0.016708634 - 0.000042037 * t;
  const far = 149597870.7 * 1.000001018 * (1 - e * e) / (1 + e * cos(m + rad(center)));
  return equator(rad(280.46646 + 36000.76983 * t + center - 0.00569 + nutation), 0, far, tip);
}
function moonPlace(t, nutation, tip) {
  const mean = 218.3164477 + 481267.88123421 * t - 0.0015786 * t * t;
  const d = rad(297.8501921 + 445267.1114034 * t - 0.0018819 * t * t), m = rad(357.5291092 + 35999.0502909 * t);
  const p = rad(134.9633964 + 477198.8675055 * t + 0.0087414 * t * t), f = rad(93.272095 + 483202.0175233 * t - 0.0036539 * t * t), e = 1 - 0.002516 * t;
  const angle = (table, i) => table[i] * d + table[i + 1] * m + table[i + 2] * p + table[i + 3] * f, weight = (table, i) => e ** abs(table[i + 1]);
  let lon = 0, far = 0, lat = 0;
  for (let i = 0; i < LON.length; i += 6) {
    lon += LON[i + 4] * weight(LON, i) * sin(angle(LON, i));
    far += LON[i + 5] * weight(LON, i) * cos(angle(LON, i));
  }
  for (let i = 0; i < LAT.length; i += 5) lat += LAT[i + 4] * weight(LAT, i) * sin(angle(LAT, i));
  const l = rad(mean), venus = rad(119.75 + 131.849 * t), third = rad(313.45 + 481266.484 * t);
  lon += 3958 * sin(venus) + 1962 * sin(l - f) + 318 * sin(rad(53.09 + 479264.29 * t));
  lat += -2235 * sin(l) + 382 * sin(third) + 175 * sin(venus - f) + 175 * sin(venus + f) + 127 * sin(l - p) - 115 * sin(l + p);
  return equator(rad(mean + lon / 1e6 + nutation), rad(lat / 1e6), 385000.56 + far / 1000, tip);
}

/** Vi tri tuong doi tai mot thoi diem, nhin tu mot noi: size la phan duong kinh bi che (am la chua cham), height la sin cua do cao. */
function scene(ms, lat, lon, solar) {
  const days = ms / DAY + 2440587.5 - 2451545, t = (days + 71 / 86400) / 36525; // gio trai dat quay cham hon dong ho nguyen tu khoang 71 giay
  const node = rad(125.04 - 1934.136 * t), nutation = -0.00478 * sin(node), tip = rad(23.439291 - 0.0130042 * t + 0.00256 * cos(node));
  const sun = sunPlace(t, nutation, tip), moon = moonPlace(t, nutation, tip), turn = rad(280.46061837 + 360.98564736629 * days + nutation * cos(tip) + lon), place = rad(lat);
  const zenith = [cos(place) * cos(turn), cos(place) * sin(turn), sin(place)], flat = atan(0.99664719 * tan(place));
  const feet = [EARTH * cos(flat) * cos(turn), EARTH * cos(flat) * sin(turn), EARTH * 0.99664719 * sin(flat)];
  let own, cover, body, other, height;
  if (solar) {
    const s = minus(sun, feet), m = minus(moon, feet);
    [own, cover, body, other] = [asin(SUN / length(s)), asin(MOON / length(m)), unit(s), unit(m)];
    height = dot(body, zenith);
  } else {
    // Bong trai dat nam doi dien mat troi; khi quyen lam bong rong them 1 phan tram
    own = asin(MOON / length(moon));
    cover = 1.01 * asin(EARTH / length(moon)) + asin(EARTH / length(sun)) - asin(SUN / length(sun));
    [body, other] = [unit(moon), unit(sun.map((v) => -v))];
    height = dot(unit(minus(moon, feet)), zenith);
  }
  const apart = acos(clamp(dot(body, other), -1, 1));
  return { own, cover, body, other, zenith, height, size: (own + cover - apart) / (2 * own), inside: apart < abs(cover - own) };
}
/** Phan dien tich dia bi che 0..1; don vi la ban kinh dia bi che. */
export function covered(x, y, r) {
  const d = Math.hypot(x, y);
  if (d >= 1 + r) return 0;
  if (d <= abs(r - 1)) return r >= 1 ? 1 : r * r;
  const a = acos(clamp((d * d + 1 - r * r) / (2 * d), -1, 1)), b = acos(clamp((d * d + r * r - 1) / (2 * d * r), -1, 1));
  return clamp((a + r * r * b - sqrt(Math.max(0, (1 + r - d) * (d + 1 - r) * (d - 1 + r) * (d + 1 + r))) / 2) / PI, 0, 1);
}
/** Hinh dang: dia che, hay bong trai dat, lech x sang phai, y len tren va ban kinh r, tinh theo ban kinh dia bi che. */
function shadeOf(s, solar) {
  const right = unit(cross(s.body, s.zenith)), up = cross(right, s.body);
  const [x, y, r] = [dot(s.other, right) / s.own, dot(s.other, up) / s.own, s.cover / s.own];
  return { solar, x, y, r, cover: covered(x, y, r) };
}
/** Mat troi, trai dat, mat trang gan thang hang: trang phai o gan giao diem hai quy dao. */
const close = (k) => abs(sin(rad(160.7108 + 390.67050284 * k))) < 0.36;

/** Dang co nhat thuc ([solar]) hay nguyet thuc thi tra ve hinh dang, khong thi null. */
export function eclipseNow(now, lat, lon, solar) {
  const k = (now - NEW_MOON) / MONTH, at = solar ? floor(k + 0.5) : floor(k) + 0.5;
  if (abs(k - at) * MONTH >= 1.2 * DAY || !close(at)) return null;
  const s = scene(now, lat, lon, solar);
  return s.size > 0 && s.height > 0 ? shadeOf(s, solar) : null;
}

const KINDS = { partial: 'một phần', total: 'toàn phần', ring: 'hình khuyên' };
function eventAt(middle, lat, lon, solar) {
  // Trang moi, ram that lech toi 14 tieng so voi trung binh
  const first = floor(middle - 18 * HOUR), seen = (at) => { const s = scene(at, lat, lon, solar); return s.size > 0.01 && s.height > 0; };
  const rough = Array.from({ length: 217 }, (_, i) => first + i * 10 * MINUTE).filter(seen);
  if (!rough.length) return null;
  let start = rough[0], end = rough.at(-1), peak = start, most = -1;
  while (seen(start - MINUTE)) start -= MINUTE;
  while (seen(end + MINUTE)) end += MINUTE;
  for (let at = start; at <= end; at += MINUTE) { const { size } = scene(at, lat, lon, solar); if (size > most) { most = size; peak = at; } }
  const s = scene(peak, lat, lon, solar), shade = shadeOf(s, solar), kind = !s.inside ? 'partial' : shade.r < 1 ? 'ring' : 'total';
  return { solar, start, peak, end, cover: shade.cover, kind, name: `${solar ? 'Nhật thực' : 'Nguyệt thực'} ${KINDS[kind]}` };
}
/** Cac ky nhin thay duoc bat dau trong khoang [from] den [to] (mili giay). */
export function eclipses(from, to, lat, lon) {
  const found = [];
  // half chan la trang moi, le la ram
  for (let half = floor((from - 2 * DAY - NEW_MOON) / MONTH * 2); NEW_MOON + half * MONTH / 2 < to + 2 * DAY; half++) {
    const event = close(half / 2) ? eventAt(NEW_MOON + half * MONTH / 2, lat, lon, half % 2 === 0) : null;
    if (event && event.start >= from && event.start < to) found.push(event);
  }
  return found;
}

/** Dem dinh diem (ngay bat dau dem do) cua cac tran mua sao bang lon ma Viet Nam thay duoc. */
const SHOWERS = { 103: 'Quadrantids', 505: 'Eta Aquariids', 812: 'Perseids', 1213: 'Geminids' };
const two = (n) => String(n).padStart(2, '0');
const clock = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
const midnight = (d, add = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + add);

function eclipseEntry(event) {
  const date = new Date(event.start), times = `${clock(event.start)} – ${clock(event.end)}`, icon = event.solar ? '🌘' : '🌕';
  const much = event.kind === 'partial' ? `, che ${Math.max(1, Math.round(event.cover * 100))}%` : '';
  return { date, line: `${icon} ${event.name}, ${times}${much}`, title: `${icon} ${event.name}`, end: event.end,
    text: `${times} ngày ${date.getDate()}/${date.getMonth() + 1}, rõ nhất lúc ${clock(event.peak)}${much}.${event.solar ? ' Đừng nhìn thẳng mặt trời, phải có kính lọc chuyên dụng.' : ' Nhìn bằng mắt thường được.'}` };
}
function showerEntry(date, name) {
  const next = midnight(date, 1), night = `đêm ${date.getDate()} rạng sáng ${next.getDate()}/${next.getMonth() + 1}`;
  return { date, line: `🌠 Mưa sao băng ${name}, ${night}`, title: `🌠 Mưa sao băng ${name}`, end: next.getTime() + 5 * HOUR,
    text: `Nhiều nhất ${night}, từ nửa đêm tới gần sáng. Tìm chỗ tối, tránh ánh đèn nhé.` };
}
/** Chua biet noi xem thi lay Ha Noi. */
export const HANOI = { lat: 21.0285, lon: 105.8542 };
/** Moi hien tuong trong [days] ngay ke tu ngay [from], xep theo ngay: { date, line, title, text, end }. */
export function skyEvents(from, days, place) {
  const { lat, lon } = place ?? HANOI, start = midnight(from), list = eclipses(start.getTime(), midnight(from, days).getTime(), lat, lon).map(eclipseEntry);
  for (let i = 0; i < days; i++) {
    const date = midnight(from, i), name = SHOWERS[(date.getMonth() + 1) * 100 + date.getDate()];
    if (name) list.push(showerEntry(date, name));
  }
  return list.sort((a, b) => a.date - b.date);
}
let month = { id: '', list: [] };
/** Hien tuong trong mot thang, nho lai vi lich ve lai lien tuc; [number] tu 1 den 12. */
export function monthEvents(year, number, place) {
  const id = [year, number, place?.lat, place?.lon].join();
  if (month.id !== id) month = { id, list: skyEvents(new Date(year, number - 1, 1), new Date(year, number, 0).getDate(), place) };
  return month.list;
}
/** Tin gui luc [now]: bao truoc 7 ngay, truoc 1 ngay va trong ngay. [forecast] tra ve chu ta troi cua ngay do, neu co. */
export function skyNotes(now, place, forecast = () => null) {
  return skyEvents(now, 8, place).filter((e) => e.end > now.getTime()).flatMap((e) => {
    const left = Math.round((midnight(e.date) - midnight(now)) / DAY), lead = { 0: 'hôm nay', 1: 'ngày mai', 7: 'tuần sau' }[left];
    // Chi doan troi khi sat ngay, du bao xa hay doi
    const sky = lead && left <= 1 ? forecast(e.date) : null;
    return lead ? [{ title: `${e.title} · ${lead}`, body: e.text + (sky ? ` Dự báo: ${sky.toLowerCase()}.` : '') }] : [];
  });
}
