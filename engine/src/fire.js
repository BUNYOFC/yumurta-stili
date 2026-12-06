// fire.js — a drawn fire: camera-facing flame cards brighter than white (they bloom), rising embers, a smoke column,
// and a flickering warm light that can cast shadows. Reusable across stories.
//   const f = new Fire(scene, { at: [x, y, z], w: 2, h: 2.4, H });   f.update(t, cam, intensity 0..1)
import * as THREE from 'three';
import { Smoke, glow } from './fx.js';
import { rng } from './paint.js';

const PLUM = '#2a1f3d';
function flameTex(seed) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 384; const g = c.getContext('2d'), R = rng(seed);
  const tongue = (sx, sw, top, lean) => { g.beginPath(); g.moveTo(sx - sw, 380); g.bezierCurveTo(sx - sw * 1.1, 260, sx - sw * .2 + lean * .4, 200, sx + lean, top); g.bezierCurveTo(sx + sw * .3 + lean * .5, 210, sx + sw * 1.15, 270, sx + sw, 380); g.closePath(); };
  const tongues = [[128, 92, 30 + R() * 30, (R() - .5) * 60], [80, 50, 120 + R() * 50, -20 - R() * 30], [178, 50, 110 + R() * 50, 20 + R() * 30]];
  g.lineJoin = 'round';
  for (const [sx, sw, top, lean] of tongues) { tongue(sx, sw, top, lean); g.fillStyle = '#ff6a2a'; g.fill(); g.strokeStyle = PLUM; g.lineWidth = 7; g.stroke(); }
  for (const [sx, sw, top, lean] of tongues) { tongue(sx, sw * .62, top + 60, lean * .7); g.fillStyle = '#ffb030'; g.fill(); }
  tongue(128, 44, 170, tongues[0][3] * .5); g.fillStyle = '#fff2b0'; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let TEX;
export class Fire {
  constructor(scene, { at = [0, 0, 0], w = 2, h = 2.4, n = 7, H = 1920, light = 9, range = 9, shadow = false, seed = 1, smoke = true } = {}) {
    TEX = TEX || [1, 2, 3, 4].map(flameTex);
    this.at = new THREE.Vector3(...at); this.w = w; this.h = h; this.flames = []; this.seed = seed;
    const R = rng(seed * 31 + 7);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.5).translate(0, .75, 0), new THREE.MeshBasicMaterial({ map: TEX[i % 4], transparent: true, depthWrite: false, color: new THREE.Color().setRGB(1.9, 1.5, 1.2) }));
      m.layers.set(1); m.renderOrder = 15; scene.add(m);
      this.flames.push({ m, dx: (R() - .5) * w, dz: (R() - .5) * .3, s: .55 + R() * .55, f: 4 + R() * 5, ph: R() * 6.28 });
    }
    this.light = new THREE.PointLight('#ff9a48', light, range, 1.4); this.light.position.copy(this.at).add(new THREE.Vector3(0, h * .5, .6));
    if (shadow) { this.light.castShadow = true; this.light.shadow.mapSize.set(1024, 1024); this.light.shadow.bias = -.002; this.light.shadow.normalBias = .04; this.light.shadow.radius = 4; }
    scene.add(this.light); this.L0 = light;
    this.halo = glow(scene, this.light.position.toArray(), '#ff9040', w * 2.4, .45);
    this.embers = new Smoke(scene, { color: '#ffb050', maxPoints: 400, H, additive: true });
    const E = rng(seed * 13 + 1), self = this;
    for (let i = 0; i < 40; i++) { const x0 = (E() - .5) * w, z0 = (E() - .5) * .4, sp = .25 + E() * .3, sw = E() * 6.28;
      this.embers.wisps.push({ n: 1, size: .035, alpha: .95, speed: sp, seed: i, on: () => self.k > .05,
        path: (u, t) => { const p = self.at; return [p.x + x0 + Math.sin(u * 6 + sw + t) * .3 * u, p.y + h * .3 + u * h * 2.2 * (.4 + self.k * .6), p.z + z0 + Math.cos(u * 5 + sw) * .2 * u]; } }); }
    this.smoke = smoke ? new Smoke(scene, { color: '#3a3050', maxPoints: 1600, H }) : null;
    if (this.smoke) for (let i = 0; i < 8; i++) { const x0 = (E() - .5) * w * .6, sw = E() * 6.28;
      this.smoke.wisps.push({ n: 40, size: .9, alpha: .3, speed: .05 + E() * .03, seed: i + 100, on: () => self.k > .05, fade: () => self.k,
        path: (u, t) => { const p = self.at; return [p.x + x0 + Math.sin(u * 3 + sw + t * .4) * .7 * u + u * 1.5, p.y + h * .8 + u * 9, p.z + Math.cos(u * 2 + sw) * .5 * u]; } }); }
    this.k = 0; this.steam = 0;
  }
  update(t, cam, k = 1) {
    this.k = k;
    for (const fl of this.flames) {
      const m = fl.m, on = k > .02; m.visible = on; if (!on) continue;
      const flick = 1 + .18 * Math.sin(t * fl.f + fl.ph) + .1 * Math.sin(t * fl.f * 2.3 + fl.ph * 2);
      const s = fl.s * k * Math.min(this.w, this.h) * .9;
      m.position.set(this.at.x + fl.dx * (.5 + .5 * k), this.at.y, this.at.z + fl.dz);
      m.quaternion.copy(cam.quaternion); m.rotateZ(Math.sin(t * 1.7 + fl.ph) * .08);
      m.scale.set(s * (1.05 - .1 * flick), s * flick * this.h / Math.max(this.w * .6, .8), 1);
    }
    this.light.intensity = this.L0 * k * (1 + .12 * Math.sin(t * 17 + this.seed) * Math.sin(t * 7.3) + .08 * Math.sin(t * 31));
    this.halo.visible = k > .02; this.halo.material.opacity = .45 * k;
    this.embers.update(t); if (this.smoke) this.smoke.update(t);
  }
  set visible(v) { this.flames.forEach(f => f.m.visible = v && this.k > .02); this.light.visible = v; this.halo.visible = v && this.k > .02; this.embers.pts.visible = v; if (this.smoke) this.smoke.pts.visible = v; }
}
