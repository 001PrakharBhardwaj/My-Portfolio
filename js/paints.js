// The paint colours, shared by the studio and the ride. w is the weather and countryside that go with each one.
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('car.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('car.' + k, JSON.stringify(v)); } catch { /* private window */ } } };

// The order matters: the chosen paint is remembered by its position.
const PAINTS = [
  { name: 'Deep red', paint: '#8f0805', accent: '#d81e05', trim: '#7d0f08', room: '#393b40', ink: '#f3f1ec', ui: '#8f1a10', tone: '#eb9a89', w: { sky: '#4f95c4', haze: '#ffdcb0', ground: '#93a14c', dry: '#cdb163', hill: '#6d8c4f', far: '#8fa0b0', trees: ['#3f6d3a', '#64853a', '#c4762e'], sun: '#fff3d6', light: '#ffe3ba' } },
  { name: 'Copper', paint: '#a5490f', accent: '#f2a200', trim: '#93430f', room: '#3d3a37', ink: '#f3f1ec', ui: '#8a4312', tone: '#e6ae80', w: { sky: '#6fa8c8', haze: '#ffe2a0', ground: '#c9a844', dry: '#e6c765', hill: '#a39245', far: '#b09f8a', trees: ['#77852f', '#d08a24', '#b8571f'], sun: '#fff0c4', light: '#ffdc9c' } },
  { name: 'Midnight blue', paint: '#0a1f66', accent: '#2146e6', trim: '#3a63d8', room: '#363b45', ink: '#f3f1ec', ui: '#213f9c', tone: '#a5bdf4', w: { sky: '#2478cf', haze: '#d9ecf8', ground: '#6fa84c', dry: '#a3bd62', hill: '#4f8f56', far: '#7f9fc0', trees: ['#2c6f42', '#3f8a49', '#5e9a45'], sun: '#ffffff', light: '#fff6e6' } },
  { name: 'Silver', paint: '#9a9fa5', accent: '#d8336e', trim: '#8f1d12', room: '#34373b', ink: '#f3f1ec', ui: '#4a4f55', tone: '#cbd3da', w: { sky: '#7dbbe4', haze: '#fdeaea', ground: '#8dba67', dry: '#b9cf83', hill: '#7fae72', far: '#a5afc9', trees: ['#f0a4c0', '#e884aa', '#5f9854'], sun: '#ffffff', light: '#fff1ec' } },
  { name: 'Black', paint: '#060607', accent: '#e0a800', trim: '#b08d57', room: '#48494c', ink: '#f3f1ec', ui: '#6b5330', tone: '#dcc49d', w: { sky: '#3c3f7d', haze: '#ff9f6b', ground: '#7d7a48', dry: '#a98a52', hill: '#5c5a55', far: '#6e5474', trees: ['#35503a', '#4b5a38', '#7a4a34'], sun: '#ffd28a', light: '#ffc08a' } },
];
const SECRET = { name: 'Beetle', flip: true, paint: '#1f7a5a', accent: '#7a2bd6', room: '#3a3745', ink: '#f3f1ec', ui: '#5b21a8', tone: '#c3b1f3', w: { sky: '#3f3aa6', haze: '#e6c4f2', ground: '#4f9584', dry: '#7fb59a', hill: '#4a6f9a', far: '#7a6fbe', trees: ['#2f7a78', '#6a4fb0', '#b05fae'], sun: '#fff0ff', light: '#f4dcff' } };

// The secret paint is earned by driving one full lap. Anyone who unlocked it in the first version keeps it.
export const unlocked = () => store.get('toured', false) || store.get('letters', []).length === 7;
export const paints = () => (unlocked() ? [...PAINTS, SECRET] : PAINTS);
export const chosen = () => { const i = store.get('paint', 0); return paints()[i] ? i : 0; };

export function swatches(box, pick) { // fills a box with one button for each paint
  box.innerHTML = paints().map((p) => `<button type="button" aria-label="${p.name}" title="${p.name}" style="--c:${p.flip ? 'conic-gradient(#1f9a6a,#2b52d8,#8a2bd6,#1f9a6a)' : p.paint}"></button>`).join('') + '<span></span>';
  box.querySelectorAll('button').forEach((b, i) => { b.onclick = () => pick(i); });
}
export function mark(box, i) { box.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); box.querySelector('span').textContent = paints()[i].name; }
