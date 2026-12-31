// Tep nay do tools/sinh-du-lieu.mjs sinh ra tu ban Android, dung sua tay.

/** Bo mau cua ba kieu nen dac. */
export const KIEU = {
 "paper": {
  "light": true,
  "art": "edge",
  "radius": 14,
  "serif": true,
  "background": "#f7f1e3",
  "surface": "#efe6d2",
  "selected": "#e1d3b6",
  "line": "#ddd0b6",
  "ink": "#2b2320",
  "dim": "#6b5e53",
  "accent": "#b3261e",
  "onAccent": "#ffffff",
  "bar": "#efe6d2",
  "tip": "#e1e8cd",
  "onTip": "#2c3d1c",
  "gold": "#854a05",
  "weekend": "#b3261e",
  "holiday": "#b3261e",
  "festival": "#1f6e7a",
  "event": "#7b2cbf",
  "rain": "#1d6494",
  "warm": "#c8742c"
 },
 "scene": {
  "light": false,
  "art": "sheet",
  "radius": 18,
  "serif": false,
  "background": "#0f2a3a",
  "surface": "#173849",
  "selected": "#24495d",
  "line": "#2a4c5e",
  "ink": "#ffffff",
  "dim": "#b9ccd6",
  "accent": "#ffd166",
  "onAccent": "#2a2005",
  "bar": "#0f2a3a",
  "tip": "#ffd166",
  "onTip": "#2a2005",
  "gold": "#ffd166",
  "weekend": "#ffb38a",
  "holiday": "#ff9c8f",
  "festival": "#86e0dc",
  "event": "#ff9bdf",
  "rain": "#7fd0f2",
  "warm": "#ffd166"
 },
 "lacquer": {
  "light": false,
  "art": "frame",
  "radius": 6,
  "serif": true,
  "background": "#1c0d0b",
  "surface": "#2b1511",
  "selected": "#47221a",
  "line": "#4c2820",
  "ink": "#f6e3b8",
  "dim": "#c4a882",
  "accent": "#d9a441",
  "onAccent": "#2a1208",
  "bar": "#140807",
  "tip": "#7a1a14",
  "onTip": "#fbeccb",
  "gold": "#e8b64c",
  "weekend": "#f0805f",
  "holiday": "#ff8e75",
  "festival": "#9ccfb4",
  "event": "#ff9ad5",
  "rain": "#9cc6d4",
  "warm": "#d9a441"
 }
};

/** Vi tri vat chinh cua tung hinh, canh ngay troi quang, va hinh von da toi. */
export const NEO = {"tet":0.4,"hungking":0.4,"national":0.4,"midautumn":0.42,"newyear":0.45,"valentine":0.36,"women":0.4,"children":0.42,"vulan":0.45,"teacher":0.43,"christmas":0.42,"blossom":0.15,"blossom3d":0.22,"night":0.6,"sunrise":0.62,"forest":0.6,"photo":0.4};
export const CANH = ["paddy","gate","sea","lotus","sapa","turtle","halong","muine"];
export const TOI = ["night","hoian","night3d","hoian3d"];
