/* The home page as one shot: scrolling loads the van, drives it, lifts the camera above the road and up to the map.
   `t` is the scroll position in screens. Without WebGL, or with reduced motion, the page stays a plain page. */
import * as T from './three.min.js';
import { makeVan, makeForklift, makePallet, makeRoad, onRoad, ROAD } from './van.js';
import { drawMap } from './map.js';
import { drawSky, lightAt, nightAt } from './sky.js';
import { horn, HORN_MS } from './horn.js';

/* ---- the script of the film, in screens of scrolling ---- */
const DRIVE = 1.25, DRIVE_END = 4.75, TILT = 4.5, TILT_END = 5.1, ROAD_START = 5.95;
const SIDES = [6.95, 7.95], EDGE = 9.2, ZOOM = 9.15, ZOOM_END = 10.7, FRIENDS = 10.75, WIPE = 11.9;

/* on the map the van is never shorter than this many pixels, until the yellow dot takes its place */
const SMALL = 44, LENGTH = 5.96;
/* opening the page: the van drives in, then the forklift; milliseconds and metres */
const ARRIVE = 1500, FORK = [700, 2100], FROM = 13;

const $ = (s) => document.querySelector(s);
const clamp = (x) => Math.min(1, Math.max(0, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const soft = (x) => x * x * (3 - 2 * x);
const mix = (a, b, k) => a + (b - a) * k;

const film = $('#film'), stage = $('#stage'), track = $('.track'), words = $('.words'), pill = $('.pill');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function start(renderer) {
  document.documentElement.classList.add('on');
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 600);
  const van = makeVan(() => ask()), lift = makeForklift(() => ask()), pallet = makePallet(() => ask());
  let road = null, bendAt = 0, V = null, first = 0, honked = -1e9, spot = null;
  scene.add(van.group, lift.group, pallet);
  const mapCtx = $('#map').getContext('2d'), skyCtx = $('#sky').getContext('2d');

  /* sizes: measured once per width, so the phone's address bar does not make the film jump */
  function measure() {
    const w = document.documentElement.clientWidth, h = Math.round(stage.getBoundingClientRect().height), tall = w < 860;
    const side = tall ? Math.min(w / 8, 95) : Math.min(w / 12.5, h / 9.6), top = tall ? w / 15.5 : 40;
    V = {
      w, h, tall, side, top, dpr: Math.min(devicePixelRatio || 1, 2),
      hero: tall ? Math.min(w / 9.2, 84) : side * 1.05, pitch: tall ? w : w * 0.86,
      roadX: tall ? Math.max(48, ROAD.half * top + 6) : w / 2,
      far: tall ? w / 1150e3 : w / 2300e3,
    };
    /* the ground of the first picture lies below the buttons, also with long texts on a small phone */
    V.ground = Math.min(h - 24, Math.max((tall ? 0.79 : 0.87) * h, $('.hero').offsetHeight + 2.6 * V.hero + 12));
    const drive = (4 * V.pitch) / side, arc = (ROAD.r * Math.PI) / 2, more = w / 2 / top + arc + 6;
    V.driveS = drive; V.moreS = more; bendAt = drive + more - arc - 3;
    if (road) scene.remove(road);
    road = makeRoad(bendAt); scene.add(road);
    renderer.setPixelRatio(V.dpr); renderer.setSize(w, h, false);
    for (const m of [$('#map'), $('#sky')]) { m.width = w * V.dpr; m.height = h * V.dpr; }
    film.style.setProperty('--u', h + 'px'); film.style.setProperty('--pitch', V.pitch + 'px'); film.style.setProperty('--road', ROAD.half * top + 'px'); film.style.setProperty('--roadx', V.roadX + 'px');
    const end = (WIPE + 1) * h;
    document.querySelectorAll('.side').forEach((e, i) => { e.style.top = SIDES[i] * h + 'px'; });
    $('.friends').style.top = FRIENDS * h + 'px'; $('.friends').style.height = end - FRIENDS * h - V.hero * van.height - 24 + 'px';
    $('.finale').style.top = end + 'px';
    film.style.height = end + Math.max(h, $('.finale').offsetHeight) + 'px';
  }

  /** metres driven; the texts on the ground are fixed to it */
  function driven(t) {
    if (t <= DRIVE) return 0;
    if (t < DRIVE_END) {
      const u = (4 * (t - DRIVE)) / (DRIVE_END - DRIVE), n = Math.floor(u);
      return (mix(u, n + soft(u - n), 0.75) * V.driveS) / 4;
    }
    if (t < ROAD_START) return V.driveS + V.moreS * seg(t, DRIVE_END, ROAD_START);
    return V.driveS + V.moreS + ((t - ROAD_START) * V.h) / V.top;
  }

  function look(x, y, z, angle, sx, sy, k) {
    cam.left = -sx / k; cam.right = (V.w - sx) / k; cam.top = sy / k; cam.bottom = -(V.h - sy) / k;
    cam.position.set(x, y + 250 * Math.sin(angle), z + 250 * Math.cos(angle));
    cam.rotation.set(-angle, 0, 0); cam.updateProjectionMatrix();
  }

  function loading(t, intro) {
    const up = soft(seg(t, 0.08, 0.35)), go = soft(seg(t, 0.35, 0.78)), down = soft(seg(t, 0.78, 0.88)), away = soft(seg(t, 0.88, 1.3));
    const x = -6.35 - 5 * (1 - intro) + 2.35 * go - 4 * away, y = 0.62 * up - 0.06 * down;
    lift.group.position.x = x; lift.forks.position.y = y;
    lift.wheels.forEach((w) => w.roll(x));
    pallet.position.set(away > 0 ? mix(-2.8, -2.05, soft(seg(t, 0.88, 1.05))) : x + 1.24, away > 0 ? 0.62 : y + 0.06, 0);
    pallet.visible = t < 1.2; lift.group.visible = t < 2.2;
  }

  function draw(now) {
    const t = Math.min(scrollY, film.offsetHeight) / V.h, { w, h } = V;
    const s = driven(t), tilt = soft(seg(t, TILT, TILT_END)) * (Math.PI / 2), wiping = t > WIPE;
    /* texts lying on the ground, and the names in the sky, slower */
    track.style.transform = `translate3d(${V.pitch - s * V.side}px,0,0)`;
    words.style.transform = `translate3d(${w * 1.1 - s * V.side * 0.62}px,0,0)`;
    track.style.visibility = t > DRIVE && t < 5.6 ? 'visible' : 'hidden';
    words.style.opacity = String(1 - seg(t, TILT, TILT + 0.3));
    pill.classList.toggle('show', t > 0.75 && t < WIPE + 0.5);

    $('.bar').classList.toggle('away', t > WIPE + 0.95); $('.bar').classList.toggle('night', t > 3.35);
    words.classList.toggle('late', t > 2.6);

    const z = soft(seg(t, ZOOM, ZOOM_END)), rise = soft(seg(t, 0.35, 1.2));
    let k = mix(mix(V.hero, V.side, rise), V.top, soft(seg(t, TILT, 5.3)));
    if (z > 0) k = Math.exp(mix(Math.log(V.top), Math.log(V.far), z));
    let sx = mix(mix(V.tall ? 0.7 : 0.66, 0.5, rise) * w, V.roadX, soft(seg(t, 5.05, ROAD_START)));
    let sy = mix(mix(V.ground, (V.tall ? 0.35 : 0.4) * h, rise), 0.42 * h, soft(seg(t, TILT, 5.3)));
    const zs = soft(seg(t, ZOOM, ZOOM + 0.9));
    sx = mix(sx, (V.tall ? 0.5 : 0.64) * w, zs); sy = mix(sy, (V.tall ? 0.68 : 0.52) * h, zs);

    drawMap(mapCtx, { w, h, dpr: V.dpr, x: sx, y: sy, scale: k * 1000, edge: (EDGE - t) * h, show: seg(-Math.log(k), -Math.log(3), -Math.log(0.4)), go: seg(t, ZOOM_END - 0.5, WIPE + 0.3), time: now });

    const honk = seg(now - honked, 0, HORN_MS), flash = honk < 1 ? Math.abs(Math.sin(honk * Math.PI * 2)) : 0;
    const away = t < 0.3 ? 1 - (1 - (1 - seg(now - first, 0, ARRIVE)) ** 3) : 0, bounce = honk < 1 ? 0.05 * Math.sin(honk * Math.PI * 6) * (1 - honk) : 0;
    const hello = t < 0.3 ? Math.sin(Math.PI * seg(now - first, ARRIVE - 250, ARRIVE + 450)) : 0;
    let rolling = false;
    if (t < EDGE) drawSky(skyCtx, { w, h, dpr: V.dpr, t, ground: Math.min(sy, h), way: s * V.side, tilt });
    van.group.rotation.y = 0; van.group.scale.setScalar(1);
    if (wiping) {
      /* the last part of the page comes up, and the van drives in on its upper edge */
      const x = (mix(-0.35, V.tall ? 0.5 : 0.7, soft(seg(t, WIPE, WIPE + 0.8))) * w) / V.hero;
      van.group.position.set(x, bounce, 0); rolling = van.roll(x); van.fade(1, 0, 1); van.lights(Math.max(0.75, flash), 1, [1, 1, 1]);
      spot = [x * V.hero, (WIPE + 1 - t) * h, V.hero];
      lift.group.visible = pallet.visible = false;
      look(0, 0, 0, 0, 0, (WIPE + 1 - t) * h, V.hero);
    } else {
      const p = onRoad(s, bendAt);
      van.group.position.set(p.x - away * FROM, bounce * (1 - tilt), p.z); van.group.rotation.y = -p.turn;
      const q = Math.max(1, SMALL / LENGTH / k);
      van.group.scale.set(q, 1, q); rolling = van.roll(s - away * FROM); van.fade(seg(k * 1000, 1, 2), seg(k, 4, 12), 1 - seg(tilt, 0.02, 0.4), 1 - 0.4 * soft(seg(t, 1.2, 1.7)));
      const day = seg(t, EDGE - 0.4, EDGE + 0.4), side = 1 - seg(tilt, 0.02, 0.5);
      van.lights(Math.max(nightAt(t) * (1 - 0.6 * seg(t, ZOOM, ZOOM + 0.8)) * seg(k, 1, 6), flash, hello), side, lightAt(t).map((x) => mix(x, 1, day)));
      spot = tilt < 0.1 ? [sx - away * FROM * k, sy, k] : null;
      loading(t, soft(seg(now - first, ...FORK)));
      look(p.x, 0, p.z, tilt, sx, sy, k);
    }
    road.visible = !wiping && k * 3.6 > 8;
    renderer.render(scene, cam);
    return rolling || (t > ZOOM && t < WIPE + 1);
  }

  let queued = false;
  function frame(now) {
    queued = false;
    if (!first) first = now;
    const alive = draw(now);
    if (alive || now - first < FORK[1] + 200 || now - honked < HORN_MS + 100) ask(); /* the map pulses, the forklift drives in; otherwise only scrolling draws */
  }
  function ask() { if (!queued && !document.hidden) { queued = true; requestAnimationFrame(frame); } }

  /* a tap on the van: it hoots and flashes its lamps */
  const onVan = (e) => spot && !e.target.closest('a,button,.bar') && Math.abs(e.clientX - spot[0]) < 3 * spot[2] && e.clientY < spot[1] && e.clientY > spot[1] - 2.4 * spot[2];
  addEventListener('click', (e) => { if (onVan(e)) { honked = performance.now(); horn(); ask(); } });
  addEventListener('pointermove', (e) => { film.style.cursor = onVan(e) ? 'pointer' : ''; }, { passive: true });

  let width = 0;
  const resize = () => { const w = document.documentElement.clientWidth; if (w !== width || !V.tall) { width = w; measure(); } ask(); };
  measure(); width = V.w;
  addEventListener('resize', resize); addEventListener('scroll', ask, { passive: true });
  document.addEventListener('visibilitychange', ask);
  $('#l').addEventListener('change', () => { measure(); ask(); });
  /* a link or button reached with the keyboard inside a moving panel would scroll the stage itself */
  stage.addEventListener('scroll', () => { stage.scrollLeft = 0; stage.scrollTop = 0; });
  $('#gl').addEventListener('webglcontextlost', () => { document.documentElement.classList.remove('on'); film.removeAttribute('style'); plain(); });
  ask();
}

/** no film: the van stands as a still picture under the buttons */
function plain() { const i = $('.still'); i.src = i.dataset.src; i.hidden = false; }

if (!calm && film) {
  const font = document.fonts ? document.fonts.load('800 40px Overpass', 'TB').catch(() => []) : Promise.resolve();
  font.then(() => {
    let r = null;
    try { r = new T.WebGLRenderer({ canvas: $('#gl'), alpha: true, antialias: true }); } catch (e) { console.warn('no WebGL, plain page', e); }
    if (r) start(r); else plain();
  });
} else if (film) plain();
