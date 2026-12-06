// The Fire Won't Go Out Until the Sultan Arrives — Istanbul's paid-by-tip firefighters (tulumbacı). English, voice: Inworld Edward.
// Sets: the Ottoman street at night from packs/istanbul.js (x ≈ 0) and a modern KITCHEN for the plumber analogy (x = 100).
// Light: street — the burning house is the warm key (flicker, shadows) against the cool moon and blue night; lanterns.
//        kitchen — a warm ceiling lamp against a cool window.
import * as THREE from 'three';
import { stoneTex, woodTex, tileTex, painted, flat, rng, D, shade } from '/engine/src/paint.js';
import { Toon, Arm3D, PLUM, flap, blinkAt } from '/engine/src/toon.js';
import { CamPath, smoother } from '/engine/src/camera.js';
import { Smoke, glow } from '/engine/src/fx.js';
import { Fire } from '/engine/src/fire.js';
import { buildStreet } from '/engine/src/packs/istanbul.js';

export const NAME = 'tulumbaci';
export const FPS = 30;
export let DUR = 43;
export const CUES = [];
export const SCORE = 'hicaz';

const S = smoother;
const ramp = (t, a, b) => S((t - a) / (b - a));
const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerpN = (a, b, k) => a + (b - a) * k;
const V = (...a) => new THREE.Vector3(...a);
const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const backOut = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
let C, W, st, cast = {}, dyn = {}, fires = {}, smokes = {};

function wordTimes(words) {
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return (w, n = 1) => { let k = 0; for (const x of words) if (norm(x.word) === norm(w) && ++k === n) return x.start; throw new Error('word not found: ' + w + ' #' + n); };
}
function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tx(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function card(scene, w, h, draw, pw = 512) {
  const [c, g] = cvs(pw, Math.round(pw * h / w)); draw(g, c.width, c.height);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx(c), transparent: true, depthWrite: false }));
  m.layers.set(1); m.renderOrder = 20; m.visible = false; scene.add(m); m.userData.draw = draw; m.userData.cv = [c, g]; return m;
}
function shadows(g) { g.traverse(o => { if (o.isMesh && o.material.isMeshLambertMaterial) { o.receiveShadow = true; if (!/Plane/.test(o.geometry.type)) o.castShadow = true; } }); }

// ---------------------------------------------------------------- the fire pump (tulumba): a red chest, a brass cylinder, a lever, a pole across two shoulders
function pump(scene, col = '#c8283a') {
  const g = new THREE.Group(); scene.add(g);
  const red = painted(woodTex({ base: col, plank: 48 })), brass = flat('#e0b040');
  const box = new THREE.Mesh(new THREE.BoxGeometry(.62, .42, .4), red); box.position.y = .0; g.add(box);
  for (const y of [-.15, .15]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.64, .04, .42), brass); b.position.y = y; g.add(b); }
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .34, 14), brass); cyl.position.set(0, .36, 0); g.add(cyl);
  const domeT = new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 8, 0, 6.29, 0, 1.6), brass); domeT.position.set(0, .53, 0); g.add(domeT);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(.9, .04, .04), flat('#5a3a2a')); lever.position.set(0, .58, 0); g.add(lever);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.5, 8), flat('#7a5236')); pole.rotation.z = Math.PI / 2; pole.position.set(0, .5, 0); g.add(pole);
  for (const s of [-1, 1]) { const rope = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .3, 5), flat('#c8b080')); rope.position.set(s * .24, .33, 0); g.add(rope); }
  g.userData.pole = pole; g.userData.lever = lever;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------- KITCHEN (x = 100): the plumber paid by the hour
function buildKitchen(scene) {
  const g = new THREE.Group(); g.position.x = 100; scene.add(g);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), painted(tileTex({ a: '#e8e2f2', b: '#5a6ab8', ink: '#2a2a50', rep: [6, 6] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const wallT = painted(tileTex({ a: '#f4f2fa', b: '#dde4f4', ink: '#9aa4c8', rep: [10, 6] }));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), wallT); back.position.set(0, 1.5, -1.8); g.add(back);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), painted(tileTex({ a: '#f4f2fa', b: '#dde4f4', ink: '#9aa4c8', rep: [10, 6] }))); side.position.set(-2.2, 1.5, 0); side.rotation.y = Math.PI / 2; g.add(side);
  // counter with cabinets and a sink; the cabinet doors open, a dripping trap underneath
  const wood = painted(woodTex({ base: '#4a8a7a', plank: 96, vertical: true }));
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, .86, .6), wood); cab.position.set(-.3, .43, -1.5); g.add(cab);
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.5, .05, .66), flat('#e8e2d8')); top.position.set(-.3, .885, -1.48); g.add(top);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(.7, .62, .02), flat('#1e1a38')); hole.position.set(-.1, .42, -1.19); g.add(hole);
  for (const s of [-1, 1]) { const door = new THREE.Mesh(new THREE.BoxGeometry(.36, .62, .03), wood); door.position.set(-.1 + s * .55, .42, -1.0); door.rotation.y = s * 1.2; g.add(door); }
  const basin = new THREE.Mesh(new THREE.BoxGeometry(.6, .04, .4), flat('#c8d0e0')); basin.position.set(-.1, .9, -1.48); g.add(basin);
  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .3, 10), flat('#c8d0e0')); faucet.position.set(-.1, 1.05, -1.7); g.add(faucet);
  const trap = new THREE.Mesh(new THREE.TorusGeometry(.08, .025, 8, 20, Math.PI), flat('#c8d0e0')); trap.position.set(-.1, .38, -1.35); trap.rotation.z = Math.PI; g.add(trap);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .45, 10), flat('#c8d0e0')); pipe.position.set(-.02, .62, -1.35); g.add(pipe);
  dyn.leakAt = V(99.92, .32, -1.32);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshLambertMaterial({ color: '#8fc4ea', transparent: true, opacity: .8 })); puddle.rotation.x = -Math.PI / 2; puddle.position.set(-.08, .004, -1.0); g.add(puddle); dyn.puddle = puddle;
  // a plant and a window (cool)
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .9), new THREE.MeshBasicMaterial({ color: HDR(.7, .88, 1.15) })); win.position.set(-2.18, 1.7, -.4); win.rotation.y = Math.PI / 2; g.add(win);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.0, 1.1), flat('#f4f2fa')); fr.position.set(-2.2, 1.7, -.4); g.add(fr); win.position.x = -2.15;
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.12, .09, .18, 12), flat('#c86a3a')); pot.position.set(.75, .99, -1.6); g.add(pot);
  const leaves = new THREE.Mesh(new THREE.SphereGeometry(.18, 12, 10), flat('#4a9a5a')); leaves.position.set(.75, 1.2, -1.6); g.add(leaves);
  // the clock on the wall (a card whose hands race) and the bill (a card that unrolls)
  dyn.clock = card(scene, .5, .5, (c, w) => { drawClock(c, w, 0); }, 256); dyn.clock.position.set(100.6, 2.05, -1.78); dyn.clock.visible = true; dyn.clock.layers.set(0); dyn.clock.material.depthWrite = true;
  const L = new THREE.Group();
  L.add(new THREE.HemisphereLight('#c8d4ff', '#7a6a9a', 1.6));
  const lamp = new THREE.PointLight('#ffc888', 7, 7, 1.3); lamp.position.set(100.4, 2.7, .2); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.002; lamp.shadow.normalBias = .03; lamp.shadow.radius = 4; L.add(lamp);
  const shade2 = new THREE.Mesh(new THREE.ConeGeometry(.3, .25, 20, 1, true), flat('#e8c040', { side: THREE.DoubleSide })); shade2.position.set(.4, 2.85, .2); g.add(shade2);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), new THREE.MeshBasicMaterial({ color: HDR(2.6, 2.2, 1.6) })); bulb.position.set(.4, 2.75, .2); g.add(bulb);
  const wl = new THREE.PointLight('#a8c0ff', 3, 5, 1.4); wl.position.set(98.3, 1.7, -.4); L.add(wl);
  scene.add(L); dyn.kitchen = { g, L };
  shadows(g);
  dyn.drops = [0, 1].map(() => { const d = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), flat('#8fd0ff')); d.scale.set(1, 1.5, 1); d.visible = false; scene.add(d); return d; });
  dyn.bill = card(scene, .34, 1.0, (c, w, h) => drawBill(c, w, h, 1), 340);
}
function drawClock(c, w, t) {
  c.clearRect(0, 0, w, w); c.fillStyle = '#ffffff'; c.strokeStyle = PLUM; c.lineWidth = 14; c.beginPath(); c.arc(w / 2, w / 2, w * .44, 0, 6.29); c.fill(); c.stroke();
  c.lineWidth = 6; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * .34, w / 2 + Math.sin(a) * w * .34); c.lineTo(w / 2 + Math.cos(a) * w * .4, w / 2 + Math.sin(a) * w * .4); c.stroke(); }
  c.lineCap = 'round'; c.strokeStyle = '#d0283a'; c.lineWidth = 10; const a1 = t * 6.283 - 1.57; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w / 2 + Math.cos(a1) * w * .34, w / 2 + Math.sin(a1) * w * .34); c.stroke();
  c.strokeStyle = PLUM; c.lineWidth = 14; const a2 = t / 12 * 6.283 - 1.57; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w / 2 + Math.cos(a2) * w * .22, w / 2 + Math.sin(a2) * w * .22); c.stroke();
}
function drawBill(c, w, h, k) {                // a receipt; k = how much of it has unrolled (0..1), drawn from the top
  c.clearRect(0, 0, w, h); const hh = Math.max(40, h * k);
  c.fillStyle = '#fbf7ee'; c.strokeStyle = PLUM; c.lineWidth = 6; c.beginPath(); c.moveTo(6, 6); c.lineTo(w - 6, 6); c.lineTo(w - 6, hh - 14);
  for (let x = w - 6; x > 6; x -= 22) { c.lineTo(x - 11, hh - 4); c.lineTo(x - 22, hh - 14); } c.closePath(); c.fill(); c.stroke();
  c.fillStyle = PLUM; c.font = '900 34px Montserrat, sans-serif'; c.textAlign = 'center'; c.fillText('INVOICE', w / 2, 52);
  c.font = '700 22px Montserrat, sans-serif'; c.textAlign = 'left';
  for (let y = 96, i = 1; y < hh - 70; y += 38, i++) { c.fillStyle = '#6a6488'; c.fillText(`Hour ${i}`, 24, y); c.textAlign = 'right'; c.fillText(`$${(i * 85).toLocaleString('en-US')}`, w - 24, y); c.textAlign = 'left'; }
  if (k > .9) { c.fillStyle = '#d0283a'; c.font = '900 30px Montserrat, sans-serif'; c.textAlign = 'center'; c.fillText('TOTAL: $$$$', w / 2, hh - 30); }
}

// ---------------------------------------------------------------- CAST
export const LOOK = {
  reis: { hat: 'fez', mustache: true, hair: '#2e2026', cloth: '#f2ece0', sash: '#c8283a', trim: '#2f4a9a', height: 1.74 },
  reisSit: { hat: 'fez', mustache: true, hair: '#2e2026', cloth: '#f2ece0', sash: '#c8283a', trim: '#2f4a9a', body: 'sit', height: 1.24 },
  tul2: { hat: 'fez', tassel: -1, hatColor: '#b82838', hair: '#4a3020', cloth: '#f2ece0', sash: '#c8283a', trim: '#2f4a9a', height: 1.68, headW: 270, headH: 250 },
  tul2Sit: { hat: 'fez', tassel: -1, hatColor: '#b82838', hair: '#4a3020', cloth: '#f2ece0', sash: '#c8283a', trim: '#2f4a9a', body: 'sit', height: 1.2, headW: 270, headH: 250 },
  rivalA: { hat: 'kulah', hatColor: '#2f5ab8', mustache: true, hair: '#3a2620', cloth: '#e8e2f2', sash: '#2f6ac8', trim: '#e0b040', height: 1.72 },
  rivalB: { hat: 'kulah', hatColor: '#2f5ab8', hair: '#5a3a2a', cloth: '#e8e2f2', sash: '#2f6ac8', trim: '#e0b040', height: 1.66, headW: 266 },
  owner: { hat: 'takke', beard: '#dcd8e6', beardLen: .5, mustache: '#dcd8e6', body: 'robe', cloth: '#7a5ab8', sash: '#e0b040', height: 1.66 },
  sultan: { hat: 'turban', beard: '#6a4a32', beardLen: .42, mustache: true, hair: '#3a2a20', body: 'robe', cloth: '#2f4aa8', trim: '#e8b83a', sash: '#e8b83a', height: 1.8, headW: 272 },
  plumber: { hat: 'kulah', hatColor: '#d0283a', cloth: '#3a6ab8', buttons: '#e8b83a', pocket: true, height: 1.72 },
  modern: { hat: 'helmet', cloth: '#3a3a4e', trim: '#e8e050', buttons: '#e8e050', height: 1.78 },
};

// ---------------------------------------------------------------- CAMERA
function cameraPath() {
  const t = W;
  const keys = [
    // hook: the burning street -> a neighbour shrugging -> the flames -> the Sultan at the end of the street
    { t: 0, pos: [1.3, 1.25, 6.8], look: [-.5, 3.0, -30], fov: 52, creep: .28 },
    { t: t('saying') + .1, dur: .28, move: 'whip', pos: [2.0, 1.5, 1.6], look: [1.05, 1.45, -1.6], fov: 40, creep: .28 },
    { t: t('fire', 1) + .08, dur: .28, move: 'whip', pos: [.4, 2.9, .2], look: [-1.9, 3.9, -4.2], fov: 48, creep: .3, drift: .1 },
    { t: t('sultan', 1) + .05, dur: .28, move: 'whip', pos: [.3, 1.55, -10.5], look: [.1, 1.7, -17], fov: 40, creep: .28 },
    // You see: over the wooden roofs; a firefighter with empty pockets; a tip
    { t: t('you', 1) + .12, dur: .3, move: 'whip', pos: [5.5, 11, 8.5], look: [-1.5, 3, -9], fov: 50, creep: .27 },
    { t: t('neighborhood') + .15, dur: .3, move: 'whip', pos: [1.1, 1.5, 4.4], look: [.6, 1.4, 1.0], fov: 40, creep: .28, drift: .07 },
    // the fire flares; the crews race; first one there gets the job
    { t: t('so', 1) + .1, dur: .3, move: 'whip', pos: [1.6, 1.7, 3.0], look: [-1.9, 2.7, -4.6], fov: 50, creep: .27 },
    { t: t('rival') + .1, dur: .3, move: 'whip', pos: [.2, 1.3, -5], look: [.1, 1.25, -16], fov: 48 },
    { t: t('shoulders') + .3, dur: 2.6, pos: [.3, 1.35, .8], look: [-.1, 1.2, -8], fov: 48 },
    { t: t('first') + .1, dur: .3, move: 'whip', pos: [2.4, 1.7, 2.6], look: [-.1, 1.2, -4.0], fov: 52, creep: .27 },
    // not a drop of water: the nozzle; the bargaining; the Sultan's purse
    { t: t('but') + .1, dur: .3, move: 'whip', pos: [.05, 1.18, -.85], look: [-.42, 1.03, -1.86], fov: 30, creep: .3 },
    { t: t('bargained') + .1, dur: .3, move: 'whip', pos: [-.42, 1.5, 1.6], look: [-.45, 1.45, -2.3], fov: 44, creep: .28, drift: .06 },
    { t: t('and', 2) + .1, dur: .3, move: 'whip', pos: [1.0, 1.6, -8.6], look: [1.5, 1.6, -12.6], fov: 40, creep: .28 },
    // they let it spread and wait
    { t: t('so', 3) + .1, dur: .3, move: 'whip', pos: [2.0, 1.45, 2.8], look: [-1.0, 1.9, -6.5], fov: 50, creep: .27 },
    // the plumber (hard cut)
    { t: t('its', 2) - .1, move: 'cut', pos: [100.5, 1.3, 2.3], look: [100.0, 1.0, -1.2], fov: 48, creep: .27 },
    { t: t('longer', 1) + .6, dur: .7, pos: [100.55, 1.2, 1.5], look: [100.55, 1.0, -.8], fov: 46, creep: .3 },
    // the "rescued" furniture
    { t: t('and', 4) + .1, dur: .3, move: 'whip', pos: [2.4, 1.5, 2.9], look: [.2, 1.3, -3.2], fov: 48, creep: .27 },
    // today: a salaried firefighter puts it out, in a hurry; the Sultan arrives too late
    { t: t('today') + .1, dur: .3, move: 'whip', pos: [2.1, 1.6, 1.4], look: [-1.1, 2.0, -4.8], fov: 50, creep: .27 },
    { t: t('thats') + .1, dur: .3, move: 'whip', pos: [.4, 1.3, 2.6], look: [.2, 1.3, -6], fov: 46 },
    { t: t('and', 5) + .1, dur: .3, move: 'whip', pos: [.9, 1.5, .8], look: [-.5, 1.65, -3.6], fov: 42, creep: .28 },
  ];
  const cp = new CamPath(keys, { fps: FPS });
  cp.kick(t('arrives') + .02, .7); cp.kick(t('job') + .02, .6); cp.kick(t('bill') + .02, .7); cp.kick(t('sultan', 3) + .02, .5);
  return cp;
}

// ---------------------------------------------------------------- SETUP
export async function setup(ctx) {
  C = ctx; W = wordTimes(ctx.words);
  DUR = Math.ceil((ctx.words[ctx.words.length - 1].end + .7) * FPS) / FPS;
  const { scene } = ctx;
  scene.background = new THREE.Color('#0c1030');
  st = buildStreet(scene, { x0: 0, H: ctx.H });
  buildKitchen(scene);
  for (const [k, l] of Object.entries(LOOK)) cast[k] = new Toon(l, scene);
  dyn.pumpA = pump(scene, '#c8283a'); dyn.pumpB = pump(scene, '#2f5ab8');
  dyn.armT2 = new Arm3D(scene, cast.tul2); dyn.armModern = new Arm3D(scene, cast.modern);
  // fires: the burning house (upper floor and roof), the neighbour it spreads to
  const hA = st.houseL[1], hB = st.houseL[2], zA = (hA.z0 + hA.z1) / 2, zB = (hB.z0 + hB.z1) / 2;
  dyn.zA = zA; dyn.zB = zB;
  fires.a = new Fire(scene, { at: [-1.55, 2.75, zA], w: 3.2, h: 2.2, n: 9, H: ctx.H, light: 14, range: 12, shadow: true, seed: 1 });
  fires.ar = new Fire(scene, { at: [-3.7, 5.0, zA], w: 3.6, h: 2.8, n: 8, H: ctx.H, light: 6, range: 10, seed: 2 });
  fires.b = new Fire(scene, { at: [-1.55, 2.75, zB], w: 3.0, h: 2.2, n: 8, H: ctx.H, light: 9, range: 10, seed: 3 });
  fires.br = new Fire(scene, { at: [-3.7, 5.0, zB], w: 3.4, h: 2.6, n: 7, H: ctx.H, light: 5, range: 9, seed: 4, smoke: false });
  // the nozzle and its single drop; the hose from pump A to it
  dyn.nozzle = new THREE.Mesh(new THREE.CylinderGeometry(.025, .045, .3, 10), flat('#e0b040')); dyn.nozzle.rotation.z = Math.PI / 2.3; scene.add(dyn.nozzle);
  dyn.drop = new THREE.Mesh(new THREE.SphereGeometry(.03, 12, 10), new THREE.MeshBasicMaterial({ color: HDR(.9, 1.35, 1.8) })); scene.add(dyn.drop);
  dyn.hoseMat = flat('#5a4a3a'); dyn.hose = null;
  // coins: one tip into a palm; a glitter around the Sultan's purse
  dyn.coin = card(scene, .14, .14, (c, w) => { c.fillStyle = '#f2c84a'; c.strokeStyle = PLUM; c.lineWidth = 16; c.beginPath(); c.arc(w / 2, w / 2, w * .4, 0, 6.29); c.fill(); c.stroke(); c.strokeStyle = '#c8962a'; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, w / 2, w * .25, 0, 6.29); c.stroke(); }, 128);
  dyn.sparks = [0, 1, 2, 3, 4].map(i => card(scene, .12, .12, (c, w) => { c.fillStyle = '#fff6c8'; c.beginPath(); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, r = k % 2 ? w * .12 : w * .48; c.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); } c.closePath(); c.fill(); }, 64));
  // the modern hose: a jet of water (light points) and steam where it lands
  smokes.jet = new Smoke(scene, { color: '#cfe8ff', maxPoints: 900, H: ctx.H, additive: true });
  for (let i = 0; i < 8; i++) smokes.jet.wisps.push({ n: 60, size: .06, alpha: .8, speed: 1.6 + i * .05, seed: i, on: t => t > W('today') && t < W('thats') + .2,
    path: (u) => { const a = dyn.jetFrom || V(0, 1.3, -1), b = V(-1.6, 2.6 + Math.sin(i) * .3, dyn.zA + (i - 3.5) * .25); return [lerpN(a.x, b.x, u) + Math.sin(u * 9 + i) * .03, lerpN(a.y, b.y, u) + Math.sin(u * Math.PI) * .8, lerpN(a.z, b.z, u)]; } });
  smokes.steam = new Smoke(scene, { color: '#d8dcf0', maxPoints: 1200, H: ctx.H });
  for (let i = 0; i < 10; i++) smokes.steam.wisps.push({ n: 40, size: .8, alpha: .32, speed: .07, seed: i + 50, on: t => t > W('today') + .4,
    path: (u, t) => [-1.8 + Math.sin(u * 3 + i) * .5 * u + u * 1.2, 2.4 + u * 6, dyn.zA + (i - 4.5) * .3 + Math.cos(u * 4 + i) * .3] });
  dyn.cam = cameraPath();
  const T = W, cue = (t, type, extra = {}) => CUES.push({ t: +t.toFixed(3), type, ...extra });
  cue(T('you', 1) - .15, 'whoosh'); cue(T('its', 2) - .3, 'whoosh'); cue(T('and', 4) - .15, 'whoosh');
  for (const w of [['saying'], ['fire', 1], ['sultan', 1], ['neighborhood'], ['so', 1], ['rival'], ['first'], ['but'], ['bargained'], ['and', 2], ['so', 3], ['today'], ['thats'], ['and', 5]]) cue(T(...w) - .05, 'rise', { dur: .35 });
  cue(0, 'wind', { dur: T('its', 2) }); cue(T('its', 2) - .1, 'cut');
  cue(T('tips') + .15, 'lock'); cue(T('arrives') + .02, 'boom'); cue(T('job') + .02, 'boom');
  cue(T('sultan', 2) + .05, 'shimmer'); cue(T('bill') + .02, 'lock');
  cue(T('today') + .2, 'wind', { dur: T('and', 5) - T('today') });
}

// ---------------------------------------------------------------- PER FRAME
const WARM = '#ff9a48', NIGHT = '#cfcaf0', DAY = '#e8e3f4';
export function frame(t, ctx) {
  const { cam, env } = ctx;
  const cp = dyn.cam.apply(cam, t);
  const T = W, A = (w, n) => W(w, n) - 2 / FPS;
  const kitchen = cam.position.x > 50;
  st.g.visible = st.L.visible = !kitchen; st.extras.forEach(o => o.visible = !kitchen);
  dyn.kitchen.g.visible = dyn.kitchen.L.visible = kitchen; dyn.clock.visible = kitchen;
  for (const c of Object.values(cast)) c.hide();
  dyn.armT2.hide(); dyn.armModern.hide();
  dyn.coin.visible = false; dyn.sparks.forEach(s => s.visible = false); dyn.bill.visible = false; dyn.drops.forEach(d => d.visible = false);
  dyn.pumpA.visible = dyn.pumpB.visible = false; dyn.nozzle.visible = dyn.drop.visible = false; if (dyn.hose) dyn.hose.visible = false;
  const tint = kitchen ? [1, .99, .97] : [.97, .96, 1];
  const bl = (seed, ...sw) => blinkAt(t, seed, sw, FPS);
  // fire strength over the story: burning at the start, flaring at "caught fire", the neighbour catches at "spread",
  // the modern hose kills both from "Today"
  const out = 1 - ramp(t, T('today') + .3, T('thats') + .1);
  const kA = (.75 + .25 * ramp(t, T('so', 1), T('fire', 2) + .3)) * out;
  const kB = ramp(t, T('spread') - .2, T('spread') + 1.2) * out;
  fires.a.update(t, cam, kitchen ? 0 : kA); fires.ar.update(t, cam, kitchen ? 0 : kA * (.6 + .4 * ramp(t, T('so', 1), T('rival')))); fires.b.update(t, cam, kitchen ? 0 : kB); fires.br.update(t, cam, kitchen ? 0 : kB * .9);
  for (const f of Object.values(fires)) f.visible = !kitchen;
  const FL = V(-1.6, 3.2, dyn.zA);                         // where the warm key comes from, for card shadows
  const P = (c, x, z, look = {}) => { c.show(); c.place(x, 0, z, cam, tint); return c; };
  const rim = { color: WARM, a: .5 };
  let look;
  if (kitchen) {
    // the plumber sips his coffee while the leak drips and the clock races; the bill unrolls
    const clockT = (t - T('its', 2)) * (t > T('longer', 1) ? 3.5 : 1.6);
    const [c, g] = dyn.clock.userData.cv; drawClock(g, c.width, clockT); dyn.clock.material.map.needsUpdate = true;
    P(cast.plumber, 100.45, -.75);
    const billK = ramp(t, T('bigger') - .3, T('bill') + .1);
    cast.plumber.draw({ expr: t > A('bill') ? 'grin' : 'smug', look: -.4, lookY: .2, lid: t < A('longer', 1) ? .25 : 0, blink: bl(4, A('longer', 1), A('bill')), armL: [70, 75], propL: 'cup', armR: billK > 0 ? [130, 10] : [16, 10], propR: billK > 0 ? undefined : 'wrench', lit: 1, shade: DAY, rim: { color: '#ffc888', a: .4 } });
    cast.plumber.castFrom(V(100.4, 2.7, .2));
    for (let i = 0; i < 2; i++) { const per = .55, ph = ((t + i * per / 2) % per) / per, d = dyn.drops[i]; d.visible = true; d.position.copy(dyn.leakAt).add(V(0, -ph * ph * .31, 0)); }
    dyn.puddle.scale.setScalar(.15 + .55 * lin(t, T('its', 2), T('and', 4)));
    if (billK > 0) {
      const h = V(100.8, 1.62, -.7), b = dyn.bill;
      const [bc, bg] = b.userData.cv; drawBill(bg, bc.width, bc.height, billK); b.material.map.needsUpdate = true;
      b.visible = true; b.position.copy(h).add(V(0, -.5, .02)); b.lookAt(cam.position);
    }
    look = { focus: cam.position.distanceTo(V(100.3, .9, -1.1)), coc: 5, range: 2, sat: 1.15, lift: [.1, .09, .14], bloom: .7, vignette: .2 };
  } else {
    // ---- which beat are we in (the cast changes at the middle of each whip)
    const b = t < T('saying') ? 'wide' : t < T('fire', 1) ? 'neighbour' : t < T('sultan', 1) ? 'flames' : t < T('you', 1) ? 'sultan1'
      : t < T('neighborhood') ? 'roofs' : t < T('so', 1) ? 'tips' : t < T('rival') ? 'flare' : t < T('first') ? 'race'
      : t < T('but') ? 'arrive' : t < T('bargained') ? 'nozzle' : t < T('and', 2) ? 'bargain' : t < T('so', 3) ? 'sultan2'
      : t < T('and', 4) - .02 ? 'wait' : t < T('today') ? 'loot' : t < T('thats') ? 'hose' : t < T('and', 5) ? 'hurry' : 'end';
    const pumpAt = V(-.75, 0, dyn.zA + 1.0);
    if (b === 'wide' || b === 'flare') {
      P(cast.owner, -.2, dyn.zA + 2.6).draw({ expr: b === 'flare' ? 'surprised' : 'worried', look: -.7, lookY: -.4, armL: b === 'flare' ? [150, 30] : [20, 10], armR: b === 'flare' ? [150, 30] : [20, 10], sweat: b === 'flare' ? 1 : 0, blink: bl(2, T('so', 1)), lit: -1, shade: NIGHT, rim });
      cast.owner.castFrom(FL);
    } else if (b === 'neighbour') {
      P(cast.owner, 1.05, -1.6).draw({ expr: 'smug', look: -.6, lookY: -.2, brow: .5, lid: .2, armL: [40, 120], armR: [16, 10], blink: bl(2, T('saying')), lit: -1, shade: NIGHT, rim });
      cast.owner.castFrom(FL);
    } else if (b === 'sultan1') {
      const s = P(cast.sultan, .1, -17);
      s.draw({ expr: 'proud', look: .1, armL: [30, 70], propL: 'bag', armR: [16, 10], blink: bl(6, T('sultan', 1)), lit: -1, shade: NIGHT, rim: { color: '#ffc070', a: .4 } });
      s.castFrom(st.lamps[2]);
    } else if (b === 'tips') {
      const empty = t > A('earned') && t < A('tips'), got = t > A('tips') + .25;
      P(cast.reis, .6, 1.0).draw({ expr: got ? 'grin' : empty ? 'worried' : 'neutral', look: got ? .3 : .1, lookY: empty ? .5 : 0, brow: empty ? .6 : 0, blink: bl(1, A('earned'), A('tips')),
        armL: empty ? [60, 40] : [16, 10], armR: got || t > A('tips') - .2 ? [70, 80] : empty ? [60, 40] : [16, 10], propR: got ? 'coin' : undefined, lit: -1, shade: NIGHT, rim });
      cast.reis.castFrom(FL);
      const ft = lin(t, A('tips') - .25, A('tips') + .25);
      if (ft > 0 && ft < 1) { const h = cast.reis.hand(1, 0, 20) || V(1, 1.2, 1); dyn.coin.visible = true; dyn.coin.position.set(lerpN(h.x + 1.2, h.x, ft), h.y + Math.sin(ft * Math.PI) * .7, h.z); dyn.coin.lookAt(cam.position); dyn.coin.rotateY(t * 14); }
    } else if (b === 'race' || b === 'arrive') {
      // two crews, each two men under one pole with a pump hanging between them, racing toward the camera
      const r = lin(t, T('rival') - .1, T('first') + .1);
      const zAcrew = b === 'race' ? lerpN(-17, dyn.zA + 1.0, S(r)) : dyn.zA + 1.0, zBcrew = b === 'race' ? lerpN(-19.5, dyn.zA - .6, S(lin(t, T('rival'), T('first') + .9))) : lerpN(dyn.zA - 1.6, dyn.zA - .6, ramp(t, T('first'), T('job') + .3));
      const run = b === 'race' ? 1 : 0, bobA = -Math.abs(Math.sin(t * 11)) * 12 * run, bobB = -Math.abs(Math.sin(t * 11 + 1.3)) * 12 * (b === 'race' ? 1 : ramp(t, T('job') + .3, T('job')) );
      const xa = -.75, xb = b === 'race' ? .95 : 1.0;
      P(cast.reis, xa - .48, zAcrew).draw({ expr: b === 'arrive' ? 'proud' : 'focused', look: .2, armR: [165, 10], armL: [20, 10], bob: bobA, lean: 5 * run, blink: bl(1, T('first')), lit: -1, shade: NIGHT, rim });
      P(cast.tul2, xa + .48, zAcrew).draw({ expr: b === 'arrive' ? 'grin' : 'focused', look: -.2, armL: [165, 10], armR: [20, 10], bob: -Math.abs(Math.sin(t * 11 + .7)) * 12 * run, lean: 5 * run, blink: bl(3, T('first')), lit: -1, shade: NIGHT, rim });
      P(cast.rivalA, xb - .48, zBcrew).draw({ expr: b === 'arrive' && t > A('job') ? 'angry' : 'focused', look: b === 'arrive' ? -.6 : .2, armR: [165, 10], armL: [20, 10], bob: bobB, lean: 5 * run, blink: bl(5, T('job')), lit: -1, shade: NIGHT, rim });
      P(cast.rivalB, xb + .48, zBcrew).draw({ expr: b === 'arrive' && t > A('job') ? 'worried' : 'focused', look: -.3, armL: [165, 10], armR: [20, 10], bob: bobB, lean: 5 * run, blink: bl(7, T('job')), lit: -1, shade: NIGHT, rim });
      for (const c of [cast.reis, cast.tul2, cast.rivalA, cast.rivalB]) c.castFrom(FL);
      dyn.pumpA.visible = true; dyn.pumpA.position.set(xa, (b === 'arrive' ? lerpN(1.0, .21, ramp(t, T('first') + .1, T('job'))) : 1.0) + bobA * .0006, zAcrew - .05);
      dyn.pumpB.visible = true; dyn.pumpB.position.set(xb, 1.0 + bobB * .0006, zBcrew - .05);
      if (b === 'arrive' && t > T('job')) dyn.pumpA.userData.pole.visible = true;
    } else if (b === 'nozzle' || b === 'bargain') {
      dyn.pumpA.visible = true; dyn.pumpA.position.copy(pumpAt).setY(.21); dyn.pumpA.userData.pole.visible = false;
      if (b === 'nozzle') P(cast.tul2, -.95, dyn.zA + 1.7).draw({ expr: 'smug', look: .4, armL: [16, 10], noArmR: true, armR: [40, 60], blink: bl(3, T('but')), lit: -1, shade: NIGHT, rim });
      const nz = V(-.62, 1.08, dyn.zA + 1.95); dyn.nozzle.visible = true; dyn.nozzle.position.copy(nz);
      if (b === 'nozzle') dyn.armT2.set(1, nz.clone().add(V(-.1, -.02, 0)), { sag: .05, tint });
      if (!dyn.hose) { const curve = new THREE.CatmullRomCurve3([pumpAt.clone().setY(.2).add(V(.3, 0, 0)), V(-.2, .05, dyn.zA + 1.5), V(-.5, .7, dyn.zA + 1.9), nz.clone().add(V(-.12, -.05, 0))]); dyn.hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, .035, 8), dyn.hoseMat); dyn.hose.castShadow = true; ctx.scene.add(dyn.hose); }
      dyn.hose.visible = true;
      const swell = b === 'nozzle' ? ramp(t, T('single') - .2, T('water') + .2) : 1;
      dyn.drop.visible = b === 'nozzle'; dyn.nozzle.visible = b === 'nozzle'; dyn.drop.position.copy(nz).add(V(.17, -.07 - .02 * swell, 0)); dyn.drop.scale.set(.4 + .6 * swell, (.4 + .6 * swell) * (1.1 + .3 * swell), .4 + .6 * swell);
      if (b === 'bargain') {
        const talk = t > A('so', 2) - .05 && t < A('worth') + .4;
        P(cast.reis, -1.0, dyn.zA + 1.5).draw({ expr: talk ? 'smug' : 'focused', look: .7, brow: talk ? .6 : .3, lean: talk ? 4 : 0, mouth: talk ? (flap(env, t) || (Math.sin(t * 22) > 0 ? .6 : .15)) : 0, armL: [16, 10], armR: talk ? [80 + Math.sin(t * 6) * 12, 70] : [40, 90], blink: bl(1, T('bargained'), A('so', 2)), lit: -1, shade: NIGHT, rim });
        P(cast.owner, .1, dyn.zA + 1.6).draw({ expr: t > A('worth') ? 'surprised' : 'worried', look: -.7, sweat: 1, armL: [30, 110], armR: [30, 110], blink: bl(2, A('worth')), lit: -1, shade: NIGHT, rim });
        cast.reis.castFrom(FL); cast.owner.castFrom(FL);
      }
      if (b === 'nozzle') cast.tul2.castFrom(FL);
    } else if (b === 'sultan2') {
      const s = P(cast.sultan, 1.5, -12.6), lift = ramp(t, A('sultan', 2) - .2, A('sultan', 2) + .1);
      s.draw({ expr: t > A('sultan', 2) ? 'grin' : 'proud', look: -.3, armL: [lerpN(30, 140, lift), lerpN(70, 20, lift)], propL: 'bag', armR: [16, 10], blink: bl(6, A('sultan', 2)), lit: -1, shade: NIGHT, rim: { color: '#ffc070', a: .45 } });
      s.castFrom(st.lamps[2]);
      const hb = s.hand(-1, 0, 60);
      if (hb && lift > .5) dyn.sparks.forEach((sp, i) => { sp.visible = true; const a = t * 2 + i * 1.26; sp.position.copy(hb).add(V(Math.cos(a) * .25, .1 + Math.sin(a * 1.3) * .2, .05)); sp.lookAt(cam.position); sp.scale.setScalar(.6 + .4 * Math.sin(t * 9 + i)); });
    } else if (b === 'wait') {
      dyn.pumpA.visible = true; dyn.pumpA.position.copy(pumpAt).setY(.21).add(V(.3, 0, 1.0)); dyn.pumpA.userData.pole.visible = false;
      const look2 = t > A('waited');
      const rs = P(cast.reisSit, -.15, dyn.zA + 2.6); rs.place(-.15, .2, dyn.zA + 2.6, cam, tint);
      rs.draw({ expr: 'smug', look: .4, lid: .3, armL: [70, 80], propL: 'cup', armR: [16, 10], blink: bl(1, A('waited')), lit: -1, shade: NIGHT, rim });
      const ts = P(cast.tul2Sit, .8, dyn.zA + 2.4); ts.place(.8, .2, dyn.zA + 2.4, cam, tint);
      ts.draw({ expr: look2 ? 'focused' : 'smug', look: look2 ? .9 : -.3, armL: look2 ? [150, 150] : [70, 80], propL: look2 ? undefined : 'cup', armR: [16, 10], blink: bl(3, A('waited')), lit: -1, shade: NIGHT, rim });
      rs.castFrom(FL); ts.castFrom(FL);
    } else if (b === 'loot') {
      const walk = lin(t, T('and', 4), T('again') + .2);
      P(cast.tul2, lerpN(-1.0, 2.0, walk), dyn.zA + 1.8).draw({ expr: t > A('never') ? 'smug' : 'grin', look: .6, lid: t > A('never') ? .35 : 0, armL: [60, 70], armR: [60, 70], propL: 'chest', bob: -Math.abs(Math.sin(t * 9)) * 8, blink: bl(3, A('never')), lit: -1, shade: NIGHT, rim });
      P(cast.owner, -1.3, dyn.zA + 1.2).draw({ expr: t > A('never') ? 'surprised' : 'worried', look: .8, armR: [110, 20], armL: [20, 10], sweat: 1, blink: bl(2, A('never')), lit: -1, shade: NIGHT, rim });
      cast.tul2.castFrom(FL); cast.owner.castFrom(FL);
    } else if (b === 'hose') {
      const m = P(cast.modern, .9, dyn.zA + 2.4);
      m.draw({ expr: 'focused', look: -.7, brow: .4, noArmL: true, armR: [16, 10], blink: bl(8, T('today')), lit: -1, shade: NIGHT, rim });
      const nz = V(.55, 1.15, dyn.zA + 2.2); dyn.nozzle.visible = true; dyn.nozzle.position.copy(nz); dyn.nozzle.rotation.z = Math.PI / 2.3;
      dyn.armModern.set(-1, nz.clone().add(V(.1, 0, 0)), { sag: .04, tint }); dyn.jetFrom = nz.clone().add(V(-.16, .05, 0));
      m.castFrom(FL);
    } else if (b === 'hurry') {
      const run = lin(t, T('thats'), T('and', 5));
      P(cast.modern, lerpN(-.3, .4, run), lerpN(-6, 1.6, run)).draw({ expr: 'focused', look: .1, brow: .5, armL: [40 + Math.sin(t * 14) * 30, 30], armR: [40 - Math.sin(t * 14) * 30, 30], bob: -Math.abs(Math.sin(t * 14)) * 14, lean: 7, blink: bl(8, T('thats')), lit: -1, shade: NIGHT, rim });
      cast.modern.castFrom(st.lamps[0]);
    } else if (b === 'end') {
      const s = P(cast.sultan, -.45, dyn.zA + 1.0), shock = t > A('waits');
      s.draw({ expr: shock ? 'surprised' : 'proud', look: shock ? -.7 : .2, lookY: shock ? -.2 : 0, armL: [lerpN(30, 120, ramp(t, A('waits'), A('waits') + .2)), 60], propL: 'bag', armR: shock ? [110, 30] : [16, 10], blink: bl(6, A('waits')), lit: -1, shade: NIGHT, rim: { color: '#ffc070', a: .4 } });
      s.castFrom(st.lamps[0]);
    }
    const focusAt = { wide: V(-1, 2.5, -6), neighbour: V(1.05, 1.45, -1.6), flames: V(-1.6, 3.4, dyn.zA), sultan1: V(.1, 1.6, -17), roofs: V(-1, 2, -8), tips: V(.6, 1.4, 1), flare: V(-1, 2, -3),
      race: V(0, 1.4, -6), arrive: V(-.6, 1.3, -3.5), nozzle: V(-.62, 1.08, dyn.zA + 1.95), bargain: V(-.6, 1.45, dyn.zA + 1.5), sultan2: V(1.5, 1.6, -12.6), wait: V(-.1, 1.0, dyn.zA + 2.5),
      loot: V(.5, 1.3, dyn.zA + 1.6), hose: V(.6, 1.4, dyn.zA + 2.3), hurry: V(0, 1.3, -1), end: V(-.45, 1.5, dyn.zA + 1) }[b];
    look = { focus: cam.position.distanceTo(focusAt), coc: b === 'roofs' || b === 'wide' ? 1.5 : b === 'nozzle' ? 8 : 5, range: b === 'roofs' ? 20 : 2.4, sat: 1.18, lift: [.1, .085, .19], bloom: .95, vignette: .24 };
  }
  look.tint = kitchen ? [1.02, 1.0, .98] : [.98, .96, 1.05];
  look.blur = cp.moving > .15 ? 16 : 0;
  look.flash = t >= T('its', 2) - .1 && t < T('its', 2) - .1 + 2 / FPS ? .35 : 0;
  return look;
}
