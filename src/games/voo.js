import * as THREE from 'three';
import { Game } from './base.js';
import { baseScene, cloudSea, cloud, island, pinwheel, bunting, paper, rand, pick, tint, merged, vertexMat } from '../world.js';
import { clamp, lerp } from '../body.js';

const ringGeo = () => { const parts = []; for (let i = 0; i < 12; i++) { const g = new THREE.TorusGeometry(1.7, 0.16, 5, 3, Math.PI / 6.4); g.rotateZ((i * Math.PI) / 6); parts.push(tint(g, i % 2 ? '#ffd23f' : '#ff5a5f')); } return merged(parts); };

/** Rota das Pipas: braços são asas. Inclinar vira, erguer sobe, baixar mergulha. */
export class Voo extends Game {
  static id = 'voo';
  scheme = 'fly'; song = 'voo'; duration = 70;
  constructor(api, level, n) {
    super(api, level, n);
    const s = baseScene({ top: '#1487b8', mid: '#7fd6de', low: '#fff0b8', fog: [45, 135] });
    this.setup(s); cloudSea(s, { y: -9, n: 70 });
    this.speed0 = [15, 19, 23][level]; this.dist = 0; this.boost = 0; this.items = []; this.nextD = 45; this.seg = 0; this.lane = { x: 0, y: 1.5 };
    this.ring = ringGeo();
    this.p = this.avatars.map((a, i) => { a.wings.visible = true; return { x: n === 1 ? 0 : i ? 2 : -2, y: 1.5, vx: 0, vy: 0, inv: 0, roll: 0 }; });
    this.decor = [];
    for (let i = 0; i < 16; i++) { const big = i % 3 === 0, m = big ? cloud(rand(1.5, 3)) : island(rand(2.5, 6), { trees: 4 }); m.position.set((i % 2 ? 1 : -1) * rand(15, 38), rand(-6, 9), -i * 9); s.add(m); this.decor.push(m); }
    this.camPos.set(0, 4, 8.5); this.camera.position.set(0, 9, 16); this.camLook.set(0, 2, -8);
  }
  spawn(obj, x, y, d, type, r) { obj.position.set(x, y, this.dist - d); this.scene.add(obj); this.items.push({ obj, x, y, d, type, r }); }
  segment() {
    const d = this.nextD, L = this.lane, lv = this.level, kind = this.seg % 4 === 1 ? 'ring' : pick(['trail', 'isle', 'isle', 'gate', lv ? 'gate' : 'trail', lv > 1 ? 'isle' : 'ring']);
    const nx = clamp(L.x + rand(-4.5, 4.5), -5, 5), ny = clamp(L.y + rand(-2.4, 2.4), -1.2, 4.6);
    const trail = (n, wave = 0) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); this.spawn(pinwheel(1.35), lerp(L.x, nx, t) + Math.sin(t * 6.3) * wave, lerp(L.y, ny, t), d + i * 2.6, 'pin', 1.35); } };
    if (kind === 'ring') { this.spawn(new THREE.Mesh(this.ring, vertexMat), nx, ny, d + 9, 'ring', 1.75); trail(3); }
    else if (kind === 'trail') trail(7, 1.1);
    else if (kind === 'isle') {
      trail(4); const side = nx > 0 ? -1 : 1, r = rand(1.7, 2.3 + lv * 0.3);
      this.spawn(island(r, { trees: 2 }), clamp(nx + side * (r + 2), -7, 7), ny - rand(-0.5, 0.8), d + 10, 'rock', r * 0.95);
      if (lv > 0) this.spawn(island(1.5, { trees: 1, grass: '#ffc857' }), clamp(nx - side * 4, -7.5, 7.5), ny + rand(-1, 1.5), d + 14, 'rock', 1.4);
    } else {
      // dois totens com varal: passe pelo vão
      const g = new THREE.Group(), gap = 2.7 - lv * 0.25, pole = (x) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 22, 6), paper('#c8607a')); m.position.set(x, -4 - ny, 0); m.castShadow = true; g.add(m); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 6), paper('#ffd23f')); b.position.set(x, 5.5 - ny - k * 2.4, 0); g.add(b); } };
      pole(-gap); pole(gap); g.add(bunting([-gap, 6.4 - ny, 0], [gap, 6.4 - ny, 0], { n: 8, sag: 0.5 }));
      this.spawn(g, nx, ny, d + 10, 'gate', gap); trail(3);
    }
    this.lane = { x: nx, y: ny }; this.nextD += [27, 25, 24][lv]; this.seg++;
  }
  pose(dt, players) {
    this.p.forEach((q, i) => this.avatars[i].update(players[i], dt, { x: q.x, y: q.y - 1.7, z: 0, still: true, pitch: -1.05, roll: q.roll, wind: 14 }));
  }
  intro(dt, players) { this.pose(dt, players); }
  update(dt, players) {
    this.boost = Math.max(0, this.boost - dt);
    const v = this.speed0 * (1 + this.t / this.duration * 0.25) * (this.boost > 0 ? 1.45 : 1); this.dist += v * dt;
    while (this.nextD < this.dist + 130 && this.nextD < this.dist + v * (this.left + 0.5)) this.segment();
    this.p.forEach((q, i) => {
      const h = players[i].hands, tilt = clamp((h[0].y - h[1].y) / 1.1, -1, 1), up = clamp((h[0].y + h[1].y) / 1.1, -1, 1), dz = (z) => (Math.abs(z) < 0.1 ? 0 : z);
      q.vx = lerp(q.vx, dz(tilt) * 10, 1 - Math.exp(-dt * 6)); q.vy = lerp(q.vy, dz(up) * 7, 1 - Math.exp(-dt * 6));
      q.x = clamp(q.x + q.vx * dt, -7, 7); q.y = clamp(q.y + q.vy * dt, -2, 5.6); q.roll = lerp(q.roll, -tilt * 0.75, 1 - Math.exp(-dt * 8)); q.inv -= dt;
      this.avatars[i].group.visible = q.inv <= 0 || Math.floor(this.t * 12) % 2 === 0;
    });
    this.pose(dt, players);
    for (const it of this.items) {
      const z = (it.obj.position.z = this.dist - it.d);
      if (it.type === 'pin') it.obj.rotation.z += dt * 6; if (it.type === 'ring') it.obj.rotation.z += dt;
      if (!it.used) this.p.forEach((q, i) => {
        if (it.used || Math.abs(z) > 0.5 + v * dt) return;
        const D = Math.hypot(q.x - it.x, q.y - it.y), pos = new THREE.Vector3(q.x, q.y + 1, 0);
        if (it.type === 'pin' && D < it.r) { it.used = true; it.obj.visible = false; this.combo(true); this.add(5, null); this.api.audio.fx('pin', this.streak % 10); this.confetti.burst(it.x, it.y, 0, { n: 6, speed: 2.5 }); }
        else if (it.type === 'ring' && D < it.r) { it.used = true; this.boost = 1.4; this.add(25, pos, 'Rajada! +25'); this.api.audio.fx('ring'); this.confetti.burst(it.x, it.y, 0, { n: 26, speed: 6 }); this.api.photo('Pegando a rajada'); }
        else if (q.inv <= 0 && ((it.type === 'rock' && D < it.r + 0.55) || (it.type === 'gate' && Math.abs(Math.abs(q.x - it.x) - it.r) < 0.85))) { q.inv = 1.5; this.combo(false); this.hitFx(pos); this.add(-10, pos); this.api.photo('Ops, turbulência'); }
      });
    }
    this.items = this.items.filter((it) => { if (it.obj.position.z < 12) return true; this.scene.remove(it.obj); if (it.type !== 'pin' && it.type !== 'ring') it.obj.traverse((o) => o.geometry?.dispose()); return false; });
    this.decor.forEach((m) => { m.position.z += v * dt; if (m.position.z > 15) m.position.z -= 146; });
    const mx = this.p.reduce((a, q) => a + q.x, 0) / this.n, my = this.p.reduce((a, q) => a + q.y, 0) / this.n;
    this.camPos.set(mx * 0.6, my * 0.6 + 2.6, this.n > 1 ? 10.5 : 8.5); this.camLook.set(mx * 0.45, my * 0.6 + 0.8, -10);
    this.camera.fov = lerp(this.camera.fov, this.boost > 0 ? 64 : 52, dt * 5); this.camera.updateProjectionMatrix();
  }
}
