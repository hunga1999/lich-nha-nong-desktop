// Noi luu cai dat va du lieu, dung chung cho app va moi widget.
// Trong app may tinh thi luu qua Rust (moi khoa mot tep); mo bang trinh duyet de thu giao dien thi dung localStorage.
const tauri = globalThis.__TAURI__;
export const inApp = !!tauri;
export const label = globalThis.__TAURI_INTERNALS__?.metadata?.currentWindow?.label ?? '';

export const invoke = (name, args) => (inApp ? tauri.core.invoke(name, args) : Promise.resolve(null));
/** Cua so dang hien that su (khong nam trong khay hay thu nho); mo bang trinh duyet thi luon dung. */
export async function windowShown() {
  if (!inApp) return true;
  const window = tauri.window.getCurrentWindow();
  return await window.isVisible() && !await window.isMinimized();
}
export const listen = (name, run) => (inApp ? tauri.event.listen(name, (e) => run(e.payload)) : Promise.resolve(() => {}));

export const DEFAULTS = {
  style: 'clear', appText: 1, widgetText: 1, effect: 'shadow', textColor: 'auto', customColor: '#b39dff',
  weekday: '', weekend: '', todayColor: '', remember: '', major: '', minor: '',
  wallpaper: 'auto', beforeRandom: 'auto', randomStep: 0, randomSeed: 0, followHolidays: true,
  interval: 30, rainAlert: true, morningNews: true, lunarReminder: true, notifyMinutes: 390, remindDays: 1,
};
/** Cac muc bi xoa khi bam "Dua mau va co chu ve mac dinh". */
export const LOOK = ['textColor', 'customColor', 'effect', 'appText', 'widgetText', 'weekday', 'weekend', 'todayColor', 'remember', 'major', 'minor'];

const KEYS = ['settings', 'events', 'places', 'place', 'forecasts', 'sent', 'photo', 'started'];
const raw = {};
const watchers = [];

export async function open() {
  const saved = inApp ? await invoke('state_load') : Object.fromEntries(KEYS.map((k) => [k, JSON.parse(localStorage.getItem(k))]));
  Object.assign(raw, saved);
  // Cua so khac vua luu thi nhan ban moi
  await listen('state', ({ key, value, from }) => {
    if (from === label) return;
    raw[key] = value; watchers.forEach((run) => run(key)); });
}

export const get = (key, fallback = null) => raw[key] ?? fallback;
export const settings = () => ({ ...DEFAULTS, ...raw.settings });
export const events = () => get('events', []);

export async function set(key, value) {
  raw[key] = value;
  if (inApp) await invoke('state_save', { key, value });
  else localStorage.setItem(key, JSON.stringify(value));
}
/** Goi [run] khi cua so khac doi du lieu. */
export const watch = (run) => watchers.push(run);

/** Noi dang xem: {name, lat, lon} hoac null. */
export const place = () => get('place');
export const forecast = () => { const p = place(); return p ? get('forecasts', {})[p.name] ?? null : null; };
