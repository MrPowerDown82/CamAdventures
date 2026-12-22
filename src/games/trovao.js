import * as THREE from 'three';
import { Game } from './base.js';
import { baseScene, cloud, cloudSea, island, paper, glow, rand } from '../world.js';
import { U, SHOULDER } from '../avatar.js';

const DRUMS = [[-0.95, 0.78], [0.95, 0.78], [-1.32, 0.02], [1.32, 0.02], [-1.02, -0.68], [1.02, -0.68]]; // unidades do corpo, a partir dos ombros
const COL = ['#ff5a5f', '#ff5a5f', '#ffd23f', '#ffd23f', '#3fd0c0', '#3fd0c0'], R = 0.44, APPROACH = 1.35, LAG = 0.07;

/** Batucada do Trovão: acerte as nuvens-tambor quando o anel fechar. Tempo guiado pelo relógio do áudio. */
export class Trovao extends Game {
  static id = 'trovao';
  scheme = 'hands'; song = 'trovao';
  constructor(api, level, n) {
    super(api, level, n);
    const s = baseScene({ top: '#1b1746', mid: '#5b3a8c', low: '#e0709a', sun: '#ffd8f0', sunI: 2.4, amb: 1.9, sunPos: [3, 12, 10] });
    this.setup(s); cloudSea(s, { y: -8, color: '#8f6cc0' });
    this.home = n === 1 ? [0] : [-1.75, 1.75];
    this.home.forEach((x) => { const i = island(1.6, { trees: 0, grass: '#8e7be0', rock: '#54407e' }); i.position.set(x, 0, 0); s.add(i); });
    for (let i = 0; i < 9; i++) { const c = cloud(rand(1.4, 3), '#7d5fb8'); c.position.set(rand(-20, 20), rand(2, 12), rand(-28, -12)); s.add(c); }
    this.drums = this.home.map((x) => DRUMS.map(([dx, dy], k) => {
      const g = new THREE.Group(); g.position.set(x + dx * U, SHOULDER + 0.1 + dy * U, 0.1);
      const c = cloud(0.2, '#efe6ff'); g.add(c);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 18), paper(COL[k], { emissive: COL[k], emissiveIntensity: 0.25 })); face.rotation.x = Math.PI / 2; face.position.z = 0.14; g.add(face);
      const gl = glow(COL[k], 1.6, 0); g.add(gl); s.add(g); return { g, gl, pop: 0, inAt: [-9, -9], inside: [false, false] };
    }));
    this.ringGeo = new THREE.TorusGeometry(0.3, 0.022, 6, 28); this.ringMat = COL.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true }));
    this.notes = this.compose(); this.duration = this.notes.at(-1).t + 2.2; this.hits = 0;
    this.camPos.set(0, 2.35, n === 1 ? 5.1 : 6.6); this.camera.position.set(0, 6, 13); this.camLook.set(0, 1.95, 0);
  }
  compose() {
    const spb = 60 / 118, out = [], cells = [
      [[0], [2], [0, 2], [0, 2]], [[0, 1, 2], [0, 2, 3], [0, 1, 2, 3], [0, 2]], [[0, 0.5, 1.5, 2, 3], [0, 1, 2, 2.5, 3], [0, 0.75, 1.5, 2, 3], [0, 1, 1.5, 2.5, 3]]][this.level];
    let side = 0, last = 0;
    for (let bar = 2; bar < 30; bar++) {
      if (bar % 8 === 1) continue; // respiro
      cells[bar % 4].forEach((b, j) => {
        const beat = bar * 4 + b; side = 1 - side;
        let row = Math.floor(rand(0, 3)); if (this.level < 2 && row === last) row = (row + 1) % 3; last = row;
        const both = b === 0 && bar % (this.level ? 2 : 4) === 0;
        for (let p = 0; p < this.n; p++) { const flip = p ? 1 - side : side; if (both) out.push({ t: beat * spb, d: row * 2, p }, { t: beat * spb, d: row * 2 + 1, p }); else out.push({ t: beat * spb, d: row * 2 + flip, p }); }
      });
    }
    return out;
  }
  start(songT0) { this.t0 = songT0; }
  pose(dt, players) { this.avatars.forEach((a, i) => a.update({ ...players[i], crouch: 0, lift: 0 }, dt, { x: this.home[i], front: true })); }
  intro(dt, players) { this.pose(dt, players); }
  update(dt, players) {
    this.pose(dt, players);
    const T = (this.t = this.api.audio.now - this.t0), flash = this.scene.userData.sky.material.uniforms.flash; flash.value *= Math.exp(-dt * 7);
    players.forEach((p, i) => this.drums[i].forEach((d, k) => {
      p.hands.forEach((h, q) => { const inside = Math.hypot(h.x - DRUMS[k][0], h.y - DRUMS[k][1]) < R; if (inside && !d.inside[q]) { d.inAt[q] = T; d.pop = Math.max(d.pop, 0.35); } d.inside[q] = inside; });
      d.pop = Math.max(0, d.pop - dt * 4); d.g.scale.setScalar(1 + d.pop * 0.35); d.gl.material.opacity = d.pop * 0.9;
    }));
    for (const n of this.notes) {
      if (n.dead || T < n.t - APPROACH) continue;
      const d = this.drums[n.p][n.d];
      if (!n.ring) { n.ring = new THREE.Mesh(this.ringGeo, this.ringMat[n.d]); n.ring.position.copy(d.g.position).add(new THREE.Vector3(0, 0, 0.25)); this.scene.add(n.ring); }
      n.ring.scale.setScalar(1 + Math.max(0, (n.t - T) / APPROACH) * 1.5);
      const e = Math.max(...d.inAt) - LAG - n.t, held = d.inside.some(Boolean), pos = d.g.position.clone();
      if (e > -0.27 && e < 0.27 && T > n.t - 0.1 && (held || e > -0.18)) {
        n.dead = true; d.inAt = [-9, -9]; d.pop = 1; this.hits++; const top = Math.abs(e) < 0.13; this.combo(true);
        const mult = 1 + Math.min(3, Math.floor(this.streak / 10)); this.add((top ? 10 : 6) * mult, pos.setY(pos.y + 0.35), top ? 'No tempo!' : 'Boa', top ? 'top' : '');
        this.api.audio.fx('drum', 2 - (n.d >> 1)); this.confetti.burst(d.g.position.x, d.g.position.y, 0.4, { n: top ? 12 : 6, speed: 2.6, size: 0.7 });
        if (this.streak % 10 === 0) { flash.value = 0.55; this.api.audio.fx('thunder'); this.shake = 0.7; this.api.photo('Chamando trovoada'); }
      } else if (T > n.t + 0.34) { n.dead = true; this.combo(false); this.api.audio.fx('miss'); }
      if (n.dead) this.scene.remove(n.ring);
    }
  }
  dispose() { this.ringGeo.dispose(); super.dispose(); }
}
