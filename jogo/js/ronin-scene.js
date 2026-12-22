// Cena do ronin no portao do castelo (~9 s, botao Pular).
// Dispara quando o samurai passa o portao do segundo muro.
// O samurai NAO aparece (pode estar montado ou a pe): camera de
// frente para o ronin, SO ele em cena (sem a mulher atras),
// ele da uns passos em direcao a camera e fala olhando para ela.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { attachKatanaToRightHand } from './katana.js?v=20261222z75';
import { saidaAudio } from './audio.js?v=20261222z75';

const RONIN_URL = new URL('../../assets/ronin.glb?v=20261222z75', import.meta.url).href;
const DURACAO = 9;
const FALA = 'Você é muito corajoso de vir até aqui, agora enfrente as consequências.';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const trecho = (t, a, b) => clamp01((t - a) / (b - a));
const suave = (v) => v * v * (3 - 2 * v);
const mistura = (a, b, v) => a + (b - a) * v;

export function createRoninScene(scene, camera, onFim) {
  let ronin = null;
  let mixer = null;
  let actions = {};
  let atual = null;
  let pronto = false;

  new GLTFLoader().load(RONIN_URL, (gltf) => {
    const modelo = cloneSkeleton(gltf.scene);
    modelo.scale.setScalar(1.06); // mesmo tamanho do samurai
    modelo.position.y = -0.9; // mesma base dos inimigos do jogo
    modelo.rotation.y = Math.PI / 2; // mesmo ajuste dos inimigos
    modelo.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        // Armadura preta de verdade (o kit vem marrom escuro)
    const cores = o.geometry?.attributes?.color;
    if (cores && !o.geometry.userData.preto) {
      o.geometry.userData.preto = true;
      for (let i = 0; i < cores.count; i++) {
        const r = cores.getX(i), g = cores.getY(i), b = cores.getZ(i);
        const pele = r > 0.55 && r > g && g > b;
        if (!pele) {
          const lum = (0.3 * r + 0.59 * g + 0.11 * b) * 0.32;
          cores.setXYZ(i, lum, lum, lum * 1.12);
        }
      }
      cores.needsUpdate = true;
    }
      }
    });
    try {
      // Ronin do kit: katana na mao, lamina no eixo +Y da mao
      attachKatanaToRightHand(modelo, {
        scale: 1, position: new THREE.Vector3(-0.085, 0, 0.11),
        rotation: new THREE.Euler(Math.PI / 2, 0, 0), cabo: 0.15,
      });
    } catch (e) {}
    ronin = new THREE.Group();
    ronin.add(modelo);
    ronin.visible = false;
    scene.add(ronin);
    mixer = new THREE.AnimationMixer(modelo);
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    // Walk proprio do ronin do kit (ereto, sem o agachado do ninja).
    // timeScale 0.83 casa o ritmo dos passos com o deslocamento da
    // cena (2,7 m em 2,4 s = 1,12 m/s), sem deslizar os pes.
    if (actions.walk) {
      actions.walk.setLoop(THREE.LoopRepeat, Infinity);
      actions.walk.timeScale = 0.83;
    }
    pronto = true;
  }, undefined, () => { pronto = true; });

  function tocar(nome, fade = 0.2) {
    const proxima = actions[nome] || actions[nome[0].toUpperCase() + nome.slice(1)];
    if (!proxima) return;
    if (proxima === atual) {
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
    if (atual) atual.fadeOut(fade);
    atual = proxima;
  }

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
  document.body.append(legenda, btnPular);

  let ativa = false;
  let t = 0;
  let espera = 0;
  let falou = false;
  let musicaNos = [];

  function pararMusica() {
    for (const no of musicaNos) { try { no.stop(); } catch (e) {} }
    musicaNos = [];
  }

  function iniciarSom() {
    // Tensao grave: drone + taiko lento; voz grave sintetizada na fala
    try {
      const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
      if (AC.state === 'suspended') AC.resume();
      const mestre = AC.createGain();
      mestre.gain.value = 0.45; // tensao do ronin bem audivel
      mestre.connect(saidaAudio());
      musicaNos.push(mestre);
      const t0 = AC.currentTime + 0.05;
      const drone = AC.createOscillator(); const dg = AC.createGain();
      drone.type = 'sine'; drone.frequency.value = 73.42; // D2
      dg.gain.setValueAtTime(0.0001, t0);
      dg.gain.exponentialRampToValueAtTime(0.5, t0 + 1);
      dg.gain.setValueAtTime(0.5, t0 + DURACAO - 1);
      dg.gain.exponentialRampToValueAtTime(0.0001, t0 + DURACAO);
      drone.connect(dg); dg.connect(mestre);
      drone.start(t0); drone.stop(t0 + DURACAO + 0.1);
      musicaNos.push(drone);
      for (let i = 0; i < 5; i++) {
        const quando = t0 + 0.6 + i * 1.8;
        const o = AC.createOscillator(); const g = AC.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(110, quando);
        o.frequency.exponentialRampToValueAtTime(45, quando + 0.3);
        g.gain.setValueAtTime(i % 2 ? 0.45 : 0.8, quando);
        g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.4);
        o.connect(g); g.connect(mestre);
        o.start(quando); o.stop(quando + 0.45);
        musicaNos.push(o);
      }
      // Voz grave: silabas sintetizadas acompanhando a fala (2.2s a 7.5s)
      const silabas = 22;
      for (let i = 0; i < silabas; i++) {
        const quando = t0 + 2.2 + i * 0.24;
        const o = AC.createOscillator(); const g = AC.createGain(); const f = AC.createBiquadFilter();
        o.type = 'sawtooth';
        const base = 82 + Math.sin(i * 1.7) * 14;
        o.frequency.setValueAtTime(base, quando);
        o.frequency.exponentialRampToValueAtTime(base * 0.82, quando + 0.18);
        f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.1;
        g.gain.setValueAtTime(0.0001, quando);
        g.gain.exponentialRampToValueAtTime(0.55, quando + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.2);
        o.connect(f); f.connect(g); g.connect(mestre);
        o.start(quando); o.stop(quando + 0.22);
        musicaNos.push(o);
      }
    } catch (e) {}
  }

  function iniciar() {
    // Sem a mulher atras do ronin nesta cena (jogo e filme): a do
    // gameplay, parada no castelo, fica escondida enquanto ele fala.
    if (window.__mulherCastelo) window.__mulherCastelo.visible = false;
    ativa = true;
    t = 0; espera = 0; falou = false;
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
    if (ronin) ronin.visible = false;
    if (window.__mulherCastelo) window.__mulherCastelo.visible = false; // continua escondida no gameplay
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = '';
    }
    onFim(); // controle volta exatamente de onde estava
  }
  btnPular.addEventListener('click', terminar);

  function update(dt) {
    if (!ativa) return;
    if (!pronto || !ronin) {
      espera += dt;
      if (espera > 6) terminar();
      return;
    }
    t += dt;
    // Continua escondida a cena inteira, mesmo se carregar depois.
    if (window.__mulherCastelo) window.__mulherCastelo.visible = false;
    mixer.update(dt);
    // Ronin diante do castelo, CENTRALIZADO no quadro, olhando e
    // avancando para o lado do portao do segundo muro (x=8, z=-182),
    // de onde o jogador entrou. Camera fica desse mesmo lado,
    // recebendo o olhar dele. So o ronin em cena, castelo atras
    // (x=0, z=-215).
    // Direcao dos passos: do castelo para o portao, (0.33, +0.94).
    // Velocidade constante casando com o ritmo do walk (2,7 m em
    // 2,4 s), sem deslizar os pes.
    const passos = trecho(t, 0.8, 3.2);
    ronin.position.set(mistura(0.5, 1.4, passos), 0.86, mistura(-203.5, -200.9, passos)); // pes na grama da praca (-0,11), sem flutuar
    // Modelo girado PI/2 por dentro (convencao dos inimigos):
    // yaw = atan2(-dz, dx) da direcao de andar (0.33, +0.94),
    // ou seja, de frente para o portao e para a camera.
    ronin.rotation.y = Math.atan2(-0.94, 0.33);
    ronin.visible = true;
    tocar(passos > 0 && passos < 1 ? 'walk' : 'idle');
    if (t >= 2.2 && !falou) {
      falou = true;
      mostrarLegenda('— ' + FALA);
      legenda.style.display = legenda.textContent.trim() ? 'block' : 'none';
    }
    // Camera do lado do portao do segundo muro, recuada e a
    // direita do santuario do castelo (x=2,8, z=-193): a linha de
    // visao passa ao lado do torii (z=-195,4) e da lanterna
    // (x=1,4, z=-197,5), sem nada tampando. Conferido em render
    // com as posicoes reais: ronin no centro do quadro em pe do
    // celular do comeco ao fim dos passos, de frente para a
    // camera/portao, castelo atras.
    const aproxima = suave(trecho(t, 0, DURACAO));
    camera.position.set(mistura(3.1, 2.8, aproxima), mistura(2.5, 2.4, aproxima), mistura(-192.4, -193.0, aproxima));
    camera.lookAt(0.9, 1.35, -202.2);
    if (t >= DURACAO) terminar();
  }

  return { iniciar, update, get ativa() { return ativa; } };
}
