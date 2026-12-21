// Cena do ronin no portao do castelo (~9 s, botao Pular).
// Dispara quando o samurai passa o portao do segundo muro.
// O samurai NAO aparece (pode estar montado ou a pe): camera de
// frente para o ronin, mulher ao fundo, ele da uns passos em
// direcao a camera e fala olhando para ela.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { attachKatanaToRightHand } from './katana.js?v=20261221z18';
import { saidaAudio } from './audio.js?v=20261221z18';

const RONIN_URL = new URL('../../assets/ronin.glb?v=20261221z18', import.meta.url).href;
const NINJA_URL = new URL('../../assets/ninja.glb?v=20261221z18', import.meta.url).href;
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
    modelo.scale.setScalar(1.0);
    modelo.position.y = -0.9; // mesma base dos inimigos do jogo
    modelo.rotation.y = Math.PI / 2; // mesmo ajuste dos inimigos
    modelo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    try {
      attachKatanaToRightHand(modelo, { scale: 100, position: new THREE.Vector3(0, 10, 0), rotation: new THREE.Euler(-Math.PI / 2 + 0.1, 0, 0) });
    } catch (e) {}
    ronin = new THREE.Group();
    ronin.add(modelo);
    ronin.visible = false;
    scene.add(ronin);
    mixer = new THREE.AnimationMixer(modelo);
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
    // Passos com o walk dos ninjas (mesmo esqueleto Mixamo, ossos com
    // os mesmos nomes): troca o clipe walk do ronin pelo do ninja.
    // timeScale 0.83 casa o ritmo dos passos com o deslocamento da
    // cena (2,7 m em 2,4 s = 1,12 m/s), sem deslizar os pes.
    new GLTFLoader().load(NINJA_URL, (ninjaGltf) => {
      const walkNinja = ninjaGltf.animations.find((c) => c.name === 'walk');
      if (walkNinja) {
        actions.walk = mixer.clipAction(walkNinja);
        actions.walk.setLoop(THREE.LoopRepeat, Infinity);
        actions.walk.timeScale = 0.83;
      }
      pronto = true;
    }, undefined, () => { pronto = true; });
  }, undefined, () => { pronto = true; });

  function tocar(nome, fade = 0.2) {
    const proxima = actions[nome] || actions[nome[0].toUpperCase() + nome.slice(1)];
    if (!proxima || proxima === atual) return;
    proxima.reset().fadeIn(fade).play();
    if (atual) atual.fadeOut(fade);
    atual = proxima;
  }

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
    mixer.update(dt);
    // Ronin diante do castelo, CENTRALIZADO no quadro, olhando e
    // avancando para o lado do portao do segundo muro (x=8, z=-182),
    // de onde o jogador entrou. Camera fica desse mesmo lado,
    // recebendo o olhar dele. Mulher ao fundo (x=3, z=-204) e
    // castelo atras (x=0, z=-215).
    // Direcao dos passos: do castelo para o portao, (0.33, +0.94).
    // Velocidade constante casando com o ritmo do walk (2,7 m em
    // 2,4 s), sem deslizar os pes.
    const passos = trecho(t, 0.8, 3.2);
    ronin.position.set(mistura(0.5, 1.4, passos), 0.9, mistura(-203.5, -200.9, passos));
    // Modelo girado PI/2 por dentro (convencao dos inimigos):
    // yaw = atan2(-dz, dx) da direcao de andar (0.33, +0.94),
    // ou seja, de frente para o portao e para a camera.
    ronin.rotation.y = Math.atan2(-0.94, 0.33);
    ronin.visible = true;
    tocar(passos > 0 && passos < 1 ? 'walk' : 'idle');
    if (t >= 2.2 && !falou) {
      falou = true;
      legenda.textContent = '— ' + FALA;
      legenda.style.display = 'block';
    }
    // Camera do lado do portao do segundo muro, recuada e a
    // direita do santuario do castelo (x=2,8, z=-193): a linha de
    // visao passa ao lado do torii (z=-195,4) e da lanterna
    // (x=1,4, z=-197,5), sem nada tampando. Conferido em render
    // com as posicoes reais: ronin no centro do quadro em pe do
    // celular do comeco ao fim dos passos, de frente para a
    // camera/portao, mulher ao fundo a direita e castelo atras.
    // (A camera anterior, em x=3,4/z=-195,9, deixava a mulher
    // fora do quadro no celular em pe.)
    const aproxima = suave(trecho(t, 0, DURACAO));
    camera.position.set(mistura(3.1, 2.8, aproxima), mistura(2.5, 2.4, aproxima), mistura(-192.4, -193.0, aproxima));
    camera.lookAt(0.9, 1.35, -202.2);
    if (t >= DURACAO) terminar();
  }

  return { iniciar, update, get ativa() { return ativa; } };
}
