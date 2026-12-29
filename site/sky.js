/* Behind the van: the sky from day to night, mountains that pass slowly, stars, sun and moon. A plain canvas.
   Colours follow the scroll position `t` (in screens); between two entries they are mixed. */
const SKY = [
  /* t, top, middle, horizon, far / middle / near mountains, light on the van */
  [1.3, '#dce4ea', '#edf1f4', '#ffffff', '#dfe6ec', '#d0dae2', '#becbd6', '#ffffff'],
  [2.2, '#9fbfdc', '#d6e3ea', '#fff0da', '#c3d0dc', '#a7b9ca', '#8399b0', '#fffaf2'],
  [2.95, '#5870a6', '#e2a08e', '#ffdc9f', '#c48c93', '#8a6a89', '#54486d', '#ffe6cf'],
  [3.6, '#1b2850', '#6a4d80', '#e8907a', '#6d5280', '#433a62', '#262544', '#b9a9c0'],
  [4.3, '#060b17', '#0f1a32', '#243c66', '#1a2a49', '#121e36', '#0a1222', '#949eb4'],
].map(([t, ...c]) => [t, ...c.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))]);
const FIELD = ['#1a262f', '#111a21'], LAYERS = [[0.42, 0.05, 1.7], [0.3, 0.11, 2.6], [0.17, 0.22, 4.1]], N = 1024;
const clamp = (x) => Math.min(1, Math.max(0, x));
const soft = (x) => x * x * (3 - 2 * x);

let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** one mountain line, N heights 0…1; it repeats without a seam */
function ridge(peaks) {
  const line = new Float32Array(N);
  for (let o = 0, size = 1; o < 6; o++, size *= 0.47) {
    const n = Math.round(peaks * 2 ** o * 2), v = Array.from({ length: n }, random);
    for (let i = 0; i < N; i++) {
      const x = (i / N) * n, a = Math.floor(x), f = x - a;
      line[i] += (v[a % n] * (1 - f) + v[(a + 1) % n] * f) * size;
    }
  }
  const lo = Math.min(...line), hi = Math.max(...line);
  return line.map((y) => ((y - lo) / (hi - lo)) ** 1.25);
}
const RIDGES = LAYERS.map(([, , peaks]) => ridge(peaks));
const STARS = Array.from({ length: 150 }, () => [random(), random() ** 1.4, 0.4 + random() * 1.1, 0.35 + random() * 0.65]);
const LIGHTS = Array.from({ length: 70 }, () => [random() * N, 0.12 + random() * 0.5, 0.5 + random() * 0.5]);

function mixed(t) {
  let i = 1;
  while (i < SKY.length - 1 && t > SKY[i][0]) i++;
  const [a, b] = [SKY[i - 1], SKY[i]], k = clamp((t - a[0]) / (b[0] - a[0]));
  return a.slice(1).map((c, j) => c.map((x, n) => Math.round(x + (b[j + 1][n] - x) * k)));
}
const css = (c, o = 1) => `rgba(${c},${o})`;
/** the colour of the light on the van, 0…1 each */
export const lightAt = (t) => mixed(t)[6].map((x) => x / 255);
export const nightAt = (t) => soft(clamp((t - 3.0) / 0.9));

/** v: { w, h, dpr, t, ground (the road's height on the screen), way (pixels driven), tilt 0…1 (1 = seen from above) } */
export function drawSky(c, v) {
  const { w, h, t, tilt } = v, [top, middle, low, ...hills] = mixed(t), g = v.ground, night = nightAt(t);
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  if (tilt < 1) {
    const sky = c.createLinearGradient(0, 0, 0, g);
    sky.addColorStop(0, css(top)); sky.addColorStop(0.58, css(middle)); sky.addColorStop(1, css(low));
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    heaven(c, v, night);
    const up = soft(clamp((t - 0.45) / 0.8));
    if (up > 0) LAYERS.forEach(([high, speed], i) => mountains(c, v, RIDGES[i], g * high * up, speed, hills[i], low));
    if (night > 0.3) village(c, v, night);
  }
  if (tilt > 0) {
    const land = c.createLinearGradient(0, 0, 0, h);
    land.addColorStop(0, FIELD[0]); land.addColorStop(1, FIELD[1]);
    c.globalAlpha = tilt; c.fillStyle = land; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
  }
}

function heaven(c, { w, h, t, ground: g, way }, night) {
  const disc = (x, y, r, colour, o) => {
    const q = c.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, css(colour, o)); q.addColorStop(0.35, css(colour, o * 0.35)); q.addColorStop(1, css(colour, 0));
    c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2);
  };
  disc(w * 0.62, g * 0.8, Math.max(w, h) * 0.55, [255, 255, 255], 0.9 * clamp(1 - (t - 1.2) / 1.2));
  const sun = soft(clamp((t - 1.7) / 0.7)) * clamp((3.75 - t) / 0.5);
  if (sun > 0) {
    const x = w * 0.73, y = g * (0.3 + 0.55 * clamp((t - 1.8) / 1.7));
    disc(x, y, h * 0.62, [255, 196, 120], 0.75 * sun);
    c.fillStyle = css([255, 240, 208], sun); c.beginPath(); c.arc(x, y, Math.min(w, h) * 0.034, 0, 7); c.fill();
  }
  if (night <= 0) return;
  c.fillStyle = '#fff';
  for (const [x, y, r, o] of STARS) { c.globalAlpha = o * night; c.beginPath(); c.arc((((x * w * 1.2 - way * 0.012) % (w * 1.2)) + w * 1.2) % (w * 1.2), y * g * 0.85, r, 0, 7); c.fill(); }
  c.globalAlpha = 1;
  const mx = w * 0.24, my = g * 0.4, r = Math.min(w, h) * 0.026;
  disc(mx, my, r * 9, [170, 195, 240], 0.4 * night);
  c.fillStyle = css([236, 241, 250], night); c.beginPath(); c.arc(mx, my, r, 0, 7); c.fill();
}
const place = (x, v, speed) => { const wide = Math.max(1500, v.w * 1.6); return ((((x + v.way * speed) / wide) % 1) + 1) % 1 * N; };
function mountains(c, v, line, high, speed, colour, haze) {
  const g = v.ground, q = c.createLinearGradient(0, g - high, 0, g);
  q.addColorStop(0, css(colour)); q.addColorStop(1, css(colour.map((x, i) => Math.round(x + (haze[i] - x) * 0.38))));
  c.fillStyle = q; c.beginPath(); c.moveTo(0, g + 2);
  for (let x = 0; x <= v.w + 3; x += 3) { const p = place(x, v, speed), a = Math.floor(p), f = p - a; c.lineTo(x, g - high * (0.12 + 0.88 * (line[a % N] * (1 - f) + line[(a + 1) % N] * f))); }
  c.lineTo(v.w + 3, g + 2); c.fill();
}
/** windows at the foot of the nearest mountains */
function village(c, v, night) {
  const wide = Math.max(1500, v.w * 1.6), [high, speed] = LAYERS[2];
  for (const [at, y, o] of LIGHTS) {
    const x = ((((at / N) * wide - v.way * speed) % wide) + wide) % wide, top = RIDGES[2][Math.floor(at)];
    c.fillStyle = css([255, 206, 130], o * night * 0.9); c.fillRect(x, v.ground - v.ground * high * (0.12 + 0.88 * top) * y * 0.8 - 2, 2, 2);
  }
}
