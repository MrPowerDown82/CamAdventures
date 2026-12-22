import * as THREE from 'three';
import { Game } from './base.js';
import { baseScene, island, cloudSea, bunting, paper, glow, rand, pick } from '../world.js';
import { clamp } from '../body.js';

const COL = ['#ff7d5c', '#5ce1ff', '#ffe25c'];
/** Lanternas da Mata: junte vaga-lumes nas mãos e leve à lanterna da mesma cor. Grupo maior vale muito mais. */
export class Vagalumes extends Game {
  static id = 'vagalumes';
  scheme = 'hands'; song = 'vagalumes'; duration = 75;
  constructor(api, level, n) {
    super(api, level, n);
    const s = baseScene({ top: '#0a1a38', mid: '#14555c', low: '#3f9b7a', sun: '#bfe8ff', sunI: 1.5, amb: 1.5, fog: [18, 75], sunPos: [-5, 12, 9] });
    this.setup(s); cloudSea(s, { y: -8, color: '#3b8f8a', n: 40 });
    const g = island(9, { trees: 0, grass: '#2f8a68', rock: '#3a4a63' }); g.position.z = -3; s.add(g);
    // mata de árvores dobradas
    for (let i = 0; i < 26; i++) { const x = rand(-9, 9), z = rand(-10, -4.2), h = rand(1.6, 4.2); if (Math.hypot(x, z + 3) > 8.2) continue; const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, h, 5), paper('#4a3a55')); tr.position.set(x, h / 2, z); s.add(tr); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.95 - k * 0.22, 0.9, 5), paper(pick(['#1f7a63', '#2c9c77', '#17606a']))); c.position.set(x, h + k * 0.5, z); c.rotation.y = k + i; c.castShadow = true; s.add(c); } }
    s.add(bunting([-7, 5.2, -4], [7, 5.2, -4], { n: 22, sag: 0.9 }));
    const spots = [[-2.75, 2.35], [2.75, 2.35], [0, 3.45]].slice(0, level === 0 ? 2 : 3); this.colors = spots.length;
    this.lanterns = spots.map(([x, y], k) => {
      const l = new THREE.Group(), body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), paper(COL[k], { emissive: COL[k], emissiveIntensity: 0.55 })); body.scale.y = 1.15; l.add(body);
      [0.46, -0.46].forEach((yy) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 8), paper('#3a2a48')); r.position.y = yy; l.add(r); });
      const gl = glow(COL[k], 2.4, 0.4); l.add(gl); l.position.set(x, y, 0); s.add(l); return { l, gl, x, y, pop: 0 };
    });
    this.home = n === 1 ? [0] : [-1.3, 1.3]; this.range = n === 1 ? 2.1 : 1.7; this.x = [...this.home];
    this.flies = []; this.moths = []; this.held = this.home.map(() => [[], []]); for (let i = 0; i < 9 + n * 3; i++) this.fly();
    for (let i = 0; i < [0, 2, 3][level]; i++) this.moth();
    this.camPos.set(0, 2.5, 7.2); this.camera.position.set(0, 7, 14); this.camLook.set(0, 1.95, 0);
  }
  fly() {
    const c = Math.floor(rand(0, this.colors)), m = new THREE.Group(), b = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), new THREE.MeshBasicMaterial({ color: '#fffbe0' })); m.add(b, glow(COL[c], 0.85, 0.95));
    m.position.set(rand(-3, 3), rand(-0.5, 0), 0); this.scene.add(m);
    this.flies.push({ m, c, tx: rand(-2.9, 2.9), ty: rand(0.9, 2.9), ph: rand(0, 6), next: rand(1, 4), held: null });
  }
  moth() {
    const m = new THREE.Group(); [-1, 1].forEach((s) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(s * 0.42, 0.3); sh.lineTo(s * 0.34, -0.06); sh.lineTo(s * 0.24, -0.28); const w = new THREE.Mesh(new THREE.ShapeGeometry(sh), paper('#c23b6b', { side: THREE.DoubleSide, emissive: '#c23b6b', emissiveIntensity: 0.35 })); m.add(w); });
    m.add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 5), paper('#33203a'))); this.scene.add(m); this.moths.push({ m, ph: rand(0, 20), cool: 0, dir: pick([-1, 1]) });
  }
  pose(dt, players) { this.avatars.forEach((a, i) => { this.x[i] = clamp(this.home[i] + players[i].x * this.range, -2.6, 2.6); a.update(players[i], dt, { x: this.x[i] }); }); }
  intro(dt, players) { this.pose(dt, players); this.drift(dt); }
  drift(dt) {
    for (const f of this.flies) {
      if (f.held) continue; f.ph += dt; f.next -= dt; if (f.next < 0) { f.next = rand(2, 5); f.tx = rand(-2.9, 2.9); f.ty = rand(0.8, 2.9); }
      const k = 1 - Math.exp(-dt * (0.7 + this.level * 0.3)); f.m.position.x += (f.tx + Math.sin(f.ph * 1.7) * 0.4 - f.m.position.x) * k; f.m.position.y += (f.ty + Math.cos(f.ph * 2.1) * 0.3 - f.m.position.y) * k; f.m.position.z = 0.25; f.free = Math.max(0, (f.free ?? 0) - dt);
    }
  }
  update(dt, players) {
    this.pose(dt, players); this.drift(dt); const h = new THREE.Vector3();
    this.lanterns.forEach((l, k) => { l.pop = Math.max(0, l.pop - dt * 1.6); l.l.scale.setScalar(1 + l.pop * 0.35 + Math.sin(this.t * 2 + k) * 0.02); l.gl.material.opacity = 0.35 + l.pop * 0.6; });
    this.avatars.forEach((a, i) => [0, 1].forEach((q) => {
      a.hand(q, h); let held = this.held[i][q];
      for (const f of this.flies) if (!f.held && !(f.free > 0) && held.length < 5 && Math.hypot(f.m.position.x - h.x, f.m.position.y - h.y) < 0.4) { f.held = held; held.push(f); this.api.audio.fx('pin', held.length); }
      held.forEach((f, k) => { const an = this.t * 4 + (k * 6.28) / held.length; f.m.position.lerp(new THREE.Vector3(h.x + Math.cos(an) * 0.3, h.y + Math.sin(an) * 0.3, 0.35), 1 - Math.exp(-dt * 18)); });
      this.lanterns.forEach((l, c) => {
        if (Math.hypot(l.x - h.x, l.y - h.y) > 0.72) return;
        const give = held.filter((f) => f.c === c); if (!give.length) return;
        const pts = (give.length * (give.length + 1) / 2) * 5; l.pop = 1; this.combo(true); this.add(pts, new THREE.Vector3(l.x, l.y + 0.7, 0), give.length > 2 ? `Clarão de ${give.length}! +${pts}` : `+${pts}`, give.length > 2 ? 'top' : '');
        this.api.audio.fx('deposit', give.length); this.confetti.burst(l.x, l.y, 0.3, { n: 6 + give.length * 6, speed: 3, colors: [COL[c], '#fffbe0'] }); if (give.length > 2) this.api.photo('Mãos cheias de luz');
        this.held[i][q] = held = held.filter((f) => f.c !== c); held.forEach((f) => (f.held = held));
        give.forEach((f) => { this.scene.remove(f.m); this.flies.splice(this.flies.indexOf(f), 1); this.fly(); });
      });
      for (const m of this.moths) if (m.cool <= 0 && held.length && Math.hypot(m.m.position.x - h.x, m.m.position.y - h.y) < 0.45) {
        m.cool = 2; held.forEach((f) => { f.held = null; f.free = 1; f.tx = rand(-2.9, 2.9); f.ty = rand(1.5, 2.9); f.next = 3; }); this.held[i][q] = held = []; this.combo(false); this.hitFx(h); this.add(-5, h.clone(), 'Mariposa! −5', 'bad');
      }
    }));
    for (const m of this.moths) { m.ph += dt * (0.55 + this.level * 0.12); m.cool -= dt; m.m.position.set(Math.sin(m.ph * m.dir) * 3, 1.9 + Math.sin(m.ph * 2.3) * 0.95, 0.3); m.m.children[0].rotation.y = Math.sin(this.t * 16) * 0.8; m.m.children[1].rotation.y = -m.m.children[0].rotation.y; }
  }
}
