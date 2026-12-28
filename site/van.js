/* The things on the home page's stage: the van, the forklift, the pallet and the road. Units are metres;
   the van looks towards +x, its wheels stand on y = 0. */
import * as T from './three.min.js';

const WHITE = 0xffffff, DARK = 0x15191c, YELLOW = 0xffcb05, BLUE = '#00509d';
export const VAN = { back: -2.95, front: 2.97, roofStart: 1.12, half: 1.02 };
const WHEELS = [-1.62, 1.98];
const mat = (color) => new T.MeshLambertMaterial({ color });
const flat = (color) => new T.MeshBasicMaterial({ color });

function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
}

/* ---- the body: cross-sections along the van, joined to one smooth skin ---- */
const PROFILE = [[-2.95, 2.36], [-2.86, 2.44], [-2.4, 2.49], [0.6, 2.5], [1.0, 2.47], [1.22, 2.36], [2.02, 1.52], [2.16, 1.42], [2.62, 1.2], [2.82, 1.04], [2.93, 0.86], [2.97, 0.7]];
function lerpTable(tab, x) {
  for (let i = 1; i < tab.length; i++) {
    const [a, b] = [tab[i - 1], tab[i]];
    if (x <= b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  return tab[tab.length - 1][1];
}
const topAt = (x) => (lerpTable(PROFILE, x - 0.05) + lerpTable(PROFILE, x) * 2 + lerpTable(PROFILE, x + 0.05)) / 4;
function halfAt(x) {
  const n = Math.max(0, (x - 1.7) / 1.27);
  return VAN.half * (1 - 0.2 * n * n * n);
}
const lean = (y) => 1 - 0.05 * Math.max(0, (y - 1) / 1.5);
const BOTTOM = 0.27;

/* one cross-section, clockwise from the lower left corner; u goes 0…1 */
const RING = (() => {
  const pts = [], side = 14, corner = 8, top = 20;
  for (let i = 0; i <= side; i++) pts.push(['s', -1, i / side]);
  for (let i = 1; i < corner; i++) pts.push(['c', -1, i / corner]);
  for (let i = 0; i <= top; i++) pts.push(['t', 0, i / top]);
  for (let i = 1; i < corner; i++) pts.push(['c', 1, 1 - i / corner]);
  for (let i = side; i >= 0; i--) pts.push(['s', 1, i / side]);
  return pts;
})();
function ringPoint([kind, sgn, k], x, out) {
  const w = halfAt(x) + out, y1 = topAt(x) + out, r = Math.min(0.2, (y1 - BOTTOM) * 0.3);
  if (kind === 's') { const y = BOTTOM + (y1 - r - BOTTOM) * k; return [x, y, sgn * w * lean(y)]; }
  if (kind === 'c') {
    const a = (k * Math.PI) / 2, y = y1 - r + r * Math.sin(a);
    return [x, y, sgn * (w * lean(y) - r + r * Math.cos(a))];
  }
  const e = w * lean(y1) - r;
  return [x, y1 + 0.025 * Math.sin(k * Math.PI), -e + 2 * e * k];
}
function skin({ from, to, steps, out = 0, pick = () => true, uv, caps }) {
  const ring = RING.filter(pick), n = ring.length, pos = [], uvs = [], idx = [];
  for (let i = 0; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps;
    for (const p of ring) { const v = ringPoint(p, x, out); pos.push(...v); if (uv) uvs.push(...uv(v)); }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j, b = a + n;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  if (caps) for (const [row, flip] of [[0, 1], [steps, 0]]) {
    const c = pos.length / 3, x = row ? to + 0.02 : from;
    pos.push(x, (BOTTOM + topAt(x)) / 2, 0);
    for (let j = 0; j < n; j++) { const q = row * n + j; pos.push(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]); }
    for (let j = 0; j < n; j++) { const a = c + 1 + j, b = c + 1 + ((j + 1) % n); idx.push(c, ...(flip ? [b, a] : [a, b])); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---- what is painted on the sides: windows, doors, stripe, lettering, wheel arches ---- */
const PX = 340, PW = 2048, PH = 900;
function sidePaint(mirrored) {
  const cv = document.createElement('canvas');
  cv.width = PW; cv.height = PH;
  const c = cv.getContext('2d'), X = (x) => (x + 3.01) * PX, Y = (y) => PH - y * PX;
  const poly = (pts, fill, r = 14) => {
    c.beginPath();
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], mx = (X(p[0]) + X(q[0])) / 2, my = (Y(p[1]) + Y(q[1])) / 2;
      if (!i) c.moveTo(mx, my);
      const n = pts[(i + 2) % pts.length];
      c.arcTo(X(q[0]), Y(q[1]), (X(q[0]) + X(n[0])) / 2, (Y(q[1]) + Y(n[1])) / 2, r);
    });
    c.closePath(); c.fillStyle = fill; c.fill();
  };
  const line = (pts, w = 3, col = '#aab4bc') => {
    c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))));
    c.lineWidth = w; c.strokeStyle = col; c.lineJoin = 'round'; c.stroke();
  };
  c.fillStyle = '#ffcb05'; c.fillRect(X(-2.95), Y(0.93), X(2.3) - X(-2.95), 0.2 * PX);
  c.fillStyle = '#2a3036'; c.fillRect(0, Y(0.4), PW, PH);
  poly([[2.4, 0.72], [2.96, 0.72], [2.96, 0.3], [2.4, 0.3]], '#2a3036', 20);
  poly([[1.02, 2.14], [1.24, 2.14], [1.98, 1.5], [1.02, 1.42]], '#1b2126', 18);
  line([[0.86, 0.42], [0.86, 2.3], [1.16, 2.3], [2.1, 1.44], [1.9, 0.98]]);
  line([[-0.55, 0.42], [-0.55, 2.24], [0.72, 2.24], [0.72, 0.42]]);
  line([[-2.75, 1.36], [-0.7, 1.36]], 5, '#c8d0d6');
  poly([[0.95, 1.24], [1.17, 1.24], [1.17, 1.19], [0.95, 1.19]], '#39424a', 6);
  poly([[0.42, 1.24], [0.64, 1.24], [0.64, 1.19], [0.42, 1.19]], '#39424a', 6);
  poly([[2.42, 1.2], [2.72, 1.08], [2.8, 0.86], [2.56, 0.88]], '#d9ecff', 14);
  poly([[-2.95, 1.5], [-2.88, 1.5], [-2.88, 1.0], [-2.95, 1.0]], '#d92d20', 6);
  for (const x of WHEELS) { c.beginPath(); c.arc(X(x), Y(0.38), 0.48 * PX, 0, 7); c.fillStyle = '#0c0e10'; c.fill(); }
  c.save();
  c.translate(X(-1.7), Y(1.72));
  if (mirrored) c.scale(-1, 1);
  c.fillStyle = BLUE; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 ${0.36 * PX}px Overpass, sans-serif`;
  c.fillText('TB Transport', 0, 0, 2.05 * PX);
  c.restore();
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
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

export function makeVan() {
  const van = new T.Group(), white = mat(WHITE), glass = mat(0x1b2126);
  van.add(new T.Mesh(skin({ from: VAN.back, to: VAN.front, steps: 150, caps: true }), white));
  for (const s of [1, -1]) {
    const paint = new T.MeshLambertMaterial({ map: sidePaint(s < 0), transparent: true });
    const uv = ([x, y]) => [((x + 3.01) * PX) / PW, (y * PX) / PH];
    van.add(new T.Mesh(skin({ from: VAN.back, to: VAN.front, steps: 150, out: 0.004, uv, pick: (p) => p[1] === s && (p[0] === 's' || p[2] < 0.6) }), paint));
  }
  /* windscreen, seen from above and from the side; the wipers lie on it */
  van.add(new T.Mesh(skin({ from: 1.27, to: 2.0, steps: 30, out: 0.008, pick: (p) => p[0] === 't' }), glass));
  for (const z of [-0.62, 0.12]) {
    const w = box(0.03, 0.02, 0.66, mat(0x05070a), 1.9, 1.7, z + 0.2);
    w.rotation.y = 0.16; w.rotation.z = -0.8; van.add(w);
  }
  for (const x of [-2.4, -1.75, -1.1, -0.45, 0.2]) van.add(box(0.05, 0.012, 1.5, mat(0xd3dade), x, 2.512, 0));
  /* bonnet edges, grille, headlights */
  for (const z of [-0.62, 0.62]) { const l = box(0.52, 0.012, 0.018, mat(0xaab4bc), 2.4, 1.312, z); l.rotation.z = -0.42; l.rotation.y = z > 0 ? 0.1 : -0.1; van.add(l); }
  for (const z of [-0.72, 0.72]) {
    const h = new T.Mesh(new T.SphereGeometry(0.15, 24, 16), flat(0xfff1b8));
    h.scale.set(0.8, 0.55, 1); h.position.set(2.72, 1.0, z * 0.96); van.add(h);
  }
  van.add(box(0.1, 0.3, 1.5, mat(0x2a3036), 2.93, 0.5, 0));
  for (const s of [1, -1]) {
    van.add(box(0.12, 0.05, 0.16, mat(DARK), 1.72, 1.5, s * 1.05));
    van.add(box(0.13, 0.34, 0.2, mat(DARK), 1.7, 1.6, s * 1.2));
  }
  const wheels = [];
  for (const x of WHEELS) for (const s of [1, -1]) {
    const w = wheel(); w.position.set(x, 0.37, s * 0.915); van.add(w); wheels.push(w);
  }
  /* rear doors: they start folded back along the sides */
  const doors = [1, -1].map((s) => {
    const hinge = new T.Group(); hinge.position.set(VAN.back - 0.01, 0, s * 1.0);
    hinge.add(box(0.05, 1.78, 0.94, white, -0.02, 1.3, -s * 0.47), box(0.056, 0.2, 0.94, mat(YELLOW), -0.02, 0.83, -s * 0.47));
    van.add(hinge);
    return { hinge, s };
  });
  return {
    group: van, wheels,
    /** 1 = open along the sides, 0 = closed */
    doors(open) { for (const d of doors) d.hinge.rotation.y = -d.s * open * Math.PI * 1.49; },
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
  const back = 60, deep = 60, h = ROAD.half, r = ROAD.r;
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
