// Sinh src/js/du-lieu.js tu ma nguon ban Android de hai ban luon giong nhau.
// Chay: node tools/sinh-du-lieu.mjs [thu muc ban Android]
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const here = fileURLToPath(new URL('.', import.meta.url));
const main = join(process.argv[2] ?? join(here, '../../untitled'), 'app/src/main');
const kotlin = (name) => readFileSync(join(main, 'java/com/example/thoitiet', `${name}.kt`), 'utf8');
const strings = (block) => [...block.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));
const between = (text, from, to) => {
  const start = text.indexOf(from);
  if (start < 0) throw new Error(`Khong thay: ${from}`);
  return text.slice(start + from.length, text.indexOf(to, start + from.length));
};
const hex = (n) => `#${n.toLowerCase()}`;
/** #AARRGGBB cua Android sang #RRGGBBAA cua CSS. */
const css = (c) => (c.length === 9 ? `#${c.slice(3)}${c.slice(1, 3)}` : c).toLowerCase();

const files = [...between(kotlin('TearPhotos'), 'intArrayOf(', ')').matchAll(/R\.drawable\.(lich3?_\w+)/g)].map((m) => m[1]);
const names = strings(between(kotlin('PictureGallery'), 'val NAMES = arrayOf(', '\n        )'));
if (files.length !== names.length) throw new Error(`Lech so tranh: ${files.length} tep, ${names.length} ten`);

const palettes = {};
for (const m of kotlin('PicturePalettes').matchAll(/put\(R\.drawable\.(\w+), ((?:0x[0-9A-F]{6}, ){5})(\d+)\)/g)) {
  palettes[m[1]] = [...m[2].match(/0x[0-9A-F]{6}/g).map((c) => hex(c.slice(2))), +m[3]];
}
const TRANH = files.map((file, i) => {
  if (!palettes[file]) throw new Error(`Thieu mau: ${file}`);
  return [file, names[i], palettes[file]];
});

const MAU = {};
for (const m of kotlin('Palette').matchAll(/"(\w+)" to of\(((?:0x[0-9A-F]{6}(?:, )?){5})\)/g)) MAU[m[1]] = m[2].split(', ').map((c) => hex(c.slice(2)));
const HINH = [...kotlin('Wallpaper').matchAll(/Triple\("(\w+)", "([^"]+)", R\.drawable\.(\w+)\)/g)].map((m) => {
  if (!MAU[m[1]]) MAU[m[1]] = palettes[m[3]].slice(0, 5);
  return [m[1], m[2]];
});

const TUC_NGU = between(kotlin('Proverbs'), '"""', '"""').split('\n').map((l) => l.trim()).filter(Boolean);

// Nhom co mang con thi xep theo buoi: sang, trua, chieu, toi (nhac nang gat khong co buoi toi)
const slots = (block) => {
  const inner = block.split(/^ {8}arrayOf\(/m).slice(1).map(strings);
  if (inner.length && inner.length < 3) throw new Error(`Nhom thieu buoi: ${inner.length}`);
  return inner.length ? inner : strings(block);
};
const groups = (text, kind) => Object.fromEntries([...text.matchAll(new RegExp(`private val ([A-Z_]+) = ${kind}\\(\\n([\\s\\S]*?)\\n    \\)`, 'g'))].map((m) => [m[1], slots(m[2])]));
const NHAC = groups(kotlin('Advice'), 'arrayOf');
const DEP = groups(kotlin('NiceDays'), 'listOf');

// Nen widget va nen app khi hinh nen la "Thoi tiet"
const colors = (file) => [...readFileSync(join(main, 'res/drawable', `${file}.xml`), 'utf8').matchAll(/android:(?:start|center|end)Color="(#[0-9A-F]+)"/gi)].map((m) => css(m[1]));
const NEN = { app: {}, tron: {}, normal: {}, clear: {}, frost: {} };
for (const sky of ['day', 'night', 'cloudy', 'rain']) {
  NEN.app[sky] = colors(`bg_${sky}`);
  NEN.tron[sky] = colors(`plain_${sky}`).slice(0, 3);
  for (const style of ['normal', 'clear', 'frost']) NEN[style][sky] = colors(`widget_${style}_${sky}`).slice(0, 3);
}

const have = new Set(readdirSync(join(here, '../src/img/lich')).map((f) => f.replace('.webp', '')));
for (const file of files) if (!have.has(file)) throw new Error(`Chua chep tranh: ${file}`);

// Bo mau cua ba kieu nen dac, vi tri canh tranh va icon ve rieng cho nen giay
const FIELDS = ['background', 'surface', 'selected', 'line', 'ink', 'dim', 'accent', 'onAccent', 'bar', 'tip', 'onTip', 'gold', 'weekend', 'holiday', 'festival', 'event', 'rain', 'warm'];
const KIEU = {};
for (const m of kotlin('Skin').matchAll(/val ([A-Z]+) = Skin\(\s*(true|false), Art\.([A-Z]+),([\s\S]*?), (\d+)f, (true|false)\s*\)/g)) {
  const colors = [...m[4].matchAll(/rgb\(0x([0-9A-F]{6})\)/g)].map((c) => hex(c[1]));
  if (colors.length !== FIELDS.length) throw new Error(`Lech so mau: ${m[1]}`);
  KIEU[m[1].toLowerCase()] = { light: m[2] === 'true', art: m[3].toLowerCase(), radius: +m[5], serif: m[6] === 'true', ...Object.fromEntries(FIELDS.map((f, i) => [f, colors[i]])) };
}
if (Object.keys(KIEU).length !== 3) throw new Error('Thieu bo mau kieu nen dac');
const skyArt = between(kotlin('Wallpaper'), 'internal object SkyArt {', 'fun pick(');
const CANH = strings(between(skyArt, 'CLEAR = listOf(', ')')), TOI = strings(between(skyArt, 'DARK = setOf(', ')'));
const NEO = Object.fromEntries([...skyArt.replace('Wallpaper.PHOTO', '"photo"').matchAll(/"(\w+)" to ([\d.]+)f/g)].map((m) => [m[1], +m[2]]));

function svg(xml) {
  const defs = [], attrs = (tag) => Object.fromEntries([...tag.matchAll(/android:(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const body = [...xml.matchAll(/<group[^>]*>|<\/group>|<path[^>]*?(\/>|>[\s\S]*?<\/path>)/g)].map(([tag]) => {
    if (tag === '</group>') return '</g>';
    const a = attrs(tag.match(/^<[^>]*>/)[0]);
    if (tag.startsWith('<group')) return `<g transform="translate(${a.translateX ?? 0} ${a.translateY ?? 0}) scale(${a.scaleX ?? 1} ${a.scaleY ?? 1})">`;
    let fill = a.fillColor ? css(a.fillColor) : 'none';
    const g = tag.match(/<gradient[^>]*>/);
    if (g) {
      const c = attrs(g[0]);
      fill = `url(#g${defs.length})`;
      defs.push(`<linearGradient id="g${defs.length}" gradientUnits="userSpaceOnUse" x1="${c.startX}" y1="${c.startY}" x2="${c.endX}" y2="${c.endY}"><stop stop-color="${css(c.startColor)}"/><stop offset="1" stop-color="${css(c.endColor)}"/></linearGradient>`);
    }
    return `<path d="${a.pathData}" fill="${fill}"${a.strokeColor ? ` stroke="${css(a.strokeColor)}" stroke-width="${a.strokeWidth}" stroke-linecap="round"` : ''}/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>${defs.join('')}</defs>${body}</svg>\n`;
}
for (const name of ['sunny', 'night', 'partly_day', 'partly_night', 'cloudy', 'fog', 'rain', 'snow', 'thunder']) {
  writeFileSync(join(here, `../src/img/ic_${name}_paper.svg`), svg(readFileSync(join(main, `res/drawable/ic_${name}_paper.xml`), 'utf8')));
}
writeFileSync(join(here, '../src/js/bo-mau.js'), `// Tep nay do tools/sinh-du-lieu.mjs sinh ra tu ban Android, dung sua tay.

/** Bo mau cua ba kieu nen dac. */
export const KIEU = ${JSON.stringify(KIEU, null, 1)};

/** Vi tri vat chinh cua tung hinh, canh ngay troi quang, va hinh von da toi. */
export const NEO = ${JSON.stringify(NEO)};
export const CANH = ${JSON.stringify(CANH)};
export const TOI = ${JSON.stringify(TOI)};
`);

const list = (rows) => `[\n${rows.map((r) => `  ${JSON.stringify(r)},`).join('\n')}\n]`;
const out = `// Tep nay do tools/sinh-du-lieu.mjs sinh ra tu ban Android, dung sua tay.

/** Tranh lich bloc: [tep, ten, [chu, cuoi tuan, hom nay, le duoc nghi, le thuong, do phu toi]]. */
export const TRANH = ${list(TRANH)};

/** Hinh nen ve san: [khoa, ten]. */
export const HINH = ${list(HINH)};

/** Bo mau theo hinh nen: [chu, cuoi tuan, hom nay, le duoc nghi, le thuong]. */
export const MAU = ${JSON.stringify(MAU, null, 1)};

/** Nen khi khong dung hinh, theo troi va kieu giao dien. */
export const NEN = ${JSON.stringify(NEN)};

export const TUC_NGU = ${list(TUC_NGU)};

export const NHAC = ${JSON.stringify(NHAC, null, 1)};

export const DEP = ${JSON.stringify(DEP, null, 1)};
`;
writeFileSync(join(here, '../src/js/du-lieu.js'), out);
console.log(`${TRANH.length} tranh, ${HINH.length} hinh nen, ${Object.keys(MAU).length} bo mau, ${TUC_NGU.length} cau, nhac ${Object.keys(NHAC)}, dep ${Object.keys(DEP)}`);

// Mat troi, mat trang ve san trong tranh, va tranh von la canh dem
const lamps = kotlin('PictureLights'), DEN = Object.fromEntries([...lamps.matchAll(/R\.drawable\.(\w+) to intArrayOf\((\d+), (\d+), (\d+)\)/g)].map((m) => [m[1], m.slice(2).map(Number)]));
const DARK = [...between(lamps, 'val DARK = setOf(', ')').matchAll(/R\.drawable\.(\w+)/g)].map((m) => m[1]);
if (Object.keys(DEN).length < 50 || DARK.length < 5) throw new Error('Khong doc duoc PictureLights.kt');
writeFileSync(join(here, '../src/js/den-tranh.js'), `// Tep nay do tools/sinh-du-lieu.mjs sinh ra tu ban Android, dung sua tay.

/** Mat troi, mat trang ve san trong tranh: tam va ban kinh theo phan nghin be rong anh. */
export const DEN = ${JSON.stringify(DEN)};
/** Tranh von la canh dem. */
export const TRANH_DEM = ${JSON.stringify(DARK)};
`);

// Hieu ung troi: doi shader cua Android (AGSL) sang WebGL, de ba ban luon ve giong nhau
const agsl = between(kotlin('SkyShader'), 'const val CODE = """', '"""').split('\n').map((line) => line.slice(12)).join('\n').trim();
const glsl = agsl
  .replace(/uniform shader (\w+);/g, 'uniform sampler2D $1Map;')
  .replace(/\b(photo|blurred)\.eval\(/g, '$1At(')
  .replace(/\bhalf4 main\(float2 p\) \{/, 'void main() {\n    vec2 p = vec2(gl_FragCoord.x, screenHeight - gl_FragCoord.y);')
  // Trinh duyet dich ca shader mat hon 10 giay; moi lan chi dich dung hieu ung dang can (hang so do kinh-mua.js dien)
  .replace('uniform float kind;\n', '')
  .replace('if (gale > 0.0) o = leaves', 'if (GALE) o = leaves').replace('if (gale > 0.0) {', 'if (GALE) {')
  .replace('if (rain > 0.0 || wet > 0.5 || damp > 0.0) o = pane', 'if (PANE) o = pane')
  .replace('if (snow > 0.0) o = landed', 'if (SNOW) o = landed').replace('if (frost > 0.0) o = rime', 'if (FROST) o = rime')
  // Cua so khong co thanh trang thai nen khong can mo dan o mep
  .replace(/float edge = mix\(1\.0, smoothstep.*\n/, 'float edge = 1.0;\n')
  .replace(/return half4\(half3\((.*)\), half\(o\.a\)\);/, 'result = vec4($1, o.a);')
  .replace(/\b(?:float|half)([234])\b/g, 'vec$1')
  .replace(/(uniform sampler2D blurredMap;\n)/, '$1uniform float screenHeight;\nout vec4 result;\nvec4 photoAt(vec2 p) { return textureLod(photoMap, p / (size * density), 0.0); }\nvec4 blurredAt(vec2 p) { return textureLod(blurredMap, p / (size * density), 0.0); }\n');
for (const need of ['if (GALE) o', 'if (GALE) {', 'if (PANE) o', 'if (SNOW) o', 'if (FROST) o', 'textureLod(photoMap']) if (!glsl.includes(need)) throw new Error(`Shader Android da doi, khong tim thay: ${need}`);
for (const left of ['uniform float kind', 'half', '.eval(', 'uniform shader']) if (glsl.includes(left)) throw new Error(`Shader con sot cu phap Android: ${left}`);
writeFileSync(join(here, '../src/js/troi-shader.js'), `// Tep nay do tools/sinh-du-lieu.mjs sinh ra tu SkyShader.kt cua ban Android, dung sua tay.\nexport const SHADER = ${JSON.stringify(`precision highp float;\n${glsl}\n`).replaceAll('\\n', '\\n\\\n')};\n`);
