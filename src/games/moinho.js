import * as THREE from 'three';
import { Game } from './base.js';
import { baseScene, cloudSea, island, pinwheel, bunting, paper, rand, pick } from '../world.js';
import { clamp } from '../body.js';

const PZ = -6.5;
/** Moinho Maluco: pule a pá baixa, agache na alta, saia de baixo dos sacos de farinha. */
export class Moinho extends Game {
  static id = 'moinho';
  scheme = 'hands'; song = 'moinho'; duration = 68;
  constructor(api, level, n) {
    super(api, level, n);
    const s = baseScene({ top: '#6a4c9c', mid: '#f28aa0', low: '#ffd9a0', sun: '#ffe0b0', sunPos: [-7, 13, 9] });
    this.setup(s); cloudSea(s, { y: -9, color: '#ffd5cf' });
    const isl = island(9.5, { trees: 0, grass: '#e9b65c', rock: '#8b5570' }); isl.position.z = -4; s.add(isl);
    for (let i = 0; i < 8; i++) { const m = island(rand(2, 5), { grass: '#e08e79' }); m.position.set((i % 2 ? 1 : -1) * rand(14, 34), rand(-5, 5), rand(-55, -16)); s.add(m); }
    const put = (geo, col, x, y, z) => { const m = new THREE.Mesh(geo, paper(col)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; s.add(m); return m; };
    // engenho central com cata-vento gigante
    put(new THREE.CylinderGeometry(0.75, 1.2, 4.4, 8), '#fff0dc', 0, 2.2, PZ); put(new THREE.ConeGeometry(1.25, 1.5, 8), '#b8405e', 0, 5.1, PZ); put(new THREE.CylinderGeometry(1.35, 1.35, 0.3, 8), '#5b3a5c', 0, 0.15, PZ);
    this.fan = pinwheel(5.5); this.fan.position.set(0, 4.3, PZ + 1.1); s.add(this.fan);
    s.add(bunting([-8.5, 5.4, -9], [0, 5.6, PZ], {}), bunting([0, 5.6, PZ], [8.5, 5.4, -9], {}));
    [-8.5, 8.5].forEach((x) => put(new THREE.CylinderGeometry(0.1, 0.14, 5.6, 6), '#5b3a5c', x, 2.7, -9));
    this.home = n === 1 ? [0] : [-2.2, 2.2]; this.lane = n === 1 ? 1.5 : 0.95;
    this.home.forEach((x) => put(new THREE.CylinderGeometry(this.lane * 1.75, this.lane * 1.85, 0.14, 20), '#fff0dc', x, 0.03, 0));
    this.x = [...this.home]; this.inv = this.home.map(() => 0); this.arms = []; this.sacks = []; this.pins = []; this.next = 1.2; this.k = 0; this.ok = 0;
    this.camPos.set(0, 4, n === 1 ? 7.6 : 9); this.camera.position.set(-9, 8, 12); this.camLook.set(0, 1.5, -3);
  }
  arm(high, dir, lead) {
    const g = new THREE.Group(), L = 9.2, col = high ? '#7a5cff' : '#ffb020';
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, L, 6), paper(col)); beam.rotation.x = Math.PI / 2; beam.position.z = L / 2; beam.castShadow = true; g.add(beam);
    // pano: sobe na pá alta, desce até o chão na baixa
    for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, high ? 0.75 : 0.32, L / 6 - 0.12), paper(i % 2 ? '#fff4e0' : col)); c.position.set(0, high ? 0.42 : -0.2, (i + 0.5) * L / 6); c.castShadow = true; g.add(c); }
    g.position.set(0, high ? 1.95 : 0.48, PZ); this.scene.add(g); this.arms.push({ g, high, dir, lead, t: 0, seen: [] });
    this.api.hint(high ? 'Agache!' : 'Pule!', lead * 0.75);
  }
  sack(li, lead) {
    this.home.forEach((h, i) => {
      const x = h + li * this.lane, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55), paper('#fff4e0')); m.scale.y = 1.2; m.castShadow = true;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.09, 6, 10), paper('#b8405e')); band.rotation.x = Math.PI / 2; band.position.y = 0.4; m.add(band);
      const sh = new THREE.Mesh(new THREE.CircleGeometry(this.lane * 0.5, 24), new THREE.MeshBasicMaterial({ color: '#c2264b', transparent: true, opacity: 0.5, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(x, 0.115, 0);
      this.scene.add(m, sh); this.sacks.push({ m, sh, x, p: i, t: 0, lead });
    });
  }
  wave() {
    const lv = this.level, lead = [2.7, 2.2, 1.8][lv], kind = this.k < 3 ? ['low', 'high', 'sack'][this.k] : pick(['low', 'high', 'sack', 'low', 'high', lv ? 'both' : 'sack']);
    const dir = this.k % 2 ? 1 : -1; let gap = lead * 0.62 + 0.75;
    if (kind === 'low' || kind === 'high') this.arm(kind === 'high', dir, lead);
    else if (kind === 'both') { this.arm(false, dir, lead); this.next += 1.5; this.queue = { t: this.t + 1.5, fn: () => this.arm(true, dir, lead) }; }
    else { const free = pick([-1, 0, 1]); [-1, 0, 1].forEach((l) => { if (l !== free && (lv || l === 0 || Math.random() < 0.6)) this.sack(l, lead * 0.8); }); this.api.hint('Desvie!', lead * 0.6); gap += 0.2; }
    if (this.k % 2) { const y = rand(1.5, 2.8), li = rand(-0.9, 0.9); this.home.forEach((h) => { for (let i = 0; i < 3; i++) { const m = pinwheel(1.1); m.position.set(h + li * this.lane, y, PZ); this.scene.add(m); this.pins.push({ m, x: h + (li + (i - 1) * 0.45) * this.lane, y: y + (i === 1 ? 0.3 : 0), t: -i * 0.18 - 0.5 }); } }); }
    this.next += gap; this.k++;
  }
  pose(dt, players) {
    this.avatars.forEach((a, i) => { this.x[i] = this.home[i] + clamp(players[i].x, -1.1, 1.1) * this.lane; a.group.visible = this.inv[i] <= 0 || Math.floor(this.t * 12) % 2 === 0; a.update(players[i], dt, { x: this.x[i], y: 0.1, z: 0 }); });
  }
  intro(dt, players) { this.pose(dt, players); this.fan.rotation.z += dt; }
  dodge(i, ok, photo) {
    const pos = new THREE.Vector3(this.x[i], 2.9, 0);
    if (ok) { this.ok++; this.combo(true); const b = 10 + Math.min(10, this.streak); this.add(b, pos, `${pick(['Boa', 'Isso', 'Escapou', 'Liso'])}! +${b}`); this.api.audio.fx('good'); if (photo) this.api.photo(photo); }
    else if (this.inv[i] <= 0) { this.inv[i] = 1.1; this.combo(false); this.hitFx(pos.setY(1.5)); this.add(-5, pos); this.api.photo('Farinha pra todo lado'); }
  }
  update(dt, players) {
    this.inv = this.inv.map((v) => v - dt); this.pose(dt, players); this.fan.rotation.z += dt * (1.5 + this.level);
    if (this.queue && this.t > this.queue.t) { this.queue.fn(); this.queue = null; }
    if (this.t > this.next && this.left > 4) this.wave();
    for (const a of this.arms) {
      a.t += dt; const sweep = Math.PI * 0.9, ang = -a.dir * sweep * (1 - a.t / a.lead), w = sweep / a.lead;
      a.g.rotation.y = ang; a.g.scale.setScalar(1); a.g.scale.z = clamp(Math.min(a.t * 3, (a.lead * 1.75 - a.t) * 3), 0.05, 1);
      players.forEach((p, i) => {
        const at = a.lead + (a.dir * Math.atan2(this.x[i], -PZ)) / w, d = a.t - at, st = (a.seen[i] ??= { ok: false, done: false });
        if (st.done) return;
        if (d > -0.16 && d < 0.2 && (a.high ? p.drop > 0.32 : p.lift > 0.11)) st.ok = true; // tolerância compensa o atraso da câmera
        if (d >= 0.2) { st.done = true; this.dodge(i, st.ok, st.ok && this.ok % 4 === 0 ? (a.high ? 'Agachou bonito' : 'Tirou os pés do chão') : null); }
      });
    }
    this.arms = this.arms.filter((a) => { if (a.t < a.lead * 1.75) return true; this.scene.remove(a.g); a.g.traverse((o) => o.geometry?.dispose()); return false; });
    for (const s of this.sacks) {
      s.t += dt; const k = clamp(s.t / s.lead, 0, 1); s.sh.scale.setScalar(0.35 + k * 0.65); s.sh.material.opacity = 0.25 + k * 0.45;
      s.m.position.set(s.x, 0.6 + (1 - k ** 2.2) * 11, 0); s.m.rotation.y += dt * 3;
      if (k >= 1) { s.dead = true; this.confetti.burst(s.x, 0.6, 0, { n: 20, speed: 4, colors: ['#fff4e0', '#ffe9cf'] }); this.api.audio.fx('miss'); this.dodge(s.p, Math.abs(this.x[s.p] - s.x) > this.lane * 0.55); this.scene.remove(s.m, s.sh); s.m.traverse((o) => o.geometry?.dispose()); s.sh.geometry.dispose(); s.sh.material.dispose(); }
    }
    this.sacks = this.sacks.filter((s) => !s.dead);
    const h = new THREE.Vector3();
    for (const p of this.pins) {
      p.t += dt; const k = p.t / 1.5; p.m.visible = k > 0; p.m.position.set(p.x * clamp(k * 1.4, 0, 1), p.y, PZ + 1 + k * 5.6); p.m.rotation.z += dt * 7;
      if (Math.abs(p.m.position.z) < 0.55) this.avatars.forEach((a, i) => { if (p.dead) return; for (const q of [0, 1]) { a.hand(q, h); if (Math.hypot(h.x - p.m.position.x, h.y - p.y) < 0.55 || Math.hypot(this.x[i] - p.m.position.x, 1.9 - p.y) < 0.6) { p.dead = true; this.add(5, p.m.position.clone()); this.api.audio.fx('pin', this.pinK = ((this.pinK ?? 0) + 1) % 10); this.confetti.burst(p.m.position.x, p.y, 0, { n: 6, speed: 2.5 }); break; } } });
      if (k > 1.9) p.dead = true; if (p.dead) this.scene.remove(p.m);
    }
    this.pins = this.pins.filter((p) => !p.dead);
  }
}
