// Robô de teste (só em desenvolvimento): import('/test/bot.js') no console.
import { derive } from '/src/body.js';
const V = window.__v, real = V.input.update.bind(V.input);
const hand = (p, q, x, y) => { const k = q ? 'haR' : 'haL', e = q ? 'elR' : 'elL', c = p.joints; for (const [n, tx, ty] of [[k, x, 1 + y], [e, x / 2 + (q ? 0.2 : -0.2), 1 + y / 2]]) { c[n][0] += (tx - c[n][0]) * 0.3; c[n][1] += (ty - c[n][1]) * 0.3; } };
const brains = {
  voo(p, g, i) { const q = g.p[i], it = g.items.filter((o) => !o.used && ['pin', 'ring'].includes(o.type) && g.dist - o.d < -2).sort((a, b) => a.d - b.d)[0]; const dx = it ? it.x - q.x : 0, dy = it ? it.y - q.y : 0, t = Math.max(-0.5, Math.min(0.5, dx * 0.5)), u = Math.max(-0.5, Math.min(0.5, dy * 0.5)); hand(p, 0, -1.3, u + t); hand(p, 1, 1.3, u - t); },
  moinho(p, g, i) {
    let drop = 0; for (const a of g.arms) { const d = a.t - a.lead; if (Math.abs(d) < 0.25) drop = a.high ? 0.6 : -0.4; } p.drop += (drop - p.drop) * 0.4;
    const bad = g.sacks.filter((s) => s.p === i).map((s) => (s.x - g.home[i]) / g.lane); const to = bad.length ? [0, -1, 1].find((l) => bad.every((b) => Math.abs(b - l) > 0.5)) ?? 0 : 0; p.x += (to - p.x) * 0.12;
  },
  trovao(p, g, i) { const D = [[-0.95, 0.78], [0.95, 0.78], [-1.32, 0.02], [1.32, 0.02], [-1.02, -0.68], [1.02, -0.68]]; [0, 1].forEach((q) => { const n = g.notes.find((o) => !o.dead && o.p === i && o.d % 2 === q); if (n && n.t - g.t < 0.12) hand(p, q, ...D[n.d]); else hand(p, q, q ? 0.5 : -0.5, 0.1); }); },
  vagalumes(p, g, i) { [0, 1].forEach((q) => { const held = g.held[i][q], n = held.length; const L = g.lanterns, x = g.x[i]; let to; if (n >= 3) to = L[held[0].c]; else { const f = g.flies.filter((o) => !o.held).sort((a, b) => Math.hypot(a.m.position.x - x - (q ? 0.7 : -0.7), a.m.position.y - 2) - Math.hypot(b.m.position.x - x - (q ? 0.7 : -0.7), b.m.position.y - 2))[0]; to = f && { x: f.m.position.x, y: f.m.position.y }; } if (!to) return; if (n >= 3 || q === 0) p.x += (Math.max(-1, Math.min(1, (to.x - (q ? 0.6 : -0.6) - g.home[i]) / g.range)) - p.x) * 0.05; const dx = (to.x - x) / 0.8, dy = (to.y - 2.08) / 0.8, k = Math.min(1, 1.15 / Math.hypot(dx, dy)); hand(p, q, dx * k, dy * k); }); },
};
let on = false;
V.input.update = (dt) => { real(on ? 0 : dt); if (!on || !V.game) return; V.input.players.forEach((p, i) => { p.active = true; brains[V.game.constructor.id](p, V.game, i); derive(p); }); };
export async function play(i, l, { n = 1, until = 999, fast = i !== 2 } = {}) {
  V.input.n = n; V.act.play(`${i}.${l}`); on = true; let score = 0, best = 0;
  while (V.game && V.game.t < until) { if (fast) { const R = V.renderer, draw = R.render; R.render = () => {}; for (let k = 0; k < 120 && V.game && V.game.t < until; k++) { V.tick(1 / 60); score = V.game?.score ?? score; best = V.game?.best ?? best; } R.render = draw; } else { score = V.game.score; best = V.game.best; } await new Promise((r) => setTimeout(r, fast ? 0 : 50)); }
  if (until === 999) on = false;
  return { i, l, n, score, best, state: V.state.name, photos: V.photos.length };
}
