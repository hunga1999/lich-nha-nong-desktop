// Quyet dinh thong bao nao can gui luc nay. Cung luat voi Notifier cua ban Android.
import * as L from './lich.js';
import { advice, isSnow } from './loi-nhac.js';
import { describe, airLevel } from './thoi-tiet.js';
import { skyNotes } from './nhat-thuc.js';

const FRESH = 90 * 60 * 1000, RAIN_GAP = 4 * 60 * 60 * 1000;

/** Gio dau tien trong 2 gio toi co kha nang mua cao, khi hien tai chua mua. */
export const comingRain = (weather) => (weather.code >= 51 ? null : weather.hours.slice(1, 3).find((h) => h.rain >= 60) ?? null);

/** Moi ngay nhieu nhat chung nay tin thuong, de khoi day man hinh. */
const ROOM = 5, MAX_REMINDERS = 10;
const capital = (text) => text[0].toUpperCase() + text.slice(1);

/** "🌦️ Chiều nay có mưa, nhớ cầm theo ô nhé ☂️": ve truoc lam tieu de, ve sau lam noi dung. */
function adviceNote(line) {
  const space = line.indexOf(' '), emoji = line.slice(0, space), body = line.slice(space + 1), comma = body.indexOf(', ');
  if (comma > 0) return { title: `${emoji} ${body.slice(0, comma)}`, body: capital(body.slice(comma + 2)) };
  return { title: `${emoji} ${{ '🥵': 'Trời nóng', '😎': 'Nắng gắt', '❄️': 'Trời lạnh', '🌿': 'Không khí trong lành' }[emoji] ?? 'Nhắn bạn hôm nay'}`, body };
}
/** Ban tin sang tach thanh tung tin. [reminders] la cac dong nhac ngay cung hien hom nay: nhieu thi bot loi nhac, da nhac ram hay mung 1 thi thoi tin ngay am. */
export function morningNotes(weather, at, reminders = []) {
  const today = L.today(at), day = weather.days.find((d) => d.date === L.key(today));
  if (!day) return [];
  const notes = [{ title: `Hôm nay ${day.min}° – ${day.max}°`, body: `${describe(day.code)} · ${isSnow(day.code) ? 'tuyết' : 'mưa'} ${day.rain}% · ${weather.place}` }];
  const aqi = weather.air?.aqi ?? 0, dusty = aqi > 100;
  if (dusty) notes.push(aqi <= 150 ? { title: `😷 Không khí kém · AQI ${aqi}`, body: 'Người nhạy cảm đừng ở ngoài lâu nhé' } : { title: `😷 Không khí ${airLevel(aqi)[0].toLowerCase()} · AQI ${aqi}`, body: airLevel(aqi)[2] });
  const lunar = reminders.some((line) => line.startsWith('Hôm nay là ')) ? [] : [{ title: L.lunarText(today), body: L.holidays(today).map((h) => h.name).join(', ') || L.solarTermLine(today) }];
  const room = Math.min(3, Math.max(1, ROOM - reminders.length - notes.length - lunar.length));
  // Cau nhac bui da co trong tin khong khi
  return [...notes, ...advice(weather, today, at.getHours()).filter((line) => !dusty || !line.startsWith('😷')).slice(0, room).map(adviceNote), ...lunar];
}
/** Moi dong cua L.reminders thanh mot tin. */
export function reminderNotes(lines) {
  const all = [...new Set(lines)], shown = all.length > MAX_REMINDERS ? all.slice(0, MAX_REMINDERS - 1) : all;
  const notes = shown.map((line) => {
    const cut = line.includes(': ') ? line.lastIndexOf(' (') : line.indexOf(' tháng ');
    const rest = line.includes(': ') ? line.slice(cut + 2, -1) : capital(line.slice(cut + 1));
    return { title: line.slice(0, cut), body: `${rest} · đừng quên nhé` };
  });
  return all.length === shown.length ? notes : [...notes, { title: `Còn ${all.length - shown.length} ngày cần nhớ nữa`, body: 'Mở lịch để xem hết nhé' }];
}

/** Tra ve {list: [{title, body}], sent}: [sent] la trang thai moi, luu lai de khong gui trung. [place] la noi dang xem. */
export function due({ settings, events, weather, sent, place = null, at = new Date() }) {
  const list = [], next = { ...sent }, now = at.getTime(), today = L.today(at), id = L.key(today);
  const fresh = weather && !weather.expired && now - weather.at < FRESH;
  if (settings.rainAlert && fresh && now - (sent.rainAt ?? 0) > RAIN_GAP) {
    const rain = comingRain(weather);
    if (rain) {
      list.push(isSnow(rain.code) ? { title: 'Trời sắp có tuyết', body: `Khoảng ${rain.time} có thể có tuyết (${rain.rain}%) ở ${weather.place}. Nhớ mặc ấm nhé!` }
        : { title: 'Trời sắp mưa rồi', body: `Khoảng ${rain.time} có thể mưa (${rain.rain}%) ở ${weather.place}. Nhớ mang áo mưa nhé!` });
      next.rainAt = now;
    }
  }
  const late = at.getHours() * 60 + at.getMinutes() - settings.notifyMinutes;
  if (late < 0) return { list, sent: next };
  const lines = settings.lunarReminder ? L.reminders(events, today, settings.remindDays) : [];
  // Ban tin: lan dau co du lieu moi trong vong 3 tieng ke tu gio da chon
  if (late < 180 && settings.morningNews && sent.morning !== id && fresh) {
    const notes = morningNotes(weather, at, lines);
    if (notes.length) { list.push(...notes); next.morning = id; }
  }
  // Nhat thuc, nguyet thuc, sao bang: tinh trong may nen khong doi co mang
  if (settings.morningNews && sent.sky !== id) {
    list.push(...skyNotes(at, place, (date) => { const day = weather?.days.find((d) => d.date === L.key(L.today(date))); return day && describe(day.code); }));
    next.sky = id;
  }
  if (settings.lunarReminder && sent.lunar !== id) {
    list.push(...reminderNotes(lines));
    next.lunar = id;
  }
  return { list, sent: next };
}
