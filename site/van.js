/* The things on the home page's stage: the van (real photos, from the side and from above), the forklift,
   the pallet and the road. Units are metres; the van looks towards +x, its wheels stand on y = 0. */
import * as T from './three.min.js';

const DARK = 0x15191c, YELLOW = 0xffcb05;
const mat = (color) => new T.MeshLambertMaterial({ color });

function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
}

function wheel(r = 0.37, w = 0.24) {
  const g = new T.Group(), tyre = new T.Mesh(new T.CylinderGeometry(r, r, w, 40), mat(0x1a1d20));
  tyre.rotation.x = Math.PI / 2; g.add(tyre);
  for (const s of [1, -1]) {
    const rim = new T.Mesh(new T.CircleGeometry(r * 0.66, 36), mat(0xd4dadf));
    rim.position.z = s * (w / 2 + 0.004); if (s < 0) rim.rotation.y = Math.PI; g.add(rim);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, hole = new T.Mesh(new T.CircleGeometry(r * 0.15, 16), mat(0x2b3136));
      hole.position.set(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, s * (w / 2 + 0.008));
      if (s < 0) hole.rotation.y = Math.PI; g.add(hole);
    }
  }
  return g;
}

/* ---- the van: two cut-out photos on one body. doblo.webp is its side, standing upright, wheel.webp its
   turning wheels; top.webp is the view from
   above, laid over the outline of the side, so that both belong together while the camera rises. ---- */
const PHOTO = { w: 5.957, h: 2.425, x: 0.0285, y: 1.1945, wheel: 0.397, wheels: [[-2.041, 0.405], [1.938, 0.388]] };
const ABOVE = { from: -2.967, to: 2.989, half: 1.446 };
/* half the width along the van, measured on the picture from above: the side photo bends round the corners like this */
const HALF = [[-2.95, 0], [-2.92, 0.7], [-2.88, 0.94], [-2.8, 1.05], [-2.7, 1.09], [-2.5, 1.11], [-1.5, 1.13], [0, 1.13], [0.8, 1.1], [1.6, 1.09], [1.9, 1.09], [2.1, 1.08], [2.3, 1.03], [2.45, 0.99], [2.6, 0.91], [2.7, 0.82], [2.8, 0.71], [2.88, 0.6], [2.94, 0.47], [2.98, 0.05]], SIDE = 1.12;
/* height of the outline along the van, measured on the photo */
const OUTLINE = [[-2.95, 0.5], [-2.9, 0.66], [-2.86, 0.88], [-2.8, 1.06], [-2.74, 1.85], [-2.68, 2.31], [-2.6, 2.35], [-2.4, 2.35], [-1.8, 2.36], [-1.1, 2.35], [-0.5, 2.34], [0, 2.3], [0.3, 2.27], [0.5, 2.23], [0.7, 2.15], [0.85, 2.05], [1, 1.93], [1.2, 1.78], [1.4, 1.61], [1.6, 1.45], [1.75, 1.41], [1.9, 1.39], [2.1, 1.36], [2.3, 1.33], [2.5, 1.28], [2.65, 1.23], [2.75, 1.17], [2.83, 1.07], [2.9, 0.81], [2.96, 0.72]];

function sheet(pos, uv) {
  const idx = [], g = new T.BufferGeometry();
  for (let a = 2; a < pos.length / 3; a += 2) idx.push(a - 2, a - 1, a, a, a - 1, a + 1);
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
function sideSheet() {
  const pos = [], uv = [], left = PHOTO.x - PHOTO.w / 2, low = PHOTO.y - PHOTO.h / 2;
  for (const [x, z] of [[left, HALF[0][1]], ...HALF, [left + PHOTO.w, HALF[HALF.length - 1][1]]]) {
    const u = (x - left) / PHOTO.w;
    pos.push(x, low + PHOTO.h, z, x, low, z); uv.push(u, 1, u, 0);
  }
  return sheet(pos, uv);
}
function roofSheet() {
  const pos = [], uv = [], xs = [ABOVE.from, ...OUTLINE.map((p) => p[0]), ABOVE.to];
  const ys = [OUTLINE[0][1], ...OUTLINE.map((p) => p[1]), OUTLINE[OUTLINE.length - 1][1]];
  xs.forEach((x, i) => {
    const u = (x - ABOVE.from) / (ABOVE.to - ABOVE.from);
    pos.push(x, ys[i], -ABOVE.half, x, ys[i], ABOVE.half); uv.push(u, 1, u, 0);
  });
  return sheet(pos, uv);
}

/* 15 spokes stand 0.42 rad apart; less than half of it per picture always looks like turning forwards */
const MAX_TURN = 0.15;

export function makeVan(onLoad) {
  const g = new T.Group(), mats = [];
  let waiting = 2 + PHOTO.wheels.length * 2, angle = 0, last = null, blur = 0;
  const picture = (file, geo, x, y, z, order) => {
    const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }), p = new T.Mesh(geo, m), img = new Image();
    m.visible = false;
    img.onload = () => {
      m.map = new T.CanvasTexture(img); m.map.colorSpace = T.SRGBColorSpace; m.map.anisotropy = 8; m.visible = true; m.needsUpdate = true;
      waiting -= 1; if (!waiting) onLoad();
    };
    img.src = new URL(file, import.meta.url).href;
    p.position.set(x, y, z); p.renderOrder = order; g.add(p); mats.push(m);
    return p;
  };
  picture('./doblo.webp', sideSheet(), 0, 0, 0, 1);
  const disc = new T.PlaneGeometry(PHOTO.wheel * 2, PHOTO.wheel * 2);
  const both = (file, order) => PHOTO.wheels.map(([x, y]) => picture(file, disc, x, y, SIDE + 0.02, order));
  const sharp = both('./wheel.webp', 2), fast = both('./wheel-fast.webp', 3);
  picture('./top.webp', roofSheet(), 0, 0, 0, 4);
  return {
    group: g, height: PHOTO.h,
    fade(k) { g.visible = k > 0; for (const m of mats) m.opacity = k; for (const w of fast) w.material.opacity = k * blur; },
    /** the van stands at `s` metres. A picture never turns further than MAX_TURN, or the equal spokes would seem to stand
        still; the speed shows in the blurred wheel instead. Returns true while the blur still has to fade. */
    roll(s) {
      const turn = last === null ? 0 : (s - last) / PHOTO.wheel, want = Math.min(0.7, Math.max(0, (Math.abs(turn) - 0.08) / 0.3));
      last = s; angle -= Math.max(-MAX_TURN, Math.min(MAX_TURN, turn));
      blur = Math.max(want, blur - 0.12);
      for (const w of [...sharp, ...fast]) w.rotation.z = angle;
      return blur > 0;
    },
  };
}

export function makeForklift() {
  const g = new T.Group(), y = mat(YELLOW), d = mat(DARK), steel = mat(0x4a545c);
  g.add(box(1.25, 0.55, 1.05, y, -0.35, 0.62), box(0.45, 0.85, 1.08, d, -1.05, 0.72), box(0.5, 0.12, 0.6, d, -0.45, 1.0), box(0.12, 0.55, 0.56, d, -0.74, 1.28));
  const post = (x0, y0, x1, y1) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    for (const z of [-0.48, 0.48]) { const p = box(0.06, l, 0.06, d, (x0 + x1) / 2, (y0 + y1) / 2, z); p.rotation.z = -Math.atan2(x1 - x0, y1 - y0); g.add(p); }
  };
  post(-1.0, 1.1, -0.85, 2.1); post(0.22, 0.85, 0.0, 2.1);
  g.add(box(1.0, 0.06, 1.05, d, -0.42, 2.12));
  post(-0.05, 0.9, -0.2, 1.3);
  for (const z of [-0.36, 0.36]) g.add(box(0.1, 2.25, 0.09, steel, 0.42, 1.2, z));
  const wheels = [];
  for (const [x, r] of [[0.15, 0.32], [-0.95, 0.27]]) for (const s of [1, -1]) { const w = wheel(r, 0.2); w.position.set(x, r, s * 0.5); g.add(w); wheels.push(w); }
  const forks = new T.Group();
  forks.add(box(0.06, 0.6, 0.95, d, 0.51, 0.34));
  for (const z of [-0.3, 0.3]) forks.add(box(1.15, 0.045, 0.11, steel, 1.1, 0.06, z));
  g.add(forks);
  return { group: g, forks, wheels };
}

export function makePallet() {
  const g = new T.Group(), wood = mat(0xc08a4c), card = mat(0xd9ae74), card2 = mat(0xcb9c60), tape = mat(0xefd3a4);
  g.add(box(1.2, 0.025, 0.8, wood, 0, 0.13));
  for (const x of [-0.54, 0, 0.54]) g.add(box(0.12, 0.1, 0.8, wood, x, 0.07));
  g.add(box(1.2, 0.02, 0.8, wood, 0, 0.01));
  const carton = (x, y, w, h, m) => g.add(box(w, h, 0.76, m, x, y + h / 2), box(0.07, h + 0.004, 0.765, tape, x, y + h / 2));
  carton(-0.29, 0.145, 0.57, 0.5, card); carton(0.29, 0.145, 0.57, 0.5, card2);
  carton(-0.29, 0.65, 0.57, 0.42, card2); carton(0.29, 0.65, 0.57, 0.42, new T.MeshLambertMaterial({ color: 0x00509d }));
  return g;
}

/* ---- the road: a straight piece with a deep front (from the side it is the whole ground), a bend, a long straight ---- */
export const ROAD = { half: 1.8, r: 8 };
export function makeRoad(bendAt) {
  const g = new T.Group(), black = new T.MeshBasicMaterial({ color: 0x000000, side: T.DoubleSide });
  const back = 400, deep = 60, h = ROAD.half, r = ROAD.r;
  g.add(box(bendAt + back, deep, h * 2, black, (bendAt - back) / 2, -deep / 2, 0));
  const s = new T.Shape(), far = 30000;
  s.moveTo(0, h); s.absarc(0, -r, r + h, Math.PI / 2, 0, true); s.lineTo(r + h, -far); s.lineTo(r - h, -far);
  s.lineTo(r - h, -r); s.absarc(0, -r, r - h, 0, Math.PI / 2, false); s.lineTo(0, h);
  const bend = new T.Mesh(new T.ShapeGeometry(s, 48), black);
  bend.rotation.x = -Math.PI / 2; bend.position.set(bendAt, -0.001, 0); g.add(bend);
  return g;
}
/** where the van is after s metres: along x, round the bend, then towards the viewer (+z) */
export function onRoad(s, bendAt) {
  if (s <= bendAt) return { x: s, z: 0, turn: 0 };
  const arc = (ROAD.r * Math.PI) / 2, d = s - bendAt;
  if (d < arc) { const a = d / ROAD.r; return { x: bendAt + ROAD.r * Math.sin(a), z: ROAD.r * (1 - Math.cos(a)), turn: a }; }
  return { x: bendAt + ROAD.r, z: ROAD.r + d - arc, turn: Math.PI / 2 };
}
