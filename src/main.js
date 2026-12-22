import '@fontsource/bagel-fat-one/latin.css';
import '@fontsource-variable/figtree';
import * as THREE from 'three';
import { Input, COLORS } from './input.js';
import { Audio } from './audio.js';
import { Avatar } from './avatar.js';
import { baseScene, cloudSea, island, bunting, cloud, rand } from './world.js';
import { Voo } from './games/voo.js';
import { Moinho } from './games/moinho.js';
import { Trovao } from './games/trovao.js';
import { Vagalumes } from './games/vagalumes.js';

const $ = (s) => document.querySelector(s), ui = $('#ui');
const input = new Input($('#video'), $('#overlay')), audio = new Audio();
const renderer = new THREE.WebGLRenderer({ canvas: $('#stage'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

// ---------- dados das provas ----------
const fig = (d) => `<svg viewBox="0 0 40 40" fill="none" stroke="#3a1f3d" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const head = (x, y) => `<path d="M${x} ${y - 5}l4 5-4 5-4-5z" fill="#3a1f3d" stroke="none"/>`;
const FIG = {
  tilt: fig(head(20, 9) + '<path d="M20 15v11M7 13l26 10M20 26l-5 9M20 26l5 9"/>'), wings: fig(head(20, 15) + '<path d="M20 21v9M20 22 6 11M20 22l14-11M20 30l-4 6M20 30l4 6"/>'),
  jump: fig(head(20, 7) + '<path d="M20 13v10M20 15l-9-5M20 15l9-5M20 23l-7 5 3 5M20 23l7 5-3 5M9 38h22"/>'), duck: fig(head(18, 17) + '<path d="M18 23l-3 7 9-1-2 8M18 24l10 3M6 7h28"/>'),
  side: fig(head(14, 9) + '<path d="M14 15v11M14 18l-6 5M14 18l6 5M14 26l-4 9M14 26l5 9M26 20h9M31 15l5 5-5 5"/>'), hit: fig(head(20, 13) + '<path d="M20 19v10M20 21 9 10M20 21l11 5M20 29l-4 7M20 29l4 7"/><circle cx="7" cy="7" r="4"/>'),
  grab: fig(head(20, 14) + '<path d="M20 20v9M20 22l-11-7M20 22l11-7M20 29l-4 7M20 29l4 7"/><path d="M7 7v4M5 9h4M33 7v4M31 9h4" stroke-width="2.5"/>'),
};
const GAMES = [
  { G: Voo, name: 'Rota das Pipas', verb: 'Voar', col: '#5fd0e6', col2: '#a8ecf2', goals: [[350, 700, 1050], [400, 800, 1250], [450, 900, 1350]],
    icon: '<path d="M20 4 33 17 20 34 7 17zM20 4v30M7 17h26"/>', about: 'Seus braços viraram asas. Plane entre ilhas, junte cata-ventos e atravesse as argolas de rajada.',
    moves: [['tilt', 'Incline os braços abertos para virar'], ['wings', 'Erga os dois para subir, baixe para mergulhar']], keys: 'Teclado: setas' },
  { G: Moinho, name: 'Moinho Maluco', verb: 'Desviar', col: '#ffb45c', col2: '#ffd79a', goals: [[180, 330, 500], [200, 380, 560], [220, 430, 640]],
    icon: '<path d="M20 20 8 8v12zM20 20 32 8H20zM20 20l12 12V20zM20 20 8 32h12z"/>', about: 'O moinho saiu do controle. Escape das pás e da chuva de sacos de farinha.',
    moves: [['jump', 'Pule a pá amarela'], ['duck', 'Agache na pá roxa'], ['side', 'Saia de cima da sombra vermelha']], keys: 'Teclado: W pula, S agacha, A e D andam' },
  { G: Trovao, name: 'Batucada do Trovão', verb: 'Batucar', col: '#b79cff', col2: '#dccfff', goals: [[200, 450, 680], [500, 1100, 1650], [900, 1900, 2900]],
    icon: '<path d="M22 3 9 22h10l-3 15 15-21H21z"/>', about: 'Seis nuvens, dois braços, uma tempestade. Toque cada tambor no instante em que o anel fecha.',
    moves: [['hit', 'Leve a mão ao tambor quando o anel encostar nele'], ['grab', 'Dois anéis juntos: use as duas mãos']], keys: 'Mouse: move a mão; segure o clique para usar as duas' },
  { G: Vagalumes, name: 'Lanternas da Mata', verb: 'Iluminar', col: '#7fdc9d', col2: '#c4f3cf', goals: [[120, 240, 420], [200, 450, 800], [200, 450, 800]],
    icon: '<path d="M13 9h14M13 31h14M12 12c-5 5-5 11 0 16h16c5-5 5-11 0-16zM20 3v6M20 31v6"/>', about: 'Junte vaga-lumes nas mãos e leve cada cor à sua lanterna. Entregar vários de uma vez vale muito mais.',
    moves: [['grab', 'Encoste neles para que sigam sua mão'], ['side', 'Leve à lanterna da mesma cor'], ['hit', 'Fuja da mariposa: ela espalha tudo']], keys: 'Mouse move a mão, A e D andam' },
];
const LEVELS = ['Brisa', 'Rajada', 'Vendaval'], LSUB = ['Para aquecer', 'Já dá trabalho', 'Só para quem suar'];
let save = {}; try { save = JSON.parse(localStorage.getItem('vendaval') ?? '{}') || {}; } catch { /* começa do zero */ }
const persist = () => { try { localStorage.setItem('vendaval', JSON.stringify(save)); } catch { /* sem armazenamento */ } };
const ribbons = (n) => `<span class="ribbons" role="img" aria-label="${n} de 3 fitas">${[0, 1, 2].map((i) => `<i class="${i < n ? 'y' : ''}"></i>`).join('')}</span>`;

// ---------- cena da praça ----------
const hub = (() => {
  const scene = baseScene({ top: '#1f86a8', mid: '#8fd8cf', low: '#ffe2b0', sunPos: [5, 12, 9] });
  cloudSea(scene, { y: -7, color: '#ffeadb' });
  const isl = island(6.5, { trees: 0 }); isl.position.z = -2; scene.add(isl);
  for (let i = 0; i < 12; i++) { const m = i % 3 ? island(rand(1.6, 4.5), { trees: 4 }) : cloud(rand(1.2, 2.4)); m.position.set(i % 2 ? rand(9, 32) : rand(-34, -17), i % 2 ? rand(-4, 6) : rand(-5, 0), rand(-48, -18)); m.userData.f = rand(0, 6); m.userData.y = m.position.y; scene.add(m); }
  scene.add(bunting([-7, 5, -5], [7, 5.4, -5], { n: 20, sag: 1.2 }));
  const avatars = [new Avatar(0, scene), new Avatar(1, scene)], camera = new THREE.PerspectiveCamera(46, 1, 0.1, 400);
  camera.position.set(0, 2.6, 9);
  const cam = new THREE.Vector3(), look = new THREE.Vector3(0, 1.6, 0), lk = new THREE.Vector3();
  return { scene, camera, avatars, frame(dt, t) {
    const S = state.name, off = S === 'title' ? -2.3 : S === 'brief' ? -0.4 : 0;
    cam.set(off, S === 'hub' ? 3.5 : 2.4, S === 'hub' ? 9.5 : 7.4); lk.set(off, S === 'hub' ? 2.6 : 1.5, 0); if (S === 'result') { cam.set(-0.6, 2.7, 7.8); lk.set(-0.6, 2.3, 0); }
    camera.position.lerp(cam, 1 - Math.exp(-dt * 3)); look.lerp(lk, 1 - Math.exp(-dt * 3)); camera.lookAt(look);
    scene.children.forEach((m) => { if (m.userData.f !== undefined) m.position.y = m.userData.y + Math.sin(t * 0.6 + m.userData.f) * 0.35; });
    avatars.forEach((a, i) => { a.setVisible(i < input.n); if (i < input.n) a.update(input.players[i], dt, { x: input.n === 1 ? input.players[0].x * 0.6 : (i ? 1.3 : -1.3) + input.players[i].x * 0.4, front: true }); });
  } };
})();

// ---------- HUD ----------
const v3 = new THREE.Vector3(); let photos = [], wantPhoto = null, lastPhoto = -99, hintUntil = 0;
const api = {
  audio,
  score(v) { $('#score').textContent = v; },
  combo(v) { const c = $('#combo'); c.classList.toggle('on', v >= 5); if (v >= 5) c.textContent = `${v} seguidos`; },
  pop(text, pos, cam, kind) {
    v3.copy(pos).project(cam); const e = document.createElement('div'); e.className = `pop ${kind}`; e.textContent = text;
    e.style.left = `${Math.min(92, Math.max(8, (v3.x + 1) * 50))}%`; e.style.top = `${Math.min(85, Math.max(18, (1 - v3.y) * 50))}%`; $('#pops').append(e); setTimeout(() => e.remove(), 900);
  },
  hint(text, sec) { const h = $('#hint'); h.textContent = text; h.classList.add('on'); hintUntil = performance.now() + sec * 1000; },
  photo(caption) { const t = performance.now() / 1000; if (photos.length < 12 && t - lastPhoto > 7) { lastPhoto = t; wantPhoto = caption; } },
};
/** Fotos ficam só na memória da página. Sem câmera, registra a cena do jogo. */
function snap(caption) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 480; c.height = 360;
  const cam = input.mode === 'camera', src = cam ? input.video : renderer.domElement, w = cam ? src.videoWidth : src.width, h = cam ? src.videoHeight : src.height, k = Math.max(480 / w, 360 / h);
  if (cam) { g.translate(480, 0); g.scale(-1, 1); }
  g.drawImage(src, (480 - w * k) / 2, (360 - h * k) / 2, w * k, h * k); photos.push({ caption, url: c.toDataURL('image/jpeg', 0.86) });
  audio.fx('photo'); const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}

// ---------- telas ----------
let state = { name: 'title' }, game = null, festival = null, dwellLock = 0;
function show(name, html, extra = {}) {
  state = { name, t: 0, ...extra }; ui.innerHTML = html; dwellLock = 0.7;
  $('#hud').hidden = !['play', 'count'].includes(name); $('#cam').hidden = input.mode !== 'camera' || !['calib', 'count', 'play', 'pause'].includes(name); $('#cam').classList.toggle('big', name === 'calib');
}
const act = {}; // ações chamadas por data-a
ui.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; audio.unlock(); audio.fx('select'); const [a, v] = b.dataset.a.split(':'); act[a](v, b); });

act.title = (err) => {
  festival = null;
  show('title', `<section class="title"><h1>Vendaval</h1><p>A Festa dos Ventos</p>
  ${typeof err === 'string' && err ? `<div class="err" role="alert">${err}</div>` : '<div class="lead">Pule, agache, voe e batuque com o corpo inteiro. A câmera transforma você em uma criatura-pipa.</div>'}
  <div class="row"><button class="btn" data-a="camera">Jogar com a câmera</button><button class="btn alt" data-a="keys">Teclado e mouse</button></div>
  <p class="note">A imagem da câmera é analisada neste computador e não é enviada nem gravada. Afaste-se uns 2 metros e libere espaço em volta.</p></section>`);
};
act.keys = () => { input.mode = 'keys'; act.players(1); act.hub(); };
act.camera = async (_, b) => {
  document.querySelectorAll('#ui button').forEach((x) => (x.disabled = true)); b.textContent = 'Abrindo a câmera…';
  try { await input.startCamera(); act.calib(); }
  catch (e) {
    console.error(e);
    act.title({ NotAllowedError: 'A câmera está bloqueada. Libere o acesso no ícone ao lado do endereço e tente de novo.', NotFoundError: 'Nenhuma câmera encontrada. Conecte uma ou jogue com teclado e mouse.', NotReadableError: 'Outro programa está usando a câmera. Feche-o e tente de novo.' }[e.name] ?? 'Não deu para carregar o rastreamento do corpo. Verifique a internet e tente de novo.');
  }
};
act.calib = () => {
  input.calibrate();
  show('calib', `<div class="center" style="align-content:end;padding-bottom:4vh"><div class="slab"><h2>${input.n > 1 ? 'Fiquem' : 'Fique'} em pé, no seu lugar</h2><p id="ctext">Apareça da cabeça ao quadril, com os braços soltos.</p><div class="meter"><i></i></div></div></div>`, { hold: 0 });
};
act.players = async (n) => { n = +n; if (n !== input.n) await input.setPlayers(n); };
act.toggle = async () => {
  if (input.mode !== 'camera') return act.title('O modo para dois precisa da câmera: cada pessoa controla uma criatura.');
  await act.players(input.n === 1 ? 2 : 1); act.calib();
};
act.hub = () => {
  if (game) { game.dispose(); game = null; } festival = null; input.scheme = 'hands'; if (audio.name !== 'hub') audio.play('hub');
  const total = Object.values(save).reduce((a, s) => a + (s.r || 0), 0);
  show('hub', `<section class="hub"><h2>Para onde sopra o vento?</h2><div class="corner">${total} de 36 fitas</div>
  <svg class="line" viewBox="0 0 100 14" preserveAspectRatio="none"><path d="M0 2Q50 16 100 1" fill="none" stroke="#3a1f3d" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>
  <div class="kites">${GAMES.map((g, i) => `<button class="kite" data-a="brief:${i}" aria-label="${g.name}"><svg class="k" viewBox="0 0 100 116" preserveAspectRatio="none"><path d="M50 0 100 45 50 104 0 45z" fill="${g.col}"/><path d="M50 0v104L0 45z" fill="${g.col2}"/><path class="fill" d="M50 0 100 45 50 104 0 45z" fill="#ffd23f"/><path class="edge" d="M50 0 100 45 50 104 0 45z" fill="none" stroke="#3a1f3d" stroke-width="2"/><path d="M50 104l-7 5v7l14-7v7l-7-12" fill="#ff5a5f"/></svg>
    <span class="in"><svg viewBox="0 0 40 40" fill="none" stroke="#3a1f3d" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${g.icon}</svg><h3>${g.name}</h3>${ribbons(Math.max(0, ...LEVELS.map((_, l) => save[`${g.G.id}${l}`]?.r || 0)))}</span></button>`).join('')}</div>
  <div class="foot"><button class="btn alt" data-a="toggle">${input.n === 1 ? 'Jogar em dupla' : 'Jogar sozinho'}</button><button class="btn" data-a="festival">Festival: as quatro provas</button></div></section>`);
};
act.brief = (i) => {
  const g = GAMES[i];
  show('brief', `<article class="brief"><h2>${g.name}</h2><p>${g.about}</p><ul class="moves">${g.moves.map(([f, t]) => `<li>${FIG[f]}<b>${t}</b></li>`).join('')}</ul>${input.mode === 'keys' ? `<p><b>${g.keys}</b></p>` : ''}</article>
  <div class="levels">${LEVELS.map((l, k) => { const s = save[`${g.G.id}${k}`]; return `<button class="btn" data-a="play:${i}.${k}">${l}<small>${s ? `Recorde: ${s.s}` : LSUB[k]}</small></button>`; }).join('')}<button class="btn alt" data-a="hub">Voltar</button></div>`);
};
act.festival = () => { festival = { i: 0, total: 0 }; act.play('0.1'); };
act.play = (arg) => {
  const [i, l] = arg.split('.').map(Number); if (game) game.dispose();
  photos = []; lastPhoto = -99; wantPhoto = null; $('#pops').innerHTML = ''; game = new GAMES[i].G(api, l, input.n); game.i = i; input.scheme = game.scheme; input.calibrate(); audio.stop();
  api.score(0); api.combo(0); show('count', `<div class="center"><div class="slab"><h2>${GAMES[i].name}</h2></div></div>`, { n: 4 }); resize();
};
function begin() { const t0 = audio.play(game.song); game.start?.(t0); show('play', ''); }
function finish() {
  const g = GAMES[game.i], key = `${g.G.id}${game.level}`, goals = g.goals[game.level].map((v) => v * (input.n > 1 ? 1.6 : 1)), score = game.score, r = goals.filter((v) => score >= v).length, old = save[key], rec = !old || score > old.s;
  save[key] = { s: Math.max(score, old?.s ?? 0), r: Math.max(r, old?.r ?? 0) }; persist();
  const again = `play:${game.i}.${game.level}`; let next = `<button class="btn" data-a="${again}">Jogar de novo</button>`, extra = '';
  if (festival) { festival.total += score; festival.i++; if (festival.i < GAMES.length) next = `<button class="btn" data-a="play:${festival.i}.1">Próxima: ${GAMES[festival.i].name}</button>`; else { extra = `<p><b>Festival completo: ${festival.total} pontos</b></p>`; festival = null; } }
  game.dispose(); game = null; $('#hint').classList.remove('on'); audio.play('hub', 1.6); audio.fx('win'); input.scheme = 'hands';
  const step = Math.max(1, photos.length / 4), chosen = photos.length <= 4 ? photos : [0, 1, 2, 3].map((k) => photos[Math.floor(k * step)]);
  show('result', `<section class="result"><div class="photos">${chosen.map((p, i) => `<a class="photo" style="--r:${[-3, 2, -1.5, 3][i]}deg;--i:${i}" href="${p.url}" download="vendaval-${i + 1}.jpg" title="Baixar foto"><img src="${p.url}" alt="${p.caption}"><span>${p.caption}</span></a>`).join('')}</div>
  <div class="sum"><h3>${r === 3 ? 'O vento é seu!' : r === 2 ? 'Que ventania!' : r === 1 ? 'Bons ventos!' : 'Foi só uma brisa'}</h3><div class="big">${score}</div>${ribbons(r)}<p>${rec && old ? 'Novo recorde! ' : ''}${r < 3 ? `Próxima fita com ${Math.ceil(goals[r])} pontos` : 'Todas as fitas desta prova'}</p>${extra}</div>
  <div class="go">${next}<button class="btn alt" data-a="hub">Voltar à praça</button></div></section>`);
}
function pause(why) { if (state.name !== 'play') return; audio.pause(true); show('pause', `<div class="center"><div class="slab"><h2>${why ?? 'Pausa'}</h2><p id="ptext">${why ? 'O jogo continua assim que todos aparecerem na câmera.' : 'Respire um pouco.'}</p><div class="row"><button class="btn" data-a="resume">Continuar</button><button class="btn alt" data-a="quit">Sair da prova</button></div></div></div>`, { auto: !!why, ok: 0 }); }
act.resume = () => { audio.pause(false); show('play', ''); };
act.quit = () => { audio.pause(false); audio.stop(); act.hub(); };

// ---------- mãos como cursor ----------
const curs = [0, 1, 2, 3].map((i) => { const e = document.createElement('i'); e.style.setProperty('--c', COLORS[i >> 1]); $('#cursors').append(e); return { e, x: innerWidth / 2, y: innerHeight, on: false }; });
const dwell = new WeakMap();
function cursors(dt) {
  const menu = input.mode === 'camera' && ['title', 'hub', 'brief', 'result', 'pause'].includes(state.name);
  curs.forEach((c, i) => {
    const p = input.players[i >> 1], h = p?.hands[i % 2]; c.on = !!(menu && p?.active && h.y > -0.6);
    if (h) { const k = 1 - Math.exp(-dt * 16); c.x += ((0.5 + h.x / 2.3) * innerWidth - c.x) * k; c.y += ((0.6 - h.y * 0.55) * innerHeight - c.y) * k; }
    c.e.classList.toggle('on', c.on); c.e.style.transform = `translate(${c.x}px,${c.y}px)`;
  });
  dwellLock -= dt; if (!menu) return;
  for (const b of ui.querySelectorAll('button[data-a]')) {
    const r = b.getBoundingClientRect(), over = dwellLock <= 0 && curs.some((c) => c.on && c.x > r.left && c.x < r.right && c.y > r.top && c.y < r.bottom);
    const v = Math.max(0, (dwell.get(b) ?? 0) + (over ? dt / 1.25 : -dt * 2)); dwell.set(b, v); b.style.setProperty('--p', Math.min(1, v)); b.classList.toggle('on', over);
    if (v >= 1) { dwell.set(b, 0); b.click(); return; }
  }
}

// ---------- ciclo principal ----------
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight, false); for (const c of [hub.camera, game?.camera]) if (c) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); } }
addEventListener('resize', resize);
addEventListener('keydown', (e) => { if (e.code === 'Escape') state.name === 'play' ? pause() : state.name === 'pause' ? act.resume() : ['brief', 'result'].includes(state.name) && act.hub(); if (e.code === 'KeyM') audio.setMuted(!audio.muted); if (e.code === 'KeyC') input.calibrate(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

let last = performance.now(), time = 0;
function tick(dt) {
  time += dt; state.t = (state.t ?? 0) + dt; input.update(dt); audio.tick();
  const P = input.players;
  if (state.name === 'calib') {
    const up = input.allActive && P.every((p) => p.hands.every((h) => h.y < -0.3) && Math.abs(p.drop) < 0.15); state.hold = up ? state.hold + dt : Math.max(0, state.hold - dt);
    $('.meter i').style.width = `${Math.min(100, (state.hold / 1.8) * 100)}%`; $('#ctext').textContent = up ? 'Isso, parado aí…' : input.allActive ? 'Solte os braços ao lado do corpo.' : input.n > 1 ? 'Preciso ver as duas pessoas, lado a lado.' : 'Apareça da cabeça ao quadril, com os braços soltos.';
    if (state.hold > 1.8) { input.calibrate(); audio.fx('go'); act.hub(); }
  } else if (state.name === 'count') {
    game.intro(dt, P); game.frame(dt); const n = 4 - Math.floor(state.t / 0.95);
    if (n !== state.n) { state.n = n; if (n > 0) { ui.innerHTML = `<div class="center"><div class="count">${n}</div></div>`; audio.fx('count'); } else { audio.fx('go'); begin(); } }
  } else if (state.name === 'play') {
    game.step(dt, P); $('#time').textContent = Math.ceil(game.left); $('#timebar').style.transform = `scaleX(${game.left / game.duration})`;
    state.gone = input.allActive ? 0 : (state.gone ?? 0) + dt; if (performance.now() > hintUntil) $('#hint').classList.remove('on');
    if (game.done) finish(); else if (state.gone > 1.8) pause('Cadê você?');
  } else if (state.name === 'pause' && state.auto) { state.ok = input.allActive ? state.ok + dt : 0; if (state.ok > 1.2) act.resume(); }
  cursors(dt); if (!game) hub.frame(dt, time);
  const S = game ?? hub; renderer.render(S.scene, S.camera);
  if (wantPhoto && game) { snap(wantPhoto); wantPhoto = null; }
}
function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; tick(dt); requestAnimationFrame(loop); }
if (import.meta.env.DEV) window.__v = { renderer, input, audio, act, tick, get game() { return game; }, get state() { return state; }, get photos() { return photos; } };
act.title(); resize(); requestAnimationFrame(loop);
