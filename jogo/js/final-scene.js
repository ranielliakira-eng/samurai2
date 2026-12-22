// Cena final (~6,5 s, botao Pular), no jogo e no minifilme.
// Depois de derrotar o ronin: ficam SO o samurai, em idle
// natural no centro da praca do castelo, e o ronin caido ao
// lado dele. Sem mulher, sem pai e sem guardas, e sem falas
// (sem caixa de dialogo). Depois vem a tela de vitoria no jogo
// ou os creditos no filme.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { saidaAudio } from './audio.js?v=20261222z71';

const RONIN_URL = new URL('../../assets/ronin.glb?v=20261222z71', import.meta.url).href;
const DURACAO = 6.5;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const trecho = (t, a, b) => clamp01((t - a) / (b - a));
const suave = (v) => v * v * (3 - 2 * v);
const mistura = (a, b, v) => a + (b - a) * v;

export function createFinalScene(scene, camera, onFim) {
  let contexto = { samurai: { x: 0.0, z: -201.0 }, ronin: null };
  let roninProp = null;
  let enc = null; // encenacao calculada ao iniciar
  new GLTFLoader().load(RONIN_URL, (gltf) => {
    // Corpo caido de cena: mesmo encaixe dos inimigos (caixa y=0.9,
    // modelo y=-0.9, rotY=PI/2) com o clipe death congelado no fim.
    const modelo = cloneSkeleton(gltf.scene);
    modelo.rotation.y = Math.PI / 2;
    modelo.position.y = -0.9;
    // Mesmo tamanho do ronin do jogo (grupo em escala 1,06) e sem
    // corte de frustum: o clipe death desloca o quadril ~1,45 m da
    // origem, entao a esfera de corte do bind pose escondia o corpo.
    modelo.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true; o.frustumCulled = false;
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
      if (o.name === 'attach-belt-mesh') o.visible = false; // sem espadas da cintura duplicadas
    });
    roninProp = new THREE.Group();
    roninProp.scale.setScalar(1.06); // mesmo tamanho do samurai
    roninProp.add(modelo);
    const mixer = new THREE.AnimationMixer(modelo);
    roninProp.userData.mixer = mixer;
    const morte = gltf.animations.find((c) => c.name === 'death');
    if (morte) {
      const acao = mixer.clipAction(morte);
      acao.setLoop(THREE.LoopOnce, 1);
      acao.clampWhenFinished = true;
      acao.play();
      mixer.update(morte.duration + 0.1);
    }
    roninProp.visible = false;
    scene.add(roninProp);
  });

  const btnPular = document.createElement('button');
  btnPular.textContent = 'Pular ⏭';
  btnPular.style.cssText = 'position:fixed;right:16px;top:16px;z-index:96;background:rgba(0,0,0,.55);' +
    'color:#fff;border:1px solid rgba(255,255,255,.5);padding:10px 18px;border-radius:12px;' +
    'font-family:sans-serif;font-size:16px;display:none';
  document.body.append(btnPular);

  let ativa = false;
  let t = 0;
  let espera = 0;
  let musicaNos = [];

  function pararMusica() {
    for (const no of musicaNos) { try { no.stop(); } catch (e) {} }
    musicaNos = [];
  }

  function iniciarSom() {
    // Musica de vitoria calma e curta, do tamanho da cena: koto
    // pentatonico, flauta longa por cima e taiko suave.
    try {
      const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
      if (AC.state === 'suspended') AC.resume();
      const mestre = AC.createGain();
      mestre.gain.value = 0.45;
      mestre.connect(saidaAudio());
      musicaNos.push(mestre);
      const t0 = AC.currentTime + 0.1;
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
      function taiko(quando, vol = 0.55) {
        const o = AC.createOscillator(); const g = AC.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(130, quando);
        o.frequency.exponentialRampToValueAtTime(48, quando + 0.28);
        g.gain.setValueAtTime(vol, quando);
        g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.4);
        o.connect(g); g.connect(mestre);
        o.start(quando); o.stop(quando + 0.45);
        musicaNos.push(o);
      }
      // Tema de vitoria (escala in): sobe e resolve calmo
      const NOTA = { D4: 293.66, E4: 329.63, F4: 349.23, A4: 440, C5: 523.25, D5: 587.33 };
      const tema = ['D4', 'F4', 'A4', 'C5', 'D5', 'C5', 'A4', 'F4', 'E4', 'D4'];
      tema.forEach((n, i) => koto(NOTA[n], t0 + i * 0.62, 0.5));
      flauta(NOTA.A4, t0 + 0.3, 2.8, 0.2);
      flauta(NOTA.D5, t0 + 3.2, 2.8, 0.19);
      taiko(t0 + 0.1, 0.6); taiko(t0 + 3.1, 0.5); taiko(t0 + 5.7, 0.6);
    } catch (e) {}
  }

  function abrirPortao(v) {
    // Folhas do portao da segunda fileira de muros girando para
    // dentro (v=0 fechado, v=1 aberto).
    const portao = window.__portaoSegundoMuro;
    const folhaL = portao && portao.getObjectByName('door-l');
    const folhaR = portao && portao.getObjectByName('door-r');
    if (folhaL) folhaL.rotation.y = -1.9 * v;
    if (folhaR) folhaR.rotation.y = 1.9 * v;
    // Portao do castelo tambem aberto, como ele deixou ao passar
    for (const folha of window.__portasCastelo || []) {
      folha.rotation.y = (folha.name.endsWith('door-left') ? 1.9 : -1.9) * v;
    }
  }

  function mostrarRoninCaido() {
    // O fim do clipe death deixa o quadril em (20,7; 11,6; 144,5)
    // cm no espaco do modelo; com rotY=PI/2 e escala 1,06 o corpo
    // fica ~1,53 m a frente da origem do prop. Compensamos para o
    // CENTRO do corpo cair no ponto encenado, ao lado do samurai.
    // Tambem roda no update: se o modelo carregar depois do inicio
    // da cena, o corpo aparece mesmo assim.
    if (!roninProp || !enc) return;
    const yaw = 0.6;
    const off = [1.50 * 1.06, -0.14 * 1.06]; // centro do corpo no fim do death do kit
    const rx = off[0] * Math.cos(yaw) + off[1] * Math.sin(yaw);
    const rz = -off[0] * Math.sin(yaw) + off[1] * Math.cos(yaw);
    roninProp.position.set(enc.ronin[0] - rx, 0.88, enc.ronin[1] - rz); // corpo encostado na grama, sem flutuar
    roninProp.rotation.y = yaw;
    roninProp.visible = true;
    if (roninProp.userData.mixer) roninProp.userData.mixer.update(0);
  }

  function iniciar(ctx) {
    if (ctx && ctx.samurai) contexto = ctx;
    // Sem mulher na cena final: a do gameplay (parada no castelo)
    // fica escondida enquanto a cena roda.
    if (window.__mulherCastelo) window.__mulherCastelo.visible = false;
    // Encenacao no MEIO DA PRACA, entre as casas do castelo:
    // samurai no centro, ronin caido ao lado, e mais ninguem.
    // Os portoes JA COMECAM ABERTOS, como ele os deixou.
    abrirPortao(1);
    const SAM = [0.0, -201.0];
    if (contexto.player && contexto.player.mesh) {
      contexto.player.mesh.position.x = SAM[0];
      contexto.player.mesh.position.z = SAM[1];
      if (contexto.horseMount && contexto.horseMount.state.mounted) {
        contexto.horseMount.syncHorseTransform(contexto.player.mesh, contexto.player.state);
      }
    }
    contexto.samurai = { x: SAM[0], z: SAM[1] };
    enc = {
      sam: SAM,
      // Centro do corpo caido: ao lado do samurai, no gramado.
      ronin: [-1.3, -199.8],
    };
    // Corpo do ronin caido e visivel: usa o corpo de cena na pose
    // final do clipe death (o corpo do gameplay pode estar
    // congelado no inicio da queda porque o jogo pausa, entao
    // ele some e entra este).
    if (contexto.ronin) contexto.ronin.visible = false;
    mostrarRoninCaido();
    ativa = true;
    t = 0; espera = 0;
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
    btnPular.style.display = 'none';
    if (window.__mulherCastelo) window.__mulherCastelo.visible = true;
    if (roninProp) roninProp.visible = false;
    if (contexto.ronin) contexto.ronin.visible = true;
    abrirPortao(0);
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = '';
    }
    onFim(); // tela de vitoria (jogo) ou creditos (filme)
  }
  btnPular.addEventListener('click', terminar);

  // O samurai da cena e o player do jogo: sem rodar o mixer dele
  // aqui, ele ficava congelado na pose de bind (T-pose), porque o
  // loop principal nao chama updatePose durante a cena final.
  // Rodando o idle (ou a pose montada, se veio a cavalo) a cena
  // inteira, ele fica em idle natural do comeco ao fim.
  function animarSamurai(dt) {
    const pl = contexto.player;
    if (pl && pl.updatePose) {
      // Sem resto de golpe: o cronometro do ataque nao anda durante
      // a cena, e um resto dele travaria a escolha do idle.
      if (pl.state) { pl.state.attackTime = 0; pl.state.comboStep = 0; }
      const montado = !!(contexto.horseMount && contexto.horseMount.state.mounted);
      if (pl.garantirPoseParada) pl.garantirPoseParada(montado);
      pl.updatePose(dt, false, montado);
    }
  }

  function posicionarCamera() {
    // Plano unico, aproximando devagar: samurai e ronin caido no
    // centro da praca, castelo ao fundo. Sem ninguem mais em cena.
    const avanco = suave(trecho(t, 0, DURACAO));
    const cam = [
      mistura(-7.2, -6.0, avanco),
      mistura(3.6, 2.9, avanco),
      mistura(-193.2, -194.6, avanco),
    ];
    const alvo = [mistura(-0.2, -0.5, avanco), 0.9, -200.4];
    camera.position.set(cam[0], cam[1], cam[2]);
    camera.lookAt(alvo[0], alvo[1], alvo[2]);
  }

  function update(dt) {
    if (!ativa) return;
    animarSamurai(dt);
    // Espera o corpo do ronin carregar (link direto frio), sem
    // gastar o tempo da cena; desiste depois de 6 s.
    if (!roninProp) {
      espera += dt;
      posicionarCamera();
      if (espera > 6) terminar();
      return;
    }
    t += dt;
    // A mulher do gameplay continua escondida a cena inteira,
    // mesmo se carregar depois do inicio.
    if (window.__mulherCastelo) window.__mulherCastelo.visible = false;
    mostrarRoninCaido();
    // O samurai se vira para o ronin caido e fica olhando para
    // ele em idle (montado, o cavalo vira junto).
    if (contexto.player && enc) {
      const dx = enc.ronin[0] - contexto.samurai.x;
      const dz = enc.ronin[1] - contexto.samurai.z;
      contexto.player.setFacing(dx, dz, dt);
      if (contexto.horseMount && contexto.horseMount.state.mounted) {
        contexto.horseMount.syncHorseTransform(contexto.player.mesh, contexto.player.state);
      }
    }
    abrirPortao(1); // portoes ja abertos desde o inicio da cena
    posicionarCamera();
    if (t >= DURACAO) terminar();
  }

  return { iniciar, update, get ativa() { return ativa; } };
}
