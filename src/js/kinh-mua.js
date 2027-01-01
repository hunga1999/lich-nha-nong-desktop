// Ve hieu ung troi bang WebGL voi shader cua ban Android (troi-shader.js do tools/sinh-du-lieu.mjs sinh ra).
// Ban web chep nguyen tep nay, dung sua ben do.
import { SHADER } from './troi-shader.js';
import { KIND, lightning } from './troi.js';
import { cropAt } from './kieu.js';

/** Do bao hoa, roi he so do, xanh la, xanh duong; khop voi .art[data-light] trong kieu.css. */
const TINTS = { warm: [1, 1, 0.95, 0.82], grey: [0.72, 0.88, 0.92, 0.97], night: [0.62, 0.36, 0.43, 0.64] };
const images = new Map();
function load(url, ready) {
  let image = images.get(url);
  if (!image) {
    if (images.size > 3) images.clear();
    image = new Image();
    image.src = url;
    images.set(url, image);
  }
  if (!image.complete) image.addEventListener('load', ready, { once: true });
  return image.complete && image.naturalWidth ? image : null;
}

/** Canh phia sau kinh, ve lai dung nhu CSS dang ve: { url, y hoac anchor, dim, veil, colors, blobs }. null la anh chua tai xong. */
function scene(behind, w, h, ready) {
  const canvas = document.createElement('canvas'), scale = Math.min(1, 1024 / Math.max(w, h));
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const g = canvas.getContext('2d');
  g.scale(canvas.width / w, canvas.height / h);
  const fill = (style) => { g.fillStyle = style; g.fillRect(0, 0, w, h); };
  if (behind.url) {
    const image = load(behind.url, ready);
    if (!image) return null;
    const grow = Math.max(w / image.naturalWidth, h / image.naturalHeight), iw = image.naturalWidth * grow, ih = image.naturalHeight * grow;
    const y = behind.anchor === undefined ? behind.y ?? 0.5 : cropAt(ih / iw, behind.anchor, w, h) / 100;
    g.drawImage(image, (w - iw) / 2, (h - ih) * y, iw, ih);
  } else {
    const down = g.createLinearGradient(0, 0, 0, h);
    behind.colors.forEach((c, i, all) => down.addColorStop(i / Math.max(1, all.length - 1), c));
    // Nen widget trong mo de lo man hinh may: lot mau trung tinh, khong thi giot nuoc be cong ra mau den
    fill('#a9b8c4');
    fill(down);
    for (const [x, y, r, from, to] of behind.blobs ?? []) {
      const round = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r);
      round.addColorStop(0, from);
      round.addColorStop(1, to);
      fill(round);
    }
  }
  if (behind.dim) fill(behind.dim);
  if (behind.veil) {
    const shade = g.createLinearGradient(0, 0, 0, h);
    behind.veil.forEach(([at, c]) => shade.addColorStop(at, c));
    fill(shade);
  }
  return canvas;
}
/** Thu nho dan tung nua de moi diem la trung binh that cua vung quanh no. */
function blur(canvas) {
  while (canvas.width > 48) {
    const half = document.createElement('canvas');
    half.width = Math.ceil(canvas.width / 2);
    half.height = Math.ceil(canvas.height / 2);
    half.getContext('2d').drawImage(canvas, 0, 0, half.width, half.height);
    canvas = half;
  }
  return canvas;
}

/** Tra ve ham ve, hoac null neu may khong co GPU chay duoc. */
export function painter(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const parallel = gl.getExtension('KHR_parallel_shader_compile'), programs = new Map();
  let program = null;
  /** Dich shader rieng cho mot hieu ung, chay ngam de trang khong dung lai cho. */
  const compile = (kind, gale, pane, snow, frost) => {
    const made = { id: gl.createProgram(), at: {}, ready: false }, head = `const float kind = ${kind}.0;\nconst bool GALE = ${gale};\nconst bool PANE = ${pane};\nconst bool SNOW = ${snow};\nconst bool FROST = ${frost};\n`;
    const shaders = [[gl.VERTEX_SHADER, 'void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, `precision highp float;\n${head}${SHADER}`]].map(([type, code]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\n${code}`);
      gl.compileShader(shader);
      gl.attachShader(made.id, shader);
      return shader;
    });
    gl.linkProgram(made.id);
    made.log = () => shaders.map((shader) => gl.getShaderInfoLog(shader)).join(' ');
    return made;
  };
  /** true la dung duoc, false la con dang dich, null la may khong dich noi. */
  const use = (sky) => {
    const parts = [Math.max(0, KIND.indexOf(sky.effect)), sky.gale > 0, sky.rain > 0 || sky.wet || sky.damp > 0, sky.snow > 0, sky.frost > 0], key = parts.join();
    if (!programs.has(key)) programs.set(key, compile(...parts));
    const next = programs.get(key);
    if (!next.ready) {
      if (parallel && !gl.getProgramParameter(next.id, parallel.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(next.id, gl.LINK_STATUS)) {
        if (gl.isContextLost()) return false;
        console.warn('Khong dung duoc hieu ung GPU', next.log());
        return null;
      }
      next.ready = true;
      gl.useProgram(next.id);
      ['photoMap', 'blurredMap'].forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(next.id, name), unit));
    }
    program = next;
    gl.useProgram(next.id);
    return true;
  };
  const set = (name, ...values) => gl[`uniform${values.length}f`](program.at[name] ??= gl.getUniformLocation(program.id, name), ...values);
  for (const unit of [0, 1]) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  }
  let last = null, size = '';
  /** [w] x [h] la co theo px CSS. Tra ve false neu chua san sang (canh phia sau chua tai, shader dang dich), null neu may khong ve duoc. */
  return (sky, behind, w, h, time, { full = false, light = 'day', ready = () => {} } = {}) => {
    if (gl.isContextLost()) return false;
    const usable = use(sky);
    if (!usable) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      return usable;
    }
    if (last !== behind || size !== `${w}x${h}`) {
      const photo = scene(behind, w, h, ready);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!photo) return false;
      [photo, blur(photo)].forEach((image, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      });
      last = behind;
      size = `${w}x${h}`;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    const strike = sky.effect === 'storm' ? lightning(time) : null, { moon, sun, shade } = sky;
    set('size', w, h);
    set('density', canvas.width / w);
    set('screenHeight', canvas.height);
    set('time', time);
    set('rain', sky.rain);
    set('wet', sky.wet ? 1 : 0);
    set('snow', sky.snow);
    set('frost', sky.frost);
    set('damp', sky.damp);
    set('lean', 0); // may tinh khong co cam bien nghieng
    set('tilt', Math.min(1.5, Math.max(0.03, sky.wind / 60)));
    set('gale', sky.gale);
    set('full', full ? 1 : 0);
    set('sunny', sun?.x ?? 0.88, sun?.y ?? 0, sun?.low ?? 0, sun?.cloud ?? 0);
    set('disc', sun?.disc && full ? sun.risen : 0);
    set('shade', shade?.x ?? 0, -(shade?.y ?? 0), shade?.r ?? 0, !shade ? 0 : shade.solar ? 1 : 2);
    set('hidden', shade?.cover ?? 0);
    set('night', sky.night ? 1 : 0);
    set('tint', ...(TINTS[light] ?? [1, 1, 1, 1]));
    set('strike', strike?.flash ?? 0, strike?.bolt ?? 0, strike?.x ?? 0, strike?.seed ?? 0);
    set('moon', moon?.phase ?? -1, moon?.path ?? 0, (moon?.lit ?? 0) * (1 - 0.94 * (shade?.cover ?? 0)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  };
}
