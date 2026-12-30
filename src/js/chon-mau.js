// Bang chon mau: o mau co san; phan nang cao co vong mau kieu Photoshop, thanh ARGB va ma mau
import { SWATCHES, toArgb, fromArgb, toHsv, fromHsv } from './mau.js';

const $ = (id) => document.getElementById(id);
const MIN_ALPHA = 64; // mo hon nua thi chu gan nhu bien mat
const SIZE = 240, RING = 26, RADIUS = SIZE / 2 - RING / 2 - 4;
const HALF = Math.floor((RADIUS - RING / 2) / Math.SQRT2) - 4;

let argb = [255, 255, 255, 255];
let hsv = [0, 0, 1];
let done = () => {};
const color = () => fromArgb(argb);

function drawWheel() {
  const g = $('wheel').getContext('2d'), c = SIZE / 2;
  g.clearRect(0, 0, SIZE, SIZE);
  g.lineWidth = RING;
  for (let angle = 0; angle < 360; angle += 2) {
    g.strokeStyle = `hsl(${angle} 100% 50%)`;
    g.beginPath();
    g.arc(c, c, RADIUS, (angle - 0.5) * Math.PI / 180, (angle + 2) * Math.PI / 180);
    g.stroke();
  }
  const across = g.createLinearGradient(c - HALF, 0, c + HALF, 0);
  across.addColorStop(0, '#fff');
  across.addColorStop(1, `hsl(${hsv[0]} 100% 50%)`);
  g.fillStyle = across;
  g.fillRect(c - HALF, c - HALF, HALF * 2, HALF * 2);
  const down = g.createLinearGradient(0, c - HALF, 0, c + HALF);
  down.addColorStop(0, '#0000');
  down.addColorStop(1, '#000');
  g.fillStyle = down;
  g.fillRect(c - HALF, c - HALF, HALF * 2, HALF * 2);
  const marker = (x, y) => {
    for (const [width, style] of [[4, '#000'], [2, '#fff']]) {
      g.lineWidth = width;
      g.strokeStyle = style;
      g.beginPath();
      g.arc(x, y, 9, 0, Math.PI * 2);
      g.stroke();
    }
  };
  const a = hsv[0] * Math.PI / 180;
  marker(c + RADIUS * Math.cos(a), c + RADIUS * Math.sin(a));
  marker(c - HALF + hsv[1] * HALF * 2, c - HALF + (1 - hsv[2]) * HALF * 2);
}

function refresh(from) {
  if (from !== 'wheel') {
    const next = toHsv(argb);
    if (next[1] === 0) next[0] = hsv[0]; // mau xam khong co sac: giu sac cu
    hsv = next;
  }
  $('preview').style.color = color();
  if (from !== 'hex') $('hex').value = color().toUpperCase();
  ['a', 'r', 'g', 'b'].forEach((name, i) => {
    $(`bar-${name}`).value = argb[i];
    $(`value-${name}`).textContent = argb[i];
  });
  document.querySelectorAll('#swatches button').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.color === color().slice(0, 7));
  });
  drawWheel();
}

let onRing = false;
function pick(event) {
  const box = $('wheel').getBoundingClientRect(), scale = SIZE / box.width, c = SIZE / 2;
  const x = (event.clientX - box.left) * scale, y = (event.clientY - box.top) * scale;
  if (event.type === 'pointerdown') {
    onRing = Math.hypot(x - c, y - c) > RADIUS - RING;
    $('wheel').setPointerCapture(event.pointerId);
  } else if (!$('wheel').hasPointerCapture(event.pointerId)) return;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  if (onRing) hsv[0] = (Math.atan2(y - c, x - c) * 180 / Math.PI + 360) % 360;
  else hsv = [hsv[0], clamp((x - c + HALF) / (HALF * 2)), 1 - clamp((y - c + HALF) / (HALF * 2))];
  argb = [argb[0], ...fromHsv(hsv)];
  refresh('wheel');
}

export function setUpPicker() {
  const wheel = $('wheel');
  wheel.width = wheel.height = SIZE;
  wheel.onpointerdown = pick;
  wheel.onpointermove = pick;
  $('swatches').append(...SWATCHES.map(([value, name]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'dot';
    button.dataset.color = value;
    button.style.setProperty('--dot', value);
    button.setAttribute('aria-label', name);
    button.onclick = () => { argb = [argb[0], ...toArgb(value).slice(1)]; refresh(); };
    return button;
  }));
  ['a', 'r', 'g', 'b'].forEach((name, i) => {
    $(`bar-${name}`).oninput = () => { argb[i] = +$(`bar-${name}`).value; refresh(); };
  });
  $('hex').oninput = () => {
    const code = $('hex').value.replace('#', '');
    if (!/^([0-9a-f]{6}|[0-9a-f]{8})$/i.test(code)) return;
    // Ma nhap theo kieu #AARRGGBB nhu ban Android
    const n = (i) => parseInt(code.slice(i, i + 2), 16);
    argb = code.length === 8 ? [Math.max(n(0), MIN_ALPHA), n(2), n(4), n(6)] : [argb[0], n(0), n(2), n(4)];
    refresh('hex');
  };
  $('pickDialog').onclose = () => {
    const result = $('pickDialog').returnValue;
    if (result === 'use') done(color());
    if (result === 'reset') done(null);
  };
}

/** Mo bang mau; [onDone] nhan mau da chon, hoac null khi bam "Mac dinh". */
export function pickColor(title, initial, canReset, onDone) {
  argb = toArgb(initial);
  done = onDone;
  $('pickTitle').textContent = title;
  $('pickReset').hidden = !canReset;
  $('pickDialog').returnValue = '';
  refresh();
  $('pickDialog').showModal();
}
