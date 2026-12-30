// Loi nhac ngan cho ca ngay, suy tu du bao; viec dang lo nhat xep truoc. Cung luat voi ban Android.
import { NHAC as SAY, DEP as NICE } from './du-lieu.js';
import { key, addDays, dayOfYear } from './lich.js';

const RAIN_CODES = [61, 63, 65, 66, 67, 80, 81, 82];
const HEAVY_CODES = [65, 67, 82];
const mark = (before, text, after) => `${before} ${text} ${after}`;

function period(item, now) {
  const hour = parseInt(item.time, 10);
  if (hour === now) return 'Lúc này';
  return hour < 5 ? 'Rạng sáng' : hour < 11 ? 'Sáng nay' : hour < 13 ? 'Trưa nay' : hour < 18 ? 'Chiều nay' : 'Tối nay';
}

/** Cau cho ngay dep troi, giu nguyen trong cung mot buoi. */
function nice(today, hour, code, max) {
  const slot = hour < 11 ? 0 : hour < 13 ? 1 : hour < 18 ? 2 : 3;
  const pool = [...[NICE.MORNING, NICE.NOON, NICE.AFTERNOON, NICE.EVENING][slot]];
  pool.push(...(today.getDay() % 6 === 0 ? NICE.WEEKEND : NICE.WEEKDAY));
  if (slot < 3) pool.push(...(code <= 1 ? NICE.CLEAR : NICE.CLOUDY));
  pool.push(...(max <= 25 ? NICE.COOL : NICE.WARM));
  const [before, after] = [['🌅', '☕'], ['🌞', '🍱'], ['🌇', '🌼'], ['🌙', '✨']][slot];
  return mark(before, pool[(dayOfYear(today) * 7 + slot) % pool.length], after);
}

export function advice(weather, today, hour) {
  const day = weather.days.find((d) => d.date === key(today));
  if (!day) return [];
  const tomorrow = weather.days.find((d) => d.date === key(addDays(today, 1)));
  const left = day.hours.filter((h) => parseInt(h.time, 10) >= hour);
  const lines = [];
  const turn = dayOfYear(today);
  const say = (script, at) => {
    const text = SAY[script][turn % SAY[script].length];
    return at ? text.replace('{t}', period(at, hour)) : text;
  };

  const storm = left.find((h) => h.code >= 95);
  if (storm) lines.push(mark('⛈️', say('THUNDER', storm), '🏠'));
  if (day.wind >= 62) lines.push(mark('🌪️', 'Gió giật mạnh lắm, hạn chế ra đường và để ý tin bão nhé', '⚠️'));
  else if ((tomorrow?.wind ?? 0) >= 62) lines.push(mark('🌪️', 'Mai gió rất mạnh, tối nay nhớ xem tin bão nhé', '⚠️'));
  else if (day.wind >= 39) lines.push(mark('💨', say('WIND'), '🍃'));
  const rain = left.find((h) => h.rain >= 50 || RAIN_CODES.includes(h.code));
  if (rain) {
    const heavy = left.some((h) => HEAVY_CODES.includes(h.code));
    lines.push(heavy ? mark('🌧️', say('HEAVY', rain), '☔') : mark('🌦️', say('RAIN', rain), '☂️'));
  }
  if (day.max >= 35 || day.feelsMax >= 38) lines.push(mark('🥵', say('HEAT'), '💧'));
  else if (day.uv >= 8 && hour < 16) lines.push(mark('😎', say('SUN'), '🧴'));
  if (tomorrow && (tomorrow.max <= day.max - 5 || tomorrow.min <= day.min - 5)) lines.push(mark('🥶', say('COLDER'), '🧣'));
  else if (day.min <= 15) lines.push(mark('❄️', say('COLD'), '🧥'));
  else if (day.max - day.min >= 10) lines.push(mark('🌡️', say('GAP'), '🧥'));
  const fog = left.find((h) => h.code === 45 || h.code === 48);
  if (fog) lines.push(mark('🌫️', say('FOG', fog), '🚦'));
  const aqi = weather.air?.aqi ?? null;
  if ((aqi ?? 0) > 150) lines.push(mark('😷', say('DUST'), '🏡'));

  const wet = left.some((h) => h.rain >= 30 || RAIN_CODES.includes(h.code) || h.code >= 95);
  const pleasant = !wet && day.wind < 39 && day.max >= 18 && day.max <= 33;
  if (!lines.length && pleasant && (aqi ?? 0) <= 100) lines.push(nice(today, hour, day.code, day.max));
  if (aqi !== null && aqi <= 50 && pleasant && hour >= 5 && hour <= 20) lines.push(mark('🌿', say('WALK'), '🚶'));
  return lines.length ? lines : [mark('🍀', say('PLAIN'), '💛')];
}
