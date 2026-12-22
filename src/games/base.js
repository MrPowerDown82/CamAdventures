import * as THREE from 'three';
import { Avatar } from '../avatar.js';
import { Confetti, disposeScene } from '../world.js';

export class Game {
  constructor(api, level, n) {
    this.api = api; this.level = level; this.n = n; this.t = 0; this.score = 0; this.shake = 0; this.streak = 0; this.best = 0; this.done = false;
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    this.camPos = new THREE.Vector3(0, 3, 8); this.camLook = new THREE.Vector3(0, 1.6, 0);
  }
  setup(scene) {
    this.scene = scene; this.confetti = new Confetti(scene);
    this.avatars = Array.from({ length: this.n }, (_, i) => new Avatar(i, scene));
  }
  add(points, pos, text, kind = '') {
    this.score = Math.max(0, this.score + points); this.api.score(this.score);
    if (pos) this.api.pop(text ?? (points > 0 ? `+${points}` : `${points}`), pos, this.camera, kind || (points < 0 ? 'bad' : ''));
  }
  combo(ok) { this.streak = ok ? this.streak + 1 : 0; this.best = Math.max(this.best, this.streak); this.api.combo(this.streak); }
  hitFx(pos) { this.shake = 1; this.api.audio.fx('hit'); this.confetti.burst(pos.x, pos.y, pos.z, { n: 18, colors: ['#fff4e0', '#e8d5c0'] }); }
  get left() { return Math.max(0, this.duration - this.t); }
  step(dt, players) { this.t += dt; this.update(dt, players); if (this.t >= this.duration) this.done = true; this.frame(dt); }
  /** Usado também na contagem regressiva, com o mundo ainda parado. */
  frame(dt) {
    this.shake = Math.max(0, this.shake - dt * 3); this.confetti.update(dt);
    const s = this.shake * 0.16;
    this.camera.position.lerp(this.camPos, 1 - Math.exp(-dt * 6)); this.camera.lookAt(this.camLook);
    this.camera.position.x += (Math.random() - 0.5) * s; this.camera.position.y += (Math.random() - 0.5) * s;
  }
  dispose() { disposeScene(this.scene); }
}
