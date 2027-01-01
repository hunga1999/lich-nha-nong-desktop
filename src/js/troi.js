// Tinh toan hieu ung troi, theo Sky.kt cua ban Android: suc mua, suc gio, cau vong, pha trang, luc set danh.
// Ban web chep nguyen tep nay, dung sua ben do.

/** Thu tu la so hieu ung trong shader. */
export const KIND = [null, 'sun', 'stars', 'rain', 'storm', 'fog', 'snow', 'clouds', 'rainbow'];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const part = (value) => value - Math.floor(value);
/** So gia ngau nhien 0..1, cung dau vao thi luon ra cung ket qua. */
export const noise = (index, salt) => part(Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453);

/** Sang som va chieu muon nang nga cam. */
export const isWarm = (hour) => hour < 7 || hour >= 16;
export const isWet = (code) => (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99);
const RAIN = { 51: 0.12, 56: 0.12, 53: 0.2, 55: 0.3, 57: 0.3, 61: 0.33, 66: 0.33, 80: 0.33, 63: 0.64, 81: 0.64, 95: 0.8, 65: 0.86, 67: 0.86, 82: 1, 96: 1, 97: 1, 98: 1, 99: 1 };
const SNOW = { 71: 0.25, 85: 0.25, 77: 0.4, 73: 0.6, 75: 1, 86: 1 };
/** Tu 12 do tro xuong la ret voi nguoi Viet; 0 do thi kinh dong day suong gia. */
export const frostOf = (temp) => clamp((13 - temp) / 13, 0, 1);
/** Nom chi co o mien Bac tu thang 1 den thang 4: am gan bao hoa ma khong qua lanh hay nong. */
export const dampOf = (temp, humidity, month) => (month <= 4 && temp >= 15 && temp <= 26 ? clamp((humidity - 86) / 12, 0, 1) : 0);

const minutes = (time) => { const m = /^(\d+):(\d+)/.exec(time ?? ''); return m ? m[1] * 60 + +m[2] : NaN; };
const DAY = 1440;
/** Gio o noi dang xem: phut trong ngay va thang; [offset] la so giay lech UTC, thieu thi theo dong ho may. */
export function placeClock(date, offset) {
  if (offset == null) return { minute: date.getHours() * 60 + date.getMinutes(), month: date.getMonth() + 1 };
  const local = new Date(date.getTime() + offset * 1000);
  return { minute: local.getUTCHours() * 60 + local.getUTCMinutes(), month: local.getUTCMonth() + 1 };
}
/** Ngay hay dem theo gio moc, gio lan; thieu so lieu thi lay [fallback]. */
export function dayAt(minute, today, fallback) {
  const up = minutes(today?.sunrise), down = minutes(today?.sunset);
  return up < down ? minute >= up && minute < down : fallback;
}

/** Mat troi di tu trai sang phai; [cloud] 0 la troi quang, [disc] la co ve dia mat troi khong. */
export function sunOf(minute, today, cloud = 0, disc = false) {
  const up = minutes(today?.sunrise) || 360, set = minutes(today?.sunset), down = set > up ? set : up + 720;
  const path = clamp((minute - up) / (down - up), 0, 1), height = Math.sin(Math.PI * path);
  return { path, cloud, disc, x: 0.1 + 0.8 * path, y: 0.17 - 0.2 * height, risen: clamp(Math.min(path, 1 - path) / 0.02, 0, 1), low: clamp((0.72 - height) / 0.57, 0, 1) };
}
const moonAt = (phase, path) => ({ phase, path, x: 0.1 + 0.8 * path, y: 0.165 - 0.085 * Math.sin(Math.PI * path), lit: (1 - Math.sin((Math.abs(1 - 2 * phase) - 0.5) * Math.PI)) / 2 });
/** Trang o tren troi trung binh khoang 12 tieng 25 phut. */
const MOON_UP = 745;
/** Trang luc nay theo gio moc, gio lan, pha cua API; [moons] bat dau tu hom nay. Trang hay moc hom truoc lan hom sau nen phai xep thanh mot day. */
export function moonFrom(moons, minute) {
  const list = (name) => moons.map((m, i) => minutes(m[name]) + i * DAY).filter((v) => !Number.isNaN(v));
  const rises = list('rise'), sets = list('set'), nextSet = sets.find((v) => v > minute);
  let rise = rises.filter((v) => v <= minute).at(-1);
  // Moc tu hom qua, khong co trong du lieu
  if (rise === undefined && nextSet !== undefined && !sets.some((v) => v <= minute) && !rises.some((v) => v < nextSet)) rise = nextSet - MOON_UP;
  if (rise === undefined || sets.some((v) => v > rise && v <= minute)) return null;
  const set = nextSet ?? rise + MOON_UP, noon = (minute - DAY / 2) / DAY, day = clamp(Math.trunc(noon), 0, moons.length - 1);
  return moonAt((((moons[day].phase + (noon - day) / 29.53) % 1) + 1) % 1, clamp((minute - rise) / (set - rise), 0, 1));
}

/** Mat troi thap hon 42 do moi co cau vong: chung ba tieng ruoi sau khi moc va truoc khi lan. Gio dang "HH:mm". */
export function lowSun(now, sunrise, sunset) {
  const [at, up, down] = [now, sunrise, sunset].map(minutes);
  return (at >= up && at <= up + 210) || (at >= down - 210 && at <= down);
}

/** Khong co so cua API thi tinh gan dung: trang moi len dinh luc 12 gio trua, moi ngay am tre them chung 49 phut. [hour] co phan le. */
export function moonOf(lunarDay, hour) {
  const phase = (lunarDay - 1 + hour / 24) / 29.53, since = (((hour - (6 + phase * 24)) % 24) + 24) % 24;
  return since > 12 || lunarDay === 1 ? null : moonAt(phase, since / 12);
}

/**
 * Troi luc nay; null neu khong co du bao. [lunarDay] = 0 la khong ve trang; [disc] la co ve dia mat troi khong (tranh phai co bau troi);
 * [eclipse] la ham (solar) => hinh dang nhat thuc hay nguyet thuc luc nay, xem nhat-thuc.js.
 */
export function skyOf(weather, { date = new Date(), lunarDay = 0, disc = false, eclipse = null } = {}) {
  if (!weather || weather.expired) return null;
  const { code } = weather, today = weather.days?.[0], { minute, month } = placeClock(date, weather.offset), isDay = dayAt(minute, today, weather.isDay), hour = Math.floor(minute / 60);
  // Gio giat thuong gap ruoi gio trung binh; mo hinh hay doan thap gio trong bao nen lay so lon hon
  const wind = Math.max(weather.wind ?? 0, (weather.gust ?? 0) * 2 / 3);
  const wet = !!weather.justRained && !isWet(code), clear = code <= 2;
  const effect = code >= 95 && code <= 99 ? 'storm' : isWet(code) ? 'rain' : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'snow'
    : code === 45 || code === 48 ? 'fog' : code === 3 ? 'clouds' : !clear ? null : !isDay ? 'stars'
      : wet && today && lowSun(`${hour}:${minute % 60}`, today.sunrise, today.sunset) ? 'rainbow' : 'sun';
  const sky = {
    effect, wet, wind, rain: RAIN[code] ?? 0, snow: SNOW[code] ?? 0, hail: code === 96 || code === 99, heavy: [65, 67, 82].includes(code) || code >= 95, night: !isDay,
    // Ma thoi tiet khong co loai bao: tinh tu cap 6 (39 km/h), manh nhat tu cap 10 (89 km/h)
    gale: clamp((wind - 39) / 50, 0, 1),
    frost: frostOf(weather.temp ?? 25), damp: isWet(code) || SNOW[code] ? 0 : dampOf(weather.temp ?? 0, weather.humidity ?? 0, month),
    sun: effect === 'sun' || effect === 'rainbow' ? sunOf(minute, today, [0, 0.4][code] ?? 0.9, disc) : null,
    moon: effect !== 'stars' || !lunarDay ? null : weather.moons?.length ? moonFrom(weather.moons, minute) : moonOf(lunarDay, minute / 60),
    shade: null,
  };
  const solar = effect === 'sun';
  if (eclipse && (solar || sky.moon)) sky.shade = eclipse(solar);
  // Dang che thi ve ca dia mat troi, khong thi chang thay gi
  if (sky.shade && sky.sun) sky.sun.disc = true;
  return sky;
}
export const isEmpty = (sky) => !sky || (!sky.effect && !sky.wet && !sky.gale && !sky.frost && !sky.damp);

const SLOT = 5;
/** Tia set dang loe tai giay [time], null neu khong co: { flash, bolt, x, seed }. */
export function lightning(time) {
  const slot = Math.floor(time / SLOT);
  if (noise(slot, 1) < 0.2) return null;
  const age = time - slot * SLOT - noise(slot, 2) * (SLOT - 1.5);
  if (age < 0 || age > 1.2) return null;
  const again = 0.13 + 0.12 * noise(slot, 3), late = age > again;
  const flash = Math.exp(-age * 8) + (late ? 0.6 * Math.exp(-(age - again) * 6) : 0), glow = Math.exp(-age * 4) + (late ? 0.5 * Math.exp(-(age - again) * 5) : 0);
  return { flash: Math.min(1, flash) * (0.55 + 0.45 * noise(slot, 5)), bolt: noise(slot, 4) > 0.25 ? Math.min(1, glow) : 0, x: 0.15 + 0.7 * noise(slot, 6), seed: slot % 97 };
}
/** Anh dung yen cho widget: dong thi chon dung luc co tia set dang sang. */
export function moment(sky, seed) {
  const start = 20 + (seed % 3000);
  if (sky.effect === 'storm') for (let i = 0; i < 2400; i++) { const bolt = lightning(start + i * 0.05)?.bolt; if (bolt >= 0.6 && bolt <= 0.95) return start + i * 0.05; }
  return start;
}
