import test from 'node:test';
import assert from 'node:assert/strict';
import { BodyTracker, assign } from '../src/body.js';

function person({ cx = 0.5, dy = 0, raise = 0, hips = 1 } = {}) {
  const lm = Array.from({ length: 33 }, () => ({ x: cx, y: 0.5, visibility: 0 }));
  const put = (i, x, y, v = 1) => (lm[i] = { x: cx + x, y: y + dy, visibility: v });
  put(0, 0, 0.2); put(11, 0.07, 0.3); put(12, -0.07, 0.3); put(13, 0.1, 0.42); put(14, -0.1, 0.42);
  put(15, 0.11, 0.55 - raise); put(16, -0.11, 0.55 - raise); put(23, 0.04, 0.55, hips); put(24, -0.04, 0.55, hips);
  return lm;
}
const run = (t, o, n = 10) => { let p; for (let i = 0; i < n; i++) p = t.update(person(o), 1 / 30); return p; };

for (const hips of [1, 0]) {
  test(`pulo, agachamento e passo (quadril visível: ${hips})`, () => {
    const t = new BodyTracker();
    let p = run(t, { hips }, 30);
    assert.ok(!p.jumping && !p.ducking && Math.abs(p.x) < 0.02);
    p = run(t, { hips, dy: -0.07 }); assert.ok(p.jumping && !p.ducking);
    p = run(t, { hips, dy: 0.14 }); assert.ok(p.ducking && !p.jumping);
    run(t, { hips }, 30);
    p = run(t, { hips, cx: 0.35 }); assert.ok(p.x > 0.5, 'espelhado: ir para a esquerda da imagem = direita na tela');
  });
}
test('agachar por 3 s continua agachado', () => {
  const t = new BodyTracker(); run(t, {}, 30);
  assert.ok(run(t, { dy: 0.14 }, 90).ducking);
});
test('mãos erguidas ficam acima dos ombros', () => {
  const t = new BodyTracker(); const p = run(t, { raise: 0.45 }, 30);
  assert.ok(p.hands[0].y > 0.5 && p.hands[1].y > 0.5 && p.hands[0].x < 0 && p.hands[1].x > 0);
});
test('jogador perdido fica inativo', () => {
  const t = new BodyTracker(); run(t, {});
  for (let i = 0; i < 30; i++) t.update(null, 1 / 30);
  assert.equal(t.pose.active, false);
});
test('dois jogadores não trocam de identidade', () => {
  const ts = [new BodyTracker(), new BodyTracker()], a = person({ cx: 0.75 }), b = person({ cx: 0.25 });
  assert.deepEqual(assign([a, b], ts, 2), [a, b]);
  assert.deepEqual(assign([b, a], ts, 2), [a, b]);
  assert.deepEqual(assign([b], ts, 2), [null, b]);
});
