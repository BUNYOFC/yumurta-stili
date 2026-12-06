// The Great Stink — London, 1858. English narration.
// Sets: THAMES at sunset (x≈0), BATHROOM (x≈100), COMMONS CHAMBER (x≈200), BEDROOM at night (x≈300), SEWER TUNNEL (x≈400).
// Every event is pinned to a word of voice/words.json: W('word', n) = start of the n-th match (punctuation and case ignored).
// Light, per set (one key you can see, warm against cool, real cast shadows):
//   thames   the setting sun behind Parliament (warm sky, warm rims) against the cool river and the violet silhouettes; gas lamps
//   bath     a gas sconce on the wall (warm) against a frosted blue window
//   chamber  the low sun through the gothic window (warm lattice on floor and benches) against green benches and blue plaster
//   bed      a candle on the night stand (warm, shadows) against moonlight through the window
//   tunnel   the engineer's lantern and the wall lamps (warm pools) against the blue dark of the brick vault
import * as THREE from 'three';
import { stoneTex, woodTex, carpetTex, tileTex, painted, flat, rng, D, shade } from '/engine/src/paint.js';
import { Toon, Arm3D, PLUM, flap, blinkAt } from '/engine/src/toon.js';
import { CamPath, smoother } from '/engine/src/camera.js';
import { Smoke, beam, glow } from '/engine/src/fx.js';
import { vistaMat } from '/engine/src/vista.js';

export const NAME = 'great-stink';
export const FPS = 30;
export let DUR = 46.6;   // recomputed in setup() from the last word
export const CUES = [];
export const SCORE = 'victorian';    // audio/mix.py: a music-hall waltz instead of the Hicaz oud

const S = smoother;
const ramp = (t, a, b) => S((t - a) / (b - a));
const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerpN = (a, b, k) => a + (b - a) * k;
const V = (...a) => new THREE.Vector3(...a);
const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const DEG = Math.PI / 180;
const SUN = V(-.74, .13, -.66).normalize();       // direction TO the sun over the Thames
const STINK = '#b4dc7e';                          // the colour of the smell: sickly yellow-green, light enough to read on the dusk
const backOut = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
const hash = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
let C, W;
let cast = {}, sets = {}, smokes = {}, dyn = {};

function wordTimes(words) {
  const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return (w, n = 1) => { let k = 0; for (const x of words) if (norm(x.word) === norm(w) && ++k === n) return x.start; throw new Error('word not found: ' + w + ' #' + n); };
}
function shadows(g) {
  g.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (o.material.isMeshLambertMaterial) o.receiveShadow = true;
    if (/Box|Cylinder|Extrude|Lathe|Torus|Sphere/.test(o.geometry.type) && !o.userData.noShadow) o.castShadow = true;
  });
}
function gobo(draw, s = 512) {
  const c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, s, s); draw(g, s);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function keySpot(color, intensity, pos, target, angle, { map, size = 2048, near = 1, far = 60, penumbra = .35 } = {}) {
  const l = new THREE.SpotLight(color, intensity, 0, angle, penumbra, 0);
  l.position.set(...pos); l.target.position.set(...target); l.castShadow = true;
  l.shadow.mapSize.set(size, size); l.shadow.camera.near = near; l.shadow.camera.far = far; l.shadow.bias = -.0006; l.shadow.normalBias = .03; l.shadow.radius = 3;
  if (map) l.map = map;
  return l;
}
function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tx(c, rep = [1, 1]) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); return t; }
// a drawn card in the world (layer 1: no world ink; it carries its own plum outline)
function card(scene, w, h, draw, pw = 512) {
  const [c, g] = cvs(pw, Math.round(pw * h / w)); draw(g, c.width, c.height);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx(c), transparent: true, depthWrite: false }));
  m.layers.set(1); m.renderOrder = 20; m.visible = false; scene.add(m); return m;
}

// ---------------------------------------------------------------- painted textures of this story
function skyTex() {                       // sunset: violet-blue zenith to an orange horizon; below the horizon a dusky violet
  const [c, g] = cvs(64, 1024);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, D('#2e3486')); gr.addColorStop(.42, D('#5a58b8')); gr.addColorStop(.7, D('#c873a8')); gr.addColorStop(.88, D('#f59a6c')); gr.addColorStop(1, D('#ffc27a'));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512); g.fillStyle = D('#4a3a78'); g.fillRect(0, 512, 64, 512);
  return tx(c);
}
function waterTex({ base = '#4f8a86', scum = '#8aa24a', glint = '#f0a080', seed = 5, rep = [1, 1] } = {}) {   // a teal river with olive scum swirls (cool, not brown) and sunset glints
  const [c, g] = cvs(512, 512), R = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  if (glint) for (let i = 0; i < 50; i++) { g.strokeStyle = glint; g.globalAlpha = .55; g.lineWidth = 3; const x = R() * 512, y = R() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + R() * 40, y); g.stroke(); }
  g.globalAlpha = 1;
  for (let i = 0; i < 90; i++) { g.strokeStyle = shade(base, R() < .5 ? .8 : 1.22); g.lineWidth = 3 + R() * 4; g.globalAlpha = .5; const x = R() * 512, y = R() * 512; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 40, y - 12, x + 70, y + 12, x + 120, y); g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = scum; g.globalAlpha = .55; const x = R() * 512, y = R() * 512; g.beginPath(); g.ellipse(x, y, 10 + R() * 26, 4 + R() * 9, R(), 0, 6.29); g.fill(); }
  g.globalAlpha = 1; return tx(c, rep);
}
function facadeTex() {                    // Westminster's river front: pale stone, buttresses, rows of pointed windows, pinnacles on top
  const W2 = 2048, H2 = 560, [c, g] = cvs(W2, H2);
  g.fillStyle = '#e4c896'; g.fillRect(0, 0, W2, H2);
  for (let x = 0; x < W2; x += 64) {
    g.fillStyle = '#d2b07c'; g.fillRect(x, 40, 10, H2);                              // buttress
    for (let r = 0; r < 4; r++) {                                                    // pointed windows
      const y = 90 + r * 118, wx = x + 22, ww = 30, wh = 70;
      g.fillStyle = '#3c4a98'; g.beginPath(); g.moveTo(wx, y + wh); g.lineTo(wx, y + 20); g.quadraticCurveTo(wx, y, wx + ww / 2, y - 8); g.quadraticCurveTo(wx + ww, y, wx + ww, y + 20); g.lineTo(wx + ww, y + wh); g.closePath(); g.fill();
      g.strokeStyle = '#8a6a4a'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(wx + ww / 2, y - 6); g.lineTo(wx + ww / 2, y + wh); g.stroke();
    }
    g.fillStyle = '#c9a674'; g.fillRect(x, 54 + 118 * 0 - 14, 64, 6);
  }
  for (let r = 0; r < 4; r++) { g.fillStyle = '#b89464'; g.fillRect(0, 76 + r * 118, W2, 5); }
  g.fillStyle = '#e4c896'; for (let x = 0; x < W2; x += 32) g.fillRect(x, 18, 16, 26);   // crenellation
  g.strokeStyle = '#9a7a52'; g.lineWidth = 3; g.strokeRect(0, 40, W2, H2);
  return tx(c);
}
function towerTex() { const [c, g] = cvs(256, 1024); g.fillStyle = '#e2c492'; g.fillRect(0, 0, 256, 1024);
  for (let y = 40; y < 1024; y += 70) { g.fillStyle = '#3c4a98'; for (const x of [40, 110, 180]) { g.fillRect(x, y, 34, 46); g.strokeStyle = '#8a6a4a'; g.lineWidth = 3; g.strokeRect(x, y, 34, 46); } g.fillStyle = '#b89464'; g.fillRect(0, y - 12, 256, 5); }
  g.fillStyle = '#d2b07c'; g.fillRect(0, 0, 12, 1024); g.fillRect(244, 0, 12, 1024); return tx(c); }
function clockTex() { const [c, g] = cvs(512, 512); g.fillStyle = D('#f6ecc8'); g.beginPath(); g.arc(256, 256, 236, 0, 6.29); g.fill();
  g.strokeStyle = D('#2a2a40'); g.lineWidth = 14; g.stroke(); g.lineWidth = 6; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.beginPath(); g.moveTo(256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190); g.lineTo(256 + Math.cos(a) * 220, 256 + Math.sin(a) * 220); g.stroke(); }
  g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + 110, 256 - 40); g.moveTo(256, 256); g.lineTo(256 - 20, 256 - 160); g.stroke(); return tx(c); }
function wallpaperTex({ base = '#9cb8d8', a = '#e8eef6', b = '#e7a0b0', leaf = '#5f9a78', seed = 41, rep = [1, 1] } = {}) {   // stripes with little painted flowers
  const [c, g] = cvs(512, 512), R = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 128) { g.fillStyle = a; g.globalAlpha = .45; g.fillRect(x + 54, 0, 20, 512); g.globalAlpha = 1; }
  for (let y = 32; y < 512; y += 96) for (let x = 0; x < 512; x += 128) {
    const yy = y + ((x / 128) % 2) * 48;
    g.fillStyle = leaf; g.beginPath(); g.ellipse(x + 22, yy + 12, 12, 5, .6, 0, 6.29); g.fill(); g.beginPath(); g.ellipse(x + 42, yy + 12, 12, 5, -.6, 0, 6.29); g.fill();
    g.fillStyle = b; g.strokeStyle = shade(b, .55); g.lineWidth = 2.5; for (let k = 0; k < 5; k++) { const an = k / 5 * 6.283; g.beginPath(); g.arc(x + 32 + Math.cos(an) * 8, yy + Math.sin(an) * 8, 7, 0, 6.29); g.fill(); g.stroke(); }
    g.fillStyle = '#f2c85a'; g.beginPath(); g.arc(x + 32, yy, 5, 0, 6.29); g.fill();
  }
  return tx(c, rep);
}
function traceryTex({ base = '#b6c2dc', ink = '#6a7398', gold = '#e8c25a', rep = [1, 1] } = {}) {   // blue-grey plaster with painted gothic arcading
  const [c, g] = cvs(512, 512);
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = ink; g.lineWidth = 4;
  for (let x = 0; x < 512; x += 128) {
    g.beginPath(); g.moveTo(x + 14, 500); g.lineTo(x + 14, 170); g.quadraticCurveTo(x + 14, 60, x + 64, 30); g.quadraticCurveTo(x + 114, 60, x + 114, 170); g.lineTo(x + 114, 500); g.stroke();
    g.beginPath(); g.arc(x + 64, 150, 30, 0, 6.29); g.stroke();
    for (let k = 0; k < 4; k++) { const an = k / 4 * 6.283 + .78; g.beginPath(); g.arc(x + 64 + Math.cos(an) * 14, 150 + Math.sin(an) * 14, 10, 0, 6.29); g.stroke(); }
    g.fillStyle = gold; g.beginPath(); g.arc(x + 64, 150, 6, 0, 6.29); g.fill();
  }
  return tx(c, rep);
}
// a panorama for a window: sky, water, far shore. Width az (deg), el = [el0, el1] (deg); horizon at hz (deg)
function windowPano({ az = 90, el0 = -15, el1 = 35, hz = 2, night = false, seed = 7 } = {}) {
  const w = 2048, h = 1024, [c, g] = cvs(w, h), R = rng(seed), Y = e => h * (1 - (e - el0) / (el1 - el0)), s = w / az;
  const gr = g.createLinearGradient(0, Y(el1), 0, Y(hz));
  if (night) { gr.addColorStop(0, D('#101650')); gr.addColorStop(.7, D('#2a3a9a')); gr.addColorStop(1, D('#6a6ac8')); }
  else { gr.addColorStop(0, D('#4a4aa8')); gr.addColorStop(.55, D('#c070a0')); gr.addColorStop(1, D('#ffb070')); }
  g.fillStyle = gr; g.fillRect(0, 0, w, Y(hz));
  if (night) { for (let i = 0; i < 400; i++) { g.fillStyle = D('#eef2ff', .4 + R() * .6); g.beginPath(); g.arc(R() * w, R() * Y(hz + 4), 1.5 + R() * 2, 0, 6.29); g.fill(); }
    const mx = w * .62, my = Y(16), mr = 2.2 * s; const hl = g.createRadialGradient(mx, my, mr, mx, my, mr * 5); hl.addColorStop(0, 'rgba(210,222,255,.5)'); hl.addColorStop(1, 'rgba(160,180,255,0)'); g.fillStyle = hl; g.fillRect(0, 0, w, h);
    g.fillStyle = D('#f4f2ff'); g.beginPath(); g.arc(mx, my, mr, 0, 6.29); g.fill(); }
  // far shore: roofs and chimneys
  g.fillStyle = night ? D('#2a2a68') : D('#6a4a8a');
  g.beginPath(); g.moveTo(0, Y(hz)); for (let x = 0; x <= w; x += 30) { const top = hz + 1.5 + R() * 3.5; g.lineTo(x, Y(top)); g.lineTo(x + 30, Y(top)); if (R() < .3) { g.lineTo(x + 30, Y(top + 1.2)); g.lineTo(x + 36, Y(top + 1.2)); g.lineTo(x + 36, Y(top)); } } g.lineTo(w, Y(hz)); g.closePath(); g.fill();
  if (night) for (let i = 0; i < 70; i++) { g.fillStyle = D('#ffd890'); g.fillRect(R() * w, Y(hz + .5 + R() * 3), 6, 8); }
  // water
  const wg = g.createLinearGradient(0, Y(hz), 0, h); wg.addColorStop(0, night ? D('#2a3a7a') : D('#7a8aa0')); wg.addColorStop(1, night ? D('#141a48') : D('#3e6e74'));
  g.fillStyle = wg; g.fillRect(0, Y(hz), w, h - Y(hz));
  for (let i = 0; i < 160; i++) { g.strokeStyle = night ? D('#8a9ae0', .5) : D('#ffc890', .5); g.lineWidth = 2; const x = R() * w, y = Y(hz) + R() * (h - Y(hz)); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + R() * 40, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a wall with a POINTED (gothic) opening, in one piece. Local XY: x along the wall, y up. hole: [cx, y0, w, h]
function gothicWall(w, h, [cx, y0, ow, oh], mat) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h); sh.lineTo(-w / 2, h); sh.closePath();
  sh.holes.push(gothicPath(cx, y0, ow, oh));
  const geo = new THREE.ShapeGeometry(sh, 24), uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getY(i));      // uv in metres
  return new THREE.Mesh(geo, mat);
}
function gothicPath(cx, y0, ow, oh, P = new THREE.Path()) {
  const a = ow / 2, spring = y0 + oh - ow * .85;
  P.moveTo(cx - a, y0); P.lineTo(cx - a, spring); P.quadraticCurveTo(cx - a, y0 + oh - ow * .25, cx, y0 + oh); P.quadraticCurveTo(cx + a, y0 + oh - ow * .25, cx + a, spring); P.lineTo(cx + a, y0); P.closePath();
  return P;
}
function gothicFrame(cx, y0, ow, oh, t, depth, mat) {
  const outer = new THREE.Shape(); gothicPath(cx, y0 - t, ow + 2 * t, oh + 2 * t, outer);
  outer.holes.push(gothicPath(cx, y0, ow, oh));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 16 }), mat);
}

// ---------------------------------------------------------------- THAMES at sunset (x ≈ 0)
function buildThames(scene) {
  const g = new THREE.Group(); scene.add(g);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, depthWrite: false }));
  sky.position.set(0, 0, 0); sky.renderOrder = -10; g.add(sky);
  // the walk (Portland stone flags) and a strip of grass with a bench behind it
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(60, 9), painted(stoneTex({ base: '#c8c0b8', bw: 128, bh: 128, rep: [15, 2.2] })));
  walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0, 4.1); g.add(walk);
  // the river wall: granite blocks down to the water, a balustrade on top
  const wallM = painted(stoneTex({ base: '#9aa0b8', bw: 128, bh: 64, rep: [20, .8] }));
  const rw = new THREE.Mesh(new THREE.BoxGeometry(60, 2.0, .5), wallM); rw.position.set(0, -.65, -.45); g.add(rw);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(60, .14, .62), flat('#d8d2c8')); cap.position.set(0, .93, -.3); g.add(cap);
  const base = new THREE.Mesh(new THREE.BoxGeometry(60, .16, .55), flat('#cfc8bc')); base.position.set(0, .08, -.3); g.add(base);
  const balM = flat('#e2dcd0');
  for (let x = -29.6; x <= 29.6; x += .4) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .7, 8), balM); b.position.set(x, .51, -.3); b.userData.noShadow = Math.abs(x) > 14; g.add(b); }
  // the outfall: a brick-ringed sewer mouth in the river wall at x = 8
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(.46, 32), new THREE.MeshBasicMaterial({ color: '#241c3a' })); mouth.position.set(8, -.95, -.69); mouth.rotation.y = Math.PI; mouth.rotation.y = 0; g.add(mouth);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.5, .08, 8, 32), flat('#b85a44')); ring.position.set(8, -.95, -.72); g.add(ring);
  for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, b = new THREE.Mesh(new THREE.BoxGeometry(.1, .2, .1), flat(k % 2 ? '#c86a50' : '#a84e3a')); b.position.set(8 + Math.cos(a) * .62, -.95 + Math.sin(a) * .62, -.72); b.rotation.z = a; g.add(b); }
  dyn.outfall = V(8, -.95, -.75);
  // the river
  const wtex = waterTex({ rep: [12, 12] }); dyn.waterTex = wtex;
  const river = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), painted(wtex, { emissive: '#ffffff', emissiveMap: wtex, emissiveIntensity: .45 })); river.rotation.x = -Math.PI / 2; river.position.set(0, -1.6, -60.7); g.add(river);
  // Westminster across the water: a long pale front, two towers, pinnacles. Lit from behind by the sun: violet silhouettes.
  const fm = painted(facadeTex()); fm.map.repeat.set(2, 1);
  const front = new THREE.Mesh(new THREE.BoxGeometry(110, 18, 6), [flat('#c9a878'), flat('#c9a878'), flat('#9a7a58'), flat('#9a7a58'), fm, flat('#c9a878')]);
  front.position.set(10, 7.4, -62); g.add(front);
  for (let x = -44; x <= 64; x += 6) { const pin = new THREE.Mesh(new THREE.ConeGeometry(.55, 3.2, 4), flat('#d6b888')); pin.position.set(x, 18, -59.2); pin.rotation.y = Math.PI / 4; g.add(pin); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(110, 2.4, 5), flat('#5a6a9a')); roof.position.set(10, 17.6, -63); g.add(roof);
  // the clock tower
  const tt = towerTex(); tt.repeat.set(1, 3);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(8, 54, 8), painted(tt)); tower.position.set(-36, 25.4, -57); g.add(tower);
  const belfry = new THREE.Mesh(new THREE.BoxGeometry(9.4, 9, 9.4), flat('#e0c08a')); belfry.position.set(-36, 57, -57); g.add(belfry);
  for (const [dx, dz, ry] of [[0, 4.75, 0], [4.75, 0, Math.PI / 2]]) { const ck = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), new THREE.MeshBasicMaterial({ map: clockTex(), color: HDR(1.15, 1.1, .95) })); ck.position.set(-36 + dx, 57, -57 + dz); ck.rotation.y = ry; g.add(ck); }
  const spire = new THREE.Mesh(new THREE.ConeGeometry(6.8, 16, 4), flat('#4a6a8a')); spire.position.set(-36, 69.5, -57); spire.rotation.y = Math.PI / 4; g.add(spire);
  const tower2 = new THREE.Mesh(new THREE.BoxGeometry(14, 40, 14), painted(towerTex())); tower2.position.set(62, 18, -66); g.add(tower2);
  // a moored barge, near, on the water at the left: something cool and dark in the foreground of the river shots
  const barge = new THREE.Mesh(new THREE.BoxGeometry(7, .8, 2.2), painted(woodTex({ base: '#5a4a6a', rep: [3, 1] }))); barge.position.set(-7, -1.35, -3.6); g.add(barge);
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.2, .7, 1.6), flat('#3f6a8a')); cargo.position.set(-7.6, -.6, -3.6); g.add(cargo);
  // gas lamps on the balustrade: iron posts, glass lanterns brighter than white
  const iron = flat('#2e3348'); dyn.lamps = [];
  for (const x of [-12, -6, 0, 6, 12, 18]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, 2.6, 10), iron); post.position.set(x, 2.25, -.3); g.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.5, .06, .06), iron); arm.position.set(x, 3.4, -.3); g.add(arm);
    const lan = new THREE.Mesh(new THREE.CylinderGeometry(.2, .14, .42, 6), new THREE.MeshBasicMaterial({ color: HDR(2.6, 1.9, 1.0) })); lan.position.set(x, 3.75, -.3); lan.userData.noShadow = true; g.add(lan);
    const capL = new THREE.Mesh(new THREE.ConeGeometry(.27, .22, 6), iron); capL.position.set(x, 4.06, -.3); capL.userData.noShadow = true; g.add(capL);
    dyn.lamps.push(V(x, 3.75, -.3));
  }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.0, .1, .5), painted(woodTex({ base: '#5f8a6a', rep: [2, 1] }))); bench.position.set(-4, .45, 6.4); g.add(bench);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, .5, .08), painted(woodTex({ base: '#5f8a6a', rep: [2, 1] }))); back.position.set(-4, .8, 6.65); g.add(back);
  // lights: the low sun (warm key, from behind Parliament), a cool sky fill, the gas lamps' pools
  const L = new THREE.Group();
  L.add(new THREE.HemisphereLight('#8a96ea', '#6a4a7a', 1.55));
  const sun = new THREE.DirectionalLight('#ffb468', 3.4); sun.position.copy(V(3, 0, 0).addScaledVector(SUN, 40)); sun.target.position.set(3, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 90 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
  L.add(sun); L.add(sun.target);
  for (const p of dyn.lamps) { const pl = new THREE.PointLight('#ffc070', 4.2, 7, 1.5); pl.position.copy(p).add(V(0, -.2, .3)); L.add(pl); }
  scene.add(L); sets.thames = { g, L };
  shadows(g); sky.receiveShadow = false; river.castShadow = false;
  // the sun: a disc brighter than white (it blooms), on layer 1 so the ink skips it; a broad glow around it
  const sp = SUN.clone().multiplyScalar(260);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: HDR(4.0, 2.7, 1.3), depthWrite: false })); disc.position.copy(sp); disc.lookAt(0, 0, 0); disc.layers.set(1); disc.renderOrder = -5; scene.add(disc);
  dyn.sunDisc = disc; dyn.sunGlow = glow(scene, sp.toArray(), '#ffa060', 90, .55);
  for (const p of dyn.lamps) glow(scene, p.toArray(), '#ffbe6a', .9, .5);
  // bubbles: the river "cooking"
  dyn.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), flat('#b8d07a'), 60); dyn.bubbles.userData.noShadow = true; g.add(dyn.bubbles);
}

// ---------------------------------------------------------------- BATHROOM (x = 100)
function buildBath(scene) {
  const g = new THREE.Group(); g.position.x = 100; scene.add(g);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), painted(tileTex({ a: '#2f5fb8', b: '#f2ead8', ink: '#1f2a54', rep: [8, 8] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const tiles = tileTex({ a: '#3a9a8a', b: '#f4efe4', ink: '#1f3a44', rep: [8, 2.4] }), paper = wallpaperTex({ base: '#e8c8a0', a: '#fff2dc', b: '#e06a6a', leaf: '#4a8a5a', rep: [3, 1.2] });
  const wall = (w, x, z, ry) => {
    const lo = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.2), painted(tiles)); lo.position.set(x, .6, z); lo.rotation.y = ry; g.add(lo);
    const hi = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.0), painted(paper)); hi.position.set(x, 2.2, z); hi.rotation.y = ry; g.add(hi);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, .08, .06), painted(woodTex({ base: '#7a4a2a' }))); rail.position.set(x, 1.22, z); rail.rotation.y = ry; rail.translateZ(.03); g.add(rail);
  };
  wall(4, 0, -2, 0); wall(4, -2, 0, Math.PI / 2); wall(4, 2, 0, -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), flat('#efe6d8')); ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.2; g.add(ceil);
  // the water closet: porcelain bowl on a pedestal, mahogany seat, a high cistern with a chain
  const china = flat('#f6f4fa');
  const prof = [[0, 0], [.16, 0], [.13, .1], [.12, .3], [.2, .38], [.24, .45], [.23, .48], [.0, .48]].map(([x, y]) => new THREE.Vector2(x, y));
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 32), china); bowl.position.set(0, 0, -1.55); g.add(bowl);
  const pattern = new THREE.Mesh(new THREE.TorusGeometry(.2, .012, 6, 32), flat('#3f6ac8')); pattern.rotation.x = Math.PI / 2; pattern.position.set(0, .4, -1.55); g.add(pattern);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(.2, .035, 8, 32), painted(woodTex({ base: '#8a4a2a' }))); seat.rotation.x = Math.PI / 2; seat.position.set(0, .5, -1.55); g.add(seat);
  const water = new THREE.Mesh(new THREE.CircleGeometry(.16, 24), flat('#8ac8e8')); water.rotation.x = -Math.PI / 2; water.position.set(0, .43, -1.55); g.add(water);
  const cist = new THREE.Mesh(new THREE.BoxGeometry(.6, .32, .26), painted(woodTex({ base: '#8a4a2a', rep: [1, 1] }))); cist.position.set(0, 2.35, -1.84); g.add(cist);
  const cistBand = new THREE.Mesh(new THREE.BoxGeometry(.64, .05, .28), flat('#d9a441')); cistBand.position.set(0, 2.2, -1.84); g.add(cistBand);
  for (const s of [-1, 1]) { const br = new THREE.Mesh(new THREE.BoxGeometry(.05, .3, .22), flat('#d9a441')); br.position.set(s * .22, 2.08, -1.86); g.add(br); }
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.85, 10), flat('#c8a050')); pipe.position.set(-.18, 1.35, -1.88); g.add(pipe);
  const elbow = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .35, 10), flat('#c8a050')); elbow.rotation.x = Math.PI / 2; elbow.position.set(-.18, .45, -1.72); g.add(elbow);
  dyn.chainTop = V(100.26, 2.22, -1.74);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1, 5), flat('#c8b070')); chain.userData.noShadow = true; g.add(chain); dyn.chain = chain;
  const pull = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .1, 10), china); g.add(pull); dyn.pull = pull;
  // a gas sconce (the warm key) and a frosted window (cool) on the side walls
  const sconce = new THREE.Mesh(new THREE.CylinderGeometry(.09, .06, .18, 8), new THREE.MeshBasicMaterial({ color: HDR(2.4, 1.7, .9) })); sconce.position.set(101.85 - 100, 1.95, -.6); g.add(sconce);
  const sarm = new THREE.Mesh(new THREE.BoxGeometry(.14, .03, .03), flat('#d9a441')); sarm.position.set(1.93, 1.86, -.6); g.add(sarm);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.0), new THREE.MeshBasicMaterial({ color: HDR(.62, .8, 1.12) })); win.position.set(-1.98, 2.1, -.2); win.rotation.y = Math.PI / 2; g.add(win);
  for (const [w2, h2, y, z] of [[.06, 1.1, 2.1, -.2], [.06, .06, 2.1, -.2]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(.08, h2, w2 === .06 && h2 === .06 ? 1.0 : .06), flat('#f2ead8')); f.position.set(-1.95, y, z); g.add(f); }
  const frame = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.12, 1.02), flat('#f2ead8')); frame.position.set(-1.99, 2.1, -.2); g.add(frame); win.position.x = -1.94;
  const fern = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 10), flat('#4a9a5a')); fern.position.set(-1.6, 1.42, -1.6); g.add(fern);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.14, .1, .2, 12), flat('#c86a3a')); pot.position.set(-1.6, 1.28, -1.6); g.add(pot);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(.5, .04, .3), painted(woodTex({ base: '#7a4a2a' }))); shelf.position.set(-1.6, 1.17, -1.6); g.add(shelf);
  const L = new THREE.Group();
  L.add(new THREE.HemisphereLight('#c8d4ff', '#8a7aa8', 1.7));
  const sl = new THREE.PointLight('#ffc27a', 7, 6, 1.4); sl.position.set(101.7, 1.95, -.6); sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024); sl.shadow.bias = -.002; sl.shadow.normalBias = .03; sl.shadow.radius = 4; L.add(sl);
  const wl = new THREE.PointLight('#a8c0ff', 3, 4, 1.4); wl.position.set(98.4, 2.1, -.2); L.add(wl);
  scene.add(L); sets.bath = { g, L };
  shadows(g);
  glow(scene, [101.85, 1.95, -.6], '#ffbe6a', .5, .35);
  dyn.bathBeam = beam(scene, [98.1, 2.2, -.2], [99.8, .3, -.9], { r0: .4, r1: .7, color: '#b8ccff', strength: .14 });
}

// ---------------------------------------------------------------- COMMONS CHAMBER (x = 200)
const CH_WIN = [0, 1.3, 2.0, 4.2];         // the gothic window in the back wall: centre x, sill y, width, height
function buildChamber(scene) {
  const g = new THREE.Group(); g.position.x = 200; scene.add(g);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), painted(carpetTex({ base: '#3f7a5e', band: '#e0b850', rep: [2, 2], rows: 3 }))); fl.rotation.x = -Math.PI / 2; fl.position.z = -.5; g.add(fl);
  const oak = painted(woodTex({ base: '#9a6a44', plank: 96, rep: [3, 1], vertical: true }));
  const plaster = traceryTex({ rep: [4.5, 1] });
  // back wall with the window: oak below, painted tracery above, in one piece each with the opening cut out
  const lower = gothicWall(9, 1.3, [0, 9, .1, .1], oak); lower.position.set(0, 0, -5); g.add(lower);
  const upper = gothicWall(9, 4.4, [CH_WIN[0], CH_WIN[1] - 1.3, CH_WIN[2], CH_WIN[3]], painted(traceryTex({ rep: [1 / 2, 1 / 4.4] }))); upper.position.set(0, 1.3, -5); g.add(upper);
  upper.castShadow = true;
  const fr = gothicFrame(CH_WIN[0], CH_WIN[1] - 1.3, CH_WIN[2], CH_WIN[3], .16, .3, flat('#c8a878')); fr.position.set(0, 1.3, -5.1); g.add(fr);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(2.6, .1, .45), flat('#d8c09a')); sill.position.set(0, CH_WIN[1] - .02, -4.85); g.add(sill);
  // the lattice in the window (thin bars) and the far river, painted, behind it
  const barM = flat('#3a3050');
  for (const x of [-.5, 0, .5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.04, CH_WIN[3] - .3, .04), barM); b.position.set(x, CH_WIN[1] + (CH_WIN[3] - .3) / 2, -5.02); b.userData.noShadow = true; g.add(b); }
  for (let y = CH_WIN[1] + .7; y < CH_WIN[1] + CH_WIN[3] - .6; y += .7) { const b = new THREE.Mesh(new THREE.BoxGeometry(CH_WIN[2], .04, .04), barM); b.position.set(0, y, -5.02); b.userData.noShadow = true; g.add(b); }
  const view = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.8), vistaMat(windowPano({}), { yaw: Math.PI, az: 80 * DEG, el: [-25 * DEG, 40 * DEG], gain: 1.25 }));
  view.position.set(0, CH_WIN[1] + 2.2, -5.4); g.add(view);
  // side walls: oak panelling below, tracery above
  for (const s of [-1, 1]) {
    const lo = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.6), oak); lo.position.set(s * 4.5, .8, -.5); lo.rotation.y = -s * Math.PI / 2; g.add(lo);
    const hi = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.2), painted(plaster)); hi.position.set(s * 4.5, 3.7, -.5); hi.rotation.y = -s * Math.PI / 2; g.add(hi);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, 9), flat('#d9a441')); rail.position.set(s * 4.46, 1.62, -.5); g.add(rail);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), painted(woodTex({ base: '#6a4a3a', plank: 128, rep: [1, 3] }))); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 5.8, -.5); g.add(ceil);
  // green leather benches in tiers, both sides, facing the middle
  const green = flat('#3f8a64'), greenDark = flat('#2f6a50'), benchWood = painted(woodTex({ base: '#7a4e30' }));
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) {
    const x = s * (2.3 + r * .75), y = r * .32;
    const step = new THREE.Mesh(new THREE.BoxGeometry(.75, y + .02, 7.4), benchWood); step.position.set(x, (y + .02) / 2, -.9); if (r) g.add(step);
    const seatB = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, 7.2), green); seatB.position.set(x, y + .42, -.9); g.add(seatB);
    const front = new THREE.Mesh(new THREE.BoxGeometry(.46, .36, 7.2), benchWood); front.position.set(x - s * .02, y + .18, -.9); g.add(front);
    const backB = new THREE.Mesh(new THREE.BoxGeometry(.12, .55, 7.2), greenDark); backB.position.set(x + s * .3, y + .7, -.9); g.add(backB);
  }
  // the table of the House with the despatch box, and the papers of the sewer bill
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, .08, 1.0), painted(woodTex({ base: '#6a3a24' }))); table.position.set(0, .86, -1.25); g.add(table);
  for (const [dx, dz] of [[-.65, -.4], [.65, -.4], [-.65, .4], [.65, .4]]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(.08, .82, .08), painted(woodTex({ base: '#5a3020' }))); lg.position.set(dx, .41, -1.25 + dz); g.add(lg); }
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.52, .3, 1.02), flat('#2f6a8a')); cloth.position.set(0, .72, -1.25); cloth.userData.noShadow = true; g.add(cloth);
  const box = new THREE.Mesh(new THREE.BoxGeometry(.36, .14, .24), painted(woodTex({ base: '#8a5a34' }))); box.position.set(.48, .97, -1.0); g.add(box);
  const boxBand = new THREE.Mesh(new THREE.BoxGeometry(.38, .03, .26), flat('#e0b44a')); boxBand.position.set(.48, 1.0, -1.0); g.add(boxBand);
  const [pc, pg] = cvs(512, 680); pg.fillStyle = D('#f8f0dc'); pg.fillRect(0, 0, 512, 680);
  pg.fillStyle = D('#2a2040'); pg.font = '900 54px Montserrat, "Arial Black", sans-serif'; pg.textAlign = 'center'; pg.fillText('SEWER BILL', 256, 96);
  pg.font = '700 26px Montserrat, sans-serif'; pg.fillText('PURIFICATION OF THE THAMES', 256, 140);
  pg.strokeStyle = D('#8a8098'); pg.lineWidth = 6; for (let y = 200; y < 620; y += 42) { pg.beginPath(); pg.moveTo(60, y); pg.lineTo(60 + 300 + (y * 37 % 90), y); pg.stroke(); }
  pg.strokeStyle = D('#b8323a'); pg.lineWidth = 8; pg.strokeRect(20, 20, 472, 640);
  const doc = new THREE.Mesh(new THREE.PlaneGeometry(.5, .66), new THREE.MeshBasicMaterial({ map: tx(pc) })); doc.rotation.x = -Math.PI / 2; doc.rotation.z = .08; doc.position.set(-.1, .905, -1.15); g.add(doc);
  dyn.docPos = V(199.9, .91, -1.15);
  dyn.stamp = card(scene, .42, .23, (c, w, h) => {
    c.save(); c.translate(w / 2, h / 2); c.rotate(-.12);
    c.strokeStyle = '#d0283a'; c.lineWidth = 22; c.beginPath(); c.roundRect(-w * .44, -h * .38, w * .88, h * .76, 26); c.stroke();
    c.fillStyle = '#d0283a'; c.font = `900 ${h * .3}px Montserrat, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('APPROVED', 0, h * .03); c.restore();
  });
  dyn.stamp.rotation.x = -Math.PI / 2; dyn.stamp.position.set(199.9, .915, -1.15);
  dyn.burst = card(scene, .9, .9, (c, w) => {
    c.strokeStyle = '#fff3c4'; c.lineCap = 'round'; c.lineWidth = 16;
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283 + .2, r0 = w * (.3 + (k % 2) * .03), r1 = w * (.44 + (k % 2) * .05); c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * r0, w / 2 + Math.sin(a) * r0); c.lineTo(w / 2 + Math.cos(a) * r1, w / 2 + Math.sin(a) * r1); c.stroke(); }
  });
  dyn.burst.rotation.x = -Math.PI / 2; dyn.burst.position.set(199.9, .92, -1.15);
  // curtains either side of the window: soaked in chloride of lime (pale, greenish white), they hang in folds and drip
  dyn.curtains = [];
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(1.0, 4.6, 24, 1); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 19) * .06);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, flat('#e4ecd2', { side: THREE.DoubleSide })); m.position.set(s * 1.65, 3.0, -4.78); g.add(m); dyn.curtains.push(m);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(.22, .035, 6, 16), flat('#d9a441')); tie.position.set(s * 1.65, 2.4, -4.7); g.add(tie);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 4.2, 8), flat('#d9a441')); rod.rotation.z = Math.PI / 2; rod.position.set(0, 5.35, -4.72); g.add(rod);
  const pail = new THREE.Mesh(new THREE.CylinderGeometry(.2, .16, .32, 16), flat('#8a9ab8')); pail.position.set(-1.62, .16, -4.25); g.add(pail);
  const lime = new THREE.Mesh(new THREE.CircleGeometry(.18, 16), flat('#e8f0dc')); lime.rotation.x = -Math.PI / 2; lime.position.set(-1.62, .3, -4.25); g.add(lime);
  dyn.pail = V(198.38, .3, -4.25);
  // the two place-name boards ("move Parliament to another city")
  const board = (txt, s) => card(scene, .62, .2, (c, w, h) => {
    c.lineJoin = 'round'; c.fillStyle = '#f4ead2'; c.strokeStyle = PLUM; c.lineWidth = 10;
    c.beginPath(); if (s > 0) { c.moveTo(8, 8); c.lineTo(w - 50, 8); c.lineTo(w - 8, h / 2); c.lineTo(w - 50, h - 8); c.lineTo(8, h - 8); } else { c.moveTo(w - 8, 8); c.lineTo(50, 8); c.lineTo(8, h / 2); c.lineTo(50, h - 8); c.lineTo(w - 8, h - 8); } c.closePath(); c.fill(); c.stroke();
    c.fillStyle = PLUM; c.font = `900 ${h * .44}px Montserrat, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2 + s * 10, h * .53);
  }, 620);
  dyn.signs = [board('OXFORD?', -1), board('ST ALBANS?', 1)];
  // a brass gasolier above the table
  const chand = new THREE.Mesh(new THREE.TorusGeometry(.7, .03, 6, 32), flat('#d9a441')); chand.rotation.x = Math.PI / 2; chand.position.set(0, 4.1, -1.0); chand.userData.noShadow = true; g.add(chand);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; const fl2 = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: HDR(2.4, 1.8, 1.0) })); fl2.position.set(Math.cos(a) * .7, 4.18, -1.0 + Math.sin(a) * .7); fl2.userData.noShadow = true; g.add(fl2); }
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.7, 5), flat('#3a3050')); cord.position.set(0, 4.95, -1.0); cord.userData.noShadow = true; g.add(cord);
  // lights: the low sun through the window (key, lattice pattern), a cool fill, the gasolier
  const L = new THREE.Group();
  L.add(new THREE.HemisphereLight('#a8b4f0', '#5a6a7a', 1.75));
  const lattice = gobo((c, s) => {
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(s * .3, s * .92); c.lineTo(s * .3, s * .38); c.quadraticCurveTo(s * .3, s * .15, s * .5, s * .06); c.quadraticCurveTo(s * .7, s * .15, s * .7, s * .38); c.lineTo(s * .7, s * .92); c.closePath(); c.fill();
    c.fillStyle = '#000'; for (const x of [.4, .5, .6]) c.fillRect(s * x - s * .008, 0, s * .016, s); for (let y = .25; y < .9; y += .13) c.fillRect(0, s * y, s, s * .016);
  });
  const sun = keySpot('#ffb05a', 6.5, [200.3, 5.2, -11.5], [200.0, 0, -.2], .42, { map: lattice, near: 2, far: 24, penumbra: .15 }); L.add(sun); L.add(sun.target);
  dyn.chSun = V(200.0 - 200.3, 0 - 5.2, -.2 + 11.5).normalize();
  for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283; const pl = new THREE.PointLight('#ffcf8a', 2.2, 7, 1.5); pl.position.set(200 + Math.cos(a) * .7, 4.0, -1 + Math.sin(a) * .7); L.add(pl); }
  scene.add(L); sets.chamber = { g, L };
  shadows(g); view.castShadow = false;
  dyn.chBeam = beam(scene, [200.0, 3.6, -5.1], [200.0, .4, -1.0], { r0: .9, r1: 1.5, color: '#ffc884', strength: .12 });
  glow(scene, [200, 4.18, -1.0], '#ffcf8a', 1.8, .35);
}

// ---------------------------------------------------------------- BEDROOM at night (x = 300)
function buildBedroom(scene) {
  const g = new THREE.Group(); g.position.x = 300; scene.add(g);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), painted(woodTex({ base: '#8a5a3a', rep: [2, 2] }))); fl.rotation.x = -Math.PI / 2; g.add(fl);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), painted(carpetTex({ base: '#3a5aa8', band: '#e0b050', rows: 1 }))); rug.rotation.x = -Math.PI / 2; rug.position.set(.3, .006, .3); g.add(rug);
  const wp = wallpaperTex({ rep: [2.4, 1.4] });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.9), painted(wp)); back.position.set(0, 1.45, -2.2); g.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.9), painted(wallpaperTex({ rep: [2.4, 1.4] }))); left.position.set(-2.2, 1.45, 0); left.rotation.y = Math.PI / 2; g.add(left);
  const dado = new THREE.Mesh(new THREE.BoxGeometry(5, .1, .05), painted(woodTex({ base: '#e8dcc8' }))); dado.position.set(0, .9, -2.17); g.add(dado);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), flat('#d8d0e4')); ceil.rotation.x = Math.PI / 2; ceil.position.y = 2.9; g.add(ceil);
  // the stain on the ceiling where it leaks
  const [sc, sg] = cvs(256, 256); const R = rng(9); for (let i = 0; i < 40; i++) { sg.fillStyle = `rgba(120,110,80,${.08 + R() * .08})`; sg.beginPath(); sg.ellipse(128 + (R() - .5) * 90, 128 + (R() - .5) * 90, 20 + R() * 40, 14 + R() * 30, R(), 0, 6.29); sg.fill(); }
  for (const [x, z] of [[.95, -.3], [.12, -1.25]]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), new THREE.MeshBasicMaterial({ map: tx(sc), transparent: true, depthWrite: false })); st.rotation.x = Math.PI / 2; st.position.set(x, 2.895, z); g.add(st); }
  // the bed: a wooden frame, a white mattress, a quilt pulled up, a pillow
  const wood = painted(woodTex({ base: '#7a4a2e' }));
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, .08), wood); head.position.set(0, .6, -2.1); g.add(head);
  const knobs = [-.72, .72].map(x => { const k = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), flat('#d9a441')); k.position.set(x, 1.25, -2.1); g.add(k); return k; });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, .3, 2.2), wood); frame.position.set(0, .3, -1.0); g.add(frame);
  const mat = new THREE.Mesh(new THREE.BoxGeometry(1.4, .16, 2.1), flat('#f2eef8')); mat.position.set(0, .53, -1.0); g.add(mat);
  const quilt = new THREE.Mesh(new THREE.BoxGeometry(1.48, .18, 1.35), painted(carpetTex({ base: '#c8506a', band: '#f0d070', rows: 2, rep: [1, 1] }))); quilt.position.set(0, .66, -.55); g.add(quilt);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(.9, .16, .4), flat('#ffffff')); pillow.position.set(0, .68, -1.82); g.add(pillow);
  // night stand with the candle (the key light)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(.5, .66, .45), wood); stand.position.set(-1.12, .33, -1.75); g.add(stand);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, .02, 16), flat('#d9a441')); dish.position.set(-1.12, .67, -1.75); g.add(dish);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .16, 10), flat('#f6f0e2')); candle.position.set(-1.12, .76, -1.75); g.add(candle);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), new THREE.MeshBasicMaterial({ color: HDR(3.2, 2.1, .7) })); flame.scale.set(1, 1.8, 1); flame.position.set(-1.12, .87, -1.75); flame.userData.noShadow = true; g.add(flame); dyn.candleFlame = flame;
  // the bucket set under the first leak
  const pail = new THREE.Mesh(new THREE.CylinderGeometry(.17, .14, .28, 16), flat('#8a9ab8')); pail.position.set(.95, .14, -.3); g.add(pail);
  const pw = new THREE.Mesh(new THREE.CircleGeometry(.15, 16), flat('#6aa8d8')); pw.rotation.x = -Math.PI / 2; pw.position.set(.95, .24, -.3); g.add(pw); dyn.pailWater = pw;
  // the window on the left wall: moon and roofs outside
  const wv = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.2), vistaMat(windowPano({ night: true, seed: 3 }), { yaw: -Math.PI / 2, az: 80 * DEG, el: [-20 * DEG, 40 * DEG], gain: 1.2 }));
  wv.position.set(-2.18, 1.6, .5); wv.rotation.y = Math.PI / 2; g.add(wv);
  const wf = flat('#e8dcc8');
  for (const [sy, sz, y, z] of [[1.32, .08, 1.6, .06], [1.32, .08, 1.6, .94], [.08, .96, 2.22, .5], [.08, .96, .98, .5], [.04, .9, 1.6, .5]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.1, sy, sz), wf); b.position.set(-2.14, y, z); g.add(b); }
  const sill = new THREE.Mesh(new THREE.BoxGeometry(.25, .05, 1.1), wf); sill.position.set(-2.08, .93, .5); g.add(sill);
  const L = new THREE.Group();
  L.add(new THREE.HemisphereLight('#7a88e0', '#4a3a6a', 1.6));
  const cl = new THREE.PointLight('#ffb862', 6.5, 6, 1.4); cl.position.set(298.88, .92, -1.7); cl.castShadow = true; cl.shadow.mapSize.set(1024, 1024); cl.shadow.bias = -.002; cl.shadow.normalBias = .03; cl.shadow.radius = 4; L.add(cl); dyn.candleLight = cl;
  const moon = keySpot('#8aa6ff', 2.2, [296.0, 2.6, .6], [300.4, 0, -.4], .3, { near: 1, far: 12, penumbra: .3 }); L.add(moon); L.add(moon.target);
  scene.add(L); sets.bed = { g, L };
  shadows(g);
  glow(scene, [298.88, .88, -1.75], '#ffb862', .28, .3);
  dyn.bedBeam = beam(scene, [297.85, 1.6, .5], [300.2, .1, -.2], { r0: .45, r1: .8, color: '#a8bcff', strength: .13 });
  dyn.drops = [0, 1, 2].map(() => { const d = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), flat('#8fd0ff')); d.scale.set(1, 1.5, 1); d.visible = false; d.userData.noShadow = true; scene.add(d); return d; });
  dyn.splash = card(scene, .5, .3, (c, w, h) => { c.strokeStyle = '#9fd4ff'; c.lineWidth = 14; c.lineCap = 'round'; for (let k = 0; k < 7; k++) { const a = Math.PI + (k + .5) / 7 * Math.PI; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * .14, h * .9 + Math.sin(a) * h * .25); c.lineTo(w / 2 + Math.cos(a) * w * .4, h * .9 + Math.sin(a) * h * .8); c.stroke(); } });
}

// ---------------------------------------------------------------- SEWER TUNNEL (x = 400)
function germTex(seed) {        // a cartoon germ: a lumpy green blob with eyes and stubby legs, plum outline
  return (c, w, h) => {
    const R = rng(seed); c.lineJoin = 'round';
    const pts = []; for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, r = w * (.3 + R() * .06); pts.push([w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * .8]); }
    const path = () => { c.beginPath(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; i ? c.quadraticCurveTo(p[0], p[1], m[0], m[1]) : c.moveTo(m[0], m[1]); }); c.closePath(); };
    c.strokeStyle = PLUM; c.lineWidth = w * .04; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + .2; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * w * .3, h / 2 + Math.sin(a) * w * .24); c.lineTo(w / 2 + Math.cos(a) * w * .44, h / 2 + Math.sin(a) * w * .36); c.stroke(); }
    c.fillStyle = ['#8ad05a', '#6ac8a0', '#b0d850'][seed % 3]; path(); c.fill(); c.lineWidth = w * .035; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(w * .42, h * .36, w * .1, h * .05, -.4, 0, 6.29); c.fill();
    for (const s of [-1, 1]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2 + s * w * .09, h * .47, w * .07, 0, 6.29); c.fill(); c.stroke(); c.fillStyle = PLUM; c.beginPath(); c.arc(w / 2 + s * w * .09 + w * .015, h * .48, w * .03, 0, 6.29); c.fill(); }
    c.lineWidth = w * .03; c.beginPath(); c.moveTo(w * .42, h * .62); c.quadraticCurveTo(w * .5, h * .58, w * .58, h * .64); c.stroke();
  };
}
function buildTunnel(scene) {
  const g = new THREE.Group(); g.position.x = 400; scene.add(g);
  const brick = stoneTex({ base: '#a0645a', bw: 64, bh: 24, seed: 12, rep: [6, 26] });
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 50, 40, 1, true), painted(brick, { side: THREE.BackSide }));
  vault.rotation.x = Math.PI / 2; vault.position.set(0, .5, -18); g.add(vault);
  const walkM = painted(stoneTex({ base: '#9a8aa0', bw: 128, bh: 64, rep: [1, 20] }));
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, .5, 50), walkM); w.position.set(s * 1.35, -.25, -18); g.add(w);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(.12, .08, 50), flat('#d8ccc0')); edge.position.set(s * .82, .02, -18); g.add(edge);
  }
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 50), flat('#3a3a60')); bed.rotation.x = -Math.PI / 2; bed.position.set(0, -.5, -18); g.add(bed);
  const wt = waterTex({ base: '#4a8aa0', scum: '#6aa070', seed: 8, rep: [1, 24] }); dyn.tunnelWater = wt;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 50), new THREE.MeshLambertMaterial({ map: wt, transparent: true, opacity: .92 })); water.rotation.x = -Math.PI / 2; water.position.set(0, -.32, -18); g.add(water);
  // a band of blue glazed bricks along both walls (pattern on the big wall) and iron rings every few metres
  const band = tileTex({ a: '#2f6ab8', b: '#e8e2d8', ink: '#1f2a54', rep: [40, 1] });
  for (const s of [-1, 1]) { const bd = new THREE.Mesh(new THREE.PlaneGeometry(50, .26), painted(band)); bd.position.set(s * 2.08, 1.15, -18); bd.rotation.y = -s * Math.PI / 2; g.add(bd); }
  for (let z = 4; z > -42; z -= 4.5) { const rr = new THREE.Mesh(new THREE.TorusGeometry(2.24, .07, 6, 40, Math.PI), flat('#5a5878')); rr.position.set(0, .5, z); rr.userData.noShadow = true; g.add(rr); }
  // wall lamps
  dyn.tLamps = [];
  for (const z of [3, -6, -15, -24, -33]) {
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(.11, .08, .24, 8), new THREE.MeshBasicMaterial({ color: HDR(2.6, 1.8, .9) })); lp.position.set(-1.95, 1.7, z); lp.userData.noShadow = true; g.add(lp);
    const br = new THREE.Mesh(new THREE.BoxGeometry(.25, .04, .04), flat('#2e3348')); br.position.set(-2.05, 1.58, z); g.add(br);
    dyn.tLamps.push(V(398.05, 1.7, z));
  }
  const L = new THREE.Group();
  L.add(new THREE.HemisphereLight('#5a6ad8', '#3a2a5a', 1.35));
  for (const p of dyn.tLamps) { const pl = new THREE.PointLight('#ffb466', 4.5, 7, 1.5); pl.position.copy(p).add(V(.3, 0, 0)); L.add(pl); }
  const lan = new THREE.PointLight('#ffc070', 6, 7, 1.4); lan.castShadow = true; lan.shadow.mapSize.set(1024, 1024); lan.shadow.bias = -.002; lan.shadow.normalBias = .03; lan.shadow.radius = 4; L.add(lan); dyn.lanLight = lan;
  scene.add(L); sets.tunnel = { g, L };
  shadows(g);
  for (const p of dyn.tLamps) glow(scene, p.toArray(), '#ffb466', .7, .45);
  dyn.lanGlow = glow(scene, [401, 1.5, -1], '#ffc070', .55, .5);
  // the miasma as they imagined it: a green cloud with an angry face; and the real culprit: germs in the water
  dyn.miasma = card(scene, 1.0, .8, (c, w, h) => {
    c.lineJoin = 'round'; c.fillStyle = STINK; c.strokeStyle = PLUM; c.lineWidth = w * .022;
    c.beginPath(); for (const [x, y, r] of [[.3, .55, .2], [.5, .4, .26], [.72, .55, .2], [.5, .66, .2], [.2, .7, .12], [.82, .7, .12]]) { c.moveTo(w * x + w * r, h * y); c.arc(w * x, h * y, w * r, 0, 6.29); } c.fill();
    c.beginPath(); for (const [x, y, r] of [[.3, .55, .2], [.5, .4, .26], [.72, .55, .2], [.5, .66, .2], [.2, .7, .12], [.82, .7, .12]]) { c.moveTo(w * x + w * r, h * y); c.arc(w * x, h * y, w * r, 0, 6.29); } c.stroke();
    c.fillStyle = STINK; for (const [x, y, r] of [[.3, .55, .185], [.5, .4, .245], [.72, .55, .185], [.5, .66, .185], [.2, .7, .105], [.82, .7, .105]]) { c.beginPath(); c.arc(w * x, h * y, w * r, 0, 6.29); c.fill(); }
    c.fillStyle = PLUM; c.lineWidth = w * .03;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w * (.5 + s * .05), h * .44); c.lineTo(w * (.5 + s * .16), h * .4); c.stroke(); c.beginPath(); c.ellipse(w * (.5 + s * .1), h * .5, w * .03, h * .045, 0, 0, 6.29); c.fill(); }
    c.beginPath(); c.moveTo(w * .42, h * .64); c.quadraticCurveTo(w * .5, h * .58, w * .58, h * .64); c.stroke();
  }, 640);
  dyn.germs = [0, 1, 2, 3, 4, 5].map(i => card(scene, .28, .28, germTex(i + 1), 256));
}

// ---------------------------------------------------------------- CAST
export const LOOK = {
  engineer: { hat: 'bowler', hatColor: '#4a3428', mustache: true, hair: '#3a2620', cloth: '#8a5a3a', buttons: '#e0b04a', pocket: true, height: 1.72 },
  woman: { hat: 'bonnet', hatColor: '#f0a8bc', ribbon: '#4a7ad0', body: 'robe', cloth: '#4a7ad0', apron: true, collar: false, height: 1.6, headW: 262, headH: 246 },
  mp1: { hat: 'top', hatColor: '#2c2838', sideburns: '#d4d0dc', cloth: '#3a3858', trim: '#b8323a', height: 1.74 },
  mp2: { hat: 'top', hatColor: '#3a2c2c', hatTall: .68, hatBand: '#2f5a8a', mustache: '#6a4a32', hair: '#6a4a32', cloth: '#2f5a8a', buttons: '#e8c060', height: 1.66, headW: 268 },
  gent: { mustache: true, hair: '#c8642e', body: 'robe', cloth: '#8a3a6a', sash: '#e0b04a', trim: '#e0b04a', height: 1.7 },
  footman: { hat: 'kulah', hatColor: '#2a5a4a', cloth: '#3a8a6a', buttons: '#e8c060', hair: '#4a3020', height: 1.62, headW: 266, headH: 250 },
  sleeper: { hat: 'nightcap', stripe: '#e0607a', body: 'sit', cloth: '#d8d4ee', collar: false, buttons: '#9a90c0', height: 1.22 },
};

// ---------------------------------------------------------------- CAMERA (seconds come from words)
function cameraPath() {
  const t = W;
  const keys = [
    // hook: London at sunset -> the engineer and his plan -> the river breathing out the smell -> a nose under a handkerchief
    { t: 0, pos: [1.0, 1.7, .6], look: [-26, 20, -56], fov: 56, creep: .28 },
    { t: t('from', 1) + .12, dur: .4, pos: [4.6, 1.5, 6.2], look: [3.4, 1.4, 2.2], fov: 40, creep: .28 },
    { t: t('it', 1) + .1, dur: .3, move: 'whip', pos: [1.5, .2, -1.4], look: [-1.0, -.7, -10], fov: 52, creep: .3, drift: .08 },
    { t: t('from', 2) + .1, dur: .3, move: 'whip', pos: [-.6, 1.5, 5.2], look: [-1.6, 1.42, 2.2], fov: 38, creep: .28 },
    // You see: along the walk into the sun, then down onto the cooking river
    { t: t('you') + .2, dur: .32, move: 'whip', pos: [9.5, 1.75, 4.2], look: [-8, 2.6, -10.5], fov: 52, creep: .27 },
    { t: t('thames') + .1, dur: 1.1, pos: [4.0, .3, -1.6], look: [3.0, -1.1, -8.5], fov: 50, creep: .27 },
    // the flush toilet, then its water arriving in the river
    { t: t('worse') + .12, dur: .32, move: 'whip', pos: [100.35, 1.45, 1.85], look: [100.15, 1.3, -1.3], fov: 48, creep: .27, drift: .06 },
    { t: t('straight') + .05, dur: .32, move: 'whip', pos: [11.6, -.55, -5.8], look: [8.0, -1.15, -.6], fov: 52, creep: .26 },
    // Parliament laughs
    { t: t('for', 1) + .1, dur: .32, move: 'whip', pos: [200.0, 1.5, 3.4], look: [200.0, 1.45, -.6], fov: 46, creep: .26, drift: .08 },
    { t: t('except') + .9, dur: 1.2, pos: [201.0, 2.1, -.6], look: [200.0, 3.0, -5.2], fov: 50, creep: .27 },
    { t: t('they', 1) + .15, dur: .3, move: 'whip', pos: [199.75, 1.6, -.5], look: [198.8, 1.55, -4.5], fov: 46, creep: .26 },
    { t: t('members') + .12, dur: .32, move: 'whip', pos: [202.2, 1.6, 2.9], look: [200.1, 1.35, -2.4], fov: 50, creep: .25 },
    { t: t('even') + .15, dur: .3, move: 'whip', pos: [200.5, 1.9, 5.9], look: [200.5, 1.95, .2], fov: 50, creep: .27 },
    { t: t('money') + .15, dur: .3, move: 'whip', pos: [199.95, 1.85, .8], look: [199.94, .92, -1.6], fov: 50, creep: .3 },
    // the leak at home (the one hard cut)
    { t: t('like') - .18, move: 'cut', pos: [300.45, 1.45, 2.3], look: [300.2, 1.05, -1.1], fov: 50, creep: .27 },
    { t: t('until') + .5, dur: .8, pos: [300.2, 1.5, .9], look: [300.12, 1.3, -1.4], fov: 42, creep: .3 },
    // the tunnels
    { t: t('once') + .12, dur: .32, move: 'whip', pos: [400.2, 1.3, 3.4], look: [400.5, 1.0, -4.5], fov: 54, creep: .26 },
    { t: t('but', 2) + .5, dur: .8, pos: [400.85, 1.55, 1.7], look: [400.9, 1.6, -1.3], fov: 42, creep: .27 },
    { t: t('germ') + .6, dur: .9, pos: [400.1, .55, .55], look: [400.0, -.32, -2.6], fov: 44, creep: .28 },
    // back to the river: the two of them, Parliament behind
    { t: t('so') + .12, dur: .32, move: 'whip', pos: [2.4, 1.3, 7.2], look: [2.05, 2.6, -12], fov: 48, creep: .28 },
  ];
  const cp = new CamPath(keys, { fps: FPS });
  cp.kick(t('approved') + .03, .8); cp.kick(t('bed') + .02, .7);
  return cp;
}

// ---------------------------------------------------------------- SETUP
export async function setup(ctx) {
  C = ctx; W = wordTimes(ctx.words);
  DUR = Math.ceil((ctx.words[ctx.words.length - 1].end + .55) * FPS) / FPS;
  const { scene } = ctx;
  scene.background = new THREE.Color('#1a1f3a');
  buildThames(scene); buildBath(scene); buildChamber(scene); buildBedroom(scene); buildTunnel(scene);
  for (const [k, l] of Object.entries(LOOK)) cast[k] = new Toon(l, scene);
  cast.mp1b = new Toon(LOOK.mp1, scene);               // a second mp1 for the final shot is not needed; kept for the flee shot's crowd
  dyn.armGent = new Arm3D(scene, cast.gent); dyn.armFoot = new Arm3D(scene, cast.footman);
  const T = W;
  // the smell over the Thames: wisps rising off the water, leaning toward Parliament; some roll over the wall onto the walk
  smokes.stink = new Smoke(scene, { color: STINK, maxPoints: 6000, H: ctx.H, near: 3.5 });
  const R = rng(17);
  for (let i = 0; i < 38; i++) {
    const x0 = -9 + R() * 22, z0 = -1.5 - R() * 12, sw = R() * 6.28;
    smokes.stink.wisps.push({ n: 60, size: .45, alpha: .15, speed: .07 + R() * .05, seed: i, on: t => true,
      path: (u, t) => [x0 + Math.sin(u * 4 + sw + t * .8) * .6 * u - u * 1.5, -1.5 + u * 5.5, z0 + Math.cos(u * 3 + sw + t * .6) * .5 * u - u * 2.5] });
  }
  for (let i = 0; i < 10; i++) {                      // over the wall, past the woman's face
    const x0 = -3.6 + R() * 3.6, sw = R() * 6.28;
    smokes.stink.wisps.push({ n: 50, size: .28, alpha: .2, speed: .09 + R() * .04, seed: 40 + i, on: t => t > T('it', 1) - .6 && t < T('you'),
      path: (u, t) => [x0 + Math.sin(u * 5 + sw + t) * .25 + u * 1.2, -.8 + u * 2.6 + Math.sin(u * 3) * .2, -1.6 + u * 4.4] });
  }
  // the outfall gushing when the toilet is flushed
  smokes.gush = new Smoke(scene, { color: '#9cbc6c', maxPoints: 2400, H: ctx.H });
  for (let i = 0; i < 12; i++) smokes.gush.wisps.push({ n: 80, size: .34, alpha: .6, speed: .8 + i * .05, seed: i, on: t => t > T('straight') - .5 && t < T('for', 1) + .4,
    fade: t => ramp(t, T('straight') - .5, T('straight')),
    path: (u, t) => { const o = dyn.outfall; return [o.x + (i - 5.5) * .05 + Math.sin(u * 9 + i) * .06 * (1 + u * 3), o.y - u * u * .7 + Math.sin(i) * .08, o.z - u * 1.1 - (i % 3) * u * .2]; } });
  // the flush: water swirling in the bowl
  smokes.flush = new Smoke(scene, { color: '#a8dcff', maxPoints: 500, H: ctx.H, additive: true });
  smokes.flush.wisps.push({ n: 120, size: .04, alpha: .7, speed: .9, on: t => t > T('flush') - .1 && t < T('straight'),
    path: (u, t) => { const a = u * 18 + t * 9, r = .17 * (1 - u * .8); return [100 + Math.cos(a) * r, .47 - u * .1, -1.55 + Math.sin(a) * r]; } });
  // the smell coming in through the chamber window
  smokes.chStink = new Smoke(scene, { color: STINK, maxPoints: 2400, H: ctx.H, near: 2.5 });
  for (let i = 0; i < 14; i++) { const sw = R() * 6.28, dx = (R() - .5) * 1.6, dy = R() * 3;
    smokes.chStink.wisps.push({ n: 60, size: .3, alpha: .14, speed: .06 + R() * .04, seed: 60 + i, on: t => t > T('laughed') - .2 && t < T('money'),
      fade: t => .35 + .65 * ramp(t, T('except') - .2, T('riverbank')),
      path: (u, t) => [200 + dx * (1 + u) + Math.sin(u * 5 + sw + t * .7) * .4 * u, CH_WIN[1] + .3 + dy * .9 - u * .8 + Math.sin(u * 3 + sw) * .2, -5.3 + u * 6.5] }); }
  // drips: from the soaked curtain into the pail
  smokes.drip = new Smoke(scene, { color: '#d8ecff', maxPoints: 200, H: ctx.H, additive: true });
  for (let i = 0; i < 4; i++) smokes.drip.wisps.push({ n: 6, size: .03, alpha: .8, speed: 1.4 + i * .2, seed: i, on: t => t > T('they', 1) - .3 && t < T('members'),
    path: (u) => [198.35 + (i - 1.5) * .12, .75 - u * .42, -4.6 + i * .04] });
  // dust in the beams
  smokes.motes = new Smoke(scene, { color: '#fff0d0', maxPoints: 700, H: ctx.H, additive: true, near: 2.4 });
  const motes = (n, c, sz, on) => smokes.motes.wisps.push({ n, size: .008, alpha: .5, speed: .05, on,
    path: (u, t, i) => [c[0] + (hash(i, 1) - .5) * sz[0] + Math.sin(t * .5 + i) * .06, c[1] + (hash(i, 2) - .5) * sz[1] + (u - .5) * .5, c[2] + (hash(i, 3) - .5) * sz[2] + Math.cos(t * .4 + i * 2) * .06] });
  motes(120, [200, 2.2, -3], [2.6, 3.4, 4], t => t > T('for', 1) - .5 && t < T('like') - .2);
  motes(80, [99.2, 1.3, -.6], [1.6, 1.8, 1.2], t => t > T('worse') - .5 && t < T('straight'));
  motes(80, [299.2, 1.0, -.2], [2, 1.6, 2], t => t > T('like') - .5 && t < T('once'));
  dyn.cam = cameraPath();
  // sound cues for audio/mix.py (the first three whooshes mark the set changes)
  const cue = (t, type, extra = {}) => CUES.push({ t: +t.toFixed(3), type, ...extra });
  cue(T('worse') - .2, 'whoosh'); cue(T('for', 1) - .2, 'whoosh'); cue(T('once') - .2, 'whoosh');
  cue(T('you') - .1, 'rise', { dur: .5 }); cue(T('straight') - .2, 'rise', { dur: .5 }); cue(T('members') - .2, 'rise', { dur: .5 }); cue(T('so') - .2, 'rise', { dur: .5 });
  cue(0, 'wind', { dur: T('worse') }); cue(T('thames'), 'simmer', { dur: T('worse') - T('thames') });
  cue(T('flush') - .1, 'flush', { dur: 1.6 }); cue(T('straight') - .3, 'gush', { dur: T('for', 1) - T('straight') + .3 });
  cue(T('laughed') - .05, 'laugh', { dur: T('too') - T('laughed') + .1 });
  cue(T('approved') + .03, 'stamp');
  cue(T('like') - .18, 'cut'); cue(T('bed') + .02, 'drip'); cue(T('bed') + .02, 'boom');
  for (let k = T('like') - .2 + .7; k < T('until'); k += .7) cue(k, 'drip');
  cue(T('germ'), 'shimmer'); cue(T('once'), 'wind', { dur: T('so') - T('once') });
}

// ---------------------------------------------------------------- PER FRAME
const vis = (set, on) => { sets[set].g.visible = on; sets[set].L.visible = on; };
const WARM = '#ffb45a', DUSK = '#ddd4f2', NIGHT = '#d2cdf0', DAY = '#e8e3f4';
const M4 = new THREE.Matrix4();
export function frame(t, ctx) {
  const { cam, env } = ctx;
  const cp = dyn.cam.apply(cam, t);
  const x = cam.position.x;
  const where = x < 50 ? 'thames' : x < 150 ? 'bath' : x < 250 ? 'chamber' : x < 350 ? 'bed' : 'tunnel';
  for (const s of ['thames', 'bath', 'chamber', 'bed', 'tunnel']) vis(s, s === where);
  dyn.sunDisc.visible = dyn.sunGlow.visible = where === 'thames';
  dyn.bathBeam.visible = where === 'bath'; dyn.chBeam.visible = where === 'chamber'; dyn.bedBeam.visible = where === 'bed';
  for (const b of [dyn.bathBeam, dyn.chBeam, dyn.bedBeam]) b.material.uniforms.uT.value = t;
  const T = W, A = (w, n) => W(w, n) - 2 / FPS;              // acting lands two frames BEFORE its word
  const tint = FACE[where].map((v, i) => v / GRADE[where][i]);
  const bl = (seed, ...swaps) => blinkAt(t, seed, swaps, FPS);
  for (const c of Object.values(cast)) c.hide();
  dyn.armGent.hide(); dyn.armFoot.hide();
  for (const k of ['stamp', 'burst', 'splash', 'miasma']) dyn[k].visible = false;
  dyn.signs.forEach(m => m.visible = false);
  dyn.germs.forEach(gm => gm.visible = false); dyn.drops.forEach(d => d.visible = false);
  // ---- moving water
  dyn.waterTex.offset.set(t * .004, t * .01);
  dyn.tunnelWater.offset.set(0, t * .35);
  let look;
  if (where === 'thames') {
    // bubbles: the river cooks (they grow and pop on their own clocks), strongest from "Thames" on
    const boil = .35 + .65 * ramp(t, T('thames') - .4, T('began'));
    for (let i = 0; i < 60; i++) {
      const per = 1.1 + hash(i, 7) * 1.4, ph = ((t + hash(i, 8) * per) % per) / per, cyc = Math.floor((t + hash(i, 8) * per) / per);
      const bx = -3 + hash(i, cyc + 1) * 14, bz = -1.4 - hash(i, cyc + 2) * 10, r = (.05 + hash(i, 9) * .1) * (ph < .85 ? ph / .85 : 0) * (hash(i, 3) < boil ? 1 : 0);
      M4.makeScale(r, r * .6, r).setPosition(bx, -1.6, bz); dyn.bubbles.setMatrixAt(i, M4);
    }
    dyn.bubbles.instanceMatrix.needsUpdate = true;
    const final = t > T('so') - .2;
    if (!final) {
      cast.engineer.show(); cast.engineer.place(3.4, 0, 2.2, cam, tint);
      const unroll = ramp(t, A('from', 1) - .1, A('engineer') + .1), shrug = t > A('it', 1);
      cast.engineer.draw({ expr: shrug ? 'worried' : 'proud', look: shrug ? -.6 : .2, lookY: shrug ? -.2 : 0, brow: shrug ? .6 : 0, blink: bl(1, A('it', 1)),
        armL: [lerpN(12, 60, unroll), lerpN(8, 70, unroll)], propL: 'scroll', armR: shrug ? [70, -60] : [14, 10], lit: -1, shade: DUSK, rim: { color: WARM, a: .45 } });
      cast.engineer.castFrom(SUN, true);
      cast.woman.show(); cast.woman.place(-1.6, 0, 2.2, cam, tint);
      const nose = t > A('from', 2) - .1, hot = t > A('you');
      cast.woman.draw({ expr: nose ? (hot ? 'worried' : 'surprised') : 'neutral', look: nose && !hot ? .3 : -.3, lookY: hot ? -.3 : 0, blink: bl(2, A('from', 2) - .1, A('you')),
        hanky: nose && !hot ? 1 : 0, noArmR: nose && !hot, armL: [16, 10], propL: 'bucket', armR: hot ? [150, 120] : [14, 10], sweat: hot ? 1 : 0, lit: -1, shade: DUSK, rim: { color: WARM, a: .45 } });
      cast.woman.castFrom(SUN, true);
    } else {
      cast.mp1.show(); cast.mp1.place(1.45, 0, 2.4, cam, tint);
      cast.mp1.draw({ expr: 'worried', look: .5, blink: bl(3, A('so')), hanky: 1, noArmR: true, armL: [14, 10], lit: -1, shade: DUSK, rim: { color: WARM, a: .45 } });
      cast.mp1.castFrom(SUN, true);
      cast.engineer.show(); cast.engineer.place(2.65, 0, 2.5, cam, tint);
      cast.engineer.draw({ expr: t > A('unbearable') ? 'smug' : 'proud', look: -.5, blink: bl(1, A('unbearable')), armL: [60, 70], propL: 'scroll', armR: [14, 10], lit: -1, shade: DUSK, rim: { color: WARM, a: .45 } });
      cast.engineer.castFrom(SUN, true);
    }
    if (t < T('from', 1) - .05) look = { focus: 40, coc: 0, range: 30 };
    else if (t < T('it', 1)) look = { focus: cam.position.distanceTo(V(3.4, 1.4, 2.2)), coc: 6, range: 2.5 };
    else if (t < T('from', 2)) look = { focus: 6, coc: 3, range: 5 };
    else if (t < T('you') + .1) look = { focus: cam.position.distanceTo(V(-1.6, 1.4, 2.2)), coc: 7, range: 2.2 };
    else if (t < T('thames')) look = { focus: 14, coc: 2, range: 12 };
    else if (!final) look = { focus: cam.position.distanceTo(V(3, -1.6, -4)), coc: 4, range: 4 };
    else look = { focus: cam.position.distanceTo(V(1.6, 1.4, 2.4)), coc: 6, range: 3 };
    Object.assign(look, { sat: 1.18, lift: [.11, .085, .17], bloom: .85, vignette: .24 });
  } else if (where === 'bath') {
    const pull = ramp(t, A('flush') - .15, A('flush') + .12) * (1 - ramp(t, A('flush') + .4, A('flush') + .7));
    const top = dyn.chainTop, hand = V(top.x, top.y - .82 - pull * .16, top.z + .55);
    dyn.chain.position.copy(top).lerp(hand, .5); dyn.chain.scale.y = top.distanceTo(hand); dyn.pull.position.copy(hand).add(V(0, -.05, 0));
    cast.gent.show(); cast.gent.place(100.6, 0, -1.3, cam, tint);
    const done = t > A('sending');
    cast.gent.draw({ expr: done ? 'proud' : 'smug', look: -.5, lookY: -.2, blink: bl(4, A('sending')), noArmR: false, noArmL: true, armR: [20, 10], lit: 1, shade: DAY, rim: { color: '#ffc27a', a: .4 } });
    dyn.armGent.set(-1, hand.clone().add(V(0, -.06, .02)), { sag: .05, tint });
    cast.gent.castFrom(V(101.7, 1.95, -.6));
    look = { focus: cam.position.distanceTo(V(100.3, 1.2, -1.3)), coc: 5, range: 2.2, sat: 1.2, lift: [.1, .09, .16], bloom: .75, vignette: .2 };
  } else if (where === 'chamber') {
    const laughing = t > A('laughed') - .1 && t < A('too'), talk = t > A('too') - .05 && t < A('wait') + .45;
    const curtainBeat = t > T('they', 1) && t < T('members') - .04;
    const flee = t > T('members') - .04 && t < T('even');
    const signs = t >= T('even') && t < T('money');
    const stampBeat = t >= T('money');
    dyn.curtains.forEach((m, i) => { m.rotation.y = Math.sin(t * 1.3 + i) * .04; });
    if (!curtainBeat && !flee && !signs && !stampBeat) {
      cast.mp1.show(); cast.mp1.place(199.5, 0, -.45, cam, tint);
      cast.mp1.draw({ expr: talk ? 'smug' : laughing ? 'laugh' : 'neutral', look: talk ? .55 : .3, brow: talk ? .6 : 0, mouth: talk ? flap(env, t) || (Math.sin(t * 22) > 0 ? .6 : .15) : laughing ? .7 : 0, laughMarks: laughing ? .9 : 0,
        blink: bl(3, A('laughed') - .1, A('too')), armL: [16, 10], armR: talk ? [70 + Math.sin(t * 7) * 15, 40] : [14, 10], lean: talk ? 3 : 0, bob: laughing ? Math.abs(Math.sin(t * 14)) * -10 : 0, lit: -1, shade: DUSK, rim: { color: WARM, a: .4 } });
      cast.mp2.show(); cast.mp2.place(200.55, 0, -.3, cam, tint);
      const sniff = t > A('except') + .6;
      cast.mp2.draw({ expr: laughing || talk ? 'grin' : sniff ? 'worried' : 'neutral', look: sniff ? -.7 : -.4, lookY: sniff ? .5 : 0, laughMarks: laughing ? .7 : 0, blink: bl(5, A('laughed') - .1, A('except') + .6),
        armL: [laughing ? 150 : 20, laughing ? 20 : 10], armR: [16, 10], bob: laughing ? Math.abs(Math.sin(t * 13 + 1)) * -12 : 0, lit: -1, shade: DUSK, rim: { color: WARM, a: .4 } });
      cast.mp1.castFrom(dyn.chSun, true); cast.mp2.castFrom(dyn.chSun, true);
    } else if (curtainBeat) {
      cast.footman.show(); cast.footman.place(198.8, 0, -4.2, cam, tint);
      const dunk = Math.sin(t * 5);
      cast.footman.draw({ expr: t > A('work') ? 'worried' : 'focused', look: -.5, lookY: .6, blink: bl(6, A('work')), noArmL: true, armR: [16, 10], sweat: t > A('work') ? 1 : 0, lit: 1, shade: DUSK, rim: { color: WARM, a: .4 } });
      dyn.armFoot.set(-1, V(198.42, .55 + dunk * .08, -4.55), { sag: .06, tint });
      cast.mp2.show(); cast.mp2.place(199.55, 0, -3.6, cam, tint);
      const smell = t > A('work') - .1;
      cast.mp2.draw({ expr: smell ? 'surprised' : 'smug', look: -.6, blink: bl(5, A('work') - .1), armL: [16, 10], armR: [16, 10], sweat: smell ? 1 : 0, lit: -1, shade: DUSK, rim: { color: WARM, a: .4 } });
      cast.footman.castFrom(dyn.chSun, true); cast.mp2.castFrom(dyn.chSun, true);
    } else if (flee) {
      const u = lin(t, T('members') - .04, T('even'));
      for (const [c, x0, z0, seed, lk] of [[cast.mp1, 199.3, -2.4, 3, .5], [cast.mp2, 200.5, -2.0, 5, .3], [cast.mp1b, 199.9, -3.4, 7, .6]]) {
        c.show(); c.place(x0 + u * 2.2, 0, z0 + u * 3.2, cam, tint);
        c.draw({ expr: 'worried', look: lk, blink: bl(seed, T('members')), hanky: 1, noArmR: true, armL: [24 + Math.sin(t * 9 + seed) * 10, 20], bob: -Math.abs(Math.sin(t * 9 + seed)) * 8, lit: -1, shade: DUSK, rim: { color: WARM, a: .4 } });
        c.castFrom(dyn.chSun, true);
      }
    } else if (signs) {
      cast.mp1.show(); cast.mp1.place(200.2, 0, .3, cam, tint);
      cast.mp1.draw({ expr: 'focused', look: .4, brow: .4, blink: bl(3, T('even')), armL: [160, 10], propL: 'stick', armR: [16, 10], lit: -1, shade: DUSK, rim: { color: WARM, a: .35 } });
      cast.mp2.show(); cast.mp2.place(201.1, 0, .3, cam, tint);
      const up = ramp(t, A('moving') - .1, A('moving') + .2);
      cast.mp2.draw({ expr: 'smug', look: -.4, blink: bl(5, A('moving')), armR: [lerpN(20, 160, up), 10], propR: up > .5 ? 'stick' : undefined, armL: [16, 10], lit: -1, shade: DUSK, rim: { color: WARM, a: .35 } });
      cast.mp1.castFrom(dyn.chSun, true); cast.mp2.castFrom(dyn.chSun, true);
      // the boards sit on top of the drawn poles, as world cards (a card canvas is too narrow for them)
      const top1 = cast.mp1.hand(-1, 0, -150), top2 = cast.mp2.hand(1, 0, -150);
      if (top1) { dyn.signs[0].visible = true; dyn.signs[0].position.copy(top1).add(V(-.22, .14, .02)); dyn.signs[0].lookAt(cam.position); }
      if (top2 && up > .5) { dyn.signs[1].visible = true; dyn.signs[1].position.copy(top2).add(V(.26, .14, .02)); dyn.signs[1].lookAt(cam.position); dyn.signs[1].scale.setScalar(backOut(lin(t, A('moving') + .05, A('moving') + .2))); }
    } else {
      cast.mp1.show(); cast.mp1.place(199.95, 0, -3.2, cam, tint);
      const done = t > A('approved');
      cast.mp1.draw({ expr: done ? 'grin' : 'focused', lookY: .7, look: -.1, blink: bl(3, A('approved')), armR: done ? [150, 20] : [60, 80], armL: [16, 10], lit: -1, shade: DUSK, rim: { color: WARM, a: .4 } });
      cast.mp1.castFrom(dyn.chSun, true);
      const sk = t - (T('approved') + .03);
      dyn.stamp.visible = sk >= 0; dyn.burst.visible = sk >= 0 && sk < .22;
      if (sk >= 0) { dyn.stamp.scale.setScalar(.25 + .75 * backOut(sk / .15)); dyn.burst.scale.setScalar(.4 + sk * 5); dyn.burst.material.opacity = Math.max(0, 1 - sk / .22); }
    }
    if (t < T('except') + .1) look = { focus: cam.position.distanceTo(V(200, 1.4, -1.6)), coc: 5, range: 2.4 };
    else if (t < T('they', 1) - .1) look = { focus: cam.position.distanceTo(V(200, 3.0, -5)), coc: 3, range: 3 };
    else if (curtainBeat) look = { focus: cam.position.distanceTo(V(198.4, 1.4, -4.2)), coc: 5, range: 2 };
    else if (stampBeat) look = { focus: cam.position.distanceTo(dyn.docPos), coc: 8, range: .8 };
    else look = { focus: cam.position.distanceTo(V(200.5, 1.5, .2)), coc: 5, range: 3 };
    Object.assign(look, { sat: 1.2, lift: [.105, .09, .16], bloom: .8, vignette: .2 });
  } else if (where === 'bed') {
    const close = t > T('until') - .3;
    // drips: first into the pail (months of ignoring), then onto the bed beside him
    const drop = (i, x0, z0, y1, per, t0) => { const ph = ((t - t0) % per) / per; if (t < t0) return; const d = dyn.drops[i]; d.visible = true; d.position.set(x0, 2.86 - (2.86 - y1) * ph * ph, z0); };
    drop(0, 300.95, -.3, .24, .7, T('like') - .2);
    const hit = T('bed') + .02;
    if (t > T('drips') - .3) { const ph = lin(t, T('drips') - .3, hit); if (ph < 1) { const d = dyn.drops[1]; d.visible = true; d.position.set(300.12, 2.86 - (2.86 - .78) * ph * ph, -1.25); } }
    if (t > hit && t < hit + .25) { dyn.splash.visible = true; dyn.splash.position.set(300.12, .86, -1.2); dyn.splash.lookAt(cam.position); dyn.splash.scale.setScalar(.6 + (t - hit) * 3); }
    dyn.pailWater.position.y = .2 + .05 * lin(t, T('like'), T('until'));
    cast.sleeper.show(); cast.sleeper.place(300.0, .22, -1.5, cam, tint);
    const shock = t > hit - 2 / FPS;
    cast.sleeper.draw({ expr: shock ? 'surprised' : t > A('ignore') ? 'smug' : 'neutral', look: shock ? .5 : -.2, lookY: shock ? -.6 : 0, lid: !shock && t > A('ignore') ? .2 : 0, sweat: shock ? 1 : 0, blink: bl(8, A('ignore'), hit - 2 / FPS),
      armL: shock ? [130, 30] : [16, 10], armR: shock ? [130, 30] : [16, 10], lit: -1, shade: NIGHT, rim: { color: WARM, a: .45 } });
    cast.sleeper.castFrom(V(298.88, .92, -1.7));
    dyn.candleFlame.scale.set(1, 1.8 * (1 + .15 * Math.sin(t * 29) * Math.sin(t * 13)), 1);
    dyn.candleLight.intensity = 6.5 * (1 + .06 * Math.sin(t * 23) * Math.sin(t * 9));
    look = { focus: cam.position.distanceTo(V(300.05, 1.2, -1.5)), coc: close ? 6 : 4, range: 2.2, sat: 1.2, lift: [.11, .095, .19], bloom: .9, vignette: .2 };
  } else {
    // tunnel: the engineer with his lantern; the imagined miasma; the real germs in the water
    cast.engineer.show(); cast.engineer.place(401.2, 0, -1.2, cam, tint);
    const believe = t > A('but', 2) && t < A('germ'), know = t > A('germ');
    cast.engineer.draw({ expr: know ? 'surprised' : believe ? 'worried' : t > A('never') ? 'proud' : 'neutral', look: believe ? -.5 : know ? -.4 : -.2, lookY: believe ? -.6 : know ? .7 : 0,
      blink: bl(1, A('never'), A('but', 2), A('germ')), armL: [150, -20], propL: 'lantern', armR: [16, 10], lit: -1, shade: NIGHT, rim: { color: WARM, a: .5 } });
    const lh = cast.engineer.hand(-1, 0, 70) || V(400.9, 1.6, -1.2);
    dyn.lanLight.position.copy(lh).add(V(0, 0, .15)); dyn.lanGlow.position.copy(lh).add(V(0, 0, .05)); dyn.lanGlow.visible = true;
    cast.engineer.castFrom(dyn.lanLight.position.clone().add(V(-.6, .3, .8)));
    const mi = ramp(t, T('but', 2) - .1, T('thought') + .1) * (1 - ramp(t, T('germ') + .3, T('water')));
    if (mi > 0) { dyn.miasma.visible = true; dyn.miasma.material.opacity = mi; dyn.miasma.position.set(400.45, 1.95 + Math.sin(t * 2) * .05, -1.5); dyn.miasma.lookAt(cam.position); dyn.miasma.scale.setScalar(.6 + .4 * mi); }
    if (t > T('germ') - .2) {
      const sweep = lin(t, T('water') + .2, DUR) ** 1.5;
      dyn.germs.forEach((gm, i) => { gm.visible = true; gm.material.opacity = ramp(t, T('germ') - .2 + i * .06, T('germ') + .2 + i * .06);
        gm.position.set(400 + (hash(i, 1) - .5) * 1.0, -.22 + Math.sin(t * 4 + i) * .02, -1.4 - hash(i, 2) * 2.2 - sweep * 6 - (t - T('germ')) * .25); gm.lookAt(cam.position); gm.rotation.z = Math.sin(t * 3 + i) * .2; });
    }
    look = know ? { focus: cam.position.distanceTo(V(400, -.3, -2)), coc: 6, range: 1.4 } : { focus: cam.position.distanceTo(V(401.2, 1.4, -1.2)), coc: 5, range: 2.4 };
    Object.assign(look, { sat: 1.18, lift: [.1, .09, .2], bloom: .9, vignette: .22 });
  }
  for (const s of Object.values(smokes)) s.update(t);
  look.tint = GRADE[where];
  look.blur = cp.moving > .15 ? 16 : 0;
  look.flash = t >= T('like') - .18 && t < T('like') - .18 + 2 / FPS ? .35 : 0;
  return look;
}
const GRADE = { thames: [1.02, .98, 1.0], bath: [1.02, 1.0, .98], chamber: [1.03, 1.0, .97], bed: [.96, .96, 1.07], tunnel: [.98, .97, 1.05] };
const FACE = { thames: [1, .98, .96], bath: [1, .99, .97], chamber: [1, .985, .96], bed: [.95, .96, 1], tunnel: [.97, .97, 1] };
