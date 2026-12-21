// Cena final de agradecimento (~9,5 s, botao Pular).
// Depois de derrotar o ronin: a filha do chefe agradece, e o pai
// (chefe da vila) com dois segurancas agradece tambem. Eles falam
// para a camera, como na cena do ronin, entao nao importa se o
// samurai esta montado ou a pe. Depois vem a tela de vitoria.
// Modelos reaproveitados: mulher de kimono azul; pai e segurancas
// sao o modelo do ninja com cores diferentes (nao ha modelo de
// aldeao nos assets), parados em posicao de guarda, sem atacar.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

const MULHER_URL = new URL('../../assets/mulher.glb?v=20261221z2', import.meta.url).href;
const NINJA_URL = new URL('../../assets/ninja.glb?v=20261221z2', import.meta.url).href;
const DURACAO = 9.5;
const FALA_FILHA = 'Obrigada, samurai! Você me salvou.';
const FALA_PAI = 'Minha filha está a salvo graças a você. Nossa vila nunca esquecerá.';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const trecho = (t, a, b) => clamp01((t - a) / (b - a));
const suave = (v) => v * v * (3 - 2 * v);
const mistura = (a, b, v) => a + (b - a) * v;
// Reverencia: desce e volta
const reverencia = (t, a, b) => Math.sin(trecho(t, a, b) * Math.PI);

export function createFinalScene(scene, camera, onFim) {
  const grupo = new THREE.Group();
  grupo.visible = false;
  scene.add(grupo);
  const mixers = [];
  let filha = null;
  let pai = null;
  let guardas = [];
  let chegou = false;
  let pronto = false;

  function ator(url, clipNome, pos, escala, rotY, cor) {
    return new Promise((resolve) => {
      new GLTFLoader().load(url, (gltf) => {
        const modelo = cloneSkeleton(gltf.scene);
        modelo.scale.setScalar(escala);
        modelo.rotation.y = rotY;
        modelo.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            if (cor) { o.material = o.material.clone(); o.material.color.setHex(cor); }
          }
        });
        const caixa = new THREE.Group();
        caixa.position.set(pos[0], pos[1], pos[2]);
        caixa.add(modelo);
        grupo.add(caixa);
        const mixer = new THREE.AnimationMixer(modelo);
        mixers.push(mixer);
        const actions = {};
        for (const c of gltf.animations) actions[c.name] = mixer.clipAction(c);
        // O modelo do ninja nao tem clipe run: a corrida e o walk
        // acelerado, com o ritmo casado a velocidade do deslocamento
        // (dobro da caminhada anterior: ~2,9 m/s), pes sem deslizar.
        if (actions.walk) actions.walk.timeScale = 1.78;
        if (actions[clipNome]) actions[clipNome].play();
        caixa.userData.actions = actions;
        resolve(caixa);
      }, undefined, () => resolve(null));
    });
  }

  // Grupo diante do castelo, camera ja depois do torii (z=-195,4),
  // entao nada tampa a cena. Mulher a direita, pai a esquerda dela,
  // segurancas atras dos dois lados.
  Promise.all([
    ator(MULHER_URL, 'Idle', [1.2, 0.95, -203], 0.9, 0, null),
    ator(NINJA_URL, 'walk', [-1.0, 0.9, -209.0], 1.08, Math.PI / 2, 0xb08954),
    ator(NINJA_URL, 'walk', [-2.5, 0.9, -210.4], 1.02, Math.PI / 2, 0x44557a),
    ator(NINJA_URL, 'walk', [0.6, 0.9, -210.4], 1.02, Math.PI / 2, 0x44557a),
  ]).then(([f, p, g1, g2]) => {
    filha = f; pai = p; guardas = [g1, g2];
    // Ninja: modelo olha +Z com rotacao interna; o grupo gira para
    // ele ficar de frente para a camera (+z). A caixa do ninja fica
    // em y=0.9 e o modelo desce 0.9, como nos inimigos do jogo.
    for (const caixa of grupo.children) {
      if (caixa !== filha) {
        caixa.children[0].position.y = -0.9;
        caixa.rotation.order = 'YXZ';
        caixa.rotation.y = -Math.PI / 2; // de frente para a camera
      }
    }
    pronto = true;
  });

  const legenda = document.createElement('div');
  legenda.style.cssText = 'position:fixed;left:50%;bottom:9%;transform:translateX(-50%);z-index:95;' +
    'background:rgba(0,0,0,.6);color:#fff;padding:12px 24px;border-radius:12px;' +
    'font-family:sans-serif;font-size:21px;text-align:center;display:none;max-width:88vw';
  const btnPular = document.createElement('button');
  btnPular.textContent = 'Pular ⏭';
  btnPular.style.cssText = 'position:fixed;right:16px;top:16px;z-index:96;background:rgba(0,0,0,.55);' +
    'color:#fff;border:1px solid rgba(255,255,255,.5);padding:10px 18px;border-radius:12px;' +
    'font-family:sans-serif;font-size:16px;display:none';
  document.body.append(legenda, btnPular);

  let ativa = false;
  let t = 0;
  let espera = 0;
  let fase = 0;
  let musicaNos = [];

  function pararMusica() {
    for (const no of musicaNos) { try { no.stop(); } catch (e) {} }
    musicaNos = [];
  }

  function iniciarSom() {
    // Musiquinha de vitoria calma: notas pentatonicas tipo koto
    try {
      const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
      if (AC.state === 'suspended') AC.resume();
      const mestre = AC.createGain();
      mestre.gain.value = 0.16;
      mestre.connect(AC.destination);
      musicaNos.push(mestre);
      const notas = [523.25, 587.33, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25];
      notas.forEach((freq, i) => {
        const quando = AC.currentTime + 0.2 + i * 1.05;
        const o = AC.createOscillator(); const g = AC.createGain();
        o.type = 'triangle'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, quando);
        g.gain.exponentialRampToValueAtTime(0.5, quando + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.9);
        o.connect(g); g.connect(mestre);
        o.start(quando); o.stop(quando + 1);
        musicaNos.push(o);
      });
    } catch (e) {}
  }

  function iniciar() {
    // Volta todo mundo para o ponto de partida da cena
    if (pronto) {
      const partida = [[pai, -1.0, -209.0], [guardas[0], -2.5, -210.4], [guardas[1], 0.6, -210.4]];
      for (const [caixa, x, z] of partida) {
        if (!caixa) continue;
        caixa.position.set(x, 0.9, z);
        caixa.rotation.x = 0;
        caixa.rotation.y = -Math.PI / 2;
        const a = caixa.userData.actions;
        if (a && a.walk) { a.walk.reset().fadeIn(0.1).play(); if (a.idle) a.idle.fadeOut(0.1); }
      }
      if (filha) filha.rotation.x = 0;
    }
    ativa = true;
    t = 0; espera = 0; fase = 0; chegou = false;
    legenda.style.display = 'none';
    btnPular.style.display = 'block';
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = 'hidden';
    }
    iniciarSom();
  }

  function terminar() {
    if (!ativa) return;
    ativa = false;
    pararMusica();
    legenda.style.display = 'none';
    btnPular.style.display = 'none';
    grupo.visible = false;
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = '';
    }
    onFim(); // tela de vitoria
  }
  btnPular.addEventListener('click', terminar);

  function update(dt) {
    if (!ativa) return;
    if (!pronto) {
      espera += dt;
      if (espera > 6) terminar();
      return;
    }
    t += dt;
    for (const mixer of mixers) mixer.update(dt);
    grupo.visible = true;
    // O pai entra pelo portao do castelo com os segurancas atras,
    // CORRENDO de frente para a camera (velocidade constante casada
    // com os passos) ate perto dela. Tres movimentos: correr,
    // abaixar a cabeca em reverencia e idle.
    const entrada = trecho(t, 0.4, 2.4);
    if (pai) pai.position.z = mistura(-209.0, -203.2, entrada);
    if (guardas[0]) guardas[0].position.set(-2.5, 0.9, mistura(-210.4, -204.6, entrada));
    if (guardas[1]) guardas[1].position.set(mistura(0.6, 2.6, entrada), 0.9, mistura(-210.4, -204.6, entrada));
    if (guardas[1]) guardas[1].rotation.y = Math.atan2(-0.94, 0.33);
    if (entrada >= 1 && !chegou) {
      chegou = true;
      for (const caixa of [pai, ...guardas]) {
        const a = caixa && caixa.userData.actions;
        if (a && a.idle) { a.idle.reset().fadeIn(0.25).play(); if (a.walk) a.walk.fadeOut(0.25); }
      }
      if (guardas[1]) guardas[1].rotation.y = -Math.PI / 2;
    }
    // Correndo, tronco inclinado para frente; ao chegar, pai e
    // segurancas abaixam a cabeca em reverencia e ficam em idle.
    // A filha tambem abaixa a cabeca ao agradecer.
    const inclinacao = entrada > 0 && entrada < 1 ? 0.12 : 0;
    if (pai) pai.rotation.x = inclinacao + reverencia(t, 3.0, 5.0) * 0.3;
    for (const guarda of guardas) {
      if (guarda) guarda.rotation.x = inclinacao + reverencia(t, 3.0, 5.0) * 0.26;
    }
    if (filha) filha.rotation.x = reverencia(t, 5.8, 7.6) * 0.28;
    if (t >= 2.8 && fase === 0) {
      fase = 1;
      legenda.textContent = '— ' + FALA_PAI;
      legenda.style.display = 'block';
    } else if (t >= 5.6 && fase === 1) {
      fase = 2;
      legenda.textContent = '— ' + FALA_FILHA;
    } else if (t >= 8.2 && fase === 2) {
      fase = 3;
      legenda.style.display = 'none';
    }
    // Camera de frente para o grupo, aproximando devagar
    const aproxima = suave(trecho(t, 0, DURACAO));
    camera.position.set(mistura(0.4, 0.1, aproxima), mistura(2.3, 2.0, aproxima), mistura(-196.2, -197.0, aproxima));
    camera.lookAt(0.1, 1.3, -203.2);
    if (t >= DURACAO) terminar();
  }

  return { iniciar, update, get ativa() { return ativa; } };
}
