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
import { saidaAudio } from './audio.js?v=20261222z76';

const MULHER_URL = new URL('../../assets/mulher.glb?v=20261222z76', import.meta.url).href;
const NINJA_URL = new URL('../../assets/ninja.glb?v=20261222z76', import.meta.url).href;
const RONIN_URL = new URL('../../assets/ronin.glb?v=20261222z76', import.meta.url).href;
// Pai: campones japones medieval aprovado (assets/pai.glb, rig
// Mixamo, Idle/Walk/Run). Se o arquivo ainda nao estiver no repo,
// cai para o modelo atual (ninja recolorido) sem quebrar a cena.
const PAI_URL = new URL('../../assets/pai.glb?v=20261222z76', import.meta.url).href;
// Guardas: ashigaru aprovado (assets/guarda.glb, rig Mixamo,
// Idle/Walk/Run), com fallback para os ninjas azuis atuais.
const GUARDA_URL = new URL('../../assets/guarda.glb?v=20261222z76', import.meta.url).href;
const DURACAO = 14.8;
const FALA_FILHA = 'Obrigada, samurai! Você me salvou.';
const FALA_PAI = 'Minha filha está a salvo graças a você. Nossa vila nunca esquecerá.';
// Encenacao (posicoes reais do mapa): portao do segundo muro em
// x=8, z=-182; filha diante do castelo em z=-203. Eles correm um
// ao encontro do outro e se encontram no meio do caminho.
// Partidas: pai e segurancas do lado de fora do portao (z=-182),
// filha diante do castelo. Chegadas: calculadas ao iniciar, em
// linha diante do samurai (no meio da area, ronin caido ao lado).
const FILHA_INI = [0.0, -213.0]; // dentro do castelo, sai pelo vao do portao (0,-210.8)
const PAI_INI = [8.0, -175.4];
const G1_INI = [7.2, -174.6];
const G2_INI = [8.8, -174.6];
const CORRIDA_A = 0.2, CORRIDA_B = 7.6; // pai entra pelo portao; filha sai do castelo, passa pelo samurai e encontra o pai
const FILHA_A = 4.6; // filha comeca no plano aberto, para a camera mostrar a saida do castelo
const CORTE_PORTAO = 4.2; // plano 1 mostra pai e guardas atravessando o vao do portao
const FILHA_MEIO = [1.9, -201.0]; // passa ao lado do samurai, no centro da praca

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const trecho = (t, a, b) => clamp01((t - a) / (b - a));
const suave = (v) => v * v * (3 - 2 * v);
const mistura = (a, b, v) => a + (b - a) * v;
// Reverencia: desce e volta
const reverencia = (t, a, b) => Math.sin(trecho(t, a, b) * Math.PI);
// Trajetoria por pontos de passagem, velocidade constante pelo
// comprimento do caminho: garante passar SO pelo vao dos portoes,
// nunca atravessando muro ou parede.
function pontoNoCaminho(pontos, v) {
  const trechos = [];
  let total = 0;
  for (let i = 0; i < pontos.length - 1; i++) {
    const dx = pontos[i + 1][0] - pontos[i][0], dz = pontos[i + 1][1] - pontos[i][1];
    const len = Math.hypot(dx, dz); trechos.push(len); total += len;
  }
  let alvo = clamp01(v) * total;
  for (let i = 0; i < trechos.length; i++) {
    if (alvo <= trechos[i] || i === trechos.length - 1) {
      const f = trechos[i] ? alvo / trechos[i] : 0;
      return {
        x: mistura(pontos[i][0], pontos[i + 1][0], f),
        z: mistura(pontos[i][1], pontos[i + 1][1], f),
        yaw: Math.atan2(pontos[i + 1][0] - pontos[i][0], pontos[i + 1][1] - pontos[i][1]),
      };
    }
    alvo -= trechos[i];
  }
}

export function createFinalScene(scene, camera, onFim) {
  const grupo = new THREE.Group();
  grupo.visible = false;
  scene.add(grupo);
  const mixers = [];
  let filha = null;
  let pai = null;
  let guardas = [];
  let paiDesconto = -Math.PI / 2; // modelo novo: 0; ninja recolorido: -PI/2
  let guardaDesconto = -Math.PI / 2;
  let chegou = false;
  let contexto = { samurai: { x: -12.0, z: -190.0 }, ronin: null };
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
  let pronto = false;

  function ator(url, clipNome, pos, escala, rotY, cor, fallback) {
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
        if (actions.walk) actions.walk.timeScale = 2.2;
        // Filha: Run natural ~2,4 m/s; ela percorre ~8,7 m em 4,2 s
        // (2,1 m/s), entao o clipe roda um pouco mais devagar.
        if (actions.Run) actions.Run.timeScale = 1.25;
        // Pai campones: corre ~24 m em 7,4 s (3,3 m/s);
        // guardas ashigaru: ~25 m em 7,4 s (3,4 m/s)
        if (url === PAI_URL && actions.Run) actions.Run.timeScale = 1.35;
        if (url === GUARDA_URL && actions.Run) actions.Run.timeScale = 1.4;
        if (actions.Walk) actions.Walk.timeScale = 2.4;
        if (actions[clipNome]) actions[clipNome].play();
        caixa.userData.actions = actions;
        caixa.userData.novoModelo = url === PAI_URL || url === GUARDA_URL;
        caixa.userData.ossosRev = [];
        modelo.traverse((o) => {
          if (o.isBone && /spine1|spine2|neck|head$/i.test(o.name)) caixa.userData.ossosRev.push(o);
        });
        resolve(caixa);
      }, undefined, () => {
        // Sem pai.glb/guarda.glb no repo ainda: usa o modelo atual
        if (fallback) resolve(ator(...fallback));
        else resolve(null);
      });
    });
  }

  // Filha diante do castelo; pai e segurancas do lado de fora do
  // portao da segunda fileira de muros, prontos para entrar por ele.
  Promise.all([
    ator(MULHER_URL, 'Idle', [FILHA_INI[0], 0, FILHA_INI[1]], 0.9, 0, null),
    // Pai campones: origem no chao, ~1,70 m de corpo (1,86 com o
    // chapeu), escala 1,02; fallback: ninja recolorido atual
    ator(PAI_URL, 'Run', [PAI_INI[0], 0, PAI_INI[1]], 1.02, 0, null,
      [NINJA_URL, 'walk', [PAI_INI[0], 0.9, PAI_INI[1]], 1.08, Math.PI / 2, 0xb08954]),
    // Guardas ashigaru: origem no chao, ~1,70 m de corpo (1,81
    // com o chapeu), escala 1; fallback: ninjas azuis atuais
    ator(GUARDA_URL, 'Run', [G1_INI[0], 0, G1_INI[1]], 1.0, 0, null,
      [NINJA_URL, 'walk', [G1_INI[0], 0.9, G1_INI[1]], 1.02, Math.PI / 2, 0x44557a]),
    ator(GUARDA_URL, 'Run', [G2_INI[0], 0, G2_INI[1]], 1.0, 0, null,
      [NINJA_URL, 'walk', [G2_INI[0], 0.9, G2_INI[1]], 1.02, Math.PI / 2, 0x44557a]),
  ]).then(([f, p, g1, g2]) => {
    filha = f; pai = p; guardas = [g1, g2];
    // Ninja: modelo olha +Z com rotacao interna; a caixa do ninja
    // fica em y=0.9 e o modelo desce 0.9, como nos inimigos do jogo.
    for (const caixa of grupo.children) {
      if (caixa !== filha) {
        // Campones ja tem origem no chao: nao desce 0,9
        if (!caixa.userData.novoModelo) caixa.children[0].position.y = -0.9;
        caixa.rotation.order = 'YXZ';
      }
    }
    paiDesconto = pai && pai.userData.novoModelo ? 0 : -Math.PI / 2;
    guardaDesconto = guardas[0] && guardas[0].userData.novoModelo ? 0 : -Math.PI / 2;
    // Mulher nova (kimono azul): origem no chao, escala 1, clipes
    // Idle/Walk/Run. Antiga estatica: origem no centro, sem clipes;
    // nesse caso ela nao se move (nunca desliza como estatua).
    if (filha) {
      filha.rotation.order = 'YXZ';
      const a = filha.userData.actions;
      filha.userData.animada = !!(a && (a.Run || a.Walk));
      if (filha.userData.animada) {
        filha.children[0].scale.setScalar(0.9); // kit tem ~1,77 m; 0,90 deixa ~1,59 m, proporcional ao pai e ao samurai
        filha.position.y = 0;
      }
    }
    pronto = true;
  });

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
  let fase = 0;
  let musicaNos = [];

  function pararMusica() {
    for (const no of musicaNos) { try { no.stop(); } catch (e) {} }
    musicaNos = [];
  }

  function iniciarSom() {
    // Musica de vitoria calma e completa: koto pentatonico, flauta
    // longa por cima e taiko suave marcando o encontro. Volume
    // bem audivel (antes era so uma musiquinha baixa e esparsa).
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
      // Tema de vitoria (escala in): sobe, encontra, resolve calmo
      const NOTA = { D4: 293.66, E4: 329.63, F4: 349.23, A4: 440, C5: 523.25, D5: 587.33, F5: 698.46, A3: 220, D3: 146.83 };
      const tema = ['D4','F4','A4','C5','D5','C5','A4','F4','A4','C5','D5','F5','D5','C5','A4','F4','E4','D4'];
      tema.forEach((n, i) => koto(NOTA[n], t0 + i * 0.78, 0.5));
      flauta(NOTA.A4, t0 + 0.3, 3.4, 0.2);
      flauta(NOTA.D5, t0 + 4.2, 3.6, 0.2);
      flauta(NOTA.C5, t0 + 8.4, 3.4, 0.19);
      flauta(NOTA.A4, t0 + 11.8, 2.6, 0.18);
      taiko(t0 + 0.1, 0.6); taiko(t0 + 3.2, 0.45); taiko(t0 + 6.4, 0.55);
      taiko(t0 + 9.6, 0.45); taiko(t0 + 12.6, 0.6);
    } catch (e) {}
  }

  function abrirPortao(v) {
    // Folhas do portao da segunda fileira de muros girando para
    // dentro (v=0 fechado, v=1 aberto), sem atravessar porta fechada.
    const portao = window.__portaoSegundoMuro;
    const folhaL = portao && portao.getObjectByName('door-l');
    const folhaR = portao && portao.getObjectByName('door-r');
    if (folhaL) folhaL.rotation.y = -1.9 * v;
    if (folhaR) folhaR.rotation.y = 1.9 * v;
    // Portao do castelo tambem ja aberto, para a filha sair pelo vao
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
    // da cena, o corpo aparece mesmo assim (antes sumia no link
    // direto porque iniciar() rodava antes do load terminar).
    if (!roninProp || !enc) return;
    const yaw = 0.6;
    const off = [1.50 * 1.06, -0.14 * 1.06]; // centro do corpo no fim do death do kit
    const rx = off[0] * Math.cos(yaw) + off[1] * Math.sin(yaw);
    const rz = -off[0] * Math.sin(yaw) + off[1] * Math.cos(yaw);
    roninProp.position.set(enc.ronin[0] - rx, 0.88, enc.ronin[1] - rz); // corpo encostado na grama (-0,11), sem flutuar
    roninProp.rotation.y = yaw;
    roninProp.visible = true;
    if (roninProp.userData.mixer) roninProp.userData.mixer.update(0);
  }

  function iniciar(ctx) {
    if (ctx && ctx.samurai) contexto = ctx;
    // Esconde a mulher do gameplay (parada no castelo): na cena quem
    // aparece e so a atriz, para nao ficarem duas mulheres.
    if (window.__mulherCastelo) window.__mulherCastelo.visible = false;
    // Encenacao no MEIO DA PRACA, entre as casas do castelo
    // (casas em x=+-16, z=-200/-206; torii x=0, z=-195; castelo
    // z=-215). Samurai no centro da praca, ronin caido ao lado.
    // A filha sai pelo portao do castelo (z=-210) e o pai entra
    // pelo portao do segundo muro (8,-182); encontram-se diante
    // do samurai. Os dois portoes JA COMECAM ABERTOS, sem
    // animacao de abrir durante a cena.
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
      // Linha diante do samurai, do lado do portao: pai no centro,
      // filha AO LADO dele (2 m), guardas nas pontas atras.
      paiFim: [0.9, -197.8], filhaFim: [-0.6, -198.4],
      g1Fim: [-2.2, -196.8], g2Fim: [2.8, -196.8],
      // Centro do corpo caido: ao lado do samurai, no gramado.
      ronin: [-1.3, -199.8],
    };
    // Corpo do ronin caido e visivel: usa o corpo de cena na pose
    // final do clipe death (no jogo real, no lugar onde ele caiu;
    // o corpo do gameplay pode estar congelado no inicio da queda
    // porque o jogo pausa, entao ele some e entra este).
    if (contexto.ronin) contexto.ronin.visible = false;
    mostrarRoninCaido();
    // Volta todo mundo para o ponto de partida da cena
    if (pronto) {
      const partida = [[pai, PAI_INI], [guardas[0], G1_INI], [guardas[1], G2_INI]];
      for (const [caixa, ini] of partida) {
        if (!caixa) continue;
        caixa.position.set(ini[0], caixa.userData.novoModelo ? 0 : 0.9, ini[1]);
        caixa.rotation.x = 0;
        const a = caixa.userData.actions;
        const corre = a && (a.Run || a.walk);
        if (corre) { corre.reset().setEffectiveWeight(1).play(); }
        if (a && a.idle) a.idle.fadeOut(0.1);
        if (a && a.Idle) a.Idle.fadeOut(0.1);
      }
      if (filha) {
        filha.position.set(FILHA_INI[0], filha.userData.animada ? 0 : 0.95, FILHA_INI[1]);
        filha.rotation.set(0, 0, 0);
        const a = filha.userData.actions;
        if (a && a.Idle) { a.Idle.reset().setEffectiveWeight(1).play(); }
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
    if (window.__mulherCastelo) window.__mulherCastelo.visible = false; // continua escondida no gameplay
    if (roninProp) roninProp.visible = false;
    if (contexto.ronin) contexto.ronin.visible = true;
    abrirPortao(0);
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = '';
    }
    onFim(); // tela de vitoria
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

  function update(dt) {
    if (!ativa) return;
    animarSamurai(dt);
    if (!pronto) {
      espera += dt;
      if (espera > 6) terminar();
      return;
    }
    t += dt;
    // Uma mulher so: se a do gameplay carregar depois do inicio
    // da cena, ela continua escondida (antes duplicava em quadro).
    if (window.__mulherCastelo) window.__mulherCastelo.visible = false;
    for (const mixer of mixers) mixer.update(dt);
    grupo.visible = true;
    mostrarRoninCaido();
    // O samurai se vira para o grupo quando eles chegam, de frente
    // para o pai durante o agradecimento (montado, o cavalo vira
    // junto; no link direto, a pe, vira o corpo).
    if (t >= CORRIDA_B - 0.6 && contexto.player && enc) {
      const dx = enc.paiFim[0] - contexto.samurai.x;
      const dz = enc.paiFim[1] - contexto.samurai.z;
      contexto.player.setFacing(dx, dz, dt);
      if (contexto.horseMount && contexto.horseMount.state.mounted) {
        contexto.horseMount.syncHorseTransform(contexto.player.mesh, contexto.player.state);
      }
    }
    // O pai entra pelo portao da segunda fileira de muros com os
    // segurancas atras, e a filha corre ao encontro deles; os dois
    // lados se encontram no meio do caminho. Velocidade constante,
    // cada um olhando para onde anda (filha: yaw = atan2(dx,dz);
    // ninja: mesmo desconto de -PI/2 dos inimigos, sem andar de lado).
    abrirPortao(1); // portoes ja abertos desde o inicio da cena
    const entrada = trecho(t, CORRIDA_A, CORRIDA_B);
    const entradaPai = entrada;
    // Pai e guardas entram SO pelo vao do portao do segundo muro
    // (x=8, z=-182, abertura x 6,95..9,05): alinhados com o vao,
    // atravessam retos e so depois viram para a praca.
    const correrCaminho = (caixa, pontos, y, descontoYaw) => {
      if (!caixa) return;
      const p = pontoNoCaminho(pontos, entradaPai);
      caixa.position.set(p.x, y, p.z);
      caixa.rotation.y = p.yaw + descontoYaw;
    };
    correrCaminho(pai, [PAI_INI, [8.0, -185.5], enc.paiFim], pai && pai.userData.novoModelo ? 0 : 0.9, paiDesconto);
    const guardaY = guardas[0] && guardas[0].userData.novoModelo ? 0 : 0.9;
    correrCaminho(guardas[0], [G1_INI, [7.2, -185.5], enc.g1Fim], guardaY, guardaDesconto);
    correrCaminho(guardas[1], [G2_INI, [8.8, -185.5], enc.g2Fim], guardaY, guardaDesconto);
    const entradaFilha = trecho(t, FILHA_A, CORRIDA_B);
    if (filha && filha.userData.animada) {
      if (entradaFilha > 0 && entradaFilha < 1 && !filha.userData.correndo) {
        filha.userData.correndo = true;
        const a = filha.userData.actions;
        const clipe = a.Run || a.Walk;
        if (clipe) { clipe.reset().setEffectiveWeight(1).play(); if (a.Idle) a.Idle.fadeOut(0.2); }
      }
      // Sai SO pelo vao do portao do castelo (reta x=0 ate z=-207),
      // PASSA pelo samurai no centro da praca e encontra o pai.
      const p = pontoNoCaminho([FILHA_INI, [0.0, -207.0], FILHA_MEIO, enc.filhaFim], entradaFilha);
      filha.position.set(p.x, 0, p.z);
      filha.rotation.y = p.yaw;
    }
    if (entrada >= 1 && !chegou) {
      chegou = true;
      for (const caixa of [pai, ...guardas]) {
        const a = caixa && caixa.userData.actions;
        const parado = a && (a.Idle || a.idle);
        if (parado) { parado.reset().setEffectiveWeight(1).play(); }
        if (a && a.walk) a.walk.fadeOut(0.25);
        if (a && a.Run) a.Run.fadeOut(0.25);
        if (a && a.Walk) a.Walk.fadeOut(0.25);
      }
      if (filha) {
        filha.userData.correndo = false;
        const a = filha.userData.actions;
        if (a && a.Idle) { a.Idle.reset().setEffectiveWeight(1).play(); }
        if (a && a.Run) a.Run.fadeOut(0.25);
        if (a && a.Walk) a.Walk.fadeOut(0.25);
      }
    }
    // Ao se encontrarem, viram para o SAMURAI (onde ele estiver,
    // montado ou a pe) para agradecer, com giro suave — nao para
    // a camera.
    const virada = suave(trecho(t, CORRIDA_B, CORRIDA_B + 0.8));
    const girarPara = (caixa, ini, fim, descontoYaw) => {
      if (!caixa || virada <= 0) return;
      const yawCorrida = Math.atan2(fim[0] - ini[0], fim[1] - ini[1]) + descontoYaw;
      const yawAlvo = Math.atan2(contexto.samurai.x - caixa.position.x, contexto.samurai.z - caixa.position.z) + descontoYaw;
      let diff = yawAlvo - yawCorrida;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      caixa.rotation.y = yawCorrida + diff * virada;
    };
    girarPara(filha, FILHA_MEIO, enc.filhaFim, 0);
    girarPara(pai, [8.0, -185.5], enc.paiFim, paiDesconto);
    girarPara(guardas[0], [7.2, -185.5], enc.g1Fim, guardaDesconto);
    girarPara(guardas[1], [8.8, -185.5], enc.g2Fim, guardaDesconto);
    // Correndo, tronco inclinado para frente. No agradecimento,
    // TODOS abaixam a cabeca/tronco juntos, sincronizados e bem
    // visivel: uma reverencia na fala do pai e outra na fala da
    // filha, depois ficam em idle.
    const inclinacao = entradaPai > 0 && entradaPai < 1 ? 0.12 : 0;
    const rev = suave(trecho(t, 8.4, 9.1)) * (1 - suave(trecho(t, 12.9, 13.6)));
    // Reverencia aplicada DEPOIS do mixer (que ja rodou neste
    // frame): inclina a caixa inteira E dobra coluna/pescoco/
    // cabeca nos ossos, girando em torno do eixo horizontal
    // perpendicular a direcao para onde o ator olha (para o
    // samurai). So a caixa nao se lia em todos: a animacao idle
    // mantinha o tronco ereto e, vistos de costas, pai e filha
    // pareciam nao abaixar. Com os ossos, todos abaixam juntos.
    const aplicarReverencia = (caixa, incl, descontoYaw) => {
      if (!caixa) return;
      const yaw = caixa.rotation.y - descontoYaw; // direcao real do olhar
      // Eixo de dobra no mundo: horizontal, perpendicular ao olhar.
      // A caixa inteira gira em torno desse eixo (e nao rotation.x,
      // que nos ninjas inclinava de lado por causa do desconto de
      // yaw e deixava um guarda sem abaixar): os quatro inclinam
      // para a frente, juntos e na mesma medida.
      const eixo = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const qYaw = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0), caixa.rotation.y);
      caixa.quaternion.setFromAxisAngle(eixo, incl + 0.48 * rev).multiply(qYaw);
      if (rev <= 0) return;
      const qMundo = new THREE.Quaternion().setFromAxisAngle(eixo, 0.18 * rev);
      for (const osso of caixa.userData.ossosRev || []) {
        osso.updateWorldMatrix(true, false);
        const qPai = new THREE.Quaternion();
        osso.parent.getWorldQuaternion(qPai);
        const qOssoMundo = new THREE.Quaternion();
        osso.getWorldQuaternion(qOssoMundo);
        const qNovo = qPai.clone().invert().multiply(qMundo).multiply(qOssoMundo);
        osso.quaternion.copy(qNovo);
      }
    };
    aplicarReverencia(pai, inclinacao, paiDesconto);
    aplicarReverencia(guardas[0], inclinacao, guardaDesconto);
    aplicarReverencia(guardas[1], inclinacao, guardaDesconto);
    aplicarReverencia(filha, 0, 0);
    if (t >= 8.3 && fase === 0) {
      fase = 1;
      mostrarLegenda('— ' + FALA_PAI);
      legenda.style.display = legenda.textContent.trim() ? 'block' : 'none';
    } else if (t >= 10.8 && fase === 1) {
      fase = 2;
      mostrarLegenda('— ' + FALA_FILHA);
    } else if (t >= 13.6 && fase === 2) {
      fase = 3;
      legenda.style.display = 'none';
    }
    // Camera girada 90 graus para a esquerda em relacao ao plano
    // anterior: alinhada ao longo do caminho/praca, do sudeste
    // olhando para noroeste. Composicao: castelo/torii perto, a
    // esquerda; samurai e ronin caido no centro da praca de chao
    // branco; ao fundo o portao aberto do segundo muro, de onde o
    // pai vem com os guardas. Planos: 1) pai entrando pelo portao
    // aberto; corte para 2) plano aberto vendo a filha sair do
    // castelo e passar pelo samurai; 3) aproximacao do encontro e
    // da reverencia diante dele.
    const mistura3 = (a, b, v) => [mistura(a[0], b[0], v), mistura(a[1], b[1], v), mistura(a[2], b[2], v)];
    let cam, alvo;
    if (t < CORTE_PORTAO) {
      // Plano 1: camera dentro da area, alinhada com o vao do
      // portao aberto do segundo muro (8,-182), vendo pai e
      // guardas virem de fora e atravessarem o vao entre as
      // folhas abertas, sem passar por dentro do muro. O plano
      // dura ate eles ja estarem dentro e perto da camera.
      const avanco = suave(trecho(t, 0, CORTE_PORTAO));
      cam = mistura3([5.4, 3.4, -194.5], [4.6, 3.0, -193.0], avanco);
      alvo = mistura3([8.0, 1.3, -180.5], [7.6, 1.2, -184.0], avanco);
    } else {
      // Plano 2/3 espelhado para o outro lado da praca: castelo
      // perto a ESQUERDA, samurai e ronin caido no centro da praca
      // de chao branco, ao fundo o portao aberto do segundo muro
      // com o pai vindo com os guardas; filha sai do castelo,
      // passa pelo samurai e encontra o pai.
      const paraPlano3 = suave(trecho(t, CORRIDA_B, CORRIDA_B + 1.2));
      // Camera pelo nordeste: grupo no centro e, atras dele, a
      // arte do castelo com os muros em volta do portaozinho por
      // onde a filha sai (antes o castelo ficava cortado a esquerda).
      cam = mistura3([6.8, 7.4, -188.5], [6.2, 6.6, -189.6], paraPlano3);
      alvo = mistura3([-0.4, 1.4, -204.0], [0.0, 1.3, -203.0], paraPlano3);
    }
    camera.position.set(cam[0], cam[1], cam[2]);
    camera.lookAt(alvo[0], alvo[1], alvo[2]);
    if (t >= DURACAO) terminar();
  }

  return { iniciar, update, get ativa() { return ativa; } };
}
