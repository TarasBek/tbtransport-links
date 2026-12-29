/* The things on the home page's stage: the van, the forklift, the pallet (all of them real pictures) and the road.
   Units are metres; everything looks towards +x and stands on y = 0. The pictures are drawn in the order of `order`. */
import * as T from './three.min.js';

const ADD = 2; /* three's AdditiveBlending */
/* how far a thing is mirrored in the asphalt, and how strongly right under it */
const MIRROR = { depth: 1.5, strength: 0.1, steps: 10 };

/** a picture on a sheet; `done` is called when it is there */
function picture(file, geo, order, done, extra = {}, prepare = (img) => img) {
  const m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, ...extra });
  const p = new T.Mesh(geo, m), img = new Image();
  m.visible = false; p.renderOrder = order;
  img.onload = () => {
    m.map = new T.CanvasTexture(prepare(img)); m.map.colorSpace = T.SRGBColorSpace; m.map.anisotropy = 8; m.visible = true; m.needsUpdate = true;
    done();
  };
  img.src = new URL(file, import.meta.url).href;
  return p;
}
/** the rows of a mirrored picture: how deep each lies, and how bright it still is */
const DEPTHS = Array.from({ length: MIRROR.steps + 1 }, (_, i) => [(MIRROR.depth * i) / MIRROR.steps, MIRROR.strength * (1 - i / MIRROR.steps) ** 2]);
function glowSheet(x, w, uv) {
  const pos = [], col = [];
  for (const [up, c] of DEPTHS) { pos.push(x - w / 2, -up, 0, x + w / 2, -up, 0); col.push(c, c, c, c, c, c); }
  const g = sheet(pos, uv);
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}
const GLOW = { blending: ADD, vertexColors: true };
/** the same picture upside down below the ground, fading out: wet-looking asphalt. (x, y) is the middle of the picture;
    `wheels` ([x, y, radius]) are left out of it, they turn on their own */
function mirrored(file, w, h, x, y, done, wheels) {
  const uv = DEPTHS.flatMap(([up]) => { const t = (up - y) / h + 0.5; return [0, t, 1, t]; });
  const without = (img) => {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), k = img.width / w;
    cv.width = img.width; cv.height = img.height;
    c.drawImage(img, 0, 0); c.globalCompositeOperation = 'destination-out';
    for (const [wx, wy, wr] of wheels) { c.beginPath(); c.arc((wx - x + w / 2) * k, (y + h / 2 - wy) * k, wr * k, 0, 7); c.fill(); }
    return cv;
  };
  return picture(file, glowSheet(x, w, uv), 1, done, GLOW, without);
}
/** a wheel in the asphalt. The sheet stands still, so that it always fades downwards; the picture turns on it */
function mirroredWheel(file, x, y, radius, done) {
  const at = new T.Float32BufferAttribute(new Array(DEPTHS.length * 4).fill(0), 2), g = glowSheet(x, radius * 2, []);
  g.setAttribute('uv', at);
  const turn = (angle) => {
    const c = Math.cos(angle), s = Math.sin(angle);
    DEPTHS.forEach(([up], i) => [-1, 1].forEach((dx, j) => {
      const dy = (up - y) / radius;
      at.setXY(i * 2 + j, 0.5 + (dx * c + dy * s) / 2, 0.5 + (dy * c - dx * s) / 2);
    }));
    at.needsUpdate = true;
  };
  turn(0);
  return { mesh: picture(file, g, 1, done, GLOW), turn };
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
/** light on a sheet of w × h metres; bright(u, v) gives 0…1, u and v run 0…1 from the upper left corner */
function light(w, h, colour, bright, order) {
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), nx = 192, ny = 96;
  cv.width = nx; cv.height = ny;
  const px = c.createImageData(nx, ny);
  for (let i = 0; i < nx * ny; i++) {
    const b = Math.min(1, Math.max(0, bright((i % nx) / (nx - 1), Math.floor(i / nx) / (ny - 1))));
    for (let j = 0; j < 3; j++) px.data[i * 4 + j] = colour[j];
    px.data[i * 4 + 3] = 255 * b;
  }
  c.putImageData(px, 0, 0);
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace;
  const s = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true, opacity: 0, blending: ADD, depthWrite: false, depthTest: false }));
  s.renderOrder = order;
  return s;
}
const smooth = (x) => { const q = Math.min(1, Math.max(0, x)); return q * q * (3 - 2 * q); };
/** a cone from (0, from) to the right: narrow at the lamp, fading with the distance */
const cone = (from, slope, open) => (u, v) => smooth(1 - Math.abs(v - from - slope * u) / (0.03 + open * u)) * (1 - u) ** 1.7 * smooth(u / 0.02);
const ball = (u, v) => { const d = Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2); return d ** 3; };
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
  let waiting = 4 + PHOTO.wheels.length * 4, angle = 0, last = null, blur = 0;
  const done = () => { waiting -= 1; if (!waiting) onLoad(); };
  const add = (list, p, x = 0, y = 0, z = 0) => { p.position.set(x, y, z); g.add(p); list.push(p); return p; };
  const under = add(dark, shadow(7, 3.3, 0.75, 0.5), 0, 0.01, 0); under.rotation.x = -Math.PI / 2;
  add(dark, shadow(6.3, 0.6, 0.85, 0.6), 0, -0.23, 2);
  add(glow, mirrored('./doblo.webp?v=2', PHOTO.w, PHOTO.h, PHOTO.x, PHOTO.y, done, PHOTO.wheels.map((w) => [...w, PHOTO.wheel])), 0, 0, 2);
  const wet = (file) => PHOTO.wheels.map(([x, y]) => { const w = mirroredWheel(file, x, y, PHOTO.wheel, done); w.mesh.position.z = 2; g.add(w.mesh); return w; });
  const wetSharp = wet('./wheel.webp'), wetFast = wet('./wheel-fast.webp');
  add(body, picture('./doblo.webp?v=2', sideSheet(), 11, done));
  const disc = new T.PlaneGeometry(PHOTO.wheel * 2, PHOTO.wheel * 2);
  const both = (file, order) => PHOTO.wheels.map(([x, y]) => add(body, picture(file, disc, order, done), x, y, SIDE + 0.02));
  const WARM = [255, 238, 205], RED = [255, 50, 35];
  /* measured on the photo: the middle of the lamp's glass, and its front corner, where the beam leaves it */
  const lamp = { x: 2.62, y: 1.11, z: 0.77, tip: [2.78, 1.05] }, tail = { x: -2.7, y: 1.47 };
  const glass = picture('./lamp.webp', new T.PlaneGeometry(0.6475, 0.4415), 15, done, { blending: ADD, opacity: 0 });
  const fromSide = [
    [add([], light(8, 2.6, WARM, cone(0.3, 0.34, 0.3), 3), lamp.tip[0] + 4, lamp.tip[1] - 0.52, 2), 0.5],
    [add([], glass, 2.6177, 1.1124, 2), 1],
    [add([], light(1.7, 1.7, WARM, ball, 15), lamp.x + 0.08, lamp.y - 0.01, 2), 0.5],
    [add([], light(1.3, 2, RED, ball, 15), tail.x, tail.y, 2), 0.7],
  ];
  const beam = (u, w) => cone(0.33, -0.05, 0.3)(u, w) + cone(0.67, 0.05, 0.3)(u, w);
  const fromAbove = [[add([], light(11, 5, WARM, beam, 0.7), 2.7 + 5.5, 0.03, 0), 0.62]];
  for (const z of [-1, 1]) fromAbove.push([add([], light(1.3, 1.3, WARM, ball, 15), lamp.x + 0.05, lamp.y, z * lamp.z), 0.7], [add([], light(1, 1, RED, ball, 15), -2.95, tail.y, z * 0.95), 0.7]);
  for (const [m] of fromAbove) m.rotation.x = -Math.PI / 2;
  const sharp = both('./wheel.webp', 12), fast = both('./wheel-fast.webp', 13);
  add(body, picture('./top.webp', roofSheet(), 14, done));
  return {
    group: g, height: PHOTO.h,
    /** how bright the lamps are (0…1), seen from the side or from above; colour of the daylight on the van */
    lights(on, side, colour) {
      for (const [m, o] of fromSide) m.material.opacity = on * side * o;
      for (const [m, o] of fromAbove) m.material.opacity = on * (1 - side) * o;
      for (const p of [...body, ...glow]) p.material.color.setRGB(...colour, T.SRGBColorSpace);
      for (const w of [...wetSharp, ...wetFast]) w.mesh.material.color.setRGB(...colour, T.SRGBColorSpace);
    },
    /** k: how much of the van is seen; ground: is there a road under it (0…1); side: is it seen from the side (0…1);
        mirror: weaker while texts stand on the road */
    fade(k, ground, side, mirror = 1) {
      g.visible = k > 0;
      for (const p of body) p.material.opacity = k;
      for (const w of fast) w.material.opacity = k * blur;
      const shine = ground * side * mirror;
      for (const p of glow) p.material.opacity = shine;
      for (const w of wetSharp) w.mesh.material.opacity = shine * (1 - blur);
      for (const w of wetFast) w.mesh.material.opacity = shine * blur;
      dark[0].material.opacity = 0.75 * ground * (1 - side); dark[1].material.opacity = 0.85 * ground * side;
    },
    /** the van stands at `s` metres. A picture never turns further than MAX_TURN, or the equal spokes would seem to stand
        still; the speed shows in the blurred wheel instead. Returns true while the blur still has to fade. */
    roll(s) {
      const turn = last === null ? 0 : (s - last) / PHOTO.wheel, want = Math.min(0.7, Math.max(0, (Math.abs(turn) - 0.08) / 0.3));
      last = s; angle -= Math.max(-MAX_TURN, Math.min(MAX_TURN, turn));
      blur = Math.max(want, blur - 0.12);
      for (const w of [...sharp, ...fast]) w.rotation.z = angle;
      for (const w of [...wetSharp, ...wetFast]) w.turn(angle);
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
    if (to === g) { const q = mirrored(file, w, h, x, y, done, LIFT.wheels.map(([, px, py, r]) => [X(px), Y(py), r * LIFT.m])); q.position.z = 2; g.add(q); }
  };
  part('./forks.webp', LIFT.forks, 5, forks); part('./forklift.webp', LIFT.body, 7, g); g.add(forks);
  const wheels = LIFT.wheels.map(([name, x, y, r]) => {
    const w = picture(`./forklift-${name}.webp`, new T.PlaneGeometry(2 * r * LIFT.m, 2 * r * LIFT.m), 8, done);
    const wet = mirroredWheel(`./forklift-${name}.webp`, X(x), Y(y), r * LIFT.m, done);
    w.position.set(X(x), Y(y), 0); wet.mesh.position.z = 2; g.add(w, wet.mesh);
    return { roll(s) { w.rotation.z = -s / (r * LIFT.m); wet.turn(w.rotation.z); } };
  });
  const s = shadow(3.4, 0.5, 0.85, 0.6); s.position.set(-1.05, -0.19, 2); g.add(s);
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
