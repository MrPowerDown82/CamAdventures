import * as THREE from 'three';
import { paper, vertexMat, tint, merged } from './world.js';
import { lerp } from './body.js';

// Criatura-pipa: cabeça em losango, poncho de papel e rabiola. Segue as juntas do jogador.
export const U = 0.8;          // tamanho do tronco no mundo
export const HIP = 1.28;       // altura do quadril em pé
export const SHOULDER = HIP + U;
const LOOKS = [
  { a: '#ff5a5f', b: '#ffd23f', c: '#fff4e0', skin: '#ffe3c2', d: '#a92f55' },
  { a: '#19b5a5', b: '#7a5cff', c: '#eafff4', skin: '#d8f3e4', d: '#25506e' },
];
const UP = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();

export class Avatar {
  constructor(i, scene) {
    const L = (this.look = LOOKS[i]), g = (this.group = new THREE.Group());
    this.t = i * 2; this.pos = {};
    const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; };
    const limb = (w, c) => mesh(new THREE.CylinderGeometry(w, w * 0.85, 1, 7), paper(c));
    this.limbs = { uaL: limb(0.1, L.a), uaR: limb(0.1, L.a), faL: limb(0.085, L.skin), faR: limb(0.085, L.skin), thL: limb(0.12, L.d), thR: limb(0.12, L.d), shL: limb(0.095, L.d), shR: limb(0.095, L.d) };
    const hand = () => mesh(new THREE.IcosahedronGeometry(0.17, 1), paper(L.b));
    this.hands = [hand(), hand()];
    const foot = () => { const f = new THREE.BoxGeometry(0.24, 0.15, 0.4); f.translate(0, 0.07, 0.06); return mesh(f, paper(L.b)); };
    this.feet = [foot(), foot()];

    // poncho dobrado em gomos alternados
    const gomos = [];
    for (let k = 0; k < 8; k++) {
      const w = (Math.PI * 2) / 8, pc = new THREE.CylinderGeometry(0.2, 0.5, 1.08, 1, 1, true, k * w, w);
      gomos.push(tint(pc, k % 2 ? L.a : L.c));
    }
    this.body = mesh(merged(gomos), vertexMat); this.body.scale.z = 0.7;

    // cabeça: losango de quatro cores
    this.head = new THREE.Group(); g.add(this.head);
    const q = [];
    const P = [[0, 0.52], [0.44, 0.06], [0, -0.42], [-0.44, 0.06]], cols = [L.a, L.b, L.a, L.b];
    for (let k = 0; k < 4; k++) for (const z of [0.17, -0.17]) {
      const a = P[k], b = P[(k + 1) % 4], geo = new THREE.BufferGeometry(), tri = [[a[0], a[1], 0], [0, 0.06, z], [b[0], b[1], 0]];
      geo.setAttribute('position', new THREE.Float32BufferAttribute((z > 0 ? tri : tri.reverse()).flat(), 3)); q.push(tint(geo, cols[k]));
    }
    const hm = new THREE.Mesh(merged(q), vertexMat); hm.castShadow = true; this.head.add(hm);
    this.face = new THREE.Group(); this.head.add(this.face);
    const plate = new THREE.Mesh(new THREE.CircleGeometry(0.25, 20), paper(L.skin, { flatShading: false })); plate.position.set(0, 0.03, 0.175); plate.scale.y = 0.85; this.face.add(plate);
    this.eyes = [-0.1, 0.1].map((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), paper('#33203a', { flatShading: false })); e.position.set(x, 0.07, 0.185); e.scale.set(1, 1.4, 0.5); this.face.add(e); return e; });
    [-0.16, 0.16].forEach((x) => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), new THREE.MeshBasicMaterial({ color: '#ff9a8a' })); c.position.set(x, -0.015, 0.18); this.face.add(c); });
    this.mouth = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 12, Math.PI), paper('#33203a')); this.mouth.rotation.z = Math.PI; this.mouth.position.set(0, -0.03, 0.185); this.face.add(this.mouth);

    // rabiola: corrente simples com inércia
    this.tail = []; for (let k = 0; k < 7; k++) {
      const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.13, 0.08); s.lineTo(0.13, -0.08); s.lineTo(-0.13, 0.08); s.lineTo(-0.13, -0.08);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), paper(k % 2 ? L.a : L.b, { side: THREE.DoubleSide })); m.p = new THREE.Vector3(0, 2, -0.3); scene.add(m); this.tail.push(m);
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3));
    const wc = []; [L.b, L.a, L.b, L.a].forEach((c) => { const k = new THREE.Color(c); for (let n = 0; n < 3; n++) wc.push(k.r, k.g, k.b); });
    wg.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3));
    this.wings = new THREE.Mesh(wg, vertexMat); this.wings.visible = false; this.wings.frustumCulled = false; this.wings.castShadow = true; g.add(this.wings);
    scene.add(g);
  }
  #v(k, x, y, z, a) { const p = (this.pos[k] ??= new THREE.Vector3(x, y, z)); p.x = lerp(p.x, x, a); p.y = lerp(p.y, y, a); p.z = lerp(p.z, z, a); return p; }
  #limb(m, a, b) { tmp.subVectors(b, a); const l = Math.max(0.01, tmp.length()); m.position.copy(a).addScaledVector(tmp, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, tmp.divideScalar(l)); }

  update(pose, dt, { x = 0, y = 0, z = 0, front = false, still = false, roll = 0, pitch = 0, wind = 0 } = {}) {
    this.t += dt;
    const a = 1 - Math.exp(-dt * 26), J = pose.joints, dir = front ? 1 : -1;
    const crouch = still ? 0 : pose.crouch, lift = still ? 0 : pose.lift;
    const hip = HIP - crouch * 0.68, breathe = Math.sin(this.t * 2.4) * 0.012;
    this.group.position.set(x, y + lift * 1.5, z); this.group.rotation.set(pitch, 0, roll);
    const j = (k, zz = 0) => this.#v(k, J[k][0] * U, hip + J[k][1] * U + breathe, zz * dir, a);
    const hiL = j('hiL'), hiR = j('hiR'), shL = j('shL'), shR = j('shR'), elL = j('elL', 0.06), elR = j('elR', 0.06), haL = j('haL', 0.2), haR = j('haR', 0.2);
    const H = this.limbs;
    this.#limb(H.uaL, shL, elL); this.#limb(H.uaR, shR, elR); this.#limb(H.faL, elL, haL); this.#limb(H.faR, elR, haR);
    this.hands[0].position.copy(haL); this.hands[1].position.copy(haR);
    [-1, 1].forEach((s, i) => {
      const up = pose.legs[i] * U, tuck = lift > 0.1 ? 0.18 : 0, run = pitch ? Math.sin(this.t * 8 + i * 3) * 0.05 : 0;
      const f = this.#v('ft' + i, s * (0.2 + crouch * 0.14), up + tuck + 0.02, (pitch ? 0.1 + run : 0), a), hp = i ? hiR : hiL;
      const kn = this.#v('kn' + i, s * (0.2 + crouch * 0.24), (hp.y + f.y) / 2 + 0.04, (0.06 + crouch * 0.4 + up * 0.5 + tuck) * dir, a);
      this.#limb(i ? H.thR : H.thL, hp, kn); this.#limb(i ? H.shR : H.shL, kn, f);
      this.feet[i].position.copy(f); this.feet[i].rotation.y = front ? 0 : Math.PI;
    });
    const sx = (shL.x + shR.x) / 2, sy = (shL.y + shR.y) / 2, hx = (hiL.x + hiR.x) / 2;
    this.body.position.set((sx + hx) / 2, (sy + hip) / 2 - 0.06, 0); this.body.rotation.z = Math.atan2(hx - sx, sy - hip);
    const hd = this.#v('head', sx + (J.head[0] * U - sx) * 0.8, sy + 0.5, 0, a);
    this.head.position.copy(hd); this.head.rotation.z = -(J.head[0] * U - sx) * 0.7 + Math.sin(this.t * 1.7) * 0.03;
    this.head.rotation.x = pitch ? -pitch * 0.7 : 0; this.face.rotation.y = front ? 0 : Math.PI;
    const blink = this.t % 3.4 < 0.12 ? 0.15 : 1.4; this.eyes.forEach((e) => (e.scale.y = blink));

    if (this.wings.visible) {
      const p = this.wings.geometry.attributes.position, put = (i, v, dz = 0) => p.setXYZ(i, v.x, v.y, v.z + dz);
      [[shL, elL, haL, hiL], [shR, elR, haR, hiR]].forEach(([s, e, h, q], k) => { const o = k * 6; put(o, s); put(o + 1, e); put(o + 2, q, 0.12); put(o + 3, e); put(o + 4, h); put(o + 5, q, 0.12); });
      p.needsUpdate = true; this.wings.geometry.computeVertexNormals();
    }
    this.group.updateMatrixWorld();
    let prev = this.head.localToWorld(tmp.set(0, -0.3, -0.2 * dir)).clone();
    this.tail.forEach((m, k) => {
      const w = Math.sin(this.t * 5 - k * 0.8) * 0.5;
      m.p.x += (w + (wind ? 0 : 0.2)) * dt; m.p.y -= (2.2 - wind * 0.12) * dt; m.p.z += (wind - (wind ? 0 : 0.9 * dir)) * dt;
      const d = m.p.clone().sub(prev), len = d.length() || 1; m.p.copy(prev).addScaledVector(d, 0.2 / len);
      m.position.copy(m.p); m.rotation.set(0, Math.sin(this.t * 3 + k) * 0.6, Math.atan2(d.x, -d.y) + w * 0.3); prev = m.p;
    });
  }
  /** Posição da mão no mundo. */
  hand(i, out = new THREE.Vector3()) { return this.hands[i].getWorldPosition(out); }
  setVisible(v) { this.group.visible = v; this.tail.forEach((m) => (m.visible = v)); }
}
