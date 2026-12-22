// Trilha e efeitos 100% sintetizados. As melodias foram escritas para este jogo.
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
// Padrões de 16 passos por compasso. Baixo/melodia: graus da escala; '.' = pausa.
const SONGS = {
  hub:  { bpm: 104, root: 57, scale: [0, 2, 4, 7, 9], chords: [0, -5, -3, -7], kick: 'x..x..x...x...x.', hat: '..x...x...x...x.', snare: '......x.......x.', bass: '0..0..2...1..2..', lead: ['4...5.7...5.4...', '2...4.2...1.....', '4...5.7...9.7...', '5.4.2...4.......'], wave: 'triangle' },
  voo:  { bpm: 132, root: 62, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 2, -3, -5], kick: 'x..x..x.x..x..x.', hat: 'x.xxx.xxx.xxx.xx', snare: '....x.......x...', bass: '0.00..4.0.00..5.', lead: ['7..9..8.7..4....', '6..7..9.8.......', '11..9..8.7.8.9..', '7...4...2.4.....'], wave: 'square' },
  moinho: { bpm: 122, root: 55, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 0, 5, 3], kick: 'x...x...x...x...', hat: '..x...x...x...x.', snare: '...x..x....x..x.', bass: '0...4...0...4...', lead: ['7.6.4.2.4...7...', '8.7.6.4.6.......', '9.8.7.6.7...4...', '2.4.6.4.3.......'], wave: 'sawtooth' },
  trovao: { bpm: 118, root: 52, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, -4, 3, -2], kick: 'x..x..x.x..x....', hat: 'x.x.x.x.x.x.x.x.', snare: '....x.......x..x', bass: '0..0..0.4..3..1.', lead: ['4...7...6...4.3.', '2...4...........', '7...9...8...7.6.', '4...2...4.......'], wave: 'sawtooth' },
  vagalumes: { bpm: 92, root: 59, scale: [0, 2, 3, 7, 9], chords: [0, 5, -2, 3], kick: 'x.......x..x....', hat: '....x.......x...', snare: '................', bass: '0.....2...4.....', lead: ['5.....7...6.....', '4...2.....4.....', '7.....9...7.6...', '5.......2.......'], wave: 'sine' },
};
export class Audio {
  constructor() { this.muted = false; this.song = null; }
  unlock() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
      this.master = c.createGain(); const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
      this.music = c.createGain(); this.sfx = c.createGain(); this.music.gain.value = 0.42; this.sfx.gain.value = 0.7; this.music.connect(this.master); this.sfx.connect(this.master);
      const d = c.createDelay(1), f = c.createGain(); d.delayTime.value = 0.29; f.gain.value = 0.3; this.echo = c.createGain(); this.echo.gain.value = 0.35; this.echo.connect(d); d.connect(f).connect(d); d.connect(this.music);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
      this.setMuted(this.muted);
    }
    if (this.ctx.state === 'suspended' && !this.paused) this.ctx.resume();
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.9; }
  pause(p) { this.paused = p; if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); }
  get now() { return this.ctx ? this.ctx.currentTime : performance.now() / 1000; }
  play(name, delay = 0.12) {
    const s = SONGS[name]; this.song = s; this.name = name; this.step = 0; this.t0 = this.now + delay; this.spb = 60 / s.bpm; this.intensity = 1; return this.t0;
  }
  stop() { this.song = null; this.name = null; }
  /** Chamado a cada quadro: agenda notas com 150 ms de folga. */
  tick() {
    const s = this.song; if (!s || !this.ctx || this.paused) return;
    const d = this.spb / 4;
    // Ao voltar de uma aba oculta, pula os passos perdidos em vez de tocá-los juntos.
    const behind = Math.floor((this.now - this.t0) / d); if (behind - this.step > 8) this.step = behind;
    while (this.t0 + this.step * d < this.now + 0.15) {
      const t = this.t0 + this.step * d, i = this.step % 16, bar = Math.floor(this.step / 16), ch = s.chords[Math.floor(bar / 2) % 4];
      const note = (deg, oct = 0) => { const L = s.scale.length; return s.root + ch + s.scale[((deg % L) + L) % L] + 12 * (Math.floor(deg / L) + oct); };
      if (s.kick[i] === 'x') this.#drum(t, 120, 45, 0.16, 0.8);
      if (s.hat[i] === 'x') this.#hiss(t, 0.035, 7500, 0.13);
      if (s.snare[i] === 'x') { this.#hiss(t, 0.12, 1800, 0.3); this.#drum(t, 210, 150, 0.08, 0.2); }
      if (s.bass[i] !== '.') this.#tone(t, hz(note(+s.bass[i], -2)), d * 2.2, 'triangle', 0.42, this.music);
      if (i % 8 === 4) [0, 2, 4].forEach((k) => this.#tone(t, hz(note(k, 0)), d * 3, 'triangle', 0.07, this.music));
      if (bar >= 2) { const m = this.#cell(s.lead[bar % 4], i); if (m !== null && bar % 8 !== 7) this.#tone(t, hz(note(m, 0)), d * 2.6, s.wave, s.wave === 'sine' ? 0.22 : 0.1, this.music, true); }
      this.step++;
    }
  }
  #cell(p, i) {
    // "11" ocupa dois passos; converte uma vez e guarda.
    this.cells ??= {}; const c = (this.cells[p] ??= (() => { const out = []; for (let k = 0; k < p.length; k++) { if (p[k] === '.') out.push(null); else if (/\d/.test(p[k + 1] ?? '')) { out.push(+(p[k] + p[k + 1]), null); k++; } else out.push(+p[k]); } return out; })());
    return c[i] ?? null;
  }
  #tone(t, f, dur, type, vol, out, echo) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = Math.min(9000, f * 5);
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(q).connect(g).connect(out); if (echo) g.connect(this.echo); o.start(t); o.stop(t + dur + 0.02); return o;
  }
  #drum(t, a, b, dur, vol, out = this.music) { const o = this.#tone(t, a, dur, 'sine', vol, out); o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dur); }
  #hiss(t, dur, freq, vol, out = this.music, type = 'highpass') {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }
  fx(name, k = 0) {
    if (!this.ctx || this.paused) return;
    const t = this.now, S = this.sfx, T = (d, n, dur, w, v) => this.#tone(t + d, hz(n), dur, w, v, S);
    const penta = [0, 2, 4, 7, 9];
    const up = (i) => 76 + penta[i % 5] + 12 * Math.floor((i % 10) / 5);
    ({
      pin: () => { T(0, up(k), 0.16, 'triangle', 0.35); T(0.05, up(k) + 7, 0.2, 'sine', 0.22); },
      ring: () => [0, 4, 7, 12].forEach((n, i) => T(i * 0.045, 69 + n, 0.3, 'triangle', 0.28)),
      good: () => { T(0, 72, 0.12, 'triangle', 0.3); T(0.07, 79, 0.2, 'triangle', 0.3); },
      hit: () => { this.#drum(t, 170, 40, 0.3, 0.8, S); this.#hiss(t, 0.22, 700, 0.5, S, 'lowpass'); },
      whoosh: () => this.#hiss(t, 0.35, 900, 0.22, S, 'bandpass'),
      drum: () => { this.#drum(t, 130 + k * 28, 60 + k * 14, 0.28, 0.9, S); this.#hiss(t, 0.05, 2500, 0.3, S); },
      miss: () => this.#drum(t, 90, 60, 0.12, 0.25, S),
      thunder: () => { this.#hiss(t, 1.1, 320, 1, S, 'lowpass'); this.#drum(t, 80, 28, 0.8, 0.7, S); },
      select: () => { T(0, 74, 0.1, 'triangle', 0.3); T(0.08, 81, 0.24, 'triangle', 0.3); },
      count: () => T(0, 69, 0.18, 'triangle', 0.45),
      go: () => [69, 73, 76, 81].forEach((n) => T(0, n, 0.55, 'triangle', 0.22)),
      photo: () => { this.#hiss(t, 0.04, 3000, 0.45, S); this.#hiss(t + 0.09, 0.05, 2000, 0.35, S); },
      deposit: () => { for (let i = 0; i < Math.min(8, k + 2); i++) T(i * 0.06, up(i), 0.3, 'sine', 0.3); },
      win: () => [[0, 69], [0.14, 73], [0.28, 76], [0.42, 81], [0.7, 78], [0.84, 81]].forEach(([d, n]) => { T(d, n, 0.4, 'triangle', 0.3); T(d, n - 12, 0.4, 'square', 0.06); }),
    })[name]?.();
  }
}
