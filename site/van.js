/* The things on the home page's stage: the van, the forklift, the pallet (all of them real pictures) and the road.
   Units are metres; everything looks towards +x and stands on y = 0. The pictures are drawn in the order of `order`. */
import * as T from './three.min.js';

const ADD = 2; /* three's AdditiveBlending */
/* how far a thing is mirrored in the asphalt, and how strongly right under it */
const MIRROR = { depth: 1.5, strength: 0.2, steps: 10 };

/** a picture on a sheet; `done` is called when it is there */
function picture(file, geo, order, done, extra = {}) {
  const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, ...extra });
  const p = new T.Mesh(geo, m), img = new Image();
  m.visible = false; p.renderOrder = order;
  img.onload = () => {
    m.map = new T.CanvasTexture(img); m.map.colorSpace = T.SRGBColorSpace; m.map.anisotropy = 8; m.visible = true; m.needsUpdate = true;
    done();
  };
  img.src = new URL(file, import.meta.url).href;
  return p;
}
/** the same picture upside down below the ground, fading out: wet-looking asphalt. (x, y) is the middle of the picture */
function mirrored(file, w, h, x, y, done) {
  const pos = [], uv = [], col = [];
  for (let i = 0; i <= MIRROR.steps; i++) {
    const up = (MIRROR.depth * i) / MIRROR.steps, c = MIRROR.strength * (1 - i / MIRROR.steps) ** 2, t = (up - y) / h + 0.5;
    pos.push(x - w / 2, -up, 0, x + w / 2, -up, 0); uv.push(0, t, 1, t); col.push(c, c, c, c, c, c);
  }
  const g = sheet(pos, uv);
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return picture(file, g, 1, done, { blending: ADD, vertexColors: true });
}
/** a soft black spot, w × h metres */
function shadow(w, h, dark, order) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), n = 128;
  cv.width = cv.height = n;
  const px = c.createImageData(n, n), edge = (k) => { const q = Math.min(1, Math.max(0, (1 - Math.abs(k * 2 - 1)) * 3.2)); return q * q * (3 - 2 * q); };
  for (let i = 0; i < n * n; i++) px.data[i * 4 + 3] = 255 * edge((i % n) / (n - 1)) * edge(Math.floor(i / n) / (n - 1));
  c.putImageData(px, 0, 0);
  const s = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, opacity: dark, depthWrite: false, depthTest: false }));
  s.renderOrder = order;
  return s;
}
function sheet(pos, uv) {
  const idx = [], g = new T.BufferGeometry();
  for (let a = 2; a < pos.length / 3; a += 2) idx.push(a - 2, a - 1, a, a, a - 1, a + 1);
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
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
  const g = new T.Group(), body = [], glow = [], dark = [];
  let waiting = 3 + PHOTO.wheels.length * 2, angle = 0, last = null, blur = 0;
  const done = () => { waiting -= 1; if (!waiting) onLoad(); };
  const add = (list, p, x = 0, y = 0, z = 0) => { p.position.set(x, y, z); g.add(p); list.push(p); return p; };
  const under = add(dark, shadow(7, 3.3, 0.75, 0.5), 0, 0.01, 0); under.rotation.x = -Math.PI / 2;
  add(dark, shadow(6.2, 0.3, 0.9, 0.6), 0, -0.155, 2);
  add(glow, mirrored('./doblo.webp', PHOTO.w, PHOTO.h, PHOTO.x, PHOTO.y, done), 0, 0, 2);
  add(body, picture('./doblo.webp', sideSheet(), 11, done));
  const disc = new T.PlaneGeometry(PHOTO.wheel * 2, PHOTO.wheel * 2);
  const both = (file, order) => PHOTO.wheels.map(([x, y]) => add(body, picture(file, disc, order, done), x, y, SIDE + 0.02));
  const sharp = both('./wheel.webp', 12), fast = both('./wheel-fast.webp', 13);
  add(body, picture('./top.webp', roofSheet(), 14, done));
  return {
    group: g, height: PHOTO.h,
    /** k: how much of the van is seen; ground: is there a road under it (0…1); side: is it seen from the side (0…1);
        mirror: weaker while texts stand on the road */
    fade(k, ground, side, mirror = 1) {
      g.visible = k > 0;
      for (const p of body) p.material.opacity = k;
      for (const w of fast) w.material.opacity = k * blur;
      for (const p of glow) p.material.opacity = ground * side * mirror;
      dark[0].material.opacity = 0.75 * ground * (1 - side); dark[1].material.opacity = 0.9 * ground * side;
    },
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

/* ---- the forklift: a photo; its forks and wheels are own pictures. Measured in pixels of the photo ---- */
const LIFT = { m: 0.0021, heel: 1455, ground: 1077, body: [0, 0, 1420, 1095], forks: [1340, 400, 1950, 1095], wheels: [['front', 1219.3, 905.3, 172], ['rear', 284, 940, 141]] };
export function makeForklift(done) {
  const g = new T.Group(), forks = new T.Group();
  const X = (px) => (px - LIFT.heel) * LIFT.m + 0.55, Y = (px) => (LIFT.ground - px) * LIFT.m;
  const part = (file, [x0, y0, x1, y1], order, to) => {
    const w = (x1 - x0) * LIFT.m, h = (y1 - y0) * LIFT.m, x = (X(x0) + X(x1)) / 2, y = (Y(y0) + Y(y1)) / 2;
    const p = picture(file, new T.PlaneGeometry(w, h), order, done); p.position.set(x, y, 0); to.add(p);
    if (to === g) { const q = mirrored(file, w, h, x, y, done); q.position.z = 2; g.add(q); }
  };
  part('./forks.webp', LIFT.forks, 5, forks); part('./forklift.webp', LIFT.body, 7, g); g.add(forks);
  const wheels = LIFT.wheels.map(([name, x, y, r]) => {
    const w = picture(`./forklift-${name}.webp`, new T.PlaneGeometry(2 * r * LIFT.m, 2 * r * LIFT.m), 8, done);
    w.position.set(X(x), Y(y), 0); g.add(w);
    return { roll(s) { w.rotation.z = -s / (r * LIFT.m); } };
  });
  const s = shadow(3.3, 0.26, 0.9, 0.6); s.position.set(-1.05, -0.135, 2); g.add(s);
  return { group: g, forks, wheels };
}

export function makePallet(done) {
  const w = 1.26, h = (w * 571) / 722, g = new T.Group(), p = picture('./pallet.webp', new T.PlaneGeometry(w, h), 6, done);
  p.position.y = h / 2; g.add(p);
  return g;
}

/* ---- the road: a straight piece with a deep front (from the side it is the whole ground), a bend, a long straight ---- */
export const ROAD = { half: 1.8, r: 8 };
const ASPHALT = 0x15181b, LINE = { at: 1.5, w: 0.07 };
/** a strip of the road between `a` and `b` metres left of its middle: the bend and the long straight after it */
function strip(a, b, material) {
  const s = new T.Shape(), far = 30000, r = ROAD.r;
  s.moveTo(0, b); s.absarc(0, -r, r + b, Math.PI / 2, 0, true); s.lineTo(r + b, -far); s.lineTo(r + a, -far);
  s.lineTo(r + a, -r); s.absarc(0, -r, r + a, 0, Math.PI / 2, false); s.lineTo(0, b);
  const m = new T.Mesh(new T.ShapeGeometry(s, 48), material);
  m.rotation.x = -Math.PI / 2;
  return m;
}
export function makeRoad(bendAt) {
  const g = new T.Group(), black = new T.MeshBasicMaterial({ color: ASPHALT, side: T.DoubleSide }), white = new T.MeshBasicMaterial({ color: 0x8b9298, side: T.DoubleSide });
  const back = 400, deep = 60, h = ROAD.half, long = bendAt + back, mid = (bendAt - back) / 2;
  const ground = new T.Mesh(new T.BoxGeometry(long, deep, h * 2), black); ground.position.set(mid, -deep / 2, 0); g.add(ground);
  const bend = strip(-h, h, black); bend.position.set(bendAt, -0.001, 0); g.add(bend);
  for (const at of [-LINE.at, LINE.at]) {
    const curve = strip(at - LINE.w / 2, at + LINE.w / 2, white); curve.position.set(bendAt, 0.004, 0);
    const line = new T.Mesh(new T.PlaneGeometry(long, LINE.w), white); line.rotation.x = -Math.PI / 2; line.position.set(mid, 0.004, -at);
    g.add(curve, line);
  }
  /* the front of the ground: a little light on the edge, darker further down */
  const pos = [], col = [];
  for (const [y, c] of [[0, 0.075], [-0.05, 0.026], [-2.2, 0.0095], [-60, 0.0065]]) { pos.push(mid - long / 2, y, h + 0.01, mid + long / 2, y, h + 0.01); col.push(c, c * 1.06, c * 1.14, c, c * 1.06, c * 1.14); }
  const front = sheet(pos, new Array((pos.length / 3) * 2).fill(0));
  front.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.add(new T.Mesh(front, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
  return g;
}
/** where the van is after s metres: along x, round the bend, then towards the viewer (+z) */
export function onRoad(s, bendAt) {
  if (s <= bendAt) return { x: s, z: 0, turn: 0 };
  const arc = (ROAD.r * Math.PI) / 2, d = s - bendAt;
  if (d < arc) { const a = d / ROAD.r; return { x: bendAt + ROAD.r * Math.sin(a), z: ROAD.r * (1 - Math.cos(a)), turn: a }; }
  return { x: bendAt + ROAD.r, z: ROAD.r + d - arc, turn: Math.PI / 2 };
}
