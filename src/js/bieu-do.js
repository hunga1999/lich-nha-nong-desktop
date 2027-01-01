// Bieu do 24 gio: duong nhiet do o tren, cot kha nang mua o duoi, chung mot truc gio; theo HourChartView.kt cua ban Android.
// Cham hay di chuot vao gio nao thi hai dong tieu de hien so cua gio do. Ban web chep nguyen tep nay, dung sua ben do.

const LEFT = 8, WIDTH = 360, TOP = 64, TEMP_BOTTOM = 112, FLOOR = 128, BAR_TOP = 190, BAR_BOTTOM = 226;

/** Gio nao cung pha mot nua tu hai gio ben canh: het rang cua ma chi lech vai phan muoi do. */
export const smoothed = (values) => values.map((v, i) => (i === 0 || i === values.length - 1 ? v : (values[i - 1] + 2 * v + values[i + 1]) / 4));
/** Do doc tai moi diem cua duong spline bac ba: do cong lien tuc nen khong thay cho noi. */
export function slopes(y) {
  const n = y.length, ratio = [0.5], out = [1.5 * (y[1] - y[0])];
  if (n < 2) return y.map(() => 0);
  for (let i = 1; i < n; i++) {
    const last = i === n - 1, pivot = (last ? 2 : 4) - ratio[i - 1];
    ratio[i] = 1 / pivot;
    out[i] = (3 * (y[last ? i : i + 1] - y[i - 1]) - out[i - 1]) / pivot;
  }
  for (let i = n - 2; i >= 0; i--) out[i] -= ratio[i] * out[i + 1];
  return out;
}
/** Duong cong qua moi gio; [x], [y] la ham doi sang toa do, [scale] la so px cho mot do. */
export function curvePath(heights, x, y, scale) {
  const slope = slopes(heights), third = (x(1) - x(0)) / 3, at = (n) => n.toFixed(2);
  return heights.reduce((path, _, i) => (i === 0 ? `M${at(x(0))} ${at(y(0))}`
    : `${path}C${at(x(i - 1) + third)} ${at(y(i - 1) - slope[i - 1] * scale / 3)} ${at(x(i) - third)} ${at(y(i) + slope[i] * scale / 3)} ${at(x(i))} ${at(y(i))}`), '');
}

const svg = (tag, attrs, content) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (content !== undefined) node.textContent = content;
  return node;
};

/** Ve vao the svg [root]; moi gio la { time, temp, exact, rain }. */
export function drawChart(root, hours) {
  if (hours.length < 2) return root.replaceChildren();
  const step = (WIDTH - 2 * LEFT) / hours.length, x = (i) => LEFT + step * (i + 0.5), temps = hours.map((h) => h.temp), low = Math.min(...temps), high = Math.max(...temps);
  const heights = smoothed(hours.map((h) => h.exact ?? h.temp)), least = Math.min(...heights), most = Math.max(...heights);
  // Ngay it thay doi thi giu thang it nhat 3 do va dat duong vao giua, khong thoi chenh lech nho thanh doc nui
  const scale = (TEMP_BOTTOM - TOP) / Math.max(3, most - least), y = (i) => (TOP + TEMP_BOTTOM) / 2 - (heights[i] - (most + least) / 2) * scale;
  const path = curvePath(heights, x, y, scale), last = hours.length - 1, wettest = Math.max(...hours.map((h) => h.rain)), half = Math.min(step / 2 - 1, 5);
  const column = (i, top, more) => { const r = Math.min(half, 4, BAR_BOTTOM - top); return svg('path', { d: `M${x(i) - half} ${BAR_BOTTOM}V${top + r}a${r} ${r} 0 0 1 ${r} ${-r}H${x(i) + half - r}a${r} ${r} 0 0 1 ${r} ${r}V${BAR_BOTTOM}z`, ...more }); };
  const defs = svg('defs', {});
  for (const [id, name, from, to, end] of [['chart-warm', 'warm', 0.4, 0, [TOP, FLOOR]], ['chart-rain', 'rain', 1, 0.6, [BAR_TOP, BAR_BOTTOM]]]) {
    const fade = svg('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: end[0], y2: end[1] });
    fade.append(svg('stop', { class: name, 'stop-opacity': from }), svg('stop', { class: name, offset: 1, 'stop-opacity': to }));
    defs.append(fade);
  }
  const head = (yAt, name, title) => { const value = svg('text', { x: WIDTH - LEFT, y: yAt, 'text-anchor': 'end', class: 'value' }); return [[svg('circle', { cx: LEFT + 4, cy: yAt - 4, r: 4, class: name }), svg('text', { x: LEFT + 14, y: yAt, class: 'name' }, title), value], value]; };
  const [warmHead, warmValue] = head(26, 'warm', 'Nhiệt độ'), [rainHead, rainValue] = head(156, 'rain', 'Khả năng mưa');
  const mark = (i) => { const g = svg('g', {}); g.append(svg('circle', { cx: x(i), cy: y(i), r: 8, class: 'warm', opacity: 0.3 }), svg('circle', { cx: x(i), cy: y(i), r: 4.5, class: 'warm' }), svg('circle', { cx: x(i), cy: y(i), r: 2 })); return g; };
  const band = svg('rect', { y: 38, width: step, height: BAR_BOTTOM - 38, rx: 4, class: 'band', visibility: 'hidden' }), picked = svg('g', {});
  const labels = hours.flatMap((h, i) => {
    if (i % 3) return [];
    // Doan doc thi nang nhan len khoi duong ke
    const peak = Math.min(y(i), (y(i) + y(Math.min(i + 1, last))) / 2, (y(i) + y(Math.max(i - 1, 0))) / 2), text = (yAt, name, content) => svg('text', { x: x(i), y: yAt, 'text-anchor': 'middle', class: name }, content);
    return [text(peak - 9, 'value', `${h.temp}°`), text(182, h.rain ? '' : 'none', `${h.rain}%`), text(244, 'name', `${h.time.slice(0, 2)}h`)];
  });
  root.setAttribute('viewBox', `0 0 ${WIDTH} 252`);
  root.replaceChildren(defs, ...warmHead, ...rainHead, band, svg('path', { d: `${path}L${x(last)} ${FLOOR}L${x(0)} ${FLOOR}z`, fill: 'url(#chart-warm)' }), svg('path', { d: path, class: 'curve' }),
    ...hours.flatMap((h, i) => [column(i, BAR_TOP, { class: 'back' }), ...(h.rain ? [column(i, BAR_BOTTOM - h.rain / 100 * (BAR_BOTTOM - BAR_TOP), { fill: 'url(#chart-rain)' })] : [])]), ...labels, mark(0), picked);
  root.setAttribute('aria-label', `Nhiệt độ 24 giờ tới từ ${low} đến ${high} độ, khả năng mưa cao nhất ${wettest}%`);

  let held = -1;
  const pick = (i) => {
    const h = hours[i];
    warmValue.textContent = h ? `${h.time.slice(0, 2)}h: ${h.temp}°` : low === high ? `${low}°` : `${low}° đến ${high}°`;
    rainValue.textContent = h ? `${h.time.slice(0, 2)}h: ${h.rain}%` : `cao nhất ${wettest}%`;
    band.setAttribute('visibility', h ? 'visible' : 'hidden');
    if (h) band.setAttribute('x', x(i) - step / 2);
    picked.replaceChildren(...(h && i ? [mark(i)] : []));
  };
  const at = (e) => { const box = root.getBoundingClientRect(); return Math.min(last, Math.max(0, Math.floor(((e.clientX - box.left) / box.width * WIDTH - LEFT) / step))); };
  root.onclick = (e) => { const i = at(e); held = held === i ? -1 : i; pick(held); };
  root.onpointermove = (e) => { if (e.pointerType === 'mouse') pick(at(e)); };
  root.onpointerleave = () => pick(held);
  pick(-1);
}
