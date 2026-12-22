import { BodyTracker, assign, newPose, derive, lerp, clamp } from './body.js';

const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
export const COLORS = ['#ff5a5f', '#19b5a5'];

export class Input {
  constructor(video, overlay) {
    this.video = video; this.overlay = overlay; this.mode = 'keys'; this.n = 1;
    this.trackers = [new BodyTracker(), new BodyTracker()];
    this.sim = [newPose(), newPose()];
    this.keys = new Set(); this.mouse = { x: 0, y: -1, both: false }; this.scheme = 'hands';
    this.lastVideoT = -1; this.lastDetect = 0;
    addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && e.target === document.body) e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    addEventListener('mousemove', (e) => { this.mouse.x = (e.clientX / innerWidth) * 2 - 1; this.mouse.y = 1 - (e.clientY / innerHeight) * 2; });
    addEventListener('mousedown', () => (this.mouse.both = true));
    addEventListener('mouseup', () => (this.mouse.both = false));
  }
  get players() { return (this.mode === 'camera' ? this.trackers.map((t) => t.pose) : this.sim).slice(0, this.n); }
  get allActive() { return this.players.every((p) => p.active); }

  async startCamera() {
    if (this.mode === 'camera') return;
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: { ideal: 30 }, facingMode: 'user' }, audio: false });
    try {
      this.video.srcObject = stream;
      await this.video.play();
      const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
      const files = await FilesetResolver.forVisionTasks(new URL('wasm', document.baseURI).href);
      const make = (delegate) => PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: this.n,
        minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
      this.landmarker = await make('GPU').catch(() => make('CPU'));
    } catch (e) {
      stream.getTracks().forEach((t) => t.stop());
      this.video.srcObject = null;
      throw e;
    }
    this.mode = 'camera';
  }
  async setPlayers(n) {
    this.n = n;
    this.trackers.forEach((t) => { t.lastX = null; t.calibrate(); });
    if (this.landmarker) await this.landmarker.setOptions({ numPoses: n });
  }
  calibrate() { this.trackers.forEach((t) => t.calibrate()); }

  update(dt) { this.mode === 'camera' ? this.#camera() : this.#keyboard(dt); }

  #camera() {
    const v = this.video;
    if (v.readyState < 2 || v.currentTime === this.lastVideoT) return;
    this.lastVideoT = v.currentTime;
    const now = performance.now(), dt = Math.min(0.2, (now - this.lastDetect) / 1000);
    this.lastDetect = now;
    const res = this.landmarker.detectForVideo(v, now);
    const found = assign(res.landmarks, this.trackers, this.n);
    for (let i = 0; i < this.n; i++) this.trackers[i].update(found[i], dt, v.videoWidth / v.videoHeight);
    this.#draw(found);
  }
  #draw(found) {
    const c = this.overlay, g = c.getContext('2d'), v = this.video;
    if (c.width !== 320) { c.width = 320; c.height = Math.round((320 * v.videoHeight) / v.videoWidth); }
    g.save(); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(v, 0, 0, c.width, c.height);
    g.lineWidth = 5; g.lineCap = 'round';
    found.forEach((lm, i) => {
      if (!lm) return;
      g.strokeStyle = COLORS[i];
      for (const [a, b] of BONES) {
        if (Math.min(lm[a].visibility ?? 1, lm[b].visibility ?? 1) < 0.4) continue;
        g.beginPath(); g.moveTo(lm[a].x * c.width, lm[a].y * c.height); g.lineTo(lm[b].x * c.width, lm[b].y * c.height); g.stroke();
      }
    });
    g.restore();
  }

  #keyboard(dt) {
    const k = this.keys, on = (...c) => c.some((x) => k.has(x)), m = this.mouse;
    this.sim.forEach((p) => {
      p.active = true;
      const ax = (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0);
      p.x = this.scheme === 'hands' && !ax ? lerp(p.x, 0, dt * 1.5) : clamp(p.x + ax * dt * 4, -1, 1);
      // Pulo com arco balístico, agachamento enquanto a tecla estiver presa.
      if (p.vy === undefined) { p.vy = 0; p.air = 0; }
      if (on('KeyW', 'Space') && p.air <= 0) p.vy = 2.5;
      p.air += p.vy * dt; p.vy -= 6.2 * dt;
      if (p.air <= 0) { p.air = 0; p.vy = 0; }
      const duck = on('KeyS') && p.air === 0 ? 0.65 : 0;
      p.drop = p.air > 0 ? -p.air : lerp(Math.max(0, p.drop), duck, 1 - Math.exp(-dt * 14));
      const j = p.joints; let L, R;
      if (this.scheme === 'fly') {
        const tilt = (on('ArrowRight', 'KeyD') ? 1 : 0) - (on('ArrowLeft', 'KeyA') ? 1 : 0);
        const up = (on('ArrowUp', 'KeyW') ? 1 : 0) - (on('ArrowDown', 'KeyS') ? 1 : 0);
        p.x = 0; p.drop = 0; p.air = 0;
        L = [-1.35, 1 + up * 0.5 + tilt * 0.5]; R = [1.35, 1 + up * 0.5 - tilt * 0.5];
      } else {
        const hx = Math.abs(m.x * 2.1), hy = 1 + m.y * 1.35 + 0.1, rest = [0.62, 0];
        const act = [Math.min(hx, 1.3), hy], left = m.x < 0;
        const l = left || m.both ? act : rest, r = !left || m.both ? act : rest;
        L = [-l[0], l[1]]; R = r;
      }
      const a = 1 - Math.exp(-dt * 18);
      const set = (key, v) => { j[key][0] = lerp(j[key][0], v[0], a); j[key][1] = lerp(j[key][1], v[1], a); };
      set('haL', L); set('haR', R);
      set('elL', [(L[0] - 0.36) / 2 - 0.12, (L[1] + 1) / 2 - 0.08]); set('elR', [(R[0] + 0.36) / 2 + 0.12, (R[1] + 1) / 2 - 0.08]);
      derive(p);
    });
  }
}
