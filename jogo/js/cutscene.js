// Cena de abertura do samurai2 (~30 s, botão Pular).
// Usa só elementos que já estão no jogo: a rua da vila, o samurai
// (o próprio jogador), clones do ninja.glb e a mulher.glb.
// Ao terminar ou pular, remove os atores da cena e chama onFim(),
// que reinicia o jogo limpo na praia.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';

const MULHER_URL = new URL('../../assets/mulher.glb?v=20261221m', import.meta.url).href;
const NINJA_URL = new URL('../../assets/ninja.glb?v=20261221m', import.meta.url).href;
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
  return { grupo, modelo, mixer, actions, atual: null, yBase, grupoY: 0.9 };
}

function tocar(a, nome, fade = 0.18) {
  const proxima = a.actions[nome] || a.actions[nome?.toLowerCase()] ||
    a.actions[nome ? nome[0].toUpperCase() + nome.slice(1) : ''];
  if (!proxima || proxima === a.atual) return;
  proxima.reset().fadeIn(fade).play();
  if (a.atual) a.atual.fadeOut(fade);
  a.atual = proxima;
}

export function createCutscene(scene, player, camera, onFim) {
  // --- atores (carregam em paralelo; a cena espera ficarem prontos) ---
  let mulher = null;
  const ninjas = [];
  let prontos = false;
  let mulherAnimada = false;
  const loader = new GLTFLoader();
  let faltam = 2;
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
      n.grupo.visible = false;
      scene.add(n.grupo);
      ninjas.push(n);
    }
    carregou();
  }, undefined, carregou);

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
      o.connect(f); f.connect(g); g.connect(AC.destination);
      o.start(t0); o.stop(t0 + 0.55);
    } catch (e) {}
  }

  function umaVez(chave, fn) {
    if (!eventos.has(chave)) { eventos.add(chave); fn(); }
  }

  function pos(a, x, z, olharX, olharZ) {
    a.grupo.position.set(x, a.grupoY, z);
    if (olharX !== undefined) a.grupo.rotation.y = Math.atan2(olharX - x, olharZ - z);
  }

  function iniciar() {
    ativa = true;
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
    legenda.style.display = 'none';
    btnPular.style.display = 'none';
    fade.style.display = 'none';
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = '';
    }
    if (mulher) mulher.grupo.visible = false;
    for (const n of ninjas) n.grupo.visible = false;
    onFim(); // estado limpo de início de jogo na praia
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
    t += dt;
    if (mulher) mulher.mixer.update(dt);
    for (const n of ninjas) n.mixer.update(dt);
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
          pos(m, -12, mistura(-6, -18, v), -12, -30);
          tocar(m, 'walk');
        } else {
          pos(m, -12, -18, -12, -30); // estática: já na posição, sem deslizar
        }
      }
      camera.position.set(mistura(-4, -5.5, v), 3.2, mistura(2, -9, v));
      camera.lookAt(-12, 1.3, mistura(-8, -18, v));
    } else if (t < 10) {
      // 2. Três ninjas surgem e cercam ela; ela recua e grita
      const v = suave(trecho(t, 5, 7.5));
      if (m) {
        const recuo = suave(trecho(t, 7.5, 9)) * 1.6;
        pos(m, -12, -18 + recuo, -12, -30);
        tocar(m, 'idle');
      }
      const cercos = [[-14.2, -20.5], [-9.8, -20.5], [-12, -22.5]];
      const origens = [[-19, -26], [-5, -26], [-12, -30]];
      ninjas.forEach((n, i) => {
        n.grupo.visible = true;
        const x = mistura(origens[i][0], cercos[i][0], v);
        const z = mistura(origens[i][1], cercos[i][1], v);
        const salto = Math.sin(v * Math.PI) * 1.6; // descem dos telhados
        pos(n, x, z, -12, -18);
        n.grupo.position.y = 0.9 + salto;
        tocar(n, v < 1 ? 'jump' : 'idle');
      });
      umaVez('grito1', () => { legenda.textContent = '— Tasukete!'; somGrito(1, 0.5); });
      if (t > 8.6) legenda.textContent = '';
      camera.position.set(-5.5, 3.4, -9);
      camera.lookAt(-12, 1.3, -19);
    } else if (t < 20) {
      // 3. Samurai corre da praia e luta com dois ninjas
      legenda.textContent = '';
      const corrida = suave(trecho(t, 10, 14));
      const sx = mistura(-20, -12.8, corrida);
      const sz = mistura(6, -14.5, corrida);
      samuraiAndando = corrida < 1;
      player.mesh.position.set(sx, 0.9, sz);
      player.setFacing(-12 - sx, -19 - sz, dt);
      if (m) { pos(m, -10.4, -16.4, -12, -22); tocar(m, 'idle'); }
      // Dois ninjas encaram o samurai; o terceiro fica com ela
      if (n1) { pos(n1, -14.0, -17.5, sx, sz); tocar(n1, t < 15.2 ? 'idle' : 'death'); }
      if (n2) { pos(n2, -10.2, -18.6, sx, sz); tocar(n2, t < 17.4 ? 'attack' : 'death'); }
      if (n3) { pos(n3, -11.2, -17.6, -10.4, -16.4); tocar(n3, 'idle'); }
      if (t >= 14.6) umaVez('golpe1', () => player.requestAttack(false));
      if (t >= 15.3) umaVez('golpe2', () => player.requestAttack(false));
      if (t >= 16.6) umaVez('golpe3', () => player.requestAttack(false));
      if (t >= 17.3) umaVez('golpe4', () => player.requestAttack(false));
      camera.position.set(-4.5, 3.8, -7);
      camera.lookAt(-12, 1.3, -17);
    } else if (t < 26) {
      // 4. O terceiro ninja foge com ela para o castelo
      const v = trecho(t, 20, 26);
      const fuga = v * v * 46; // acelera rua abaixo
      if (n3) { pos(n3, -11.2, -17.6 - fuga, -11.2, -80); tocar(n3, 'walk'); }
      if (m) {
        if (mulherAnimada) {
          // Sem clipe de carregar: ela corre ao lado, agarrada pelo braço
          pos(m, -10.4, -17.2 - fuga, -10.4, -80);
          tocar(m, 'run');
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
