// Cena de abertura do filme samurai2 (~41 s, botão Pular), cenas 1 e 2
// do roteiro: o guarda puxa o barco para a areia e ajuda a filha a
// descer, os dois avancam da praia para a vila, os ninjas encurralam,
// o guarda protege e cai, ela grita, e o samurai sai de uma das casas
// da vila para ajudar. Usa só elementos que já estão no jogo: o barco
// da praia, a rua da vila, o samurai (o próprio jogador), clones do
// ninja.glb, a mulher.glb e o guarda ashigaru (assets/guarda.glb).
// Ao terminar ou pular, chama onFim(): o jogo comeca no mesmo ponto
// da luta e os dois ninjas derrubados e o guarda continuam caidos
// no chao (atores da cena, fora do sistema de inimigos e dos blocos).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { saidaAudio } from './audio.js?v=20261222z73';
import { attachKatanaToRightHand } from './katana.js?v=20261222z73';

const MULHER_URL = new URL('../../assets/mulher.glb?v=20261222z73', import.meta.url).href;
const NINJA_URL = new URL('../../assets/ninja.glb?v=20261222z73', import.meta.url).href;
// Guarda ashigaru aprovado; sem o arquivo no repo, cai para um
// ninja recolorido de azul (mesmo fallback da cena final).
const GUARDA_URL = new URL('../../assets/guarda.glb?v=20261222z73', import.meta.url).href;
const DURACAO = 46.4;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const trecho = (t, a, b) => clamp01((t - a) / (b - a));
const suave = (v) => v * v * (3 - 2 * v);
const mistura = (a, b, v) => a + (b - a) * v;

function ator(template, clips, escala, yBase) {
  const modelo = cloneSkeleton(template);
  modelo.scale.setScalar(escala);
  modelo.position.y = yBase;
  modelo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const grupo = new THREE.Group();
  grupo.add(modelo);
  const mixer = new THREE.AnimationMixer(modelo);
  const actions = {};
  for (const [nome, clip] of Object.entries(clips)) actions[nome] = mixer.clipAction(clip);
  for (const nome of ['attack', 'impact', 'death', 'jump']) {
    if (actions[nome]) { actions[nome].setLoop(THREE.LoopOnce, 1); actions[nome].clampWhenFinished = true; }
  }
  return { grupo, modelo, mixer, actions, atual: null, yBase, grupoY: 0.9, posAnt: null, offsetYaw: 0, orientado: false };
}

function tocar(a, nome, fade = 0.18) {
  const proxima = a.actions[nome] || a.actions[nome?.toLowerCase()] ||
    a.actions[nome ? nome[0].toUpperCase() + nome.slice(1) : ''];
  if (!proxima) return;
  if (proxima === a.atual) {
    // Mesma acao de novo: so garante peso cheio rodando,
    // sem reiniciar nem fade nela mesma (sem T-pose).
    proxima.enabled = true;
    if (proxima.getEffectiveWeight() < 1) {
      proxima.stopFading(); proxima.setEffectiveWeight(1);
    }
    if (!proxima.isRunning() && !proxima.paused) {
      proxima.reset().setEffectiveWeight(1).play();
    }
    return;
  }
  proxima.reset().setEffectiveWeight(1).play();
  if (a.atual) a.atual.fadeOut(fade);
  a.atual = proxima;
  a.clipe = (nome || '').toLowerCase(); // p/ altura dos pes por clipe
}

// Locomocao sem deslize: mede a velocidade real do deslocamento
// neste quadro e ajusta o ritmo do clipe (walk/run) a ela, em vez
// de tocar o clipe numa velocidade fixa enquanto o corpo desliza
// em outra. velNatural = velocidade (m/s) em que o clipe foi
// gravado (timeScale 1). Parado, volta para idle.
function andar(a, dt, clip, velNatural) {
  if (!a) return;
  const p = a.grupo.position;
  let velocidade = 0;
  if (a.posAnt && dt > 0) {
    velocidade = Math.hypot(p.x - a.posAnt.x, p.z - a.posAnt.z) / dt;
  }
  a.posAnt = { x: p.x, z: p.z };
  if (velocidade < 0.12) { tocar(a, 'idle'); return; }
  tocar(a, clip);
  const acao = a.atual;
  if (acao) acao.timeScale = Math.max(0.45, Math.min(3.2, velocidade / velNatural));
}
const VEL_NINJA = 1.35; // walk do ninja em timeScale 1 (jogo: 1.4 p/ ~1.9 m/s)
const VEL_MULHER_WALK = 1.0;
const VEL_MULHER_RUN = 2.4;
const VEL_GUARDA_WALK = 1.4; // walk do ashigaru em timeScale 1
// Ponto onde o guarda cai, na frente dela, e fica caido na vila
const GUARDA_CAI = [-13.1, -19.7];

export function createCutscene(scene, player, camera, onFim) {
  // --- atores (carregam em paralelo; a cena espera ficarem prontos) ---
  let mulher = null;
  let guarda = null;
  let guardaNovo = false; // ashigaru (sem clipe de morte: tomba o corpo)
  let cenaTerminada = false; // p/ o guarda cair ja caido se carregar tarde
  const ninjas = [];
  let prontos = false;
  let mulherAnimada = false;
  const loader = new GLTFLoader();
  let faltam = 3;
  const carregou = () => { if (--faltam === 0) prontos = true; };

  loader.load(MULHER_URL, (gltf) => {
    const clips = {};
    for (const clip of gltf.animations) clips[clip.name] = clip;
    mulherAnimada = !!(clips.Walk || clips.walk);
    // Mulher do kit: origem no chao, clipes Idle/Walk/Run, ~1,77 m
    // em escala 1; escala 0,90 deixa ~1,59 m, proporcional ao pai
    // e ao samurai. Modelo antigo estatico: sem clipes, parada.
    mulher = ator(gltf.scene, clips, mulherAnimada ? 0.9 : 0.9, 0);
    mulher.grupoY = mulherAnimada ? 0 : 0.95; // nova: origem no chao; antiga: origem no centro
    mulher.grupo.visible = false;
    scene.add(mulher.grupo);
    carregou();
  }, undefined, carregou);

  loader.load(NINJA_URL, (gltf) => {
    const clips = {};
    for (const clip of gltf.animations) clips[clip.name] = clip;
    for (let i = 0; i < 3; i++) {
      const n = ator(gltf.scene, clips, 1.02, -0.9);
      n.modelo.rotation.y = Math.PI / 2; // mesmo ajuste dos inimigos do jogo
      // Ninja do kit sem espada no modelo: katana de codigo na mao
      attachKatanaToRightHand(n.modelo, {
        scale: 0.92, position: new THREE.Vector3(-0.085, 0, 0.11),
        rotation: new THREE.Euler(Math.PI / 2, 0, 0), cabo: 0.15,
      });
      // Com o modelo girado, o grupo olha +X com yaw 0 (convencao dos
      // inimigos); sem este desconto o ninja anda de lado, caranguejo.
      n.offsetYaw = -Math.PI / 2;
      n.noChao = true; // pes no piso real (rua/grama), sem flutuar
      n.grupo.visible = false;
      scene.add(n.grupo);
      ninjas.push(n);
    }
    carregou();
  }, undefined, carregou);

  // Guarda que acompanha a filha: ashigaru (origem no chao, escala
  // 1, clipes Idle/Walk/Run) ou, sem guarda.glb no repo, um ninja
  // azul recolorido (origem no centro, clipe death p/ a queda).
  function montarGuarda(gltf, novo) {
    const clips = {};
    for (const clip of gltf.animations) clips[clip.name] = clip;
    guardaNovo = novo;
    guarda = novo ? ator(gltf.scene, clips, 1.0, 0) : ator(gltf.scene, clips, 1.02, -0.9);
    if (!novo) {
      guarda.modelo.rotation.y = Math.PI / 2;
      guarda.offsetYaw = -Math.PI / 2;
      guarda.modelo.traverse((o) => {
        if (o.isMesh) { o.material = o.material.clone(); o.material.color.setHex(0x44557a); }
      });
    }
    guarda.grupoY = novo ? 0 : 0.9;
    guarda.grupo.rotation.order = 'YXZ'; // tombo da queda em torno do eixo do olhar
    guarda.grupo.visible = false;
    scene.add(guarda.grupo);
    if (cenaTerminada) deixarGuardaCaido();
    carregou();
  }
  loader.load(GUARDA_URL, (gltf) => montarGuarda(gltf, true), undefined,
    () => loader.load(NINJA_URL, (gltf) => montarGuarda(gltf, false), undefined, carregou));

  // Pose final do guarda derrubado, no ponto onde caiu. Ashigaru
  // nao tem clipe de morte: o corpo tomba para tras (rotation.x com
  // ordem YXZ gira em torno do eixo horizontal perpendicular ao
  // olhar) e fica deitado; o fallback usa o clipe death do ninja.
  function deixarGuardaCaido() {
    if (!guarda) return;
    pos(guarda, GUARDA_CAI[0], GUARDA_CAI[1], GUARDA_CAI[0], GUARDA_CAI[1] - 5, true);
    guarda.grupo.visible = true;
    if (guardaNovo) {
      guarda.grupo.rotation.x = -Math.PI / 2 + 0.06; // de costas no chao
      guarda.grupo.position.y = 0.16; // espessura do corpo, sem afundar
      tocar(guarda, 'idle', 0.01);
    } else {
      guarda.grupo.rotation.x = 0;
      guarda.grupo.position.y = 0.9;
      const morte = guarda.actions.death || guarda.actions.Death;
      if (morte) {
        if (guarda.atual && guarda.atual !== morte) guarda.atual.stop();
        morte.reset().setLoop(THREE.LoopOnce, 1);
        morte.clampWhenFinished = true;
        morte.play();
        morte.time = Math.max(0, morte.getClip().duration - 0.01);
        guarda.atual = morte;
        guarda.mixer.update(0);
      }
    }
  }

  // --- interface da cena: legenda, grito, botão Pular, fade ---
  const legenda = document.createElement('div');
  legenda.style.cssText = 'position:fixed;left:50%;bottom:5%;transform:translateX(-50%);z-index:95;' +
    'width:min(88vw,540px);box-sizing:border-box;background:rgba(0,0,0,.6);color:#fff;' +
    'padding:10px 16px;border-radius:12px;font-family:sans-serif;font-size:17px;' +
    'line-height:1.35;text-align:center;display:none';
  // Caixa de dialogo so aparece com texto: sem fala, sem caixa.
  const mostrarLegenda = (texto) => {
    legenda.textContent = texto || '';
    legenda.style.display = legenda.textContent.trim() ? 'block' : 'none';
  };
  const btnPular = document.createElement('button');
  btnPular.textContent = 'Pular ⏭';
  btnPular.style.cssText = 'position:fixed;right:16px;top:16px;z-index:96;background:rgba(0,0,0,.55);' +
    'color:#fff;border:1px solid rgba(255,255,255,.5);padding:10px 18px;border-radius:12px;' +
    'font-family:sans-serif;font-size:16px;display:none';
  const fade = document.createElement('div');
  fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:94;display:none';
  document.body.append(legenda, btnPular, fade);

  let ativa = false;
  let dtAtual = 0.016;
  let t = 0;
  let espera = 0;
  const eventos = new Set();

  function somGrito(agudo = 1, volume = 0.5) {
    // Grito sintetizado curto, no mesmo espírito dos sons do jogo
    try {
      const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
      const t0 = AC.currentTime;
      const o = AC.createOscillator(); const g = AC.createGain(); const f = AC.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(880 * agudo, t0);
      o.frequency.exponentialRampToValueAtTime(1320 * agudo, t0 + 0.12);
      o.frequency.exponentialRampToValueAtTime(740 * agudo, t0 + 0.45);
      f.type = 'bandpass'; f.frequency.value = 1600 * agudo; f.Q.value = 1.4;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(volume, t0 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      o.connect(f); f.connect(g); g.connect(saidaAudio());
      o.start(t0); o.stop(t0 + 0.55);
    } catch (e) {}
  }


  // --- musiquinha sintetizada da cena (sem arquivo externo) ---
  let musicaNos = [];
  let musicaTocando = false;
  function pararMusica() {
    for (const no of musicaNos) { try { no.stop(); } catch (e) {} }
    musicaNos = [];
    musicaTocando = false;
  }
  function iniciarMusica() {
    if (musicaTocando) return;
    try {
      const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
      if (AC.state === 'suspended') AC.resume();
      const mestre = AC.createGain();
      mestre.gain.value = 0.42; // musica da abertura bem audivel
      mestre.connect(saidaAudio());
      musicaNos.push(mestre);
      const t0 = AC.currentTime + 0.05;
      // Escala japonesa (in): D E F A C
      const NOTA = { D4: 293.66, E4: 329.63, F4: 349.23, A4: 440, C5: 523.25, D5: 587.33, A3: 220, D3: 146.83, F3: 174.61 };
      function koto(freq, quando, vol = 0.5) {
        const o = AC.createOscillator(); const o2 = AC.createOscillator(); const g = AC.createGain();
        o.type = 'triangle'; o.frequency.value = freq;
        o2.type = 'sine'; o2.frequency.value = freq * 2;
        const g2 = AC.createGain(); g2.gain.value = 0.25;
        g.gain.setValueAtTime(vol, quando);
        g.gain.exponentialRampToValueAtTime(0.0001, quando + 1.4);
        o.connect(g); o2.connect(g2); g2.connect(g); g.connect(mestre);
        o.start(quando); o.stop(quando + 1.5); o2.start(quando); o2.stop(quando + 1.5);
        musicaNos.push(o, o2);
      }
      function flauta(freq, quando, dur, vol = 0.22) {
        const o = AC.createOscillator(); const g = AC.createGain();
        const vib = AC.createOscillator(); const vibG = AC.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        vib.frequency.value = 5; vibG.gain.value = freq * 0.006;
        vib.connect(vibG); vibG.connect(o.frequency);
        g.gain.setValueAtTime(0.0001, quando);
        g.gain.exponentialRampToValueAtTime(vol, quando + 0.25);
        g.gain.setValueAtTime(vol, quando + dur - 0.3);
        g.gain.exponentialRampToValueAtTime(0.0001, quando + dur);
        o.connect(g); g.connect(mestre);
        o.start(quando); o.stop(quando + dur + 0.1);
        vib.start(quando); vib.stop(quando + dur + 0.1);
        musicaNos.push(o, vib);
      }
      function taiko(quando, vol = 0.9) {
        const o = AC.createOscillator(); const g = AC.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(130, quando);
        o.frequency.exponentialRampToValueAtTime(48, quando + 0.28);
        g.gain.setValueAtTime(vol, quando);
        g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.35);
        o.connect(g); g.connect(mestre);
        o.start(quando); o.stop(quando + 0.4);
        musicaNos.push(o);
      }
      // 1. Chegada de barco e caminho ate a vila (0-16.5s): tema
      // calmo de koto e flauta, repetido com variacao
      const temaCalmo = ['A4', 'C5', 'D5', 'C5', 'A4', 'F4', 'E4', 'D4'];
      temaCalmo.forEach((n, i) => koto(NOTA[n], t0 + i * 0.62, 0.4));
      flauta(NOTA.A4, t0 + 0.3, 2.2, 0.16);
      flauta(NOTA.F4, t0 + 2.8, 2.0, 0.14);
      temaCalmo.forEach((n, i) => koto(NOTA[n], t0 + 5.2 + i * 0.68, 0.36));
      flauta(NOTA.D5, t0 + 5.6, 2.4, 0.14);
      flauta(NOTA.A4, t0 + 8.6, 2.2, 0.14);
      temaCalmo.forEach((n, i) => koto(NOTA[n], t0 + 11 + i * 0.66, 0.34));
      flauta(NOTA.F4, t0 + 11.4, 2.2, 0.13);
      flauta(NOTA.E4, t0 + 14.2, 2.0, 0.13);
      // 2. Ninjas cercam (21-21.5s): tensão, drone grave e notas esparsas
      flauta(NOTA.D3, t0 + 21, 4.8, 0.3);
      koto(NOTA.F4, t0 + 21.4, 0.3); koto(NOTA.E4, t0 + 22.6, 0.3);
      koto(NOTA.F4, t0 + 23.8, 0.35); taiko(t0 + 25.4, 0.5);
      // 3. Samurai sai da casa e luta (26.9-32.4s): taiko e koto agitado
      for (let i = 0; i < 10; i++) {
        taiko(t0 + 26.9 + i, i % 2 ? 0.55 : 0.95);
        if (i % 2 === 0) taiko(t0 + 27.4 + i, 0.4);
      }
      ['D4', 'F4', 'A4', 'C5', 'D5', 'C5', 'A4', 'F4', 'A4', 'D5'].forEach((n, i) =>
        koto(NOTA[n], t0 + 27.15 + i * 0.95, 0.35));
      // 4-5. Fuga e olhar para o castelo (36.9-41.9s): tema calmo triste
      const temaTriste = ['D5', 'C5', 'A4', 'F4', 'E4', 'D4', 'A3', 'D4'];
      temaTriste.forEach((n, i) => koto(NOTA[n], t0 + 36.9 + i * 1.15, 0.38));
      flauta(NOTA.D5, t0 + 37.3, 3.0, 0.15);
      flauta(NOTA.A4, t0 + 41.1, 3.4, 0.14);
      flauta(NOTA.D4, t0 + 44.7, 1.7, 0.16);
      musicaTocando = true;
    } catch (e) {}
  }

  function umaVez(chave, fn) {
    if (!eventos.has(chave)) { eventos.add(chave); fn(); }
  }

  const normalizarAngulo = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };

  // Posiciona o ator olhando para onde anda: se houve deslocamento
  // neste quadro, o alvo e a direcao do movimento; parado, o ponto
  // de olhar. O giro e suave (sem virada brusca), exceto na primeira
  // posicao/teleporte e nos corpos caidos (snap).

  // Altura real do piso em cada ponto do mapa (topos das caixas do
  // world.js): grama -0,11, rua 0,08, areia 0,17, arrozal 0,115,
  // beirada/rio 0,11. Os pes do ninja ficam ~0,06 abaixo da origem
  // do modelo (medido nos clipes idle/walk/attack/death), entao o
  // grupo vai a 0,96 + piso para o pe encostar no chao em vez de
  // flutuar sobre a grama ou afundar na rua.
  // Altura do grupo por clipe (medido nos vertices dos pes do
  // ninja.glb, escala 1,02, modelo a -0,9): idle/walk/attack tem
  // a ponta do pe a -0,08..-0,05 e o calcanhar levantado (pose na
  // ponta dos pes), run a +0,05 e death termina com as pernas no
  // ar (pes a -0,05, corpo a -0,12). Com um valor so (0,96) eles
  // flutuavam na ponta dos pes e o corpo caido ficava suspenso;
  // por clipe o pe inteiro encosta e o corpo deita no chao.
  function alturaPes(a) {
    switch (a.clipe) {
      case 'death': return 0.94;
      case 'run': case 'grab': case 'agarrar': return 0.85;
      case 'attack': return 0.94;
      default: return 0.95; // idle/walk
    }
  }
  function alturaChao(x, z) {
    // Tabuleiro da ponte (medido no ponte.glb): topo a ~-0,06 no
    // centro; a grade fica a |dx|>=0,9 e sobe a 0,69+. Quem esta
    // na ponte pisa no tabuleiro, nao na altura da rua (0,08),
    // senao flutua sobre a grade como na foto do Ranielli.
    for (const rx of [-12, 8]) {
      if (Math.abs(x - rx) <= 0.8 && z <= -61.5 && z >= -70.5) return -0.06;
    }
    for (const rx of [-32, -12, 8, 28]) {
      const ponte = rx === -12 || rx === 8;
      if (Math.abs(x - rx) <= 2.5 && z <= (ponte ? 6 : -2) && z >= (ponte ? -150 : -64)) return 0.08;
    }
    if (z >= -1 && z <= 15) return 0.17; // faixa de areia
    if (z >= -69.5 && z <= -62.5) return 0.11; // beiradas e rio
    for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j += 2) {
      if ([-12, 8].some((rx) => Math.abs((-38 + i * 11) - rx) < 6)) continue;
      const cx = i === 3 ? -2 : -38 + i * 11 + (i < 3 ? 4 : 0);
      if (Math.abs(x - cx) <= 4.5 && Math.abs(z - (-76 - j * 10)) <= 4.5) return 0.115;
    }
    return -0.11; // grama
  }

  function pos(a, x, z, olharX, olharZ, snap = false) {
    const ant = a.grupo.position;
    const dx = x - ant.x;
    const dz = z - ant.z;
    const dist = Math.hypot(dx, dz);
    // Ninja (noChao): pes no piso real do ponto, como nas cenas do
    // filme; os outros atores mantem o grupoY proprio (barco etc).
    let y = a.grupoY;
    if (a.noChao) {
      const alvoY = alturaPes(a) + alturaChao(x, z);
      y = (snap || dist >= 2 || !a.orientado)
        ? alvoY : ant.y + (alvoY - ant.y) * Math.min(1, dtAtual * 8);
    }
    a.grupo.position.set(x, y, z);
    let alvo = null;
    if (dist > 0.001 && dist < 2) alvo = Math.atan2(dx, dz) + (a.offsetYaw || 0);
    else if (olharX !== undefined) alvo = Math.atan2(olharX - x, olharZ - z) + (a.offsetYaw || 0);
    if (alvo === null) return;
    if (snap || dist >= 2 || !a.orientado) {
      a.grupo.rotation.y = alvo;
    } else {
      const diff = normalizarAngulo(alvo - a.grupo.rotation.y);
      a.grupo.rotation.y = normalizarAngulo(
        a.grupo.rotation.y + diff * Math.min(1, dtAtual * 10));
    }
    a.orientado = true;
  }

  // Geometria real do barco.glb: 6 m de comprimento (z local -3..3,
  // proa em -3), 1,5 m de largura, borda a ~0,64 m na proa e piso
  // interno a ~0,09 m; no cenario ele fica a y=0,28 girado -0,3 rad.
  // Todas as posicoes da praia sao calculadas nas coordenadas locais
  // do barco para ninguem atravessar o casco: guarda alem da proa,
  // mulher no centro interno e descida por cima da proa.
  const BARCO_YAW = -0.3;
  function pontoBarco(lx, lz, barcoZ) {
    const c = Math.cos(BARCO_YAW);
    const s = Math.sin(BARCO_YAW);
    return [-14 + lx * c + lz * s, barcoZ - lx * s + lz * c];
  }
  // Posicao EXATA onde cada um termina na praia (barco encalhado
  // em z=10,4): a fase seguinte comeca nestes mesmos pontos, na
  // mesma direcao, sem salto de posicao nem de orientacao.
  const MULHER_FIM_PRAIA = pontoBarco(-0.18, -4.22, 10.4);
  const GUARDA_FIM_PRAIA = pontoBarco(0.95, -4.18, 10.4);
  function olharPara(a, x, z) {
    const p = a.grupo.position;
    a.grupo.rotation.y = Math.atan2(x - p.x, z - p.z) + (a.offsetYaw || 0);
    a.orientado = true;
  }
  // Bracos estendidos para a frente, depois do mixer: o guarda
  // segurando a proa ao puxar e amparando a descida; ela alcancando
  // a mao dele ao descer. Sinais medidos nos modelos (maos a ~0,5 m
  // a frente do corpo e a ~1,05 m de altura, na borda da proa).
  function poseBarco() {
    if (guarda) {
      if (!guarda.bracosBarco) {
        guarda.bracosBarco = {};
        guarda.modelo.traverse((o) => {
          if (!o.isBone) return;
          if (/leftarm$/i.test(o.name)) guarda.bracosBarco.esq = o;
          else if (/rightarm$/i.test(o.name)) guarda.bracosBarco.dir = o;
        });
      }
      if (guarda.bracosBarco.esq) guarda.bracosBarco.esq.rotateY(-1.15);
      if (guarda.bracosBarco.dir) guarda.bracosBarco.dir.rotateY(1.15);
    }
    if (mulher && t <= 6.8) {
      // Em pe no barco: bracos naturais para baixo, ao lado do
      // corpo (sem abrir para os lados lembrando T-pose), ate
      // comecar a alcancar a mao do guarda na descida.
      if (!mulher.ossosBarco) {
        mulher.ossosBarco = {
          bracoE: ossoDe(mulher, /leftarm$/i), anteE: ossoDe(mulher, /leftforearm$/i),
          maoE: ossoDe(mulher, /lefthand$/i),
          bracoD: ossoDe(mulher, /rightarm$/i), anteD: ossoDe(mulher, /rightforearm$/i),
          maoD: ossoDe(mulher, /righthand$/i),
        };
      }
      const o = mulher.ossosBarco;
      const peso = 1 - suave(trecho(t, 6, 6.8));
      if (peso > 0 && o.bracoE && o.maoE && o.bracoD && o.maoD) {
        const q = mulher.grupo.quaternion;
        const direita = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
        const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
        const base = mulher.grupo.position.clone();
        base.y += 0.68;
        for (const [braco, ante, mao, lado] of [
          [o.bracoE, o.anteE, o.maoE, 1], [o.bracoD, o.anteD, o.maoD, -1]]) {
          mao.updateWorldMatrix(true, false);
          const atual = mao.getWorldPosition(new THREE.Vector3());
          const alvo = base.clone().addScaledVector(direita, 0.28 * lado)
            .addScaledVector(frente, 0.06);
          alvo.lerpVectors(atual, alvo, peso);
          for (let k = 0; k < 3; k++) {
            if (ante) mirarOsso(ante, mao, alvo);
            mirarOsso(braco, mao, alvo);
          }
        }
      }
    }
    if (mulher && t > 6) {
      if (!mulher.bracosBarco) {
        mulher.bracosBarco = {};
        mulher.modelo.traverse((o) => {
          if (!o.isBone) return;
          if (/leftarm$/i.test(o.name)) mulher.bracosBarco.esq = o;
          else if (/rightarm$/i.test(o.name)) mulher.bracosBarco.dir = o;
        });
      }
      const alcance = suave(trecho(t, 6, 6.8));
      if (mulher.bracosBarco.dir) mulher.bracosBarco.dir.rotateY(1.0 * alcance);
      if (mulher.bracosBarco.esq) mulher.bracosBarco.esq.rotateY(-0.55 * alcance);
    }
  }

  // Folhas da porta da casa de onde o samurai sai (door-l/door-r do
  // modelo da casa, expostas pelo world.js). abertura 0=fechada,
  // 1=aberta para fora, girando nas dobradicas do centro.
  function portasCasa(abertura) {
    const portas = window.__portasCasa;
    if (!portas) return;
    if (portas[0]) portas[0].rotation.y = abertura * 1.85;
    if (portas[1]) portas[1].rotation.y = -abertura * 1.85;
  }

  // Gira um osso no espaco do mundo (converte p/ o espaco local).
  function girarOssoMundo(osso, q) {
    const paiQ = new THREE.Quaternion();
    osso.parent.updateWorldMatrix(true, false);
    osso.parent.getWorldQuaternion(paiQ);
    osso.quaternion.premultiply(paiQ.clone().invert().multiply(q).multiply(paiQ));
  }
  // CCD simples: gira o osso para o efetor (mao) ir ate o alvo.
  function mirarOsso(osso, efetor, alvo) {
    osso.updateWorldMatrix(true, false);
    efetor.updateWorldMatrix(true, false);
    const p0 = osso.getWorldPosition(new THREE.Vector3());
    const e = efetor.getWorldPosition(new THREE.Vector3());
    const v1 = e.sub(p0);
    const v2 = alvo.clone().sub(p0);
    if (v1.lengthSq() < 1e-6 || v2.lengthSq() < 1e-6) return;
    girarOssoMundo(osso, new THREE.Quaternion().setFromUnitVectors(
      v1.normalize(), v2.normalize()));
  }
  function ossoDe(ator, re) {
    let achado = null;
    ator.modelo.traverse((o) => {
      if (!achado && o.isBone && re.test(o.name.replace(/[:_]/g, ''))) achado = o;
    });
    return achado;
  }

  // Pose de rapto, aplicada depois do mixer a cada quadro: o ninja
  // na frente puxando pelo braco, ela inclinada para tras resistindo,
  // braco esticado para ele, outro braço se debatendo e cabeca virada
  // para tras, para o samurai. intensidade 0..1.
  function poseRapto(intensidade) {
    if (!mulher || intensidade <= 0) return;
    if (!mulher.ossosRapto) {
      mulher.ossosRapto = {};
      mulher.modelo.traverse((o) => {
        if (!o.isBone) return;
        if (/rightarm$/i.test(o.name)) mulher.ossosRapto.bracoPuxado = o;
        else if (/rightforearm$/i.test(o.name)) mulher.ossosRapto.antePuxado = o;
        else if (/righthand$/i.test(o.name)) mulher.ossosRapto.maoPuxada = o;
        else if (/leftarm$/i.test(o.name)) mulher.ossosRapto.bracoLivre = o;
        else if (/head$/i.test(o.name)) mulher.ossosRapto.cabeca = o;
        else if (/spine1$/i.test(o.name)) mulher.ossosRapto.coluna = o;
      });
    }
    const { bracoPuxado, antePuxado, maoPuxada, bracoLivre, cabeca, coluna } = mulher.ossosRapto;
    if (bracoPuxado) bracoPuxado.rotateY(1.05 * intensidade); // mao para a frente, puxada
    if (bracoLivre) bracoLivre.rotateY(0.75 * intensidade); // se debatendo para o lado
    if (cabeca) cabeca.rotateY(-0.95 * intensidade); // olhando para tras
    if (coluna) coluna.rotateX(-0.22 * intensidade); // tronco resistindo
    // corpo inclinado para tras, contra a direcao da fuga, balancando
    mulher.grupo.rotation.order = 'YXZ';
    mulher.grupo.rotation.x = -0.16 * intensidade;
    mulher.grupo.rotation.z = Math.sin(t * 6.5) * 0.055 * intensidade;
    const n3 = ninjas[2];
    if (n3) {
      if (!n3.ossosRapto) {
        n3.ossosRapto = {
          braco: ossoDe(n3, /leftarm$/i),
          antebraco: ossoDe(n3, /leftforearm$/i),
          mao: ossoDe(n3, /lefthand$/i),
        };
      }
      const { braco, antebraco, mao } = n3.ossosRapto;
      if (braco) braco.rotateX(0.95 * intensidade); // braco esticado para tras
      // Contato de verdade: CCD leva a mao dele ate o pulso dela
      // (medido nos modelos: sem isso a mao ficava ~0,9 m longe;
      // com ela mais perto e o CCD, media ~0,04 m, max ~0,10 m).
      const pulso = ossoDe(mulher, /righthand$/i);
      if (braco && antebraco && mao && pulso) {
        pulso.updateWorldMatrix(true, false);
        mao.updateWorldMatrix(true, false);
        const alvoPulso = pulso.getWorldPosition(new THREE.Vector3());
        const maoAtual = mao.getWorldPosition(new THREE.Vector3());
        const alvo = maoAtual.lerp(alvoPulso, intensidade);
        for (let k = 0; k < 4; k++) {
          mirarOsso(antebraco, mao, alvo);
          mirarOsso(braco, mao, alvo);
        }
        // E o pulso dela vai ate a mao dele: os dois bracos
        // esticados um para o outro, contato legivel na tela.
        if (bracoPuxado && antePuxado && maoPuxada) {
          mao.updateWorldMatrix(true, false);
          const alvoMao = mao.getWorldPosition(new THREE.Vector3());
          for (let k = 0; k < 4; k++) {
            mirarOsso(antePuxado, maoPuxada, alvoMao);
            mirarOsso(bracoPuxado, maoPuxada, alvoMao);
          }
        }
      }
    }
  }

  function iniciar() {
    ativa = true;
    cenaTerminada = false;
    if (guarda) { // recomeca em pe, ao lado dela
      guarda.grupo.rotation.x = 0;
      guarda.grupo.visible = false;
      guarda.posAnt = null;
      guarda.orientado = false;
    }
    t = 0; espera = 0;
    eventos.clear();
    mostrarLegenda('');
    btnPular.style.display = 'block';
    fade.style.display = 'block';
    fade.style.opacity = '0';
    // Esconde HUD e controles durante a cena
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = 'hidden';
    }
    // Samurai escondido dentro da casa da praia (-22,-8); ele sai
    // pela porta quando ela grita. Ate la, quem aparece e so a
    // chegada de barco e a emboscada.
    player.mesh.position.set(-22, 0.9, -8.6);
    player.mesh.visible = false;
    player.setFacing(0, 1, 1);
    // Barco comeca na beira da agua; o guarda puxa para a areia.
    const barco = window.__barcoCena;
    if (barco) { barco.position.set(-14, 0.28, 13.4); barco.rotation.y = -0.3; }
    portasCasa(0); // porta da casa fechada ate ele sair
    if (mulher) { mulher.grupo.rotation.x = 0; mulher.grupo.rotation.z = 0; }
  }

  function terminar() {
    if (!ativa) return;
    ativa = false;
    player.mesh.visible = true; // volta a aparecer no gameplay
    pararMusica();
    legenda.style.display = 'none';
    btnPular.style.display = 'none';
    fade.style.display = 'none';
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = '';
    }
    cenaTerminada = true;
    portasCasa(0);
    if (mulher) { mulher.grupo.visible = false; mulher.grupo.rotation.x = 0; mulher.grupo.rotation.z = 0; }
    if (ninjas[2]) ninjas[2].grupo.visible = false;
    // O guarda derrubado tambem fica caido na vila, como os ninjas
    deixarGuardaCaido();
    // Continuidade: os dois ninjas da barreira ficam caidos onde
    // caíram, mesmo se a cena foi pulada. Nao contam para os blocos
    // de progressao (nao sao inimigos do sistema) e nao revivem no
    // restart: sao parte da historia daquele ponto da vila.
    const corpos = [[ninjas[0], -13.11, -15.93], [ninjas[1], -11.96, -15.82]];
    for (const [n, x, z] of corpos) {
      if (!n) continue;
      pos(n, x, z, -12.8, -14.5, true); // corpo caido: orientacao final direta
      n.grupo.visible = true;
      const morte = n.actions.death || n.actions.Death;
      if (morte) {
        if (n.atual && n.atual !== morte) n.atual.stop();
        morte.reset().setLoop(THREE.LoopOnce, 1);
        morte.clampWhenFinished = true;
        morte.play();
        morte.time = Math.max(0, morte.getClip().duration - 0.01); // pose final caido
        n.atual = morte;
        n.mixer.update(0);
      }
    }
    if (player.setWalkTimeScale) player.setWalkTimeScale(1.15);
    onFim(); // jogo comeca onde a luta terminou, olhando para o castelo
  }
  btnPular.addEventListener('click', terminar);

  // Linha do tempo (41,9 s):
  //  0-4.2   praia: guarda puxa o barco pela proa, ela dentro
  //  4.2-8   ela anda ate a proa e desce por cima da borda, com ajuda
  //  8-12.5  os dois avancam da praia ate a entrada da vila
  //  12.5-16.5 rua da vila (corte de camera), andando entre as casas
  //  21-21.5 ninjas encurralam, guarda protege e cai, ela grita
  //  26-32.4 camera segura no guarda caido; samurai sai da casa, corre e luta
  //  36.9-38.4 terceiro ninja foge com ela para o castelo
  //  42.9-41.9 promessa: camera sobe, castelo ao fundo, escurece
  function update(dt) {
    if (!ativa) return;
    if (!prontos) {
      // Espera os modelos da cena; se demorar demais, pula a cena
      espera += dt;
      mostrarLegenda('Vila do chefe... entardecer.');
      if (espera > 8) terminar();
      return;
    }
    iniciarMusica();
    dtAtual = dt;
    t += dt;
    if (mulher) mulher.mixer.update(dt);
    for (const n of ninjas) n.mixer.update(dt);
    if (guarda) guarda.mixer.update(dt);
    player.updateTimersAndVisuals(dt, false);

    const m = mulher;
    const [n1, n2, n3] = ninjas;
    let samuraiAndando = false;
    const barco = window.__barcoCena;

    if (t < 8) {
      // 1. Praia: o guarda puxa o barco pela proa e ajuda ela a
      // descer por cima da proa. Posicoes nas coordenadas locais do
      // barco (pontoBarco): proa em lz=-3, borda a 0,92 m do chao,
      // piso interno a 0,37 m. Ninguem atravessa o casco.
      mostrarLegenda('Vila do chefe... entardecer.');
      const puxada = trecho(t, 0, 4.2); // linear: barco e guarda juntos
      const barcoZ = mistura(13.4, 10.4, puxada);
      if (barco) barco.position.set(-14, 0.28, barcoZ);
      if (guarda) {
        guarda.grupo.visible = true;
        if (t < 6.8) {
          // Alem da proa (lz=-3,42; corpo fora do casco, maos
          // alcancando a borda), andando de costas e olhando para
          // o barco; parado segurando a proa depois que ele encalha.
          const [gx, gz] = pontoBarco(0, -3.42, barcoZ);
          pos(guarda, gx, gz, -14, barcoZ, true);
          olharPara(guarda, -14, barcoZ);
          guarda.grupo.rotation.x = t < 4.2 ? -0.1 : 0; // inclinado puxando
          andar(guarda, dt, 'walk', VEL_GUARDA_WALK);
        } else {
          // Afasta para o lado da proa, fora do casco, amparando a
          // descida dela sem ficar no caminho do pouso.
          const vem = suave(trecho(t, 6.8, 7.7));
          const [gx, gz] = pontoBarco(mistura(0, 0.95, vem), mistura(-3.42, -4.18, vem), barcoZ);
          pos(guarda, gx, gz, -13, 7);
          const [mx, mz] = pontoBarco(-0.18, -4.22, barcoZ);
          // No ultimo instante vira da mulher para a direcao da
          // caminhada da fase seguinte (mesma direcao no corte)
          const vira = suave(trecho(t, 7.55, 8));
          olharPara(guarda,
            mistura(mx, GUARDA_FIM_PRAIA[0] + (-10.6 - GUARDA_FIM_PRAIA[0]), vira),
            mistura(mz, GUARDA_FIM_PRAIA[1] + (-30 - GUARDA_FIM_PRAIA[1]), vira));
          guarda.grupo.rotation.x = 0;
          andar(guarda, dt, 'walk', VEL_GUARDA_WALK);
        }
      }
      if (m) {
        m.grupo.visible = true;
        // Trajetoria dela em coordenadas do barco: centro interno
        // (lx~-0,15, longe do mastro deitado em lx~0,36), piso a
        // 0,37 m, sobe no banco/proa a 0,80 m e desce por cima da
        // borda da proa (0,92 m) com arco, pousando na areia alem
        // do casco (lz=-4,22).
        let lx; let lz; let pesY;
        if (t < 4.2) {
          lx = -0.15; lz = 0.55; pesY = 0.37; // em pe dentro, equilibrando
          const [mx, mz] = pontoBarco(lx, lz, barcoZ);
          pos(m, mx, mz, -14, barcoZ - 10, true);
          const [px, pz] = pontoBarco(0, -3, barcoZ);
          olharPara(m, px, pz);
          tocar(m, 'idle');
        } else if (t < 6) {
          const v = trecho(t, 4.2, 6); // anda pelo piso ate perto da proa
          lx = mistura(-0.15, -0.12, v); lz = mistura(0.55, -1.5, v); pesY = 0.37;
          const [mx, mz] = pontoBarco(lx, lz, barcoZ);
          pos(m, mx, mz, mx, mz - 5);
          if (mulherAnimada) andar(m, dt, 'walk', VEL_MULHER_WALK);
          else tocar(m, 'idle');
        } else if (t < 6.8) {
          const v = suave(trecho(t, 6, 6.8)); // sobe no banco da proa
          lx = mistura(-0.12, 0, v); lz = mistura(-1.5, -2.5, v);
          // pes sobem antes do banco (topo a 0,78 m a partir de lz=-2,16)
          pesY = mistura(0.37, 0.8, suave(clamp01((-lz - 1.85) / 0.35)));
          const [mx, mz] = pontoBarco(lx, lz, barcoZ);
          pos(m, mx, mz, mx, mz - 5);
          if (mulherAnimada) andar(m, dt, 'walk', VEL_MULHER_WALK);
          else tocar(m, 'idle');
        } else {
          const v = suave(trecho(t, 6.8, 8)); // por cima da borda, p/ areia
          lx = mistura(0, -0.18, v); lz = mistura(-2.5, -4.22, v);
          // sobe a 1,02 m para passar a borda da proa (0,92 m) e so
          // depois desce para a areia, ja alem do casco
          pesY = v < 0.3
            ? mistura(0.8, 1.02, suave(v / 0.3))
            : mistura(1.02, 0, suave((v - 0.3) / 0.7));
          const [mx, mz] = pontoBarco(lx, lz, barcoZ);
          // Olhar termina na direcao da caminhada da fase seguinte
          const vira = suave(trecho(t, 7.55, 8));
          pos(m, mx, mz,
            mistura(mx, MULHER_FIM_PRAIA[0] + (-12 - MULHER_FIM_PRAIA[0]), vira),
            mistura(mz - 5, MULHER_FIM_PRAIA[1] + (-30 - MULHER_FIM_PRAIA[1]), vira));
          // pos() olha para o deslocamento; o olhar final e forcado
          // aqui para coincidir com a direcao da fase seguinte
          if (vira > 0) olharPara(m,
            mistura(mx, MULHER_FIM_PRAIA[0] + (-12 - MULHER_FIM_PRAIA[0]), vira),
            mistura(mz - 5, MULHER_FIM_PRAIA[1] + (-30 - MULHER_FIM_PRAIA[1]), vira));
          if (mulherAnimada) andar(m, dt, 'walk', VEL_MULHER_WALK);
          else tocar(m, 'idle');
        }
        m.grupo.position.y = m.grupoY + pesY;
      }
      poseBarco();
      const cv = suave(trecho(t, 0, 8));
      camera.position.set(mistura(-3.5, -4.5, cv), 3.1, mistura(17, 14.5, cv));
      camera.lookAt(-13.1, 1.0, mistura(11, 8.6, cv));
    } else if (t < 12.5) {
      // 2. Os dois avancam juntos da praia para a vila, ja alem da
      // proa do barco encalhado (sem cruzar o casco).
      mostrarLegenda('');
      const v = trecho(t, 8, 12.5); // linear: passos casados
      if (m) {
        m.grupo.visible = true;
        pos(m, mistura(MULHER_FIM_PRAIA[0], -12, v), mistura(MULHER_FIM_PRAIA[1], -2, v), -12, -30);
        if (mulherAnimada) andar(m, dt, 'walk', VEL_MULHER_WALK);
        else tocar(m, 'idle');
      }
      if (guarda) {
        guarda.grupo.visible = true;
        guarda.grupo.rotation.x = 0;
        pos(guarda, mistura(GUARDA_FIM_PRAIA[0], -10.6, v), mistura(GUARDA_FIM_PRAIA[1], -2, v), -10.6, -30);
        andar(guarda, dt, 'walk', VEL_GUARDA_WALK);
      }
      const cv = suave(v);
      camera.position.set(mistura(-5.5, -4.5, cv), 3.2, mistura(14, 7, cv));
      camera.lookAt(-11.5, 1.2, mistura(6, -4, cv));
    } else if (t < 21) {
      // 3. Rua da vila: ela caminha entre as casas, guarda ao lado
      mostrarLegenda('');
      const v = suave(trecho(t, 12.5, 21));
      if (m) {
        m.grupo.visible = true;
        if (mulherAnimada) {
          // velocidade constante casada com o walk (sem acelerar/frear)
          pos(m, -12, mistura(-2, -18, trecho(t, 12.5, 21)), -12, -30);
          andar(m, dt, 'walk', VEL_MULHER_WALK);
        } else {
          pos(m, -12, -18, -12, -30); // estática: já na posição, sem deslizar
        }
      }
      if (guarda) {
        guarda.grupo.visible = true;
        guarda.grupo.rotation.x = 0;
        pos(guarda, -10.6, mistura(-2, -18, trecho(t, 12.5, 21)), -10.6, -30);
        andar(guarda, dt, 'walk', VEL_GUARDA_WALK);
      }
      camera.position.set(mistura(-4.5, -5.5, v), 3.2, mistura(7, -9, v));
      camera.lookAt(-12, 1.3, mistura(-4, -18, v));
    } else if (t < 26) {
      // 4. Três ninjas surgem e encurralam os dois; guarda cai, ela grita
      // (o trecho era 21->19, invertido: v ficava 0 e dois ninjas
      // nunca saiam das origens, parados longe da emboscada)
      const v = trecho(t, 21, 23.2); // linear: velocidade constante
      if (m) {
        // recua andando de costas para os ninjas, virada para a vila
        const recuo = trecho(t, 21, 25) * 1.6;
        if (recuo > 0) pos(m, -12, -18 + recuo, -12, 0);
        else pos(m, -12, -18, -12, -30);
        if (mulherAnimada) andar(m, dt, 'walk', VEL_MULHER_WALK);
        else tocar(m, 'idle');
      }
      // Cerco bem de perto, em volta dela e do guarda: o primeiro
      // na distancia certa para atacar o guarda, os outros dois
      // fechando o cerco a ~2 m dela (antes ficavam distantes)
      const cercos = [[-13.9, -20.3], [-10.7, -18.9], [-12.3, -20.3]];
      const origens = [[-16, -23], [-8, -22], [-12, -24.5]];
      ninjas.forEach((n, i) => {
        n.grupo.visible = true;
        let x = mistura(origens[i][0], cercos[i][0], v);
        let z = mistura(origens[i][1], cercos[i][1], v);
        if (i === 0 && t >= 23.2) {
          // O primeiro ninja avanca sobre o guarda para derruba-lo
          const avanco = trecho(t, 23.2, 24.3);
          x = mistura(cercos[0][0], GUARDA_CAI[0] - 0.55, avanco);
          z = mistura(cercos[0][1], GUARDA_CAI[1] - 0.95, avanco);
        }
        pos(n, x, z, i === 0 && t >= 23.2 ? GUARDA_CAI[0] : -12,
          i === 0 && t >= 23.2 ? GUARDA_CAI[1] : -18);
        // entram correndo pelo chao, passos casados com o deslocamento;
        // o primeiro golpeia o guarda ao chegar nele (timeScale 2:
        // a lamina encosta em ~20,45 s, e so ai o guarda cai)
        if (i === 0 && t >= 24.3) {
          if (n.actions.attack) n.actions.attack.timeScale = 2;
          tocar(n, 'attack');
        }
        else andar(n, dt, 'walk', VEL_NINJA);
      });
      if (guarda) {
        guarda.grupo.visible = true;
        if (t < 24.35) {
          // Entra na frente dela, entre ela e os ninjas
          const entra = trecho(t, 21.2, 23.2);
          pos(guarda, mistura(-10.6, GUARDA_CAI[0], entra),
            mistura(-18, GUARDA_CAI[1], entra), GUARDA_CAI[0], -30);
          andar(guarda, dt, 'walk', VEL_GUARDA_WALK);
        } else if (guardaNovo) {
          // So tomba depois que a lamina encosta (~20,45 s)
          const queda = suave(trecho(t, 24.95, 25.65));
          pos(guarda, GUARDA_CAI[0], GUARDA_CAI[1], GUARDA_CAI[0], -30, true);
          guarda.grupo.rotation.x = (-Math.PI / 2 + 0.06) * queda;
          guarda.grupo.position.y = 0.16 * queda;
          tocar(guarda, 'idle');
        } else {
          pos(guarda, GUARDA_CAI[0], GUARDA_CAI[1], GUARDA_CAI[0], -30, true);
          guarda.grupo.position.y = 0.9;
          tocar(guarda, 'death');
        }
      }
      // Ela grita quando a lamina encosta e o guarda comeca a cair
      if (t >= 24.95) umaVez('grito1', () => { mostrarLegenda('— Tasukete!'); somGrito(1, 0.5); });
      // Camera de luta mais perto (~8 m), padrao das cenas de luta
      // do filme: mostra a acao do corte sem cortar os atores em
      // retrato e sem atravessar as casas da vila.
      camera.position.set(-8.2, 3.8, -10.5);
      camera.lookAt(-12, 1.2, -19.8);
    } else if (t < 36.9) {
      // 5. O samurai sai de uma das casas e corre para ajudar
      mostrarLegenda('');
      // Casa da praia em (-22,-8), 7,2 x 5,4 m, girada 0,2 rad, porta
      // no centro virada para +z. A reta antiga ate a luta cortava a
      // parede leste da casa. Agora ele contorna pelo caminho livre:
      // sai pela porta aberta rumo a praia, vira para leste na frente
      // das casas (z=-2,9, longe das paredes) e desce pela rua
      // x=-12,8 ate o ponto da luta. Os outros atores ja andam pela
      // rua/area livre, sem atravessar casas (conferido no mapa).
      let sx, sz, olharX, olharZ;
      if (t < 27.1) { // porta -> frente da casa, pelo vao da porta
        const v = trecho(t, 26, 27.1);
        sx = mistura(-22, -20.9, v);
        sz = mistura(-8.6, -2.9, v);
        olharX = 1.1; olharZ = 5.7; // olhando para onde anda
      } else if (t < 28.8) { // leste, na frente das casas
        const v = trecho(t, 27.1, 28.8);
        sx = mistura(-20.9, -12.8, v);
        sz = -2.9;
        olharX = 8.1; olharZ = 0;
      } else { // desce pela rua ate a luta
        const v = trecho(t, 28.8, 30.9);
        sx = -12.8;
        sz = mistura(-2.9, -14.5, v);
        olharX = 0; olharZ = -11.6;
      }
      // A porta da casa abre para ele sair e fecha atras dele
      portasCasa(suave(trecho(t, 25.85, 26.55)) * (1 - suave(trecho(t, 27.6, 28.4))));
      player.mesh.visible = t >= 26.05; // aparece na porta aberta
      samuraiAndando = t < 30.9;
      // ritmo dos passos casado com a velocidade da corrida da cena
      if (player.setWalkTimeScale) {
        player.setWalkTimeScale(samuraiAndando ? 1.6 : 1.15);
      }
      if (guarda && guardaNovo && t < 25.8) {
        const queda = suave(trecho(t, 24.95, 25.65));
        pos(guarda, GUARDA_CAI[0], GUARDA_CAI[1], GUARDA_CAI[0], -30, true);
        guarda.grupo.rotation.x = (-Math.PI / 2 + 0.06) * queda;
        guarda.grupo.position.y = 0.16 * queda;
        tocar(guarda, 'idle');
      }
      player.mesh.position.set(sx, 0.9, sz);
      // correndo, olha para onde anda; ao chegar, vira para a moca
      if (samuraiAndando) player.setFacing(olharX, olharZ, dt);
      else player.setFacing(-12 - sx, -19 - sz, dt);
      // O terceiro agarra ela pelo braco e arrasta para tras da
      // barreira: ele na frente puxando, ela atras resistindo
      const puxao = trecho(t, 26.9, 28.9);
      if (m) {
        pos(m, mistura(-12, -12.0, puxao), mistura(-16.4, -19.65, puxao), -12.0, -30);
        if (mulherAnimada) andar(m, dt, 'walk', VEL_MULHER_WALK);
        else tocar(m, 'idle');
        poseRapto(suave(trecho(t, 27.2, 28)));
      }
      // Os dois ninjas entram no meio, entre o samurai e ela, para
      // impedir o resgate: barreira a ~1,5 m dele, dentro do alcance
      // real da katana (braco + lamina ~1,6 m), sem encostar nele,
      // e ali recebem os golpes do combo
      const barreira = trecho(t, 27.4, 30.4); // linear: passos casados
      if (n1) {
        pos(n1, mistura(GUARDA_CAI[0] - 0.55, -13.11, barreira), mistura(GUARDA_CAI[1] - 0.95, -15.93, barreira), sx, sz);
        // entra andando na frente do samurai; parado so depois de chegar
        if (t < 30.4) andar(n1, dt, 'walk', VEL_NINJA);
        else tocar(n1, t < 32.48 ? 'idle' : 'death'); // cai no contato do 2o golpe (27,7+0,28)
      }
      if (n2) {
        pos(n2, mistura(-10.7, -11.96, barreira), mistura(-18.9, -15.82, barreira), sx, sz);
        if (t < 30.4) andar(n2, dt, 'walk', VEL_NINJA);
        else if (t < 31.7) tocar(n2, 'idle');
        else tocar(n2, t < 34.48 ? 'attack' : 'death'); // cai no contato do 4o golpe (29,7+0,28)
      }
      if (n3) {
        // vem do cerco, agarra o braco dela e fica NA FRENTE dela
        // (mais fundo, rumo ao castelo), puxando, atras da barreira
        pos(n3, mistura(-12.3, -11.65, puxao), mistura(-20.3, -20.05, puxao), -11.65, -80);
        // Clipe grab do ninja do kit: correndo com o braco para tras
        // segurando ela (pose montada sobre o Run, nao e do Mixamo)
        if (t < 28.9) andar(n3, dt, 'grab', 3.33);
        else tocar(n3, 'idle');
        // Corpo alinhado com a direcao da fuga: quem vira para
        // tras e so o braco que segura ela e a cabeca (clipe grab)
      }
      if (t >= 31.5) umaVez('golpe1', () => player.requestAttack(false));
      if (t >= 32.2) umaVez('golpe2', () => player.requestAttack(false));
      if (t >= 33.5) umaVez('golpe3', () => player.requestAttack(false));
      if (t >= 34.2) umaVez('golpe4', () => player.requestAttack(false));
      // Camera: primeiro enquadra a casa de onde ele sai, depois
      // acompanha a corrida e pousa no enquadramento da luta.
      const cv = suave(trecho(t, 28.6, 31.6));
      // Fecha para ~8 m da acao (antes ~13 m) nos golpes (padrao das cenas de
      // luta do filme), com os dois ninjas, ela e o guarda caido
      // ainda no quadro em retrato.
      camera.position.set(mistura(-9.5, -8.6, cv), mistura(4.2, 3.6, cv), mistura(2.5, -9, cv));
      camera.lookAt(mistura(-21, -12.4, cv), 1.2, mistura(-6.5, -16.8, cv));
    } else if (t < 42.9) {
      // 6. O terceiro ninja foge com ela para o castelo
      const v = trecho(t, 36.9, 42.9);
      const fuga = v * 20; // velocidade constante: passos nao deslizam
      if (n3) {
        // Na frente, puxando ela pelo braco rumo ao castelo
        pos(n3, -11.65, -20.05 - fuga, -11.65, -80);
        andar(n3, dt, 'grab', 3.33); // fuga a 3,33 m/s com o clipe grab
        // sem giro extra: corpo alinhado com a corrida para o castelo
      }
      if (m) {
        if (mulherAnimada) {
          // Arrastada atras dele: passos curtos e rapidos de walk
          // (nao corrida livre ao lado), tropecando contra o puxao
          const arrasto = Math.sin(t * 6.5) * 0.09;
          pos(m, -11.9, -18.85 - fuga + arrasto, -11.9, -80);
          m.grupo.position.y = m.grupoY + Math.abs(Math.sin(t * 6.5)) * 0.035;
          andar(m, dt, 'walk', VEL_MULHER_WALK);
          poseRapto(1);
        } else {
          m.grupo.visible = t < 37.9; // estática: some com o ninja, sem deslizar
        }
      }
      if (n1) tocar(n1, 'death');
      if (n2) tocar(n2, 'death');
      player.mesh.position.set(-12.8, 0.9, -14.5);
      player.setFacing(0, -1, dt);
      umaVez('grito2', () => { mostrarLegenda('— Tasukete...!'); somGrito(1.15, 0.28); });
      if (t > 39.4) mostrarLegenda('');
      const cv = suave(trecho(t, 36.9, 42.9));
      camera.position.set(mistura(-8.6, -6, cv), mistura(3.6, 6, cv), mistura(-9, -12, cv));
      camera.lookAt(-11, 1.3, mistura(-20, -55, cv));
    } else {
      // 7. A promessa: câmera sobe, castelo ao fundo, escurece
      mostrarLegenda('Resgate a filha do chefe da vila.');
      if (m) m.grupo.visible = false;
      if (n3) n3.grupo.visible = false;
      player.mesh.position.set(-12.8, 0.9, -14.5);
      player.setFacing(0, -1, dt);
      const v = suave(trecho(t, 42.9, 45.4));
      camera.position.set(-12.8, mistura(6, 26, v), mistura(-4, 18, v));
      camera.lookAt(0, 2, -160);
      fade.style.opacity = String(clamp01(trecho(t, 45.4, DURACAO)));
    }

    player.updatePose(dt, samuraiAndando, false);
    if (t >= DURACAO) terminar();
  }

  return { iniciar, update, get ativa() { return ativa; } };
}
