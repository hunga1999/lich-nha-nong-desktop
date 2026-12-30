// Quyet dinh thong bao nao can gui luc nay. Cung luat voi Notifier cua ban Android.
import * as L from './lich.js';
import { advice } from './loi-nhac.js';
import { describe } from './thoi-tiet.js';

const FRESH = 90 * 60 * 1000, RAIN_GAP = 4 * 60 * 60 * 1000;

/** Gio dau tien trong 2 gio toi co kha nang mua cao, khi hien tai chua mua. */
export const comingRain = (weather) => (weather.code >= 51 ? null : weather.hours.slice(1, 3).find((h) => h.rain >= 60) ?? null);

/** Tra ve {list: [{title, body}], sent}: [sent] la trang thai moi, luu lai de khong gui trung. */
export function due({ settings, events, weather, sent, at = new Date() }) {
  const list = [], next = { ...sent }, now = at.getTime(), today = L.today(at), id = L.key(today);
  const fresh = weather && !weather.expired && now - weather.at < FRESH;
  if (settings.rainAlert && fresh && now - (sent.rainAt ?? 0) > RAIN_GAP) {
    const rain = comingRain(weather);
    if (rain) {
      list.push({ title: 'Trời sắp mưa rồi', body: `Khoảng ${rain.time} có thể mưa (${rain.rain}%) ở ${weather.place}. Nhớ mang áo mưa nhé!` });
      next.rainAt = now;
    }
  }
  const late = at.getHours() * 60 + at.getMinutes() - settings.notifyMinutes;
  if (late < 0) return { list, sent: next };
  // Ban tin: lan dau co du lieu moi trong vong 3 tieng ke tu gio da chon
  const day = fresh && weather.days.find((d) => d.date === id);
  if (late < 180 && settings.morningNews && sent.morning !== id && day) {
    const air = weather.air ? ` · AQI ${weather.air.aqi}` : '';
    list.push({ title: `Chào buổi sáng! Hôm nay ${day.min}° – ${day.max}°`,
      body: [...advice(weather, today, at.getHours()).slice(0, 3), `${weather.place}: ${describe(day.code)}, mưa ${day.rain}%${air}`, L.lunarText(today)].join('\n') });
    next.morning = id;
  }
  if (settings.lunarReminder && sent.lunar !== id) {
    const lines = L.reminders(events, today, settings.remindDays);
    if (lines.length) list.push({ title: 'Đừng quên nhé', body: lines.join('\n') });
    next.lunar = id;
  }
  return { list, sent: next };
}
