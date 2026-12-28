/* The map under the film: Europe in the brand blue, roads between cities, friends on the way.
   Drawn on a plain canvas; `scale` is pixels per kilometre, so it can start on one road and end on a continent. */
const LAT0 = 48.9, LON0 = 14.36, KM = 111.32, COS = Math.cos((LAT0 * Math.PI) / 180);
const merc = (lat) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
const M0 = merc(LAT0);
/** km to the right and km down from the van */
const xy = (lon, lat) => [(lon - LON0) * KM * COS, (M0 - merc(lat)) * KM * COS];

const C = {
  Wien: [16.37, 48.21], Linz: [14.29, 48.3], Salzburg: [13.05, 47.8], München: [11.58, 48.14], Praha: [14.43, 50.08], Brno: [16.6, 49.2],
  Dresden: [13.74, 51.05], Berlin: [13.4, 52.52], Graz: [15.44, 47.07], Budapest: [19.04, 47.5], Bratislava: [17.1, 48.15], Kraków: [19.94, 50.06],
  Warszawa: [21.01, 52.23], Nürnberg: [11.08, 49.45], Stuttgart: [9.18, 48.78], Zagreb: [15.98, 45.81], Milano: [9.19, 45.46], Verona: [10.99, 45.44],
  Frankfurt: [8.68, 50.11], Köln: [6.96, 50.94], Paris: [2.35, 48.86], Lyon: [4.84, 45.76], Hamburg: [9.99, 53.55], Lviv: [24.03, 49.84],
  Kyiv: [30.52, 50.45], Bruxelles: [4.35, 50.85], Barcelona: [2.17, 41.39], Madrid: [-3.7, 40.42], Roma: [12.5, 41.9], București: [26.1, 44.43],
};
const ROADS = 'Wien-Bratislava Wien-Brno Wien-Graz Wien-Budapest Linz-Salzburg Salzburg-München München-Nürnberg München-Stuttgart München-Verona Verona-Milano Praha-Brno Praha-Nürnberg Dresden-Berlin Brno-Bratislava Brno-Kraków Bratislava-Budapest Graz-Zagreb Kraków-Warszawa Kraków-Lviv Lviv-Kyiv Berlin-Warszawa Berlin-Hamburg Nürnberg-Frankfurt Stuttgart-Frankfurt Frankfurt-Köln Köln-Bruxelles Köln-Hamburg Bruxelles-Paris Paris-Lyon Lyon-Milano Lyon-Barcelona Barcelona-Madrid Verona-Roma Budapest-București Graz-Salzburg'.split(' ').map((r) => r.split('-'));
const LABELS = { Wien: 1, München: 1, Praha: 1, Berlin: 1, Budapest: 1, Kraków: 1, Milano: 1, Paris: 1, Warszawa: 1, Lviv: 1, Zagreb: 1, Frankfurt: 1 };
/* the van's own way; close to the van it runs exactly north–south, like the road it comes from */
const OWN = [xy(...C.Berlin), xy(...C.Dresden), xy(...C.Praha), [0, -14], [0, 14], xy(...C.Linz), xy(14.9, 48.2), xy(15.6, 48.2), xy(...C.Wien)];
/* friends: from, to, start of the way, speed, first letter */
const FRIENDS = [['Brno', 'Praha', 0.1, 0.5, 'M'], ['Salzburg', 'München', 0.15, 0.4, 'S'], ['Kraków', 'Lviv', 0.3, 0.4, 'O'], ['Stuttgart', 'Frankfurt', 0.1, 0.5, 'P'], ['Verona', 'Roma', 0.1, 0.4, 'L'], ['Budapest', 'București', 0.1, 0.25, 'D'], ['Bruxelles', 'Paris', 0.2, 0.6, 'J']];
const NEAR_KM = 125;

let land = null;
fetch(new URL('europe.json', import.meta.url)).then((r) => r.json()).then((rings) => {
  land = new Path2D();
  for (const r of rings) {
    for (let i = 0; i < r.length; i += 2) { const [x, y] = xy(r[i], r[i + 1]); if (i) land.lineTo(x, y); else land.moveTo(x, y); }
    land.closePath();
  }
}).catch((e) => console.warn('map', e)); /* without the coast the map stays one blue surface */

/** v: { w, h, dpr, x, y (the van on the screen), scale, edge (the blue starts here), show (0…1 roads and cities), go (0…1 friends driving), time } */
export function drawMap(c, v) {
  const { w, h, scale: k } = v;
  c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  if (v.edge >= h) return;
  c.save();
  c.beginPath(); c.rect(0, Math.max(0, v.edge), w, h); c.clip();
  const wide = h / k > 250 && land;
  c.fillStyle = wide ? '#00386f' : '#00509d'; c.fillRect(0, 0, w, h);
  if (wide) { c.save(); c.translate(v.x, v.y); c.scale(k, k); c.fillStyle = '#00509d'; c.fill(land, 'evenodd'); c.restore(); }
  if (v.show > 0) network(c, v);
  c.restore();
}

function network(c, v) {
  const P = ([x, y]) => [v.x + x * v.scale, v.y + y * v.scale];
  const line = (pts, width, col) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...P(p)) : c.moveTo(...P(p)))); c.lineWidth = width; c.strokeStyle = col; c.stroke(); };
  c.lineJoin = c.lineCap = 'round';
  c.globalAlpha = v.show;
  if (v.scale > 40) { line([[0, -14], [0, 14]], 4, '#ffcb05'); c.globalAlpha = 1; return; }
  for (const [a, b] of ROADS) line([xy(...C[a]), xy(...C[b])], 2, 'rgba(255,255,255,.28)');
  line(OWN, 4, '#ffcb05');
  c.font = '700 14px Overpass,system-ui,sans-serif'; c.textBaseline = 'middle';
  for (const n in C) {
    const [x, y] = P(xy(...C[n]));
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
    if (LABELS[n]) c.fillText(n, x + 9, y + 2);
  }
  c.globalAlpha = v.show * Math.min(1, Math.max(0, 2 - v.scale));
  if (c.globalAlpha > 0) friends(c, v, P);
  c.globalAlpha = 1;
}

function friends(c, v, P) {
  const pulse = (v.time / 2600) % 1, r = NEAR_KM * v.scale;
  c.fillStyle = 'rgba(255,203,5,.16)'; c.beginPath(); c.arc(v.x, v.y, r, 0, 7); c.fill();
  c.strokeStyle = `rgba(255,203,5,${1 - pulse})`; c.lineWidth = 2; c.beginPath(); c.arc(v.x, v.y, r * pulse, 0, 7); c.stroke();
  const badge = (x, y, size, fill, ink, text) => {
    c.beginPath(); c.arc(x, y, size, 0, 7); c.fillStyle = fill; c.fill(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke();
    c.fillStyle = ink; c.textAlign = 'center'; c.fillText(text, x, y + 1.5); c.textAlign = 'start';
  };
  for (const [a, b, from, speed, letter] of FRIENDS) {
    const A = xy(...C[a]), B = xy(...C[b]), k = Math.min(1, from + speed * v.go), p = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k], [x, y] = P(p);
    const near = Math.hypot(...p) < NEAR_KM;
    if (near) { c.beginPath(); c.moveTo(v.x, v.y); c.lineTo(x, y); c.setLineDash([2, 7]); c.lineWidth = 3; c.strokeStyle = '#ffcb05'; c.stroke(); c.setLineDash([]); }
    badge(x, y, near ? 15 : 12, near ? '#ffcb05' : '#0b2a47', near ? '#1a1a1a' : '#fff', letter);
  }
  badge(v.x, v.y, 11, '#ffcb05', '#1a1a1a', '');
  c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(v.x, v.y, 4, 0, 7); c.fill();
}
