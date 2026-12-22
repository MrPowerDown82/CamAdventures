// Transforma os 33 pontos do MediaPipe em um "corpo de jogo" estável.
// Unidade: 1 = comprimento do tronco. Imagem espelhada, y para cima, origem no quadril.
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export const REST = {
  head: [0, 1.5], shL: [-0.36, 1], shR: [0.36, 1], elL: [-0.58, 0.5], elR: [0.58, 0.5],
  haL: [-0.62, -0.02], haR: [0.62, -0.02], hiL: [-0.2, 0], hiR: [0.2, 0],
};
const IDX = { head: 0, shL: 11, shR: 12, elL: 13, elR: 14, haL: 15, haR: 16, hiL: 23, hiR: 24 };

export function newPose() {
  const j = {};
  for (const k in REST) j[k] = [...REST[k]];
  return { active: false, x: 0, drop: 0, lift: 0, crouch: 0, jumping: false, ducking: false,
    joints: j, legs: [0, 0], hands: [{ x: -0.62, y: -1.02 }, { x: 0.62, y: -1.02 }] };
}

/** Campos derivados, iguais para câmera e teclado. */
export function derive(p) {
  p.lift = Math.max(0, -p.drop);
  p.crouch = clamp(p.drop / 0.7, 0, 1);
  p.jumping = p.lift > 0.14;
  p.ducking = p.drop > 0.36;
  const cx = (p.joints.shL[0] + p.joints.shR[0]) / 2, cy = (p.joints.shL[1] + p.joints.shR[1]) / 2;
  p.hands[0].x = p.joints.haL[0] - cx; p.hands[0].y = p.joints.haL[1] - cy;
  p.hands[1].x = p.joints.haR[0] - cx; p.hands[1].y = p.joints.haR[1] - cy;
  return p;
}

export class BodyTracker {
  constructor() { this.pose = newPose(); this.base = null; this.lost = 99; this.lastX = null; }
  calibrate() { this.base = null; }

  update(lm, dt, aspect = 4 / 3) {
    const p = this.pose;
    if (!lm) { this.lost += dt; if (this.lost > 0.6) p.active = false; return p; }
    this.lost = 0; p.active = true;
    const pt = (i) => [(1 - lm[i].x) * aspect, 1 - lm[i].y];
    const vis = (i) => lm[i].visibility ?? 1;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const sh = mid(pt(11), pt(12));
    const shoulderW = Math.hypot(pt(11)[0] - pt(12)[0], pt(11)[1] - pt(12)[1]);
    const hipsOk = Math.min(vis(23), vis(24)) > 0.5;
    const hip = hipsOk ? mid(pt(23), pt(24)) : null;
    const rawScale = Math.max(0.04, hip ? Math.hypot(sh[0] - hip[0], sh[1] - hip[1]) : shoulderW * 1.45);
    this.lastX = sh[0] / aspect;

    if (!this.base) this.base = { x: sh[0], y: sh[1], s: rawScale };
    const b = this.base;
    const drop = (b.y - sh[1]) / b.s;
    // A linha de base só acompanha devagar, para um agachamento longo não virar "em pé".
    const still = Math.abs(drop) < 0.1;
    b.y = lerp(b.y, sh[1], 1 - Math.exp(-dt * (still ? 0.5 : 0.03)));
    if (still) b.s = lerp(b.s, rawScale, 1 - Math.exp(-dt * 0.6));

    p.drop = lerp(p.drop, drop, 0.7);
    p.x = lerp(p.x, clamp((sh[0] - b.x) / (b.s * 1.05), -1.15, 1.15), 0.55);

    const origin = hip ?? [sh[0], sh[1] - b.s];
    for (const k in IDX) {
      const i = IDX[k];
      let target;
      if (vis(i) > 0.35 && !(k.startsWith('hi') && !hip)) {
        const q = pt(i);
        target = [clamp((q[0] - origin[0]) / b.s, -2.2, 2.2), clamp((q[1] - origin[1]) / b.s, -1.6, 2.6)];
      } else target = REST[k];
      const c = p.joints[k];
      const a = clamp(0.3 + Math.hypot(target[0] - c[0], target[1] - c[1]) * 2.2, 0.3, 0.95); // suave parado, ágil em movimento
      c[0] = lerp(c[0], target[0], a); c[1] = lerp(c[1], target[1], a);
    }
    if (Math.min(vis(27), vis(28)) > 0.5) {
      const l = pt(27)[1], r = pt(28)[1], m = Math.min(l, r);
      p.legs[0] = lerp(p.legs[0], (l - m) / b.s, 0.5); p.legs[1] = lerp(p.legs[1], (r - m) / b.s, 0.5);
    } else p.legs[0] = p.legs[1] = 0;
    return derive(p);
  }
}

/** Associa detecções aos jogadores pela posição, sem trocar as cores no meio da prova. */
export function assign(dets, trackers, n) {
  const xs = dets.map((d) => 1 - (d[11].x + d[12].x) / 2);
  if (n === 1) {
    if (!dets.length) return [null];
    const ref = trackers[0].lastX ?? 0.5;
    let best = 0; xs.forEach((x, i) => { if (Math.abs(x - ref) < Math.abs(xs[best] - ref)) best = i; });
    return [dets[best]];
  }
  if (!dets.length) return [null, null];
  const ref = trackers.map((t, i) => t.lastX ?? (i ? 0.75 : 0.25));
  if (dets.length === 1) return Math.abs(xs[0] - ref[0]) <= Math.abs(xs[0] - ref[1]) ? [dets[0], null] : [null, dets[0]];
  const keep = Math.abs(xs[0] - ref[0]) + Math.abs(xs[1] - ref[1]);
  const swap = Math.abs(xs[1] - ref[0]) + Math.abs(xs[0] - ref[1]);
  return keep <= swap ? [dets[0], dets[1]] : [dets[1], dets[0]];
}
