// Tai va doc du bao Open-Meteo. Giu nguyen du lieu goc, moi lan doc tinh lai theo gio hien tai nhu ban Android:
// mat mang vai hom van con du bao, qua 3 tieng thi so do cu duoc thay bang du bao cua gio nay.
import { isWet, dayAt } from './troi.js';
import { joinPlace } from './dia-danh.js';

const STALE = 3 * 60 * 60 * 1000;
const API = 'https://api.open-meteo.com/v1/forecast', AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const SEARCH = 'https://geocoding-api.open-meteo.com/v1/search';

export function describe(code) {
  const table = { 0: 'Trời quang', 1: 'Ít mây', 2: 'Mây rải rác', 3: 'Nhiều mây', 45: 'Sương mù', 48: 'Sương mù',
    61: 'Mưa nhỏ', 66: 'Mưa nhỏ', 80: 'Mưa nhỏ', 63: 'Mưa vừa', 81: 'Mưa vừa', 65: 'Mưa to', 67: 'Mưa to', 82: 'Mưa to' };
  if (table[code]) return table[code];
  if (code >= 51 && code <= 57) return 'Mưa phùn';
  if (code >= 71 && code <= 86) return { 71: 'Tuyết nhẹ', 85: 'Tuyết nhẹ', 75: 'Tuyết dày', 86: 'Tuyết dày' }[code] ?? 'Tuyết rơi';
  return code >= 95 ? 'Dông sét' : 'Không rõ';
}

export function iconName(code, isDay = true) {
  if (code === 0) return isDay ? 'sunny' : 'night';
  if (code === 1 || code === 2) return isDay ? 'partly_day' : 'partly_night';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return code >= 95 && code <= 99 ? 'thunder' : 'cloudy';
}
/** [paper]: ban mau dam ve rieng cho nen giay. */
export const iconUrl = (code, isDay = true, paper = false) => `img/ic_${iconName(code, isDay)}${paper ? '_paper' : ''}.svg`;

export const sky = (weather) => {
  const { code = 0, isDay = true } = weather ?? {};
  return !isDay ? 'night' : code >= 51 && code <= 99 ? 'rain' : code === 3 || code === 45 || code === 48 ? 'cloudy' : 'day';
};

/** [muc, mau, loi khuyen] */
export function airLevel(aqi) {
  const rows = [[50, 'Tốt', '#8cf29a', 'Không khí sạch, thoải mái ra ngoài.'],
    [100, 'Trung bình', '#ffe566', 'Chấp nhận được; người nhạy cảm nên để ý.'],
    [150, 'Kém với người nhạy cảm', '#ffb866', 'Trẻ em, người già, người bệnh hô hấp nên hạn chế ở ngoài lâu.'],
    [200, 'Xấu', '#ff8a80', 'Nên đeo khẩu trang lọc bụi mịn khi ra ngoài.'],
    [300, 'Rất xấu', '#e1a6ff', 'Hạn chế ra ngoài, đóng cửa sổ.']];
  return (rows.find((r) => aqi <= r[0]) ?? [0, 'Nguy hại', '#e1a6ff', 'Hạn chế ra ngoài, đóng cửa sổ.']).slice(1);
}

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** Ban ghi de luu: {name, at, data, air}. Du lieu loi thi nem ra truoc khi de len ban cu. */
export async function fetchWeather(place) {
  const at = `latitude=${place.lat}&longitude=${place.lon}&timezone=auto`;
  const [data, air] = await Promise.all([
    getJson(`${API}?${at}&forecast_days=10`
      + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_gusts_10m'
      + '&hourly=temperature_2m,weather_code,is_day,precipitation_probability,relative_humidity_2m,apparent_temperature,wind_speed_10m'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,apparent_temperature_max,wind_speed_10m_max,uv_index_max,sunrise,sunset,moonrise,moonset,moon_phase'),
    getJson(`${AIR}?${at}&current=us_aqi,pm2_5`).catch(() => null),
  ]);
  const record = { name: place.name, lat: place.lat, lon: place.lon, at: Date.now(), data, air: air?.current ?? null };
  parseWeather(record);
  return record;
}

export async function searchPlace(query) {
  const find = async (filter) => (await getJson(`${SEARCH}?count=5&language=vi${filter}&name=${encodeURIComponent(query)}`)).results ?? [];
  // Uu tien Viet Nam, khong co moi tim ca the gioi
  let found = await find('&countryCode=VN');
  if (!found.length) found = await find('');
  return found.map((r) => ({ name: joinPlace([r.name, r.admin1, r.country_code === 'VN' ? null : r.country]), lat: r.latitude, lon: r.longitude }));
}

const clockOf = (time) => time?.slice(11, 16) || null;

/** Doc ban ghi theo thoi diem [now]; null neu chua co. expired la du bao da het han. */
export function parseWeather(record, now = Date.now()) {
  if (!record) return null;
  const { data } = record, { current, hourly: h, daily: d } = data;
  // Gio dang "yyyy-MM-ddTHH:mm" theo mui gio noi xem nen so sanh chuoi la du
  const local = new Date(now + (data.utc_offset_seconds ?? 0) * 1000).toISOString();
  const thisHour = local.slice(0, 13), today = local.slice(0, 10);
  const round = (value) => Math.round(value ?? 0);
  const all = h.time.map((t, i) => ({ date: t.slice(0, 10), time: t.slice(11, 16), temp: round(h.temperature_2m[i]), exact: h.temperature_2m[i] ?? 0,
    code: h.weather_code[i], isDay: h.is_day[i] === 1, rain: h.precipitation_probability[i] ?? 0 }));
  const first = h.time.findIndex((t) => t.slice(0, 13) >= thisHour);
  const hours = first < 0 ? [] : all.slice(first, first + 24);
  const days = d.time.map((date, i) => ({ date, code: d.weather_code[i], max: round(d.temperature_2m_max[i]),
    min: round(d.temperature_2m_min[i]), rain: d.precipitation_probability_max[i] ?? 0, feelsMax: round(d.apparent_temperature_max[i]),
    wind: round(d.wind_speed_10m_max[i]), uv: round(d.uv_index_max[i]), sunrise: d.sunrise[i].slice(11, 16), sunset: d.sunset[i].slice(11, 16),
    hours: all.filter((item) => item.date === date) })).filter((item) => item.date >= today);
  // Gio moc, gio lan, pha cua trang; ban ghi cu khong co
  const moons = !d.moon_phase ? [] : d.time.flatMap((date, i) => (date < today || d.moon_phase[i] == null ? [] : [{ rise: clockOf(d.moonrise?.[i]), set: clockOf(d.moonset?.[i]), phase: d.moon_phase[i] }]));
  const isForecast = now - record.at > STALE, hour = isForecast ? hours[0] : null;
  const reading = (name) => round(hour ? h[name][first] : current[name]);
  const code = hour?.code ?? current.weather_code;
  return {
    place: record.name, at: record.at, isForecast, expired: !days.length || !hours.length,
    temp: reading('temperature_2m'), feels: reading('apparent_temperature'), humidity: reading('relative_humidity_2m'),
    wind: reading('wind_speed_10m'), code,
    // Theo gio moc, gio lan de khoi cho lan tai sau moi biet mat troi da lan
    isDay: dayAt(+local.slice(11, 13) * 60 + +local.slice(14, 16), days[0], hour?.isDay ?? current.is_day === 1), offset: data.utc_offset_seconds ?? null, moons,
    gust: isForecast ? 0 : round(current.wind_gusts_10m), // ban ghi cu khong co
    justRained: !isWet(code) && first >= 0 && all.slice(Math.max(0, first - 2), first + 1).some((item) => isWet(item.code)),
    // Chat luong khong khi khong co du bao, so cu thi bo
    air: isForecast || record.air?.us_aqi == null ? null : { aqi: Math.round(record.air.us_aqi), pm25: round(record.air.pm2_5) },
    hours, days,
  };
}
