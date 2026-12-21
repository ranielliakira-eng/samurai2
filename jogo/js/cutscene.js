// Cena de abertura do samurai2 (~30 s, botão Pular).
// Usa só elementos que já estão no jogo: a rua da vila, o samurai
// (o próprio jogador), clones do ninja.glb, a mulher.glb e o guarda
// ashigaru (assets/guarda.glb) que acompanha a filha e e derrubado
// pelos ninjas no comeco do cerco.
// Ao terminar ou pular, chama onFim(): o jogo comeca no mesmo ponto
// da luta e os dois ninjas derrubados e o guarda continuam caidos
// no chao (atores da cena, fora do sistema de inimigos e dos blocos).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { saidaAudio } from './audio.js?v=20261221z17';

const MULHER_URL = new URL('../../assets/mulher.glb?v=20261221z17', import.meta.url).href;
const NINJA_URL = new URL('../../assets/ninja.glb?v=20261221z17', import.meta.url).href;
// Guarda ashigaru aprovado; sem o arquivo no repo, cai para um
// ninja recolorido de azul (mesmo fallback da cena final).
const GUARDA_URL = new URL('../../assets/guarda.glb?v=20261221z17', import.meta.url).href;
const DURACAO = 30;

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
  if (!proxima || proxima === a.atual) return;
  proxima.reset().fadeIn(fade).play();
  if (a.atual) a.atual.fadeOut(fade);
  a.atual = proxima;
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
    // Modelo novo (kimono azul): origem no chão, clipes Idle/Walk/Run.
    // Modelo antigo estático: sem clipes; ela fica parada nas poses
    // (nunca desliza como estátua) até ele subir a nova.
    mulher = ator(gltf.scene, clips, mulherAnimada ? 1.0 : 0.9, 0);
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
      // Com o modelo girado, o grupo olha +X com yaw 0 (convencao dos
      // inimigos); sem este desconto o ninja anda de lado, caranguejo.
      n.offsetYaw = -Math.PI / 2;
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
  legenda.style.cssText = 'position:fixed;left:50%;bottom:9%;transform:translateX(-50%);z-index:95;' +
    'background:rgba(0,0,0,.55);color:#fff;padding:10px 22px;border-radius:12px;' +
    'font-family:sans-serif;font-size:20px;text-align:center;display:none;max-width:88vw';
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
      // 1. Vila em paz (0-5s): tema calmo de koto e flauta
      const temaCalmo = ['A4', 'C5', 'D5', 'C5', 'A4', 'F4', 'E4', 'D4'];
      temaCalmo.forEach((n, i) => koto(NOTA[n], t0 + i * 0.62, 0.4));
      flauta(NOTA.A4, t0 + 0.3, 2.2, 0.16);
      flauta(NOTA.F4, t0 + 2.8, 2.0, 0.14);
      // 2. Ninjas cercam (5-10s): tensão, drone grave e notas esparsas
      flauta(NOTA.D3, t0 + 5, 4.8, 0.3);
      koto(NOTA.F4, t0 + 5.4, 0.3); koto(NOTA.E4, t0 + 6.6, 0.3);
      koto(NOTA.F4, t0 + 7.8, 0.35); taiko(t0 + 9.4, 0.5);
      // 3. Luta (10-20s): taiko marcando e koto agitado
      for (let i = 0; i < 10; i++) {
        taiko(t0 + 10 + i, i % 2 ? 0.55 : 0.95);
        if (i % 2 === 0) taiko(t0 + 10.5 + i, 0.4);
      }
      ['D4', 'F4', 'A4', 'C5', 'D5', 'C5', 'A4', 'F4', 'A4', 'D5'].forEach((n, i) =>
        koto(NOTA[n], t0 + 10.25 + i * 0.95, 0.35));
      // 4-5. Fuga e olhar para o castelo (20-30s): tema calmo triste, mais lento
      const temaTriste = ['D5', 'C5', 'A4', 'F4', 'E4', 'D4', 'A3', 'D4'];
      temaTriste.forEach((n, i) => koto(NOTA[n], t0 + 20 + i * 1.15, 0.38));
      flauta(NOTA.D5, t0 + 20.4, 3.0, 0.15);
      flauta(NOTA.A4, t0 + 24.2, 3.4, 0.14);
      flauta(NOTA.D4, t0 + 27.8, 2.2, 0.16);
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
  function pos(a, x, z, olharX, olharZ, snap = false) {
    const ant = a.grupo.position;
    const dx = x - ant.x;
    const dz = z - ant.z;
    const dist = Math.hypot(dx, dz);
    a.grupo.position.set(x, a.grupoY, z);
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
    legenda.style.display = 'block';
    btnPular.style.display = 'block';
    fade.style.display = 'block';
    fade.style.opacity = '0';
    // Esconde HUD e controles durante a cena
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = 'hidden';
    }
    player.mesh.position.set(-20, 0.9, 6); // samurai começa na praia
    player.setFacing(0, -1, 1);
  }

  function terminar() {
    if (!ativa) return;
    ativa = false;
    pararMusica();
    legenda.style.display = 'none';
    btnPular.style.display = 'none';
    fade.style.display = 'none';
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = '';
    }
    cenaTerminada = true;
    if (mulher) mulher.grupo.visible = false;
    if (ninjas[2]) ninjas[2].grupo.visible = false;
    // O guarda derrubado tambem fica caido na vila, como os ninjas
    deixarGuardaCaido();
    // Continuidade: os dois ninjas da barreira ficam caidos onde
    // caíram, mesmo se a cena foi pulada. Nao contam para os blocos
    // de progressao (nao sao inimigos do sistema) e nao revivem no
    // restart: sao parte da historia daquele ponto da vila.
    const corpos = [[ninjas[0], -13.7, -16.3], [ninjas[1], -11.3, -16.5]];
    for (const [n, x, z] of corpos) {
      if (!n) continue;
      pos(n, x, z, -12.8, -14.5, true); // corpo caido: orientacao final direta
      n.grupo.position.y = 0.9;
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

  // Rua da vila em x=-12; ela caminha de z=-6 até z=-18
  function update(dt) {
    if (!ativa) return;
    if (!prontos) {
      // Espera os modelos da cena; se demorar demais, pula a cena
      espera += dt;
      legenda.textContent = 'Vila do chefe... entardecer.';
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

    if (t < 5) {
      // 1. A vila em paz: ela caminha entre as casas
      legenda.textContent = 'Vila do chefe... entardecer.';
      const v = suave(trecho(t, 0, 5));
      if (m) {
        m.grupo.visible = true;
        if (mulherAnimada) {
          // velocidade constante casada com o walk (sem acelerar/frear)
          pos(m, -12, mistura(-10, -18, trecho(t, 0, 5)), -12, -30);
          andar(m, dt, 'walk', VEL_MULHER_WALK);
        } else {
          pos(m, -12, -18, -12, -30); // estática: já na posição, sem deslizar
        }
      }
      if (guarda) {
        // O guarda acompanha ela pela rua, um passo ao lado
        guarda.grupo.visible = true;
        guarda.grupo.rotation.x = 0;
        pos(guarda, -10.6, mistura(-10, -18, trecho(t, 0, 5)), -10.6, -30);
        andar(guarda, dt, 'walk', VEL_GUARDA_WALK);
      }
      camera.position.set(mistura(-4, -5.5, v), 3.2, mistura(2, -9, v));
      camera.lookAt(-12, 1.3, mistura(-8, -18, v));
    } else if (t < 10) {
      // 2. Três ninjas surgem e cercam ela; ela recua e grita
      const v = trecho(t, 5, 7.5); // linear: velocidade constante
      if (m) {
        // recua andando de costas para os ninjas, virada para a vila
        const recuo = trecho(t, 7.5, 9) * 1.6;
        if (recuo > 0) pos(m, -12, -18 + recuo, -12, 0);
        else pos(m, -12, -18, -12, -30);
        if (mulherAnimada) andar(m, dt, 'walk', VEL_MULHER_WALK);
        else tocar(m, 'idle');
      }
      const cercos = [[-14.2, -20.5], [-9.8, -20.5], [-12, -22.5]];
      const origens = [[-19, -26], [-5, -26], [-12, -30]];
      ninjas.forEach((n, i) => {
        n.grupo.visible = true;
        let x = mistura(origens[i][0], cercos[i][0], v);
        let z = mistura(origens[i][1], cercos[i][1], v);
        if (i === 0 && t >= 7.5) {
          // O primeiro ninja avanca sobre o guarda para derruba-lo
          const avanco = trecho(t, 7.5, 8.3);
          x = mistura(cercos[0][0], GUARDA_CAI[0] - 0.55, avanco);
          z = mistura(cercos[0][1], GUARDA_CAI[1] - 0.95, avanco);
        }
        pos(n, x, z, i === 0 && t >= 7.5 ? GUARDA_CAI[0] : -12,
          i === 0 && t >= 7.5 ? GUARDA_CAI[1] : -18);
        n.grupo.position.y = 0.9;
        // entram correndo pelo chao, passos casados com o deslocamento;
        // o primeiro golpeia o guarda ao chegar nele
        if (i === 0 && t >= 8.3) tocar(n, 'attack');
        else andar(n, dt, 'walk', VEL_NINJA);
      });
      if (guarda) {
        guarda.grupo.visible = true;
        if (t < 8.35) {
          // Entra na frente dela, entre ela e os ninjas
          const entra = trecho(t, 5.2, 7.2);
          pos(guarda, mistura(-10.6, GUARDA_CAI[0], entra),
            mistura(-18, GUARDA_CAI[1], entra), GUARDA_CAI[0], -30);
          andar(guarda, dt, 'walk', VEL_GUARDA_WALK);
        } else if (guardaNovo) {
          // Derrubado pelo golpe: tomba para tras e fica caido
          const queda = suave(trecho(t, 8.35, 9.05));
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
      // Ela grita quando o guarda cai
      if (t >= 8.5) umaVez('grito1', () => { legenda.textContent = '— Tasukete!'; somGrito(1, 0.5); });
      if (t > 9.7) legenda.textContent = '';
      camera.position.set(-5.5, 3.4, -9);
      camera.lookAt(-12, 1.3, -19);
    } else if (t < 20) {
      // 3. Samurai corre da praia e luta com dois ninjas
      legenda.textContent = '';
      const corrida = trecho(t, 10, 14); // linear: sem acelerar/frear deslizando
      const sx = mistura(-20, -12.8, corrida);
      const sz = mistura(6, -14.5, corrida);
      samuraiAndando = corrida < 1;
      // ritmo dos passos casado com a velocidade da corrida da cena
      if (player.setWalkTimeScale) {
        player.setWalkTimeScale(samuraiAndando ? 1.6 : 1.15);
      }
      player.mesh.position.set(sx, 0.9, sz);
      // correndo, olha para onde anda; ao chegar, vira para a moca
      if (samuraiAndando) player.setFacing(7.2, -20.5, dt);
      else player.setFacing(-12 - sx, -19 - sz, dt);
      // O terceiro agarra ela e puxa para tras da barreira, andando
      const puxao = trecho(t, 10, 12);
      if (m) {
        pos(m, mistura(-12, -12.4, puxao), mistura(-16.4, -19.2, puxao), -12.4, -30); // virada p/ onde anda
        if (mulherAnimada) andar(m, dt, 'walk', VEL_MULHER_WALK);
        else tocar(m, 'idle');
      }
      // Os dois ninjas entram no meio, entre o samurai e ela, para
      // impedir o resgate: barreira perto dele, e ali recebem os golpes
      const barreira = trecho(t, 10.5, 13.5); // linear: passos casados
      if (n1) {
        pos(n1, mistura(GUARDA_CAI[0] - 0.55, -13.7, barreira), mistura(GUARDA_CAI[1] - 0.95, -16.3, barreira), sx, sz);
        // entra andando na frente do samurai; parado so depois de chegar
        if (t < 13.5) andar(n1, dt, 'walk', VEL_NINJA);
        else tocar(n1, t < 15.2 ? 'idle' : 'death');
      }
      if (n2) {
        pos(n2, mistura(-9.8, -11.3, barreira), mistura(-20.5, -16.5, barreira), sx, sz);
        if (t < 13.5) andar(n2, dt, 'walk', VEL_NINJA);
        else if (t < 14.8) tocar(n2, 'idle');
        else tocar(n2, t < 17.4 ? 'attack' : 'death');
      }
      if (n3) {
        // vem andando do cerco, agarra ela e fica colado atras da barreira
        pos(n3, mistura(-12, -11.4, puxao), mistura(-22.5, -18.9, puxao), sx, sz);
        if (t < 12) andar(n3, dt, 'walk', VEL_NINJA);
        else tocar(n3, 'idle');
      }
      if (t >= 14.6) umaVez('golpe1', () => player.requestAttack(false));
      if (t >= 15.3) umaVez('golpe2', () => player.requestAttack(false));
      if (t >= 16.6) umaVez('golpe3', () => player.requestAttack(false));
      if (t >= 17.3) umaVez('golpe4', () => player.requestAttack(false));
      camera.position.set(-4.5, 3.8, -7);
      camera.lookAt(-12, 1.3, -17);
    } else if (t < 26) {
      // 4. O terceiro ninja foge com ela para o castelo
      const v = trecho(t, 20, 26);
      const fuga = v * 20; // velocidade constante: passos nao deslizam
      if (n3) { pos(n3, -11.4, -18.9 - fuga, -11.4, -80); andar(n3, dt, 'walk', VEL_NINJA); }
      if (m) {
        if (mulherAnimada) {
          // Sem clipe de carregar: ela corre ao lado, agarrada pelo braço
          pos(m, -12.4, -19.4 - fuga, -12.4, -80);
          andar(m, dt, 'run', VEL_MULHER_RUN);
        } else {
          m.grupo.visible = t < 21; // estática: some com o ninja, sem deslizar
        }
      }
      if (n1) tocar(n1, 'death');
      if (n2) tocar(n2, 'death');
      player.mesh.position.set(-12.8, 0.9, -14.5);
      player.setFacing(0, -1, dt);
      umaVez('grito2', () => { legenda.textContent = '— Tasukete...!'; somGrito(1.15, 0.28); });
      if (t > 22.5) legenda.textContent = '';
      const cv = suave(trecho(t, 20, 26));
      camera.position.set(mistura(-4.5, -6, cv), mistura(3.8, 6, cv), mistura(-7, -12, cv));
      camera.lookAt(-11, 1.3, mistura(-20, -55, cv));
    } else {
      // 5. A promessa: câmera sobe, castelo ao fundo, escurece
      legenda.textContent = 'Resgate a filha do chefe da vila.';
      if (m) m.grupo.visible = false;
      if (n3) n3.grupo.visible = false;
      player.mesh.position.set(-12.8, 0.9, -14.5);
      player.setFacing(0, -1, dt);
      const v = suave(trecho(t, 26, 29));
      camera.position.set(-12.8, mistura(6, 26, v), mistura(-4, 18, v));
      camera.lookAt(0, 2, -160);
      fade.style.opacity = String(clamp01(trecho(t, 29, DURACAO)));
    }

    player.updatePose(dt, samuraiAndando, false);
    if (t >= DURACAO) terminar();
  }

  return { iniciar, update, get ativa() { return ativa; } };
}
