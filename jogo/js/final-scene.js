// Cena final de agradecimento (~11,5 s, botao Pular).
// Depois de derrotar o ronin: o pai (chefe da vila) entra com dois
// segurancas pelo portao da SEGUNDA fileira de muros (x=8, z=-182,
// o mesmo por onde o jogador passou), a filha corre ao encontro
// deles, encontram-se no meio do caminho, abaixam a cabeca
// agradecendo e ficam em idle. Depois vem a tela de vitoria.
// Modelos reaproveitados: mulher de kimono azul; pai e segurancas
// sao o modelo do ninja com cores diferentes (nao ha modelo de
// aldeao nos assets), parados em posicao de guarda, sem atacar.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

const MULHER_URL = new URL('../../assets/mulher.glb?v=20261221z3', import.meta.url).href;
const NINJA_URL = new URL('../../assets/ninja.glb?v=20261221z3', import.meta.url).href;
const DURACAO = 11.5;
const FALA_FILHA = 'Obrigada, samurai! Você me salvou.';
const FALA_PAI = 'Minha filha está a salvo graças a você. Nossa vila nunca esquecerá.';
// Encenacao (posicoes reais do mapa): portao do segundo muro em
// x=8, z=-182; filha diante do castelo em z=-203. Eles correm um
// ao encontro do outro e se encontram no meio do caminho.
const FILHA_INI = [1.2, -203.0], FILHA_FIM = [3.4, -194.6];
const PAI_INI = [8.0, -178.8], PAI_FIM = [5.2, -193.4];
const G1_INI = [7.6, -177.4], G1_FIM = [4.2, -192.2];
const G2_INI = [8.8, -177.4], G2_FIM = [6.8, -192.2];
const CORRIDA_A = 0.4, CORRIDA_B = 4.6; // 4,2 s de corrida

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
        // (~15 m em 4,2 s = 3,6 m/s; walk natural ~1,35 m/s).
        if (actions.walk) actions.walk.timeScale = 2.64;
        // Filha: Run natural ~2,4 m/s; ela percorre ~8,7 m em 4,2 s
        // (2,1 m/s), entao o clipe roda um pouco mais devagar.
        if (actions.Run) actions.Run.timeScale = 0.86;
        if (actions.Walk) actions.Walk.timeScale = 2.07;
        if (actions[clipNome]) actions[clipNome].play();
        caixa.userData.actions = actions;
        resolve(caixa);
      }, undefined, () => resolve(null));
    });
  }

  // Filha diante do castelo; pai e segurancas do lado de fora do
  // portao da segunda fileira de muros, prontos para entrar por ele.
  Promise.all([
    ator(MULHER_URL, 'Idle', [FILHA_INI[0], 0.95, FILHA_INI[1]], 0.9, 0, null),
    ator(NINJA_URL, 'walk', [PAI_INI[0], 0.9, PAI_INI[1]], 1.08, Math.PI / 2, 0xb08954),
    ator(NINJA_URL, 'walk', [G1_INI[0], 0.9, G1_INI[1]], 1.02, Math.PI / 2, 0x44557a),
    ator(NINJA_URL, 'walk', [G2_INI[0], 0.9, G2_INI[1]], 1.02, Math.PI / 2, 0x44557a),
  ]).then(([f, p, g1, g2]) => {
    filha = f; pai = p; guardas = [g1, g2];
    // Ninja: modelo olha +Z com rotacao interna; a caixa do ninja
    // fica em y=0.9 e o modelo desce 0.9, como nos inimigos do jogo.
    for (const caixa of grupo.children) {
      if (caixa !== filha) {
        caixa.children[0].position.y = -0.9;
        caixa.rotation.order = 'YXZ';
      }
    }
    // Mulher nova (kimono azul): origem no chao, escala 1, clipes
    // Idle/Walk/Run. Antiga estatica: origem no centro, sem clipes;
    // nesse caso ela nao se move (nunca desliza como estatua).
    if (filha) {
      const a = filha.userData.actions;
      filha.userData.animada = !!(a && (a.Run || a.Walk));
      if (filha.userData.animada) {
        filha.children[0].scale.setScalar(1.0);
        filha.position.y = 0;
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
      const partida = [[pai, PAI_INI], [guardas[0], G1_INI], [guardas[1], G2_INI]];
      for (const [caixa, ini] of partida) {
        if (!caixa) continue;
        caixa.position.set(ini[0], 0.9, ini[1]);
        caixa.rotation.x = 0;
        const a = caixa.userData.actions;
        if (a && a.walk) { a.walk.reset().fadeIn(0.1).play(); if (a.idle) a.idle.fadeOut(0.1); }
      }
      if (filha) {
        filha.position.set(FILHA_INI[0], filha.userData.animada ? 0 : 0.95, FILHA_INI[1]);
        filha.rotation.set(0, 0, 0);
        const a = filha.userData.actions;
        if (a && a.Idle) { a.Idle.reset().fadeIn(0.1).play(); }
        if (a && a.Run) a.Run.fadeOut(0.1);
        if (a && a.Walk) a.Walk.fadeOut(0.1);
      }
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
    // O pai entra pelo portao da segunda fileira de muros com os
    // segurancas atras, e a filha corre ao encontro deles; os dois
    // lados se encontram no meio do caminho. Velocidade constante,
    // cada um olhando para onde anda (filha: yaw = atan2(dx,dz);
    // ninja: mesmo desconto de -PI/2 dos inimigos, sem andar de lado).
    const entrada = trecho(t, CORRIDA_A, CORRIDA_B);
    const correr = (caixa, ini, fim, y, descontoYaw) => {
      if (!caixa) return;
      caixa.position.set(mistura(ini[0], fim[0], entrada), y, mistura(ini[1], fim[1], entrada));
      caixa.rotation.y = Math.atan2(fim[0] - ini[0], fim[1] - ini[1]) + descontoYaw;
    };
    if (filha && filha.userData.animada) {
      if (entrada > 0 && entrada < 1 && !filha.userData.correndo) {
        filha.userData.correndo = true;
        const a = filha.userData.actions;
        const clipe = a.Run || a.Walk;
        if (clipe) { clipe.reset().fadeIn(0.2).play(); if (a.Idle) a.Idle.fadeOut(0.2); }
      }
      correr(filha, FILHA_INI, FILHA_FIM, 0, 0);
    }
    correr(pai, PAI_INI, PAI_FIM, 0.9, -Math.PI / 2);
    correr(guardas[0], G1_INI, G1_FIM, 0.9, -Math.PI / 2);
    correr(guardas[1], G2_INI, G2_FIM, 0.9, -Math.PI / 2);
    if (entrada >= 1 && !chegou) {
      chegou = true;
      for (const caixa of [pai, ...guardas]) {
        const a = caixa && caixa.userData.actions;
        if (a && a.idle) { a.idle.reset().fadeIn(0.25).play(); if (a.walk) a.walk.fadeOut(0.25); }
      }
      if (filha) {
        filha.userData.correndo = false;
        const a = filha.userData.actions;
        if (a && a.Idle) { a.Idle.reset().fadeIn(0.25).play(); }
        if (a && a.Run) a.Run.fadeOut(0.25);
        if (a && a.Walk) a.Walk.fadeOut(0.25);
      }
    }
    // Ao se encontrarem, viram para o lado do portao/camera (onde
    // esta o samurai) para agradecer, com giro suave.
    const virada = suave(trecho(t, CORRIDA_B, CORRIDA_B + 0.8));
    const girarPara = (caixa, ini, fim, descontoYaw) => {
      if (!caixa || virada <= 0) return;
      const yawCorrida = Math.atan2(fim[0] - ini[0], fim[1] - ini[1]) + descontoYaw;
      const yawAlvo = Math.atan2(0.42, 0.91) + descontoYaw;
      let diff = yawAlvo - yawCorrida;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      caixa.rotation.y = yawCorrida + diff * virada;
    };
    girarPara(filha, FILHA_INI, FILHA_FIM, 0);
    girarPara(pai, PAI_INI, PAI_FIM, -Math.PI / 2);
    girarPara(guardas[0], G1_INI, G1_FIM, -Math.PI / 2);
    girarPara(guardas[1], G2_INI, G2_FIM, -Math.PI / 2);
    // Correndo, tronco inclinado para frente; ao chegar, pai e
    // segurancas abaixam a cabeca em reverencia e ficam em idle.
    // A filha tambem abaixa a cabeca ao agradecer.
    const inclinacao = entrada > 0 && entrada < 1 ? 0.12 : 0;
    if (pai) pai.rotation.x = inclinacao + reverencia(t, 5.6, 7.6) * 0.3;
    for (const guarda of guardas) {
      if (guarda) guarda.rotation.x = inclinacao + reverencia(t, 5.6, 7.6) * 0.26;
    }
    if (filha) filha.rotation.x = reverencia(t, 8.0, 9.8) * 0.28;
    if (t >= 5.4 && fase === 0) {
      fase = 1;
      legenda.textContent = '— ' + FALA_PAI;
      legenda.style.display = 'block';
    } else if (t >= 7.8 && fase === 1) {
      fase = 2;
      legenda.textContent = '— ' + FALA_FILHA;
    } else if (t >= 10.2 && fase === 2) {
      fase = 3;
      legenda.style.display = 'none';
    }
    // Camera do lado do portao da segunda fileira, olhando pelo
    // eixo portao -> castelo: ve o pai entrando pelo portao, a
    // filha vindo ao encontro e o encontro no meio, sem muro nem
    // torii tampando. Avanca devagar atras deles (conferido em
    // render com as posicoes reais, quadro de celular em pe).
    const avanco = suave(trecho(t, 0, 5.4));
    camera.position.set(mistura(10.5, 8.2, avanco), mistura(4.2, 3.0, avanco), mistura(-171.0, -184.5, avanco));
    const aproxima = suave(trecho(t, 5.4, DURACAO));
    camera.position.x = mistura(camera.position.x, 8.6, aproxima);
    camera.position.y = mistura(camera.position.y, 2.8, aproxima);
    camera.position.z = mistura(camera.position.z, -186.0, aproxima);
    camera.lookAt(mistura(4.6, 4.8, avanco), 1.2, mistura(-194.0, -193.6, avanco));
    if (t >= DURACAO) terminar();
  }

  return { iniciar, update, get ativa() { return ativa; } };
}
