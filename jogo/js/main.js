import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { createCombatSystem } from './combat.js?v=20261222z74';
import { buildJapaneseWorld, cenarioPraia, mapaUnico, mulherNoCastelo } from './world.js?v=20261222z74';
import { createEnemySystem } from './enemies.js?v=20261222z74';
import { createHorseMount } from './mount.js?v=20261222z74';
import { createPlayerSystem } from './player.js?v=20261222z74';
import { createCutscene } from './cutscene.js?v=20261222z74';
import { createRoninScene } from './ronin-scene.js?v=20261222z74';
import { createFinalScene } from './final-scene.js?v=20261222z74';
import { createFilmeScenes } from './filme-scenes.js?v=20261222z74';
import { saidaAudio } from './audio.js?v=20261222z74';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 6.2, 6.6);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
document.body.appendChild(renderer.domElement);

const world = buildJapaneseWorld(scene);
cenarioPraia(scene); mapaUnico(scene);
const caixasVida = [];
for (const [x, z] of [[-2, -105], [-36, -166], [-32, -166]]) {
  const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x22c55e, emissiveIntensity: 0.35 }));
  caixa.position.set(x, 0.45, z); scene.add(caixa); caixasVida.push(caixa);
}
let roninFinal = false;
// Primeiro ponto longe do inicio/corpos da cena: nao dispara ao nascer
const pontosNinja = [
  { x: -12, z: -26, feito: false }, { x: 8, z: -20, feito: false },
  { x: -12, z: -36, feito: false }, { x: 8, z: -48, feito: false },
  { x: -12, z: -60, feito: false }, { x: 8, z: -78, feito: false },
  { x: -12, z: -92, feito: false },
  { x: -12, z: -168, feito: false }, { x: 8, z: -168, feito: false }, { x: -2, z: -174, feito: false },
];
mulherNoCastelo(scene);
const player = createPlayerSystem(scene);
const horseMount = createHorseMount(scene);
const enemySystem = createEnemySystem(scene);
const combat = createCombatSystem(scene);

const btnHitbox = document.getElementById('btn-hitbox');
const btnMount = document.getElementById('btn-mount');
const btnPauseTop = document.getElementById('btn-reset-top');
const statusText = document.getElementById('status-text');
const endBanner = document.getElementById('end-banner');
const endTitle = document.getElementById('end-title');

let gameOver = false;
// Link direto para assistir sem jogar:
// ?cena=filme toca o minifilme "Samurai" inteiro em sequencia
// (abertura, cavalo, ponte, arrozais, muros, ronin, luta final e
// agradecimento, com creditos no fim; Pular vai para a proxima
// cena). ?cena=abertura|cavalo|ponte|arrozais|muros|ronin|luta|final
// toca so aquela cena e volta ao menu. Nenhum dos dois altera
// partida nem progressao de quem joga normalmente.
const cenaDireta = new URLSearchParams(location.search).get('cena');
const assistirCena = ['filme','abertura','cavalo','ponte','arrozais','muros','ronin','luta','final'].includes(cenaDireta) ? cenaDireta : null;
const modoFilme = cenaDireta === 'filme';
// Atalho de teste no jogo (nao e cena nem filme): ?atalho=castelo
// comeca jogando entre os muros, perto do segundo portao, sem a
// cena de abertura e sem jogar tudo do zero. As etapas anteriores
// contam como feitas; os ninjas de dentro dos muros continuam.
const atalhoCastelo = new URLSearchParams(location.search).get('atalho') === 'castelo';
function voltarAoMenu() { location.href = '../'; }
let jogoIniciado = !!window.__jogoIniciado; let paused = !jogoIniciado; // parado ate clicar em Jogar (flag cobre clique antes deste modulo carregar)
// Cena de abertura: roda uma vez ao clicar em Jogar; ao terminar ou
// pular, resetGame() deixa o estado limpo e o jogo comeca onde a
// luta da cena terminou, com os dois ninjas caidos no chao.
const cutscene = createCutscene(scene, player, camera, () => {
  if (modoFilme) { player.reset(); avancarFilme(); return; }
  if (assistirCena) { voltarAoMenu(); return; }
  resetGame();
  paused = false;
  syncPauseButtonUI();
});
let cenaJaRodou = false;
// Cena do ronin: uma vez por partida ao passar o portao do segundo
// muro. Nao reseta no restart apos morte (ja viu, nao repete).
// O ronin do gameplay (nasce em 0,-204 ao passar z=-120) fica
// escondido durante a cena: quem aparece e so o ator da cena, para
// nao ficarem dois ronin em quadro. No fim ele volta visivel, na
// mesma posicao, pronto para a luta.
function roninGameplay() {
  return enemySystem.enemies.find(e => e.kind === 'ronin');
}
function esconderRoninGameplay() {
  const r = roninGameplay();
  if (r) r.mesh.visible = false;
}
function mostrarRoninGameplay() {
  const r = roninGameplay();
  if (r) r.mesh.visible = true;
}
const roninScene = createRoninScene(scene, camera, () => {
  mostrarRoninGameplay();
  if (modoFilme) { avancarFilme(); return; }
  if (assistirCena) { voltarAoMenu(); return; }
  paused = false;
  syncPauseButtonUI();
});
function iniciarCenaRonin() {
  esconderRoninGameplay();
  roninScene.iniciar();
}
let cenaRoninJaViu = false;
// Cena final de agradecimento ao derrotar o ronin; depois dela,
// a tela de vitoria atual.
const finalScene = createFinalScene(scene, camera, () => {
  if (modoFilme) { mostrarCreditosFilme(); return; }
  if (assistirCena) { voltarAoMenu(); return; }
  showEnd('Você derrotou o ronin e resgatou a filha do chefe da vila! 🏯', '#fde047');
});
let cenaFinalJaViu = false;
// Cenas do minifilme: cavalo, ponte, arrozais, muros e luta final
// ficam so no filme e nos links diretos, sem disparar no jogo.
// Durante a cena os inimigos do gameplay somem para nao duplicar
// atores.
const cenasFilmeVistas = { cavalo: false, ponte: false, arrozais: false, muros: false };
let inimigosEscondidos = [];
function esconderInimigosGameplay() {
  inimigosEscondidos = enemySystem.enemies.map(e => [e, e.mesh.visible]);
  for (const e of enemySystem.enemies) e.mesh.visible = false;
}
function mostrarInimigosGameplay() {
  for (const [e, visivel] of inimigosEscondidos) e.mesh.visible = visivel;
  inimigosEscondidos = [];
}
const filmeScenes = createFilmeScenes(scene, player, horseMount, camera, () => {
  if (modoFilme) { avancarFilme(); return; }
  mostrarInimigosGameplay();
  if (assistirCena) { voltarAoMenu(); return; }
  paused = false;
  syncPauseButtonUI();
});
function iniciarCenaFilme(nome) {
  cenasFilmeVistas[nome] = true;
  paused = true;
  syncPauseButtonUI();
  esconderInimigosGameplay();
  filmeScenes.iniciar(nome, {});
}
// Minifilme "Samurai" (?cena=filme): todas as cenas em sequencia,
// sem jogar entre elas. Cada cena, ao terminar ou ser pulada,
// chama avancarFilme() pelo seu onFim e a proxima comeca na hora
// (musica de cada cena emendada na seguinte). Os inimigos do
// gameplay ficam escondidos o filme inteiro para nao duplicar
// atores; os corpos das cenas ficam no chao, como no jogo.
let filmeEtapa = -1;
const etapasFilme = [
  () => cutscene.iniciar(),
  () => filmeScenes.iniciar('cavalo', { direta: true }),
  () => filmeScenes.iniciar('ponte', { direta: true }),
  () => filmeScenes.iniciar('arrozais', { direta: true }),
  () => filmeScenes.iniciar('muros', { direta: true }),
  () => iniciarCenaRonin(),
  () => filmeScenes.iniciar('luta', { direta: true }),
  () => {
    filmeScenes.esconderRoninLuta(); // o corpo de cena sai; entra o da cena final
    player.mesh.position.set(0, 0.9, -201);
    finalScene.iniciar({ samurai: { x: 0, z: -201 }, ronin: null, player, horseMount });
  },
];
function avancarFilme() {
  filmeEtapa += 1;
  const etapa = etapasFilme[filmeEtapa];
  if (etapa) etapa();
}
// Creditos no fim do minifilme, com convite para jogar.
function mostrarCreditosFilme() {
  if (document.getElementById('creditos-filme')) return;
  const tela = document.createElement('div');
  tela.id = 'creditos-filme';
  tela.style.cssText = 'position:fixed;inset:0;z-index:97;display:flex;flex-direction:column;' +
    'align-items:center;justify-content:center;gap:14px;text-align:center;color:#fff;' +
    'font-family:sans-serif;background:linear-gradient(rgba(10,8,24,.72),rgba(10,8,24,.92));padding:24px';
  tela.innerHTML =
    '<style>@keyframes subirCreditos{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}' +
    '#creditos-filme .rolando{animation:subirCreditos 1.6s ease-out both}</style>' +
    '<div class="rolando" style="display:flex;flex-direction:column;gap:14px;align-items:center">' +
    '<div style="font-size:40px">⚔️ Samurai</div>' +
    '<div style="font-size:18px;opacity:.9">Um minifilme de ação</div>' +
    '<div style="font-size:17px;line-height:1.9;margin-top:10px">' +
    'Roteiro e direção: <b>Ranielli</b><br>Uma produção <b>Muse</b></div>' +
    '<div style="font-size:16px;max-width:460px;line-height:1.5;margin-top:8px">' +
    'Gostou da história? Agora é a sua vez: jogue e resgate a filha do chefe da vila!</div>' +
    '<button onclick="location.href=\'?v=20261222z74\'" style="font-size:20px;padding:14px 40px;border:0;' +
    'border-radius:12px;background:#b91c1c;color:#fff;min-width:280px">▶ Jogar agora</button>' +
    '<button onclick="location.href=\'?v=20261222z74&cena=filme\'" style="font-size:17px;padding:12px 40px;border:0;' +
    'border-radius:12px;background:rgba(255,255,255,.16);color:#fff;min-width:280px">🎬 Assistir de novo</button>' +
    '<button onclick="location.href=\'../\'" style="font-size:17px;padding:12px 40px;border:0;' +
    'border-radius:12px;background:rgba(255,255,255,.16);color:#fff;min-width:280px">🏠 Menu principal</button>' +
    '</div>';
  document.body.appendChild(tela);
}
function comecarJogo() {
  jogoIniciado = true;
  if (assistirCena) {
    // So a cena pedida no link; gameplay parado e volta ao menu no fim.
    paused = true;
    cenaJaRodou = true; cenaRoninJaViu = true; cenaFinalJaViu = true;
    if (modoFilme) {
      esconderInimigosGameplay();
      filmeEtapa = -1;
      avancarFilme();
    }
    else if (assistirCena === 'abertura') cutscene.iniciar();
    else if (['cavalo','ponte','arrozais','muros','luta'].includes(assistirCena)) filmeScenes.iniciar(assistirCena, { direta: true });
    else if (assistirCena === 'ronin') iniciarCenaRonin();
    else { player.mesh.position.set(-12.0, player.mesh.position.y, -190.0); finalScene.iniciar({ samurai: { x: -12.0, z: -190.0 }, ronin: null, player, horseMount }); }
    syncPauseButtonUI();
    return;
  }
  if (atalhoCastelo && !cenaJaRodou) {
    cenaJaRodou = true;
    for (const ponto of pontosNinja.slice(0, 7)) ponto.feito = true;
    player.mesh.position.set(8, player.mesh.position.y, -176);
    paused = false;
  } else if (!cenaJaRodou) {
    cenaJaRodou = true;
    paused = true; // gameplay parado durante a cena
    cutscene.iniciar();
  } else {
    paused = false;
  }
  syncPauseButtonUI();
}
window.addEventListener('jogo-iniciado', comecarJogo);
if (jogoIniciado) comecarJogo();

function syncPauseButtonUI() {
  if (!btnPauseTop) return;
  btnPauseTop.textContent = paused ? 'Retomar (P)' : 'Pausar (P)';
  btnPauseTop.classList.toggle('active', paused);
}

function togglePause() {
  if (gameOver || player.state.hp <= 0) return;
  paused = !paused;
  syncPauseButtonUI();
}

function handleToggleBoxes() {
  const active = combat.toggleBoxes();
  if (btnHitbox) btnHitbox.textContent = active ? 'Boxes: ON (H)' : 'Boxes: OFF (H)';
  if (btnHitbox) btnHitbox.classList.toggle('active', active);
}
btnHitbox && btnHitbox.addEventListener('click', handleToggleBoxes);

if (btnPauseTop) {
  btnPauseTop.addEventListener('click', togglePause);
}

function getGroundY() {
  return horseMount.state.mounted ? 1.86 : 0.9;
}

function showEnd(title, color) {
  gameOver = true;
  paused = !jogoIniciado;
  syncPauseButtonUI();
  endTitle.textContent = title;
  endTitle.style.color = color;
  endBanner.classList.add('show');
}

function resetGame() {
  gameOver = false;
  paused = !jogoIniciado;
  syncPauseButtonUI();
  player.reset();
  horseMount.resetMount(player.mesh, player.state);
  enemySystem.resetWaves();
  for (const ponto of pontosNinja) ponto.feito = false;
  roninFinal = false;
  cenaFinalJaViu = false;
  for (const caixa of caixasVida) caixa.visible = true;
  endBanner.classList.remove('show');
  const bn = document.getElementById('btn-next'); if (bn) bn.style.display = 'none';
}

resetGame();

// Destrava o audio no primeiro toque/clique (celular bloqueia som sem gesto)
window.addEventListener('pointerdown', () => {
  try {
    const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
    if (AC.state === 'suspended') AC.resume();
  } catch (e) {}
});


const keys = {};
const joyVector = { x: 0, y: 0 };

function triggerJump() {
  if (!gameOver && !paused && player.state.grounded) {
    player.state.vy = horseMount.state.mounted ? 10.5 : 9;
    player.state.grounded = false;
  }
}

function triggerMountToggle() {
  if (gameOver || paused || player.state.hp <= 0) return;
  const result = horseMount.toggleMount(player.mesh, player.state);
  if (result === 'mounted') {
    player.setFacing(player.state.facingX, player.state.facingZ);
  }
}

function triggerAttack() {
  if (gameOver || paused) return;
  player.requestAttack(horseMount.state.mounted);
  try { const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)()); const t0 = AC.currentTime; const o = AC.createOscillator(); const g = AC.createGain(); const f = AC.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(150 * 0.55, t0 + 0.28); f.type = 'bandpass'; f.frequency.value = 150 * 3.2; f.Q.value = 1.1; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.85, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32); o.connect(f); f.connect(g); g.connect(saidaAudio()); o.start(t0); o.stop(t0 + 0.35); } catch (e) {}
}

function updateMountButtonUI() {
  const ready = horseMount.canMount(player.mesh);
  const visible = horseMount.state.mounted || ready;

  btnMount.style.display = visible ? '' : 'none';
  btnMount.disabled = !visible || paused;
  btnMount.classList.toggle('ready', ready);
  btnMount.classList.toggle('mounted', horseMount.state.mounted);
  btnMount.textContent = horseMount.state.mounted ? 'DESCER' : 'CAVALO';
}

// --- JOYSTICK VIRTUAL ---
const joyBase = document.getElementById('joystick-base');
const joyKnob = document.getElementById('joystick-knob');
const maxRadius = 36;
let activePointerId = null;

function updateJoystick(clientX, clientY) {
  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);

  if (dist > maxRadius) {
    dx = (dx / dist) * maxRadius;
    dy = (dy / dist) * maxRadius;
  }

  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVector.x = dx / maxRadius;
  joyVector.y = dy / maxRadius;
}

function resetJoystick() {
  activePointerId = null;
  joyVector.x = 0;
  joyVector.y = 0;
  joyKnob.style.transform = 'translate(0px, 0px)';
}

joyBase.addEventListener('pointerdown', (e) => {
  if (paused) return;
  e.preventDefault();
  activePointerId = e.pointerId;
  joyBase.setPointerCapture(e.pointerId);
  updateJoystick(e.clientX, e.clientY);
});
joyBase.addEventListener('pointermove', (e) => {
  if (paused || e.pointerId !== activePointerId) return;
  e.preventDefault();
  updateJoystick(e.clientX, e.clientY);
});
joyBase.addEventListener('pointerup', (e) => {
  if (e.pointerId === activePointerId) resetJoystick();
});
joyBase.addEventListener('pointercancel', (e) => {
  if (e.pointerId === activePointerId) resetJoystick();
});

// --- BOTÕES DIREITOS ---
const btnJump = document.getElementById('btn-jump');
const btnAttack = document.getElementById('btn-attack');

btnMount.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (paused || (!horseMount.state.mounted && !horseMount.canMount(player.mesh))) return;
  btnMount.classList.add('active');
  triggerMountToggle();
});
btnMount.addEventListener('pointerup', () => btnMount.classList.remove('active'));
btnMount.addEventListener('pointercancel', () => btnMount.classList.remove('active'));

btnJump.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (paused) return;
  btnJump.classList.add('active');
  triggerJump();
});
btnJump.addEventListener('pointerup', () => btnJump.classList.remove('active'));
btnJump.addEventListener('pointercancel', () => btnJump.classList.remove('active'));

btnAttack.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (paused) return;
  btnAttack.classList.add('active');
  triggerAttack();
});
btnAttack.addEventListener('pointerup', () => btnAttack.classList.remove('active'));
btnAttack.addEventListener('pointercancel', () => btnAttack.classList.remove('active'));

// --- TECLADO ---
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyH') handleToggleBoxes();
  if (e.code === 'KeyR') resetGame();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (!paused) {
    if (e.code === 'KeyE' || e.code === 'KeyF') triggerMountToggle();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerJump();
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) triggerAttack();
    }
  }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let smoothCamZ = camera.position.z;
let smoothCamY = camera.position.y;

// Quanto da distancia da camera esta livre ate a primeira estrutura
// (casa, casarao, muro) entre o samurai e a camera. Retorna 1 quando
// livre; menor quando ha parede no caminho, para a camera recuar
// antes de entrar na casa e esconder o samurai. Estruturas distantes
// nao sao escondidas: so a posicao da camera muda.
function cameraFreeFraction(px, targetZ, distZ) {
  let free = 1;
  for (const [cx, cz, cr] of window.__colisores || []) {
    if (cr < 2.0) continue; // so estruturas grandes (casas), nao arvores/caixotes
    const r = cr + 0.7;
    const dx = px - cx;
    if (Math.abs(dx) >= r) continue;
    const dz = Math.sqrt(r * r - dx * dx);
    const entryZ = cz - dz; // borda da estrutura virada para o samurai
    if (entryZ > targetZ && entryZ < targetZ + distZ) {
      free = Math.min(free, (entryZ - targetZ) / distZ);
    }
  }
  for (const [wz, gates] of [[-150, [-12, 8]], [-182, [8]]]) {
    if (targetZ < wz && wz < targetZ + distZ && !gates.some(g => Math.abs(px - g) < 1.4)) {
      free = Math.min(free, (wz - 0.7 - targetZ) / distZ);
    }
  }
  return Math.max(0.28, Math.min(1, free));
}

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (finalScene.ativa) {
    finalScene.update(dt);
    world.updateChunks(player.mesh.position.x);
    world.sun.position.set(8, 14, -195);
    world.sun.target.position.set(0, 0, -202);
    world.sun.target.updateMatrixWorld();
    renderer.render(scene, camera);
    return;
  }

  if (roninScene.ativa) {
    esconderRoninGameplay(); // um ronin so: o ator da cena
    roninScene.update(dt);
    world.updateChunks(player.mesh.position.x);
    world.sun.position.set(8, 14, -195);
    world.sun.target.position.set(0, 0, -202);
    world.sun.target.updateMatrixWorld();
    renderer.render(scene, camera);
    return;
  }

  if (filmeScenes.ativa) {
    filmeScenes.update(dt);
    world.updateChunks(player.mesh.position.x);
    world.sun.position.set(player.mesh.position.x + 8, 14, player.mesh.position.z + 9);
    world.sun.target.position.set(player.mesh.position.x, 0, player.mesh.position.z);
    world.sun.target.updateMatrixWorld();
    renderer.render(scene, camera);
    return;
  }

  if (cutscene.ativa) {
    cutscene.update(dt);
    world.updateChunks(player.mesh.position.x);
    world.sun.position.set(player.mesh.position.x + 8, 14, player.mesh.position.z + 9);
    world.sun.target.position.set(player.mesh.position.x, 0, player.mesh.position.z);
    world.sun.target.updateMatrixWorld();
    renderer.render(scene, camera);
    return;
  }

  let isMoving = false;

  if (!gameOver && !paused) {
    let dirX = 0;
    let dirZ = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) dirX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dirX += 1;
    if (keys['KeyW']) dirZ -= 1;
    if (keys['KeyS']) dirZ += 1;

    if (Math.abs(joyVector.x) > 0.12) dirX = joyVector.x;
    if (Math.abs(joyVector.y) > 0.12) dirZ = joyVector.y;

    const moveSpeedX = horseMount.state.mounted ? 7.8 : 4.8;
    const moveSpeedZ = horseMount.state.mounted ? 5.6 : 3.6;

    isMoving = player.updateMovement(dt, dirX, dirZ, moveSpeedX, moveSpeedZ, getGroundY());
    for (const ponto of pontosNinja) {
      if (ponto.feito) continue;
      const dx = player.mesh.position.x - ponto.x, dz = player.mesh.position.z - ponto.z;
      if (dx * dx + dz * dz < 64) { ponto.feito = true; if (enemySystem.spawnExtra) enemySystem.spawnExtra(ponto.x, ponto.z); }
    }
    if (!roninFinal && player.mesh.position.z < -120) {
      roninFinal = true;
      enemySystem.spawnExtra(0, -204, 'ronin');
    }
    // portao do muro 1 so libera apos derrotar ninjas da vila e hortas
    // conta todo ninja vivo: fugir pro outro lado do muro nao libera o portao
    const vivos = enemySystem.enemies.filter(e => e.kind === 'ninja' && e.hp > 0);
    const faltamVila = pontosNinja.slice(0, 5).filter(p => !p.feito).length * 2 + vivos.filter(e => e.mesh.position.z > -66).length;
    const faltamHortas = pontosNinja.slice(5, 7).filter(p => !p.feito).length * 2 + vivos.filter(e => e.mesh.position.z <= -66 && e.mesh.position.z > -150).length;
    const ninjasAntes = faltamVila === 0 && faltamHortas === 0;
    const aviso = document.getElementById('aviso-bloqueio');
    const mostraAviso = (texto) => { if (aviso) { aviso.textContent = texto; aviso.style.display = 'block'; clearTimeout(window.__avisoT); window.__avisoT = setTimeout(() => aviso.style.display = 'none', 2500); } };
    if (faltamVila > 0 && player.mesh.position.z < -63.5) { player.mesh.position.z = -61.5; mostraAviso(`Derrote todos os ninjas da vila primeiro! Faltam ${faltamVila}.`); }
    if (!ninjasAntes && player.mesh.position.z < -148.5) {
      player.mesh.position.z = -146.5;
      if (faltamVila > 0) mostraAviso(`Derrote todos os ninjas da vila primeiro! Faltam ${faltamVila}.`);
      else if (faltamHortas > 0) mostraAviso(`Derrote todos os ninjas escondidos nas hortas primeiro! Faltam ${faltamHortas}.`);
      else mostraAviso('Derrote todos os ninjas da vila e das hortas primeiro!');
    }
    const faltamDentro = pontosNinja.slice(7).filter(p => !p.feito).length * 2 + vivos.filter(e => e.mesh.position.z <= -150).length;
    const ninjasDentro = faltamDentro === 0;
    if (!ninjasDentro && player.mesh.position.z < -180.5) { player.mesh.position.z = -178.5; mostraAviso(`Derrote todos os ninjas escondidos dentro dos muros primeiro! Faltam ${faltamDentro}.`); }
    // Portas dos portoes abrem girando de verdade ao completar a
    // etapa de cada muro (bloqueios e avisos continuam os mesmos):
    // primeiro muro (z=-150) apos vila+hortas; segundo muro
    // (z=-182) apos limpar dentro dos muros. As pontes nao tem
    // portas, so o bloqueio do rio. No restart as etapas voltam
    // e as portas fecham de novo.
    for (const portao of window.__portoes || []) {
      const liberado = portao.z === -150 ? ninjasAntes : ninjasDentro;
      const alvoAbertura = liberado ? 1 : 0;
      if (portao.abertura !== alvoAbertura) {
        portao.abertura = Math.max(0, Math.min(1, portao.abertura + (alvoAbertura ? dt : -dt) / 1.2));
        const folhaL = portao.grupo.getObjectByName('door-l');
        const folhaR = portao.grupo.getObjectByName('door-r');
        if (folhaL) folhaL.rotation.y = -1.9 * portao.abertura;
        if (folhaR) folhaR.rotation.y = 1.9 * portao.abertura;
      }
    }
    // Passou o portao do segundo muro: cena do ronin, uma vez por
    // partida. O jogo pausa e o controle volta de onde estava,
    // montado ou a pe (o samurai nao aparece na cena).
    if (!cenaRoninJaViu && ninjasDentro && player.mesh.position.z < -183.5) {
      cenaRoninJaViu = true;
      paused = true;
      syncPauseButtonUI();
      iniciarCenaRonin();
    }
    // No jogo, pegar o cavalo, atravessar a ponte, lutar nos
    // arrozais e entre os muros e lutar com o ronin acontecem
    // jogando, sem parar para cena: essas cenas ficam so no
    // minifilme (?cena=filme e links diretos).
    // rio bloqueia, exceto nas pontes
    if (Math.abs(player.mesh.position.z + 66) < 2.2 && Math.abs(player.mesh.position.x + 12) > 1.9 && Math.abs(player.mesh.position.x - 8) > 1.9) {
      player.mesh.position.z = player.mesh.position.z > -66 ? -63.8 : -68.2;
    }
    for (const caixa of caixasVida) {
      if (!caixa.visible) continue;
      caixa.rotation.y += dt * 2;
      const dx = player.mesh.position.x - caixa.position.x, dz = player.mesh.position.z - caixa.position.z;
      if (dx * dx + dz * dz < 1.2 && player.state.hp > 0 && player.state.hp < 100) {
        player.state.hp = Math.min(100, player.state.hp + 30); caixa.visible = false;
      }
    }
    // colisao com estruturas (circulos no chao)
    // Muros: so passa pelo vao dos portoes. Muro escalado 1,7
    // junto com os portoes: 1,1 m de profundidade, entao a faixa
    // de colisao de 1,1 m para cada lado cobre a espessura nova
    // mais o raio do jogador. Portao escalado 1,7: vao de ~3,6 m
    // (meio-vao 1,79 m; centro do jogador ate 1,4 m do eixo,
    // descontado o raio dele) e profundidade de 6,8 m, entao os
    // pilares colidem como retangulos dos dois lados do vao, na
    // profundidade inteira do portao.
    for (const [wz, gates] of [[-150, [-12, 8]], [-182, [8]]]) {
      if (Math.abs(player.mesh.position.z - wz) < 1.1 && !gates.some(g => Math.abs(player.mesh.position.x - g) < 1.4)) {
        player.mesh.position.z = player.mesh.position.z > wz ? wz + 1.1 : wz - 1.1;
      }
      for (const g of gates) {
        const dx = player.mesh.position.x - g, dz = player.mesh.position.z - wz;
        if (Math.abs(dx) >= 1.4 && Math.abs(dx) < 5.45 && Math.abs(dz) < 3.75) {
          const empurraX = 5.45 - Math.abs(dx), empurraVao = Math.abs(dx) - 1.4, empurraZ = 3.75 - Math.abs(dz);
          if (empurraZ <= empurraX && empurraZ <= empurraVao) {
            player.mesh.position.z = wz + (dz >= 0 ? 3.75 : -3.75);
          } else if (empurraVao <= empurraX) {
            player.mesh.position.x = g + (dx >= 0 ? 1.4 : -1.4);
          } else {
            player.mesh.position.x = g + (dx >= 0 ? 5.45 : -5.45);
          }
        }
      }
    }
    // Muro em volta do portaozinho do castelo (z=-210.8, trechos
    // de 2 m, 0,65 m de profundidade): so passa pelo vao do meio
    // (x de -1 a 1; centro do jogador ate 0,65 m do eixo,
    // descontado o raio dele), o mesmo vao por onde a filha sai
    // na cena final, que nao e afetada por esta colisao.
    if (Math.abs(player.mesh.position.z + 210.8) < 0.75 && Math.abs(player.mesh.position.x) >= 0.65 && Math.abs(player.mesh.position.x) < 15.4) {
      player.mesh.position.z = player.mesh.position.z > -210.8 ? -210.05 : -211.55;
    }
    // Laterais do castelo (x=+-15, de z=-210.8 ate o muro de
    // tras em z=-232): fecham as aberturas dos lados, so entra
    // pelo vao do portaozinho da frente.
    for (const sx of [-15, 15]) {
      if (Math.abs(player.mesh.position.x - sx) < 0.75 && player.mesh.position.z < -210.05 && player.mesh.position.z > -232.4) {
        player.mesh.position.x = player.mesh.position.x > sx ? sx + 0.75 : sx - 0.75;
      }
    }
    for (const [cx, cz, cr] of window.__colisores || []) {
      const dx = player.mesh.position.x - cx, dz = player.mesh.position.z - cz;
      const d2 = dx * dx + dz * dz, min = cr + 0.35;
      if (d2 < min * min && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        player.mesh.position.x = cx + dx / d * min;
        player.mesh.position.z = cz + dz / d * min;
      }
    }
    if (isMoving && horseMount.state.mounted) {
      window.__gallopT = (window.__gallopT || 0) + dt;
      if (window.__gallopT > 0.22) { window.__gallopT = 0;
        try { const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
          for (let h = 0; h < 2; h++) {
            const t0 = AC.currentTime + h * 0.07;
            const o = AC.createOscillator(); const g = AC.createGain();
            o.type = 'sine'; o.frequency.setValueAtTime(120, t0); o.frequency.exponentialRampToValueAtTime(55, t0 + 0.09);
            g.gain.setValueAtTime(0.6, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
            o.connect(g); g.connect(saidaAudio()); o.start(t0); o.stop(t0 + 0.12);
          }
        } catch (e) {}
      }
    }
    if (isMoving && player.state.grounded && !horseMount.state.mounted) {
      window.__stepT = (window.__stepT || 0) + dt;
      if (window.__stepT > 0.34) { window.__stepT = 0;
        try { const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
          const dur = 0.09, buf = AC.createBuffer(1, AC.sampleRate * dur, AC.sampleRate), ch = buf.getChannelData(0);
          for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
          const src = AC.createBufferSource(); src.buffer = buf;
          const px = player.mesh.position.x, pz = player.mesh.position.z;
          const naAreia = player.mesh.position.z > 0; // faixa da praia (sand em world.js)
          const noCascalho = !naAreia && Math.abs(pz) <= 4.3; // rua de cascalho; fora dela e terra
          const f = AC.createBiquadFilter();
          f.type = noCascalho ? 'bandpass' : 'lowpass';
          f.frequency.value = noCascalho ? 1800 + Math.random() * 900 : naAreia ? 500 + Math.random() * 200 : 350 + Math.random() * 150;
          f.Q.value = 0.8;
          const g = AC.createGain(); g.gain.value = noCascalho ? 0.16 : 0.20;
          src.connect(f); f.connect(g); g.connect(saidaAudio()); src.start();
        } catch (e) {}
      }
    }

    horseMount.syncHorseTransform(player.mesh, player.state);
    if (horseMount.state.mounted && isMoving) {
      for (const enemy of enemySystem.enemies) {
        if (enemy.hp <= 0) continue;
        const dx = enemy.mesh.position.x - player.mesh.position.x;
        const dz = enemy.mesh.position.z - player.mesh.position.z;
        if (dx * dx + dz * dz < 1.44 && (!enemy.trampleCd || enemy.trampleCd <= 0)) {
          enemy.hp -= 20; enemy.trampleCd = 0.8; enemy.hurtFeedbackTimer = 0.25;
          enemy.mesh.position.x += (dx >= 0 ? 1 : -1) * 1.7; enemy.mesh.position.z += (dz >= 0 ? 1 : -1) * 0.6;
          if (enemy.hp <= 0) enemySystem.startEnemyDeath(enemy);
        }
        if (enemy.trampleCd > 0) enemy.trampleCd -= dt;
      }
    }
    enemySystem.updateEnemies(dt, player.mesh, gameOver);
    for (const enemy of enemySystem.enemies) {
      if (enemy.hp <= 0 || enemy.ai !== 'chase') continue; // passo so andando (nao parado no cooldown/windup)
      const dx = enemy.mesh.position.x - player.mesh.position.x;
      const dz = enemy.mesh.position.z - player.mesh.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 7) continue;
      enemy.stepT = (enemy.stepT || Math.random() * 0.4) + dt;
      if (enemy.stepT > 0.42) { enemy.stepT = 0;
        try { const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
          const dur = 0.07, buf = AC.createBuffer(1, AC.sampleRate * dur, AC.sampleRate), ch = buf.getChannelData(0);
          for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
          const src = AC.createBufferSource(); src.buffer = buf;
          const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = enemy.kind === 'ronin' ? 700 : 1500; f.Q.value = 0.9;
          const g = AC.createGain(); g.gain.value = 0.24 * (1 - dist / 7);
          src.connect(f); f.connect(g); g.connect(saidaAudio()); src.start();
        } catch (e) {}
      }
    }
    combat.resolveBodyCollisions({
      playerMesh: player.mesh,
      playerState: player.state,
      enemies: enemySystem.enemies,
      isMounted: horseMount.state.mounted
    });
    horseMount.syncHorseTransform(player.mesh, player.state);
  }

  combat.updateBoxes({
    playerMesh: player.mesh,
    playerState: player.state,
    enemies: enemySystem.enemies,
    isMounted: horseMount.state.mounted
  });

  if (!paused) {
    player.updateTimersAndVisuals(dt, gameOver);
    player.updatePose(dt, isMoving, horseMount.state.mounted);

    if (!gameOver) {
      combat.resolveHits({
        playerMesh: player.mesh,
        playerState: player.state,
        enemies: enemySystem.enemies,
        onEnemyDefeated: (enemy) => enemySystem.startEnemyDeath(enemy),
        onDefeat: () => showEnd('Fim de Jogo', '#fca5a5'),
        isMounted: horseMount.state.mounted
      });

      if (!gameOver && roninFinal && !enemySystem.enemies.some(e => e.kind === 'ronin' && e.hp > 0)) {
        if (!cenaFinalJaViu) {
          cenaFinalJaViu = true;
          paused = true;
          syncPauseButtonUI();
          const roninCaido = enemySystem.enemies.find(e => e.kind === 'ronin');
          finalScene.iniciar({ samurai: { x: player.mesh.position.x, z: player.mesh.position.z }, ronin: roninCaido ? roninCaido.mesh : null, player, horseMount });
        } else {
          showEnd('Você derrotou o ronin e resgatou a filha do chefe da vila! 🏯', '#fde047');
        }
      }
    }
  }

  enemySystem.updateVisuals();
  updateMountButtonUI();

  const waveInfo = enemySystem.getWaveInfo();
  const comboLabel = player.state.attackTime > 0
    ? `${player.state.comboStep}/3`
    : (player.state.comboWindowTimer > 0 && player.state.comboStep > 0 && player.state.comboStep < 3 ? `próx ${player.state.comboStep + 1}/3` : '-');
  const mountLabel = horseMount.state.mounted
    ? 'Montado'
    : (horseMount.canMount(player.mesh) ? 'Cavalo perto (E)' : 'A pé');
  const pauseSuffix = paused ? ' | PAUSADO' : '';
  const castleWarn = (waveInfo.currentWave === 3 && player.mesh.position.x < 38) ? ' | ⚠ Vá para o castelo à direita →' : '';

  const mountSuffix = mountLabel === 'A pé' ? '' : ` | ${mountLabel}`;
  statusText.textContent =
    `HP ${player.state.hp} | Inimigos ${waveInfo.aliveCount}${mountSuffix} | Combo ${comboLabel}${pauseSuffix} | build 20261222z74`;

  const isMobilePortrait = window.innerHeight > window.innerWidth;
  const camTargetY = horseMount.state.mounted ? 1.85 : 1.3;
  const camTargetZ = player.mesh.position.z - 1.4;
  const distZ = isMobilePortrait ? 10.6 : 8.4;
  const distY = distZ * 0.577;

  const free = cameraFreeFraction(player.mesh.position.x, camTargetZ, distZ);
  const desiredCamZ = camTargetZ + distZ * free;
  // Ao passar pelo PORTAO (nao pelos muros em geral), a camera
  // sobe um pouco para ver do outro lado e volta depois de
  // passar. A subida e suave: maior bem no meio do portao e
  // caindo aos poucos ao se afastar dele, sem tranco. Vale
  // para os portoes das duas fileiras e o portaozinho do
  // castelo.
  let subidaPortao = 0;
  for (const [gx, gz] of [[-12, -150], [8, -150], [8, -182], [0, -210.8]]) {
    const dx = player.mesh.position.x - gx, dz = player.mesh.position.z - gz;
    subidaPortao = Math.max(subidaPortao, 2.4 * Math.exp(-(dx * dx + dz * dz) / 36));
  }
  // Recuando, sobe um pouco mais para olhar por cima da beirada do telhado
  const desiredCamY = camTargetY + distY * free + (1 - free) * 1.6 + subidaPortao;
  // Recua rapido para nao entrar na parede; volta devagar ao sair
  const alphaZ = 1 - Math.exp(-(desiredCamZ < smoothCamZ ? 18 : 5) * dt);
  const alphaY = 1 - Math.exp(-8 * dt);
  smoothCamZ += (desiredCamZ - smoothCamZ) * alphaZ;
  smoothCamY += (desiredCamY - smoothCamY) * alphaY;

  camera.position.set(player.mesh.position.x, smoothCamY, smoothCamZ);
  camera.lookAt(player.mesh.position.x, camTargetY, camTargetZ);

  world.updateChunks(player.mesh.position.x);
  world.sun.position.set(player.mesh.position.x + 8, 14, player.mesh.position.z + 9);
  world.sun.target.position.set(player.mesh.position.x, 0, player.mesh.position.z);
  world.sun.target.updateMatrixWorld();

  // Ultima palavra antes de desenhar: montado, samurai e cavalo
  // com exatamente a mesma direcao neste quadro, sem delay.
  if (horseMount.state.mounted) {
    horseMount.syncHorseTransform(player.mesh, player.state);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);
