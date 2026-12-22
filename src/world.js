import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
const mats = new Map();
export function paper(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true, ...opts }));
  return mats.get(key);
}
export const vertexMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide });

export function tint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); // merged() recalcula as normais
  return g;
}
export const merged = (parts) => { const g = mergeGeometries(parts); g.computeVertexNormals(); return g; };

/** Cena base: céu em degradê, luz do sol com sombra, neblina na cor do horizonte. */
export function baseScene({ top, mid, low, sun = '#fff1d0', sunI = 2.6, amb = 1.3, fog = [30, 130], sunPos = [6, 14, 8] }) {
  const s = new THREE.Scene();
  s.fog = new THREE.Fog(low, ...fog);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(low) }, flash: { value: 0 } },
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 a,b,c; uniform float flash;
      void main(){ float h=p.y; vec3 k=mix(c,b,smoothstep(-.02,.24,h)); k=mix(k,a,smoothstep(.2,.75,h));
      gl_FragColor=vec4(k+flash,1.);
      #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1; s.add(sky); s.userData.sky = sky;
  s.add(new THREE.HemisphereLight(mid, '#8d6a7a', amb));
  const d = new THREE.DirectionalLight(sun, sunI);
  d.position.set(...sunPos); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  Object.assign(d.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
  d.shadow.normalBias = 0.04;
  s.add(d, d.target);
  return s;
}

const cloudGeo = (() => {
  const parts = [[0, 0, 0, 1.3], [1.3, -0.15, 0.1, 0.95], [-1.35, -0.2, 0, 0.9], [0.5, 0.5, -0.2, 0.9], [2.2, -0.35, 0, 0.55], [-2.1, -0.35, 0.1, 0.5]]
    .map(([x, y, z, r]) => { const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, 0.72, 0.8); g.translate(x, y, z); g.deleteAttribute('uv'); return g; });
  return merged(parts);
})();
export function cloud(scale = 1, color = '#fffaf2') {
  const m = new THREE.Mesh(cloudGeo, paper(color, { emissive: color, emissiveIntensity: 0.18 }));
  m.scale.setScalar(scale); return m;
}
export function cloudSea(scene, { y = -7, color = '#fff3e6', n = 60, spread = 90, near = -120, far = 10 } = {}) {
  const im = new THREE.InstancedMesh(cloudGeo, paper(color, { emissive: color, emissiveIntensity: 0.12 }), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    o.position.set(rand(-spread, spread), y + rand(-1.5, 1), rand(near, far)); o.scale.setScalar(rand(2, 5)); o.rotation.y = rand(-0.4, 0.4);
    o.updateMatrix(); im.setMatrixAt(i, o.matrix);
  }
  im.frustumCulled = false; scene.add(im); return im;
}

/** Ilha dobrada: tampo de grama irregular, rocha em ponta e arvorezinhas-lanterna. */
export function island(r = 3, { grass = '#7ccf7a', rock = '#b5756a', trees = 3, treeColors = ['#ffb84d', '#ff7f6e', '#5bbfa8'] } = {}) {
  const parts = [], seg = 9;
  const top = new THREE.CylinderGeometry(r, r * 0.9, r * 0.22, seg), bottom = new THREE.ConeGeometry(r * 0.92, r * 1.5, seg, 3);
  bottom.rotateX(Math.PI);
  const p = bottom.attributes.position;
  for (let i = 0; i < p.count; i++) { const s = 1 + Math.sin(p.getY(i) * 7 / r + Math.atan2(p.getZ(i), p.getX(i)) * 3) * 0.13; p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); }
  bottom.translate(0, -r * 0.85, 0); top.translate(0, -r * 0.11, 0);
  parts.push(tint(top, grass), tint(bottom, rock));
  for (let i = 0; i < trees; i++) {
    const a = rand(0, 6.28), d = r * rand(0.35, 0.72), h = r * rand(0.35, 0.6), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const trunk = new THREE.CylinderGeometry(r * 0.03, r * 0.045, h, 5); trunk.translate(x, h / 2, z); parts.push(tint(trunk, '#7a4b4a'));
    const col = pick(treeColors);
    [1, 0.72].forEach((s, k) => { const c = new THREE.OctahedronGeometry(r * 0.24 * s); c.scale(1, 1.25, 1); c.rotateY(a + k); c.translate(x, h + r * 0.27 * k, z); parts.push(tint(c, col)); });
  }
  const m = new THREE.Mesh(merged(parts), vertexMat); m.castShadow = m.receiveShadow = true; return m;
}

/** Varal de bandeirinhas entre dois pontos. */
export function bunting(a, b, { n = 14, sag = 1, size = 0.42, colors = ['#ff5a5f', '#ffd23f', '#19b5a5', '#7a5cff', '#fff4e0'] } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), parts = [], pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, v = A.clone().lerp(B, t); v.y -= Math.sin(t * Math.PI) * sag; pts.push(v); }
  for (let i = 0; i < n; i++) {
    const p = pts[i].clone().lerp(pts[i + 1], 0.5), s = size, dir = pts[i + 1].clone().sub(pts[i]).setY(0).normalize();
    const g = new THREE.BufferGeometry(), w = (u, v) => [p.x + dir.x * u, p.y + v, p.z + dir.z * u];
    const q = [w(-s / 2, 0), w(s / 2, 0), w(s / 2, -s * 1.2), w(0, -s * 0.8), w(-s / 2, -s * 1.2)];
    g.setAttribute('position', new THREE.Float32BufferAttribute([q[0], q[3], q[1], q[1], q[3], q[2], q[0], q[4], q[3]].flat(), 3));
    parts.push(tint(g, colors[i % colors.length]));
  }
  const group = new THREE.Group(); group.add(new THREE.Mesh(merged(parts), vertexMat));
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#5b3a4a' })));
  return group;
}

/** Cata-vento: o colecionável do jogo. */
const pinGeo = (() => {
  const parts = [], cols = ['#ff5a5f', '#ffd23f', '#19b5a5', '#fff4e0'];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.05, 0.02, 0.42, 0, 0.36, 0.36, 0.02, 0, 0, 0.05, 0.36, 0.36, 0.02, 0.2, 0.1, 0.14], 3));
    g.rotateZ((i * Math.PI) / 2); parts.push(tint(g, cols[i]));
  }
  parts.push(tint(new THREE.IcosahedronGeometry(0.08), '#7a3b5a').translate(0, 0, 0.08));
  return merged(parts);
})();
const pinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.12, flatShading: true });
export function pinwheel(s = 1) { const m = new THREE.Mesh(pinGeo, pinMat); m.scale.setScalar(s); m.userData.pin = true; return m; }

/** Confete de papel em um único InstancedMesh. */
export class Confetti {
  constructor(scene, max = 420) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), max);
    this.mesh.frustumCulled = false; this.items = Array.from({ length: max }, () => ({ life: 0 })); this.i = 0; this.o = new THREE.Object3D(); this.c = new THREE.Color();
    this.items.forEach((_, i) => { this.o.scale.setScalar(0); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); this.mesh.setColorAt(i, this.c); });
    scene.add(this.mesh);
  }
  burst(x, y, z, { n = 14, speed = 4, colors = ['#ff5a5f', '#ffd23f', '#19b5a5', '#fff4e0', '#7a5cff'], up = 2, size = 1 } = {}) {
    for (let k = 0; k < n; k++) {
      const i = this.i++ % this.items.length, a = rand(0, 6.28), b = rand(-1, 1), r = Math.sqrt(1 - b * b) * speed * rand(0.4, 1);
      Object.assign(this.items[i], { life: rand(0.6, 1.2), x, y, z, vx: Math.cos(a) * r, vy: b * speed * 0.7 + up, vz: Math.sin(a) * r, r: rand(0, 6), s: size });
      this.mesh.setColorAt(i, this.c.set(pick(colors)));
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    this.items.forEach((p, i) => {
      if (p.life <= 0) return;
      p.life -= dt; const drag = Math.exp(-dt * 1.8);
      p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - 5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 9;
      this.o.position.set(p.x, p.y, p.z); this.o.rotation.set(p.r, p.r * 0.7, p.r * 0.3); this.o.scale.setScalar(p.life > 0 ? Math.min(1, p.life * 3) * p.s : 0);
      this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

let glowTex;
export function glow(color, size = 1, opacity = 0.8) {
  if (!glowTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }));
  s.scale.setScalar(size); return s;
}
const SHARED = new Set([cloudGeo, pinGeo]);
export function disposeScene(scene) {
  scene.traverse((o) => { if (o.geometry && !o.isSprite && !SHARED.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isSprite || o.isLine) o.material.dispose(); });
}
