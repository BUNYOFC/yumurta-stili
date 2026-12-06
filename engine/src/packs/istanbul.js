// packs/istanbul.js — an Ottoman Istanbul neighbourhood at night, reusable across stories.
// A cobbled street along -z between two rows of wooden houses with overhanging upper floors (cumba), hip roofs,
// lattice windows (some lit), wall lanterns, a marble fountain, a coffeehouse; back rows of roofs for aerial shots;
// a mosque with two minarets at the end of the street under a moon.
//   const st = buildStreet(scene, { x0: 0, H });  st.g / st.L (groups), st.houseL[i] / st.houseR[i] ({z0, z1, front}), st.lamps
// Street: x in [-2.2, 2.2]; left houses' fronts face +x at x = -2.2 (upper floor at -1.65); right houses face -x.
import * as THREE from 'three';
import { stoneTex, woodTex, painted, flat, rng, D, shade } from '../paint.js';
import { glow } from '../fx.js';

const HDR = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tx = (c, rep = [1, 1]) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); return t; };
export const PALETTE = ['#c9874a', '#a8463a', '#8a96b8', '#d9b46a', '#7a9a7a', '#b86a5a'];   // ochre, aşı red, grey-blue, straw, sage, rose

// one facade (upper floor) of planks with windows: returns { map, emi } (emi = lit windows only, black elsewhere)
function facade(wm, hm, color, seed, lit = .4, kafes = .5) {
  const S = 96, W = Math.round(wm * S), H = Math.round(hm * S), [c, g] = cv(W, H), [e, ge] = cv(W, H), R = rng(seed);
  g.fillStyle = color; g.fillRect(0, 0, W, H); ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 17) { g.fillStyle = shade(color, .82); g.fillRect(0, y, W, 2); g.fillStyle = shade(color, 1.08); g.fillRect(0, y + 2, W, 2); }
  g.fillStyle = shade(color, .62); g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H); g.fillRect(0, H - 12, W, 12); g.fillRect(0, 0, W, 8);
  const nw = Math.max(1, Math.round(wm / 1.35)), ww = 46, wh = 78, gap = W / nw;
  for (let k = 0; k < nw; k++) {
    const x = gap * (k + .5) - ww / 2, y = H * .28, on = R() < lit;
    g.fillStyle = '#f2ead8'; g.fillRect(x - 6, y - 6, ww + 12, wh + 12);
    g.fillStyle = on ? '#ffcf7a' : '#2e3a6a'; g.fillRect(x, y, ww, wh);
    if (on) { ge.fillStyle = '#ffd890'; ge.fillRect(x, y, ww, wh); }
    if (R() < kafes) {                                       // wooden lattice screen
      g.strokeStyle = '#5a3a2a'; g.lineWidth = 3; g.save(); g.beginPath(); g.rect(x, y, ww, wh); g.clip();
      for (let d = -wh; d < ww + wh; d += 11) { g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + d + wh, y + wh); g.moveTo(x + d, y + wh); g.lineTo(x + d + wh, y); g.stroke(); }
      g.restore(); if (on) { ge.fillStyle = 'rgba(0,0,0,.45)'; for (let d = 0; d < ww; d += 11) ge.fillRect(x + d, y, 3, wh); }
    } else { g.strokeStyle = '#5a3a2a'; g.lineWidth = 4; g.strokeRect(x, y, ww, wh); g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + wh); g.moveTo(x, y + wh * .45); g.lineTo(x + ww, y + wh * .45); g.stroke(); }
    g.fillStyle = shade(color, .6); g.fillRect(x - 10, y + wh + 6, ww + 20, 6);
  }
  return { map: tx(c), emi: tx(e) };
}
function groundTex(seed) {                                      // a whitewashed stone ground floor with a door and a small barred window
  const [c, g] = cv(384, 256), R = rng(seed);
  g.fillStyle = '#e4dccc'; g.fillRect(0, 0, 384, 256);
  for (let i = 0; i < 140; i++) { g.fillStyle = R() < .5 ? 'rgba(160,150,170,.18)' : 'rgba(255,255,255,.2)'; g.fillRect(R() * 384, R() * 256, 8 + R() * 30, 4 + R() * 10); }
  g.fillStyle = '#9a8ab0'; g.fillRect(0, 226, 384, 30);
  const dx = 40 + R() * 200;
  g.fillStyle = '#6a3a2a'; g.fillRect(dx, 70, 70, 160); g.strokeStyle = '#3a2a3a'; g.lineWidth = 5; g.strokeRect(dx, 70, 70, 160); g.strokeRect(dx + 8, 80, 54, 60); g.strokeRect(dx + 8, 150, 54, 70);
  g.fillStyle = '#e8b83a'; g.beginPath(); g.arc(dx + 58, 150, 5, 0, 6.29); g.fill();
  const wx = dx > 200 ? 60 : 260; g.fillStyle = '#2e3a6a'; g.fillRect(wx, 90, 60, 50); g.strokeStyle = '#3a2a3a'; g.lineWidth = 4; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(wx + k * 15, 90); g.lineTo(wx + k * 15, 140); g.stroke(); } g.strokeRect(wx, 90, 60, 50);
  return tx(c);
}
function roofTex() {
  const [c, g] = cv(256, 256); g.fillStyle = '#b8583a'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) { g.fillStyle = '#8a3a2a'; g.fillRect(0, y + 12, 256, 4); for (let x = (y / 16 % 2) * 12; x < 256; x += 24) { g.fillStyle = '#c86a48'; g.fillRect(x, y, 14, 11); } }
  return tx(c, [3, 3]);
}
function skyTex() {
  const [c, g] = cv(64, 1024), gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, D('#0c1040')); gr.addColorStop(.6, D('#1e2a78')); gr.addColorStop(1, D('#4a4aa0'));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512); g.fillStyle = D('#1a1840'); g.fillRect(0, 512, 64, 512);
  return tx(c);
}
function starsTex() {
  const [c, g] = cv(2048, 1024), R = rng(5);
  for (let i = 0; i < 900; i++) { const y = R() * 480; g.fillStyle = `rgba(235,240,255,${.35 + R() * .65})`; g.beginPath(); g.arc(R() * 2048, y, .8 + R() * 1.8, 0, 6.29); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildStreet(scene, { x0 = 0, H = 1920, len = 30, back = true } = {}) {
  const g = new THREE.Group(); g.position.x = x0; scene.add(g);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(280, 40, 20), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, depthWrite: false })); sky.renderOrder = -10; g.add(sky);
  const stars = new THREE.Mesh(new THREE.SphereGeometry(270, 40, 20), new THREE.MeshBasicMaterial({ map: starsTex(), side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); stars.renderOrder = -9; g.add(stars);
  const moonDir = new THREE.Vector3(.35, .42, -.84).normalize();
  const moon = new THREE.Mesh(new THREE.CircleGeometry(7, 40), new THREE.MeshBasicMaterial({ color: HDR(2.2, 2.25, 2.6), depthWrite: false }));
  moon.position.copy(moonDir).multiplyScalar(250).add(new THREE.Vector3(x0, 0, 0)); moon.lookAt(x0, 0, 0); moon.layers.set(1); moon.renderOrder = -5; scene.add(moon);
  const moonGlow = glow(scene, moon.position.toArray(), '#9ab0ff', 70, .4);
  // the street: cobbles with a gutter down the middle
  const cob = new THREE.Mesh(new THREE.PlaneGeometry(4.4, len + 12), painted(stoneTex({ base: '#8a8098', bw: 40, bh: 28, seed: 21, rep: [3, (len + 12) / 1.5] })));
  cob.rotation.x = -Math.PI / 2; cob.position.set(0, 0, -len / 2 + 6); g.add(cob);
  const gut = new THREE.Mesh(new THREE.PlaneGeometry(.35, len + 12), flat('#5a5070')); gut.rotation.x = -Math.PI / 2; gut.position.set(0, .004, -len / 2 + 6); g.add(gut);
  const square = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), painted(stoneTex({ base: '#8a8098', bw: 64, bh: 48, seed: 22, rep: [12, 8] }))); square.rotation.x = -Math.PI / 2; square.position.set(0, -.002, -len - 14); g.add(square);
  // houses
  const roofM = painted(roofTex()), groundMs = [0, 1, 2].map(s => painted(groundTex(s + 3))), woodSide = PALETTE.map(c => flat(shade(c, .85)));
  const houseL = [], houseR = [];
  const house = (side, z0, z1, k, { lit = .4, detail = true, xFront = side * 2.2, floors = 2 } = {}) => {
    const L = z0 - z1, D2 = 4, col = PALETTE[k % PALETTE.length], hg = new THREE.Group(); g.add(hg);
    const sx = xFront + side * D2 / 2;                         // centre of the block
    const f = detail ? facade(L, 2.5, col, k * 7 + (side > 0 ? 3 : 1), lit) : facade(L, 2.5, col, k, lit * .6, .3);
    const fm = new THREE.MeshLambertMaterial({ map: f.map, emissiveMap: f.emi, emissive: HDR(1.5, 1.05, .55) });
    const gm = groundMs[k % 3], sm = woodSide[k % woodSide.length];
    const gf = new THREE.Mesh(new THREE.BoxGeometry(D2, 2.6, L), side < 0 ? [gm, sm, sm, sm, sm, sm] : [sm, gm, sm, sm, sm, sm]); gf.position.set(sx, 1.3, (z0 + z1) / 2); hg.add(gf);
    const ov = .55, uf = new THREE.Mesh(new THREE.BoxGeometry(D2 + ov, 2.5, L - .1), side < 0 ? [fm, sm, sm, sm, sm, sm] : [sm, fm, sm, sm, sm, sm]);
    uf.position.set(sx - side * ov / 2, 2.6 + 1.25, (z0 + z1) / 2); hg.add(uf);
    if (floors > 2) { const u2 = uf.clone(); u2.position.y += 2.5; u2.position.x -= side * .25; hg.add(u2); }
    if (detail) for (let z = z1 + .4; z <= z0 - .3; z += Math.max(.9, (L - .7) / 3)) {   // the brackets under the overhang
      const br = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, .8), flat('#5a3a2a')); br.rotation.y = Math.PI / 2; br.rotation.z = side * .7; br.position.set(xFront - side * .26, 2.42, z); hg.add(br);
    }
    const top = 2.6 + 2.5 * (floors - 1);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1.5, 4, 1), roofM); roof.rotation.y = Math.PI / 4;
    roof.scale.set((D2 + ov + 1.0) / Math.SQRT2, 1, (L + .8) / Math.SQRT2); roof.position.set(sx - side * ov / 2, top + .75, (z0 + z1) / 2); hg.add(roof);
    const eave = new THREE.Mesh(new THREE.BoxGeometry(D2 + ov + 1.0, .1, L + .8), flat('#6a3a2a')); eave.position.set(sx - side * ov / 2, top + .02, (z0 + z1) / 2); hg.add(eave);
    if (detail && k % 2) { const ch = new THREE.Mesh(new THREE.BoxGeometry(.4, 1.1, .4), flat('#d8ccc0')); ch.position.set(sx + side * .6, top + 1.2, z1 + .8); hg.add(ch); }
    return { z0, z1, front: xFront - side * ov, side, group: hg, top };
  };
  const zs = []; for (let z = 3; z > -len; z -= 4.6) zs.push(z);
  zs.forEach((z, i) => { houseL.push(house(-1, z, z - 4.4, i * 2 + 1)); houseR.push(house(1, z + 1, z - 3.4, i * 2 + 4)); });
  if (back) for (const s of [-1, 1]) for (let r = 1; r <= 3; r++) zs.forEach((z, i) => house(s, z - (r % 2) * 1.8, z - (r % 2) * 1.8 - 4.2, i * 3 + r * 5, { detail: false, xFront: s * (2.2 + r * 5.6), lit: .25 }));
  // a mosque at the end of the street: drum, dome, half domes, two minarets (cool silhouettes against the moonlit sky)
  const mq = new THREE.Group(); mq.position.set(0, 0, -len - 40); g.add(mq);
  const stoneM = flat('#9a94c0'), leadM = flat('#6a74a8');
  const drum = new THREE.Mesh(new THREE.BoxGeometry(18, 10, 18), stoneM); drum.position.y = 5; mq.add(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), leadM); dome.position.y = 12; mq.add(dome);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 2, 32), stoneM); ring.position.y = 11; mq.add(ring);
  for (const s of [-1, 1]) { const hd = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), leadM); hd.position.set(s * 9, 9, 0); mq.add(hd);
    const mn = new THREE.Mesh(new THREE.CylinderGeometry(.75, .9, 30, 12), stoneM); mn.position.set(s * 14, 15, 4); mq.add(mn);
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.1, .5, 12), stoneM); bal.position.set(s * 14, 22, 4); mq.add(bal);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.95, 5, 12), leadM); cap.position.set(s * 14, 32.5, 4); mq.add(cap); }
  const fin = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 3, 6), flat('#e8c060')); fin.position.y = 21.3; mq.add(fin);
  // wall lanterns (warm pools), a marble fountain, a coffeehouse window
  const iron = flat('#2e3348'), lamps = [];
  const lamp = (x, z, side) => {
    const br = new THREE.Mesh(new THREE.BoxGeometry(.5, .05, .05), iron); br.position.set(x - side * .25, 2.35, z); g.add(br);
    const ln = new THREE.Mesh(new THREE.CylinderGeometry(.13, .1, .3, 6), new THREE.MeshBasicMaterial({ color: HDR(2.6, 1.85, .95) })); ln.position.set(x - side * .5, 2.15, z); g.add(ln);
    const cp = new THREE.Mesh(new THREE.ConeGeometry(.17, .15, 6), iron); cp.position.set(x - side * .5, 2.37, z); g.add(cp);
    lamps.push(new THREE.Vector3(x0 + x - side * .5, 2.15, z));
  };
  lamp(2.2, -.4, 1); lamp(-2.2, -9.4, -1); lamp(2.2, -14.6, 1); lamp(-2.2, -20, -1);
  const marble = flat('#ece6f2');
  const fz = -8.4, fnt = new THREE.Group(); fnt.position.set(2.2, 0, fz); g.add(fnt);
  const niche = new THREE.Mesh(new THREE.BoxGeometry(.3, 2.2, 1.6), marble); niche.position.set(-.15, 1.1, 0); fnt.add(niche);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(.6, .1, 8, 24, Math.PI), marble); arch.rotation.y = Math.PI / 2; arch.position.set(-.32, 1.55, 0); fnt.add(arch);
  const basin = new THREE.Mesh(new THREE.BoxGeometry(.5, .45, 1.2), marble); basin.position.set(-.5, .25, 0); fnt.add(basin);
  const tap = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .2, 8), flat('#e8b83a')); tap.rotation.z = Math.PI / 2; tap.position.set(-.38, .95, 0); fnt.add(tap);
  const inscr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .32), flat('#3a5aa8')); inscr.rotation.y = -Math.PI / 2; inscr.position.set(-.31, 1.9, 0); fnt.add(inscr);
  // street furniture: a bench of stools by the coffeehouse, a cat-sized crate, barrels
  const stoolM = painted(woodTex({ base: '#7a4a2e' }));
  for (const z of [-3.2, -4.2]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(.2, .18, .45, 10), stoolM); st.position.set(1.85, .22, z); g.add(st); }
  for (const z of [-17.5, -18.1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.3, .34, .8, 12), stoolM); b.position.set(-1.9, .4, z); g.add(b); }
  // lights: a cool moon (shadows) and sky fill; warm lanterns. Fires add the warm key.
  const L = new THREE.Group();
  L.add(new THREE.HemisphereLight('#5a6ad8', '#3a2a4a', 1.25));
  const mo = new THREE.DirectionalLight('#9ab0ff', 1.1); mo.position.set(x0 + moonDir.x * 40, moonDir.y * 40, moonDir.z * 40 - 8); mo.target.position.set(x0, 0, -8);
  mo.castShadow = true; mo.shadow.mapSize.set(2048, 2048); Object.assign(mo.shadow.camera, { left: -14, right: 14, top: 16, bottom: -16, near: 1, far: 90 }); mo.shadow.bias = -.0008; mo.shadow.normalBias = .04; mo.shadow.radius = 3;
  L.add(mo); L.add(mo.target);
  for (const p of lamps) { const pl = new THREE.PointLight('#ffc070', 3.2, 6, 1.5); pl.position.copy(p).add(new THREE.Vector3(0, -.15, 0)); L.add(pl); glow(scene, p.toArray(), '#ffbe6a', .8, .5); }
  scene.add(L);
  g.traverse(o => { if (o.isMesh && o.material.isMeshLambertMaterial) { o.receiveShadow = true; o.castShadow = o.geometry.type !== 'PlaneGeometry'; } });
  sky.receiveShadow = false;
  return { g, L, houseL, houseR, lamps, fountain: new THREE.Vector3(x0 + 1.7, 0, fz), moon, moonGlow, extras: [moon, moonGlow] };
}
