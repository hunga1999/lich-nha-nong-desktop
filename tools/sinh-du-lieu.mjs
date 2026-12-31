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
