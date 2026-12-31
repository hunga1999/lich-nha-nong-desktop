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
const RAIN = { 51: 0.2, 56: 0.2, 53: 0.3, 55: 0.45, 57: 0.45, 61: 0.5, 66: 0.5, 80: 0.5, 63: 0.75, 81: 0.75, 95: 0.85, 65: 1, 67: 1, 82: 1, 96: 1, 97: 1, 98: 1, 99: 1 };

/** Mat troi thap hon 42 do moi co cau vong: chung ba tieng ruoi sau khi moc va truoc khi lan. Gio dang "HH:mm". */
export function lowSun(now, sunrise, sunset) {
  const [at, up, down] = [now, sunrise, sunset].map((t) => { const m = /^(\d+):(\d+)/.exec(t ?? ''); return m ? m[1] * 60 + +m[2] : NaN; });
  return (at >= up && at <= up + 210) || (at >= down - 210 && at <= down);
}

/** Trang moi len dinh luc 12 gio trua, moi ngay am tre them chung 49 phut. phase 0.5 la ram, path 0 la luc moc. */
export function moonOf(lunarDay, hour) {
  const phase = (lunarDay - 1) / 29.53, since = (((hour + 0.5 - (6 + phase * 24)) % 24) + 24) % 24;
  return since > 12 || lunarDay === 1 ? null : { phase, path: since / 12, lit: (1 - Math.sin((Math.abs(1 - 2 * phase) - 0.5) * Math.PI)) / 2 };
}

/** Troi luc nay; null neu khong co du bao. [lunarDay] = 0 la khong ve trang (tranh dem thuong da co trang san). */
export function skyOf(weather, { date = new Date(), lunarDay = 0 } = {}) {
  if (!weather || weather.expired) return null;
  const { code, isDay } = weather, hour = date.getHours(), today = weather.days?.[0];
  // Gio giat thuong gap ruoi gio trung binh; mo hinh hay doan thap gio trong bao nen lay so lon hon
  const wind = Math.max(weather.wind ?? 0, (weather.gust ?? 0) * 2 / 3);
  const wet = !!weather.justRained && !isWet(code), clear = code <= 2;
  const effect = code >= 95 && code <= 99 ? 'storm' : isWet(code) ? 'rain' : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'snow'
    : code === 45 || code === 48 ? 'fog' : code === 3 ? 'clouds' : !clear ? null : !isDay ? 'stars'
      : wet && today && lowSun(`${hour}:${date.getMinutes()}`, today.sunrise, today.sunset) ? 'rainbow' : 'sun';
  return {
    effect, wet, wind, rain: RAIN[code] ?? 0, heavy: [65, 67, 82].includes(code) || code >= 95, warm: clear && isDay && isWarm(hour), night: !isDay,
    // Ma thoi tiet khong co loai bao: tinh tu cap 6 (39 km/h), manh nhat tu cap 10 (89 km/h)
    gale: clamp((wind - 39) / 50, 0, 1),
    moon: clear && !isDay && lunarDay ? moonOf(lunarDay, hour) : null,
  };
}
export const isEmpty = (sky) => !sky || (!sky.effect && !sky.wet && !sky.gale);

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
