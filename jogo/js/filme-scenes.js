// Cenas 3 a 6 do minifilme "Samurai" (roteiro em
// workspace/samurai2-prototipo/roteiro-filme-samurai2.md):
//  cavalo   - corre para o cavalo, ninjas bloqueiam, luta e monta
//  ponte    - ninjas bloqueiam a ponte, ele passa atropelando
//  arrozais - encurralado por 4 ninjas, luta montado, foge p/ portoes
//  muros    - entra montado pelo portao, ninjas atacam e o cavalo cai
//  luta     - luta final coreografada contra o ronin (so no filme)
// Usa o samurai e o cavalo do proprio gameplay (sem duplicar atores)
// e clones do ninja.glb como atores de cena; os corpos derrubados
// ficam no chao, fora do sistema de inimigos e dos blocos. Todas
// tem botao Pular: pular aplica o mesmo estado final da cena.
// Camera perto nas lutas (~8 m), padrao das cenas de luta do filme.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { saidaAudio } from './audio.js?v=20261222z76';
import { attachKatanaToRightHand } from './katana.js?v=20261222z76';

const NINJA_URL = new URL('../../assets/ninja.glb?v=20261222z76', import.meta.url).href;
const RONIN_URL = new URL('../../assets/ronin.glb?v=20261222z76', import.meta.url).href;
const CAVALO_POS = [-2, -38]; // onde o cavalo espera na vila (mount.js)

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const trecho = (t, a, b) => clamp01((t - a) / (b - a));
const suave = (v) => v * v * (3 - 2 * v);
const mistura = (a, b, v) => a + (b - a) * v;
const dist2 = (x1, z1, x2, z2) => Math.hypot(x2 - x1, z2 - z1);

function ator(template, clips) {
  const modelo = cloneSkeleton(template);
  modelo.scale.setScalar(1.02);
  modelo.position.y = -0.9;
  modelo.rotation.y = Math.PI / 2; // mesmo ajuste dos inimigos do jogo
  modelo.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  // Cabo atravessando a palma e guarda um pouco alem da mao
  // (mao do kit vai ate x=-0,144 no osso; em -0,16 a guarda ficava
  // rente/colada na mao, como o Ranielli apontou no ronin).
  attachKatanaToRightHand(modelo, {
    scale: 0.92, position: new THREE.Vector3(-0.085, 0, 0.11),
    rotation: new THREE.Euler(Math.PI / 2, 0, 0), cabo: 0.15,
  });
  const grupo = new THREE.Group();
  grupo.add(modelo);
  grupo.visible = false;
  const mixer = new THREE.AnimationMixer(modelo);
  const actions = {};
  for (const [nome, clip] of Object.entries(clips)) actions[nome] = mixer.clipAction(clip);
  for (const nome of ['attack', 'impact', 'death', 'jump']) {
    if (actions[nome]) { actions[nome].setLoop(THREE.LoopOnce, 1); actions[nome].clampWhenFinished = true; }
  }
  if (actions.death) actions.death.timeScale = 1.6;
  if (actions.attack) actions.attack.timeScale = 3.0;
  // Grupo olha +X com yaw 0 (convencao dos inimigos): desconto p/ nao andar de lado
  return { grupo, modelo, mixer, actions, atual: null, posAnt: null, offsetYaw: -Math.PI / 2, orientado: false };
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

// Passos casados com o deslocamento real (sem deslizar), igual a abertura
function andar(a, dt, clip, velNatural) {
  if (!a) return;
  const p = a.grupo.position;
  let velocidade = 0;
  if (a.posAnt && dt > 0) velocidade = Math.hypot(p.x - a.posAnt.x, p.z - a.posAnt.z) / dt;
  a.posAnt = { x: p.x, z: p.z };
  if (velocidade < 0.12) { tocar(a, 'idle'); return; }
  tocar(a, clip);
  if (a.atual) a.atual.timeScale = Math.max(0.45, Math.min(3.2, velocidade / velNatural));
}
const VEL_NINJA = 1.35;

export function createFilmeScenes(scene, player, horseMount, camera, onFim) {
  const pool = [];
  let poolUsados = 0;
  let ninjaPronto = false;
  let roninPronto = false;
  let roninAtor = null;
  new GLTFLoader().load(NINJA_URL, (gltf) => {
    const clips = {};
    for (const clip of gltf.animations) clips[clip.name] = clip;
    for (let i = 0; i < 12; i++) {
      const n = ator(gltf.scene, clips);
      scene.add(n.grupo);
      pool.push(n);
    }
    ninjaPronto = true;
  }, undefined, () => { ninjaPronto = true; });
  // Ronin ator da luta final do filme (mesmo modelo do jogo)
  new GLTFLoader().load(RONIN_URL, (gltf) => {
    const clips = {};
    for (const clip of gltf.animations) clips[clip.name] = clip;
    roninAtor = ator(gltf.scene, clips);
    roninAtor.modelo.scale.setScalar(1.06); // mesmo tamanho do samurai
    roninAtor.modelo.traverse((o) => {
      if (o.isMesh) {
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
    scene.add(roninAtor.grupo);
    roninPronto = true;
  }, undefined, () => { roninPronto = true; });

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
  let cena = null;
  let t = 0;
  let espera = 0;
  let dtAtual = 0.016;
  let duracao = 10;
  let atores = [];
  let dados = {};
  let samuraiAndando = false;
  let samuraiMontado = false;
  let samuraiPosAnt = null;
  // Contato da lamina nos cortes a pe/montado avulso: medido na
  // trajetoria da ponta (descida cruza a frente ~55% do golpe de
  // 0,5 s). Ninja so cai nesse instante, nunca antes/sem golpe.
  const CONTATO = 0.28;
  const eventos = new Set();
  const umaVez = (chave, fn) => { if (!eventos.has(chave)) { eventos.add(chave); fn(); } };

  // --- musica de tensao/luta sintetizada (taiko + koto esparso) ---
  let musicaNos = [];
  function pararMusica() {
    for (const no of musicaNos) { try { no.stop(); } catch (e) {} }
    musicaNos = [];
  }
  function iniciarMusica(dur) {
    pararMusica();
    try {
      const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
      if (AC.state === 'suspended') AC.resume();
      const mestre = AC.createGain();
      mestre.gain.value = 0.42;
      mestre.connect(saidaAudio());
      musicaNos.push(mestre);
      const t0 = AC.currentTime + 0.05;
      const NOTA = { D4: 293.66, F4: 349.23, A4: 440, C5: 523.25, D5: 587.33, E4: 329.63 };
      const koto = (freq, quando, vol = 0.32) => {
        const o = AC.createOscillator(); const g = AC.createGain();
        o.type = 'triangle'; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, quando);
        g.gain.exponentialRampToValueAtTime(0.0001, quando + 1.2);
        o.connect(g); g.connect(mestre);
        o.start(quando); o.stop(quando + 1.3);
        musicaNos.push(o);
      };
      const taiko = (quando, vol = 0.9) => {
        const o = AC.createOscillator(); const g = AC.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(130, quando);
        o.frequency.exponentialRampToValueAtTime(48, quando + 0.28);
        g.gain.setValueAtTime(vol, quando);
        g.gain.exponentialRampToValueAtTime(0.0001, quando + 0.35);
        o.connect(g); g.connect(mestre);
        o.start(quando); o.stop(quando + 0.4);
        musicaNos.push(o);
      };
      const notas = ['D4', 'F4', 'A4', 'C5', 'A4', 'F4', 'E4', 'D4'];
      for (let s = 0; s < dur; s += 1) {
        taiko(t0 + s, s % 2 ? 0.5 : 0.9);
        if (s % 2 === 0) taiko(t0 + s + 0.5, 0.35);
        koto(NOTA[notas[s % notas.length]], t0 + s + 0.25, 0.28);
      }
    } catch (e) {}
  }

  const normalizarAngulo = (a) => {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  };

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

  // Posiciona o ninja olhando para onde anda (parado: ponto de olhar).
  // A altura segue o piso do ponto (pes no chao parado, andando e
  // caido), descendo/subindo suave ao trocar de piso (rua -> grama).
  function pos(a, x, z, olharX, olharZ, snap = false) {
    const ant = a.grupo.position;
    const dx = x - ant.x;
    const dz = z - ant.z;
    const dist = Math.hypot(dx, dz);
    const alvoY = alturaPes(a) + alturaChao(x, z);
    const y = (snap || dist >= 2 || !a.orientado)
      ? alvoY : ant.y + (alvoY - ant.y) * Math.min(1, dtAtual * 8);
    a.grupo.position.set(x, y, z);
    let alvo = null;
    if (dist > 0.001 && dist < 2) alvo = Math.atan2(dx, dz) + a.offsetYaw;
    else if (olharX !== undefined) alvo = Math.atan2(olharX - x, olharZ - z) + a.offsetYaw;
    if (alvo === null) return;
    if (snap || dist >= 2 || !a.orientado) a.grupo.rotation.y = alvo;
    else {
      const diff = normalizarAngulo(alvo - a.grupo.rotation.y);
      a.grupo.rotation.y = normalizarAngulo(a.grupo.rotation.y + diff * Math.min(1, dtAtual * 10));
    }
    a.orientado = true;
  }

  function alocar(n) {
    atores = pool.slice(poolUsados, poolUsados + n);
    poolUsados += atores.length;
    for (const a of atores) { a.posAnt = null; a.orientado = false; a.grupo.visible = false; }
    return atores;
  }

  function deixarCorpo(a, x, z, olharX, olharZ) {
    if (!a) return;
    a.clipe = 'death'; // altura do corpo deitado, sem pernas no ar
    pos(a, x, z, olharX, olharZ, true);
    a.grupo.visible = true;
    const morte = a.actions.death || a.actions.Death;
    if (morte) {
      if (a.atual && a.atual !== morte) a.atual.stop();
      morte.reset().setLoop(THREE.LoopOnce, 1);
      morte.clampWhenFinished = true;
      morte.play();
      morte.time = Math.max(0, morte.getClip().duration - 0.01);
      a.atual = morte;
      a.mixer.update(0);
    }
  }

  function samuraiEm(x, y, z, olharX, olharZ, andando, montado) {
    player.mesh.visible = true;
    // Ritmo dos pes casado com o deslocamento real (walk do kit anda
    // ~1,45 m/s em timeScale 1): sem isso ele desliza, como na luta
    // final, onde recuo/desvio/avanco eram com andando=false.
    let velocidade = 0;
    if (samuraiPosAnt && dtAtual > 0) {
      const d = Math.hypot(x - samuraiPosAnt.x, z - samuraiPosAnt.z);
      if (d < 2) velocidade = d / dtAtual;
    }
    samuraiPosAnt = { x, z };
    player.mesh.position.set(x, y, z);
    if (olharX !== undefined) player.setFacing(olharX, olharZ, dtAtual);
    samuraiAndando = andando;
    samuraiMontado = montado;
    if (player.setWalkTimeScale) {
      player.setWalkTimeScale(andando && !montado
        ? Math.max(0.45, Math.min(3.2, velocidade / 1.45)) : 1.15);
    }
  }

  function cameraEm(x, y, z, olharX, olharY, olharZ) {
    camera.position.set(x, y, z);
    camera.lookAt(olharX, olharY, olharZ);
  }

  // ---------------- Cena 3: o cavalo ----------------
  function prepararCavalo(direta) {
    const inicio = direta || dist2(player.mesh.position.x, player.mesh.position.z, -12.8, -14.5) > 30
      ? [-12.8, -14.5]
      : [player.mesh.position.x, player.mesh.position.z];
    const luta = [-5.2, -34.6]; // ponto da luta, a caminho do cavalo
    const dir = [0.685, -0.728]; // de luta para o cavalo, normalizado
    const perp = [0.728, 0.685];
    const centro = [luta[0] + dir[0] * 1.5, luta[1] + dir[1] * 1.5];
    const barreira = [
      [centro[0] + perp[0] * 0.75, centro[1] + perp[1] * 0.75],
      [centro[0] - perp[0] * 0.75, centro[1] - perp[1] * 0.75],
    ];
    const corrida = Math.max(1.4, Math.min(5, dist2(inicio[0], inicio[1], luta[0], luta[1]) / 4.6));
    dados = { inicio, luta, dir, barreira, corrida, origens: [[-14, -38], [4, -42]] };
    duracao = corrida + 8.0;
    horseMount.state.mounted = false;
    horseMount.mesh.position.set(CAVALO_POS[0], 0, CAVALO_POS[1]);
    horseMount.mesh.rotation.set(0, 0, 0);
    alocar(2);
  }
  function updateCavalo() {
    const { inicio, luta, dir, barreira, corrida, origens } = dados;
    const [n1, n2] = atores;
    mostrarLegenda(t < corrida ? 'Preciso do cavalo!' : '');
    if (t < corrida) {
      const v = trecho(t, 0, corrida);
      samuraiEm(mistura(inicio[0], luta[0], v), 0.9, mistura(inicio[1], luta[1], v),
        luta[0] - inicio[0], luta[1] - inicio[1], true, false);
    } else if (t < corrida + 3.6) {
      samuraiEm(luta[0], 0.9, luta[1], dir[0], dir[1], false, false);
      const golpes = [0.3, 0.9, 1.7, 2.4];
      golpes.forEach((g, i) => { if (t >= corrida + g) umaVez('golpe' + i, () => player.requestAttack(false)); });
    } else if (t < corrida + 5.0) {
      // Corre para o lado esquerdo do cavalo, junto da sela
      const v = trecho(t, corrida + 3.6, corrida + 5.0);
      const alvo = [CAVALO_POS[0] - 1.05, CAVALO_POS[1] + 0.15];
      samuraiEm(mistura(luta[0], alvo[0], v), 0.9, mistura(luta[1], alvo[1], v),
        alvo[0] - luta[0], alvo[1] - luta[1], true, false);
    } else if (t < corrida + 7.3) {
      // Montada em tres tempos (pose em codigo, player.setMountPose):
      // apoia a mao na sela de frente para o cavalo, sobe com a
      // perna direita passando por cima da garupa virando para o
      // castelo, e acomoda sentado. Sem teleporte nem atravessar
      // o cavalo: o corpo sobe ao lado e so cruza por cima da sela.
      // (sem sync: ele fixaria o y na sela e mataria a subida)
      dados.semSync = true;
      const lado = [CAVALO_POS[0] - 1.05, CAVALO_POS[1] + 0.15];
      if (t < corrida + 5.5) {
        const v = suave(trecho(t, corrida + 5.0, corrida + 5.5));
        player.setMountPose(v * 0.25);
        samuraiEm(lado[0] + v * 0.12, 0.9, lado[1], 1, 0, false, false);
      } else if (t < corrida + 6.7) {
        const v = suave(trecho(t, corrida + 5.5, corrida + 6.7));
        player.setMountPose(0.25 + v * 0.6);
        samuraiEm(mistura(lado[0] + 0.12, CAVALO_POS[0], v),
          mistura(0.9, 1.86, v) + Math.sin(v * Math.PI) * 0.42,
          mistura(lado[1], CAVALO_POS[1], v),
          mistura(1, 0, v), mistura(0, -1, v), false, v > 0.75);
      } else {
        const v = suave(trecho(t, corrida + 6.7, corrida + 7.3));
        player.setMountPose(0.85 + v * 0.15);
        horseMount.state.mounted = true;
        samuraiEm(CAVALO_POS[0],
          1.86 - Math.sin(v * Math.PI) * 0.05,
          CAVALO_POS[1], 0, -1, false, true);
      }
    } else {
      player.setMountPose(-1);
      horseMount.state.mounted = true;
      samuraiEm(CAVALO_POS[0], 1.86, CAVALO_POS[1], 0, -1, false, true);
    }
    // Ninjas: surgem dos lados e fecham a barreira a 1,5 m dele
    const surgem = trecho(t, Math.max(0, corrida - 1.6), corrida);
    [[n1, 0], [n2, 1]].forEach(([n, i]) => {
      if (!n) return;
      n.grupo.visible = t >= Math.max(0, corrida - 1.6);
      if (!n.grupo.visible) return;
      const [bx, bz] = barreira[i];
      if (t < corrida) {
        pos(n, mistura(origens[i][0], bx, surgem), mistura(origens[i][1], bz, surgem), luta[0], luta[1]);
        andar(n, dtAtual, 'walk', VEL_NINJA);
      } else {
        pos(n, bx, bz, luta[0], luta[1]);
        // Cai so quando a lamina encosta: n1 no 2o golpe, n2 no 4o
        if (i === 0) tocar(n, t < corrida + 0.9 + CONTATO ? 'idle' : 'death');
        else if (t < corrida + 1.4) tocar(n, 'idle');
        else tocar(n, t < corrida + 2.4 + CONTATO ? 'attack' : 'death');
      }
    });
    // Camera acompanha a corrida; na luta fica atras do samurai,
    // olhando ao longo do eixo da luta (ninjas e cavalo ao fundo),
    // perto (~8 m) sem cortar ninguem no retrato
    if (t < corrida + 0.3) {
      // Camera pelo lado OESTE da rua: pelo leste ela atravessava
      // a casa em (-3,-18) e a casa tapava a acao. No fim da
      // corrida ela emenda suave no enquadramento da luta.
      const foco = t < corrida
        ? [player.mesh.position.x, player.mesh.position.z] : luta;
      const camCorrida = [foco[0] - 4.6, 3.9, foco[1] + 6.8];
      const camLuta = [luta[0] - dir[0] * 6.4 + 1.5, 3.5, luta[1] - dir[1] * 6.4 + 1.4];
      const emenda = suave(trecho(t, corrida - 0.7, corrida + 0.3));
      cameraEm(
        mistura(camCorrida[0], camLuta[0], emenda),
        mistura(camCorrida[1], camLuta[1], emenda),
        mistura(camCorrida[2], camLuta[2], emenda),
        mistura(foco[0], luta[0] + dir[0] * 2.2, emenda), 1.25,
        mistura(foco[1], luta[1] + dir[1] * 2.2, emenda));
    } else {
      // Na montada a camera desliza para o lado e olha o cavalo,
      // para a subida com a perna por cima da sela ficar visivel
      const emenda = suave(trecho(t, corrida + 3.6, corrida + 5.0));
      cameraEm(
        mistura(luta[0] - dir[0] * 6.4 + 1.5, CAVALO_POS[0] - 5.6, emenda),
        mistura(3.5, 2.9, emenda),
        mistura(luta[1] - dir[1] * 6.4 + 1.4, CAVALO_POS[1] + 4.6, emenda),
        mistura(luta[0] + dir[0] * 2.2, CAVALO_POS[0] - 0.3, emenda),
        mistura(1.25, 1.45, emenda),
        mistura(luta[1] + dir[1] * 2.2, CAVALO_POS[1], emenda));
    }
  }
  function fimCavalo() {
    player.setMountPose(-1);
    horseMount.state.mounted = true;
    player.mesh.position.set(CAVALO_POS[0], 1.86, CAVALO_POS[1]);
    player.setFacing(0, -1, 1);
    deixarCorpo(atores[0], dados.barreira[0][0], dados.barreira[0][1], dados.luta[0], dados.luta[1]);
    deixarCorpo(atores[1], dados.barreira[1][0], dados.barreira[1][1], dados.luta[0], dados.luta[1]);
  }

  // ---------------- Cena 4: a ponte ----------------
  function prepararPonte(direta) {
    const lane = direta ? -12 : (Math.abs(player.mesh.position.x + 12) < Math.abs(player.mesh.position.x - 8) ? -12 : 8);
    // No filme, comeca onde a cena do cavalo terminou (montado
    // em CAVALO_POS), sem teleporte para tras
    const zInicio = direta ? CAVALO_POS[1] : Math.min(player.mesh.position.z, -52);
    dados = { lane, zInicio, xInicio: direta ? CAVALO_POS[0] : player.mesh.position.x };
    duracao = Math.max(4.3, (zInicio + 80) / 6.5);
    horseMount.state.mounted = true;
    alocar(2);
  }
  function updatePonte() {
    const { lane, zInicio, xInicio } = dados;
    mostrarLegenda('');
    // Galope direto, sem parar: 6,5 m/s constantes, atropela os
    // ninjas em movimento e cruza a ponte ate z=-80, onde a cena
    // emenda na seguinte com ele ainda correndo
    const z = zInicio - 6.5 * t;
    const x = mistura(xInicio, lane, suave(trecho(t, 0, 1.2)));
    // Orientacao acompanha o deslocamento (sem escorregar de lado
    // enquanto alinha na faixa da ponte)
    const vx = t < 1.2 ? (lane - xInicio) / 1.2 : 0;
    samuraiEm(x, 1.86, z, vx, -6.5, true, true);
    const atropelo = (zInicio + 64.6) / 6.5; // quando chega nos ninjas
    atores.forEach((n, i) => {
      if (!n) return;
      const lado = i === 0 ? -1 : 1;
      n.grupo.visible = true;
      if (t < atropelo) {
        const v = trecho(t, 0, Math.max(0.8, atropelo - 0.2));
        pos(n, mistura(lane + lado * 6, lane + lado * 0.55, v), -64.6, lane, z); // no tabuleiro, longe da grade
        andar(n, dtAtual, 'walk', VEL_NINJA);
        if (v >= 1) tocar(n, 'attack');
      } else {
        // Atropelado: voa para o lado da ponte e cai
        const v = suave(trecho(t, atropelo, atropelo + 0.6));
        pos(n, mistura(lane + lado * 0.55, lane + lado * 2.0, v),
          mistura(-64.6, -63.9, v), lane, -73); // cai na beirada, fora do rio
        tocar(n, 'death');
      }
    });
    if (t >= atropelo) umaVez('grito', () => { mostrarLegenda('Sai da frente!'); });
    if (t > atropelo + 1.6) mostrarLegenda('');
    // Camera de lado, perto, acompanhando o galope
    cameraEm(lane + 7.6, 4.1, z + 1.6, lane, 1.5, z - 1.2);
  }
  function fimPonte() {
    horseMount.state.mounted = true;
    player.mesh.position.set(dados.lane, 1.86, -80);
    player.setFacing(0, -1, 1);
    deixarCorpo(atores[0], dados.lane - 2.0, -63.9, dados.lane, -73);
    deixarCorpo(atores[1], dados.lane + 2.0, -63.9, dados.lane, -73);
  }

  // ---------------- Cena 5: os arrozais ----------------
  function prepararArrozais(direta) {
    const lane = direta ? -12 : (Math.abs(player.mesh.position.x + 12) < Math.abs(player.mesh.position.x - 8) ? -12 : 8);
    const cz = direta ? -100 : Math.max(-122, Math.min(-98, player.mesh.position.z - 12));
    const zInicio = direta ? -80 : player.mesh.position.z; // fim da ponte
    const xInicio = direta ? lane : player.mesh.position.x;
    const centro = [lane + 3, cz]; // beira do arrozal, ao lado da rua
    // chegada = instante em que ele para, ja cercado. O fator
    // 1,35 casa com a curva de desaceleracao do galope: comeca
    // nos mesmos 6,5 m/s do fim da ponte (emenda continua, sem
    // parar entre as cenas) e freia ate zero no ponto do cerco.
    dados = { lane, centro, zInicio, xInicio,
      chegada: Math.max(1.6, dist2(xInicio, zInicio, centro[0], centro[1]) / 6.5 * 1.35) };
    duracao = dados.chegada + 6.2;
    horseMount.state.mounted = true;
    alocar(4);
  }
  function updateArrozais() {
    const { lane, centro, zInicio, xInicio, chegada } = dados;
    const [cx, cz] = centro;
    const luta = chegada; // para so quando os ninjas fecham o cerco
    // Tempos da luta montada: vira galopando p/ um lado, corta,
    // vira galopando p/ o outro, corta, volta p/ frente e sai.
    const CORTE1 = 0.8, CORTE2 = 2.6, FIM_LUTA = 4.2;
    mostrarLegenda(t < luta ? '' : (t < chegada + FIM_LUTA ? 'Encurralado!' : ''));
    if (t < chegada) {
      dados.galoparNoLugar = false;
      // Galope continuo da ponte: comeca a 6,5 m/s e desacelera
      // ate parar no centro do cerco (curva com derivada 1,35 no
      // inicio e 0 no fim, casada com o tempo de chegada acima)
      const v = trecho(t, 0, chegada);
      const p = -0.65 * v * v * v + 0.3 * v * v + 1.35 * v;
      const dp = -1.95 * v * v + 0.6 * v + 1.35;
      // No fim da chegada ja esta virado para frente (0,-1): a
      // partir dai o cavalo vira galopando no lugar p/ cada lado
      const alinhar = suave(trecho(v, 0.55, 1));
      samuraiEm(mistura(xInicio, cx, suave(v)), 1.86, mistura(zInicio, cz, p),
        mistura((cx - xInicio) * 6 * v * (1 - v), 0, alinhar),
        mistura((cz - zInicio) * dp, -1, alinhar), true, true);
    } else if (t < chegada + FIM_LUTA) {
      // Dois cortes de verdade, um para cada lado, sem torcer o
      // tronco (player.js trava tronco/pescoco/cabeca na pose
      // sentada; quem corta e so o braco com a katana). Quem vira
      // para os ninjas de cada lado e o cavalo: ele gira sobre o
      // proprio eixo galopando no lugar, patas em galope
      // acompanhando o giro, sem deslizar de lado; o samurai vai
      // junto, tronco sempre para frente em relacao ao cavalo.
      // O centro (cx, cz) nao sai do lugar: so a direcao muda,
      // com giro suave (acelera e freia nas pontas) e pausa
      // virado para cada lado enquanto o corte acontece. O galope
      // no lugar e so enquanto vira: parou de virar, as patas
      // param junto (idle) durante o corte.
      dados.manterCavalo = true; // direcao do cavalo e daqui, nao do sync
      const u = t - luta;
      const AMP = 0.85; // ~49 graus: encara os ninjas da frente de cada lado
      let giro, virando;
      if (u < CORTE1) { giro = AMP * suave(trecho(u, 0, CORTE1)); virando = true; }
      else if (u < CORTE1 + 0.5) { giro = AMP; virando = false; }
      else if (u < CORTE2) { giro = AMP - 2 * AMP * suave(trecho(u, CORTE1 + 0.5, CORTE2)); virando = true; }
      else if (u < CORTE2 + 0.5) { giro = -AMP; virando = false; }
      else { giro = -AMP + AMP * suave(trecho(u, CORTE2 + 0.5, FIM_LUTA)); virando = true; }
      dados.galoparNoLugar = virando; // parado = patas paradas tambem
      const fx = Math.sin(giro), fz = -Math.cos(giro);
      samuraiEm(cx, 1.86, cz, fx, fz, false, true);
      horseMount.state.facingX = fx;
      horseMount.state.facingZ = fz;
      horseMount.mesh.rotation.y = Math.atan2(-fz, fx);
      if (player.setTrunkTwist) player.setTrunkTwist(0);
      if (t >= luta + CORTE1) umaVez('corteDireita', () => player.requestMountedCut(2));
      if (t >= luta + CORTE2) umaVez('corteEsquerda', () => player.requestMountedCut(3));
    } else {
      dados.manterCavalo = false;
      dados.galoparNoLugar = false;
      if (player.setTrunkTwist) player.setTrunkTwist(0);
      const v = trecho(t, chegada + FIM_LUTA, duracao);
      // Orientacao na direcao real da saida (sem deslizar diagonal)
      samuraiEm(mistura(cx, lane, suave(v)), 1.86, mistura(cz, cz - 24, v),
        (lane - cx) * 1.5, -24, true, true);
    }
    // 4 ninjas cercam o cavalo a ~2,2 m (alcance da katana montado)
    const cercos = [[cx + 1.6, cz - 1.6], [cx + 2.3, cz + 0.2], [cx - 2.3, cz + 0.2], [cx - 1.6, cz - 1.6]];
    const origens = [[cx + 6, cz - 4.5], [cx + 6.5, cz + 2.5], [cx - 6.5, cz + 2.5], [cx - 6, cz - 4.5]];
    atores.forEach((n, i) => {
      if (!n) return;
      n.grupo.visible = true;
      const [bx, bz] = cercos[i];
      if (t < luta) {
        // So se aproximam/cercam, sem atacar (quem golpeia e ele)
        const v = trecho(t, 0, luta);
        pos(n, mistura(origens[i][0], bx, v), mistura(origens[i][1], bz, v), cx, cz);
        andar(n, dtAtual, 'walk', VEL_NINJA);
      } else {
        pos(n, bx, bz, cx, cz);
        // Cercando parados; caem so no contato de cada corte:
        // lado de ca (i<2) no 1o corte, outro lado no 2o corte
        const cai = i < 2 ? luta + CORTE1 + CONTATO : luta + CORTE2 + CONTATO;
        tocar(n, t < cai ? 'idle' : 'death');
      }
    });
    // Camera perto na luta (~8 m), acompanhando nas galopadas
    const foco = [player.mesh.position.x, player.mesh.position.z];
    cameraEm(foco[0] + 5.4, 3.9, foco[1] + 4.6, foco[0], 1.5, foco[1] - 0.5);
  }
  function fimArrozais() {
    dados.galoparNoLugar = false;
    if (player.setTrunkTwist) player.setTrunkTwist(0);
    horseMount.state.mounted = true;
    player.mesh.position.set(dados.lane, 1.86, dados.centro[1] - 24);
    player.setFacing(0, -1, 1);
    const [cx, cz] = dados.centro;
    const cercos = [[cx + 1.6, cz - 1.6], [cx + 2.3, cz + 0.2], [cx - 2.3, cz + 0.2], [cx - 1.6, cz - 1.6]];
    atores.forEach((n, i) => deixarCorpo(n, cercos[i][0], cercos[i][1], cx, cz));
  }

  // ---------------- Cena 6: dentro dos muros, o cavalo cai ----------------
  function prepararMuros(direta) {
    const lane = direta ? -12 : (Math.abs(player.mesh.position.x + 12) < Math.abs(player.mesh.position.x - 8) ? -12 : 8);
    const zInicio = direta ? -124 : Math.min(player.mesh.position.z, -140); // fim dos arrozais
    const xInicio = direta ? lane : player.mesh.position.x;
    const queda = [-2, -163]; // onde o cavalo e derrubado, dentro dos muros
    const chegada = Math.max(2, dist2(xInicio, zInicio, queda[0], queda[1]) / 6.5);
    dados = { lane, zInicio, xInicio, queda, chegada };
    duracao = chegada + 8.2;
    horseMount.state.mounted = true;
    alocar(4); // 4 ninjas: todos enfrentam e caem, nenhum foge
  }
  function portaoDaCena() {
    return (window.__portoes || []).find((p) => p.z === -150 && p.x === dados.lane);
  }
  function abrirPortao(abertura) {
    const portao = portaoDaCena();
    if (!portao) return;
    portao.abertura = abertura;
    const folhaL = portao.grupo.getObjectByName('door-l');
    const folhaR = portao.grupo.getObjectByName('door-r');
    if (folhaL) folhaL.rotation.y = -1.9 * abertura;
    if (folhaR) folhaR.rotation.y = 1.9 * abertura;
  }
  function updateMuros() {
    const { lane, zInicio, xInicio, queda, chegada } = dados;
    const [qx, qz] = queda;
    const pe = [0.9, -161.4]; // onde o samurai cai de pe, ao lado do cavalo
    mostrarLegenda('');
    // Portoes abrem girando conforme ele se aproxima (etapa completa)
    abrirPortao(suave(trecho(t, 0, Math.max(1, chegada * 0.45))));
    if (t < chegada) {
      // Galopa pela rua, passa pelo portao aberto e entra.
      // Alinha na faixa do portao bem antes dele e cruza reto
      // (x = lane) ate passar o muro; so depois curva para o
      // ponto da queda. A orientacao segue a direcao real do
      // deslocamento (derivada do caminho), para o cavalo nao
      // escorregar de lado/diagonal com o corpo virado p/ frente.
      const caminho = (v) => {
        if (v < 0.4) return [mistura(xInicio, lane, suave(v / 0.4)), mistura(zInicio, -144, v / 0.4)];
        if (v < 0.62) return [lane, mistura(-144, -157, (v - 0.4) / 0.22)];
        const u = (v - 0.62) / 0.38;
        return [mistura(lane, qx, suave(u)), mistura(-157, qz, u)];
      };
      const v = trecho(t, 0, chegada);
      const via = caminho(v);
      const adiante = caminho(Math.min(1, v + 0.01));
      const dirX = adiante[0] - via[0];
      const dirZ = adiante[1] - via[1];
      samuraiEm(via[0], 1.86, via[1],
        Math.hypot(dirX, dirZ) > 0.0001 ? dirX : 0,
        Math.hypot(dirX, dirZ) > 0.0001 ? dirZ : -1, true, true);
    } else if (t < chegada + 1.7) {
      // Um ninja chega perto primeiro e golpeia ANTES (a partir
      // de chegada-0,15) e a lamina encosta em ~chegada+0,4: so
      // entao o cavalo tomba e o samurai salta fora. Ele e o
      // motivo da queda; os outros se aproximam depois.
      const v = suave(trecho(t, chegada + 0.45, chegada + 1.6));
      if (t >= chegada + 0.45) {
        horseMount.state.mounted = false;
        horseMount.state.caido = true;
      }
      horseMount.mesh.position.set(qx, 0.1 * v, qz);
      horseMount.mesh.rotation.order = 'YXZ';
      horseMount.mesh.rotation.y = Math.PI / 2; // de frente para o castelo
      horseMount.mesh.rotation.x = 1.35 * v; // tomba de lado
      samuraiEm(mistura(qx, pe[0], v), mistura(1.86, 0.9, v) + Math.sin(v * Math.PI) * 0.3,
        mistura(qz, pe[1], v), 0, -1, false, v <= 0);
      if (t >= chegada + 0.5) umaVez('queda', () => { mostrarLegenda('O cavalo!'); });
    } else if (t < chegada + 5.0) {
      samuraiEm(pe[0], 0.9, pe[1], 0, -1, false, false);
      // Dois golpes, cada um derrubando dois ninjas de uma vez
      // (como nos arrozais, um corte pode pegar mais de um)
      const golpes = [0.6, 1.9];
      golpes.forEach((g, i) => {
        if (t >= chegada + 1.7 + g) umaVez('golpe' + i, () => player.requestAttack(false));
      });
    } else {
      // Sozinho a pe, segue em direcao ao segundo portao
      const v = trecho(t, chegada + 5.0, duracao);
      samuraiEm(mistura(pe[0], 3.5, v), 0.9, mistura(pe[1], -168, v), 2.6, -6.6, true, false);
      mostrarLegenda('');
    }
    // Ninjas (4, conta fechada na tela, nenhum foge): os quatro
    // fecham nele a ~1,5 m (alcance da katana) e caem um a um nos
    // quatro golpes, inclusive o que derrubou o cavalo, que depois
    // do golpe no cavalo entra no cerco e e o ultimo a cair.
    const alvos = [[pe[0] - 0.75, pe[1] - 1.3], [pe[0] + 0.75, pe[1] - 1.3],
      [pe[0] + 1.45, pe[1] - 0.35], [pe[0] - 1.45, pe[1] - 0.35]];
    const origens = [[-16, -168], [10, -166], [4, -176], [-14, -156]];
    // Golpes em chegada+2,3/3,2/4,1/5,0: cada ninja cai no contato
    // do golpe dele, nunca antes nem do nada.
    const caiEm = [chegada + 2.3 + CONTATO, chegada + 2.3 + CONTATO,
      chegada + 3.6 + CONTATO, chegada + 3.6 + CONTATO];
    atores.forEach((n, i) => {
      if (!n) return;
      n.grupo.visible = true;
      if (i !== 2) {
        // Os outros so se aproximam depois que o cavalo cai
        const [bx, bz] = alvos[i];
        if (t < chegada + 1.7) {
          const v = trecho(t, chegada + 0.4, chegada + 1.7);
          pos(n, mistura(origens[i][0], bx, v), mistura(origens[i][1], bz, v), pe[0], pe[1]);
          andar(n, dtAtual, 'walk', VEL_NINJA);
        } else {
          pos(n, bx, bz, pe[0], pe[1]);
          tocar(n, t < caiEm[i] ? 'attack' : 'death');
        }
      } else {
        // So o i=2 derruba o cavalo: chega perto primeiro, pelo
        // flanco (alcance da lamina), e golpeia a partir de
        // chegada-0,15; a lamina encosta em ~chegada+0,4 e so
        // entao o cavalo tomba (chegada+0,45). Depois entra no
        // cerco a pe, sem fugir, e cai no segundo golpe dele.
        const ladoCavalo = qx + 1.35;
        if (t < chegada + 1.0) {
          const v = trecho(t, Math.max(0, chegada - 1.6), chegada - 0.15);
          pos(n, mistura(origens[i][0], ladoCavalo, v),
            mistura(origens[i][1], qz - 0.6, v), qx, qz);
          if (v < 1) andar(n, dtAtual, 'walk', VEL_NINJA);
          else tocar(n, 'attack'); // golpeia o cavalo antes da queda
        } else if (t < chegada + 2.2) {
          const v = trecho(t, chegada + 1.0, chegada + 2.2);
          pos(n, mistura(ladoCavalo, alvos[i][0], v),
            mistura(qz - 0.6, alvos[i][1], v), pe[0], pe[1]);
          andar(n, dtAtual, 'walk', VEL_NINJA);
        } else {
          pos(n, alvos[i][0], alvos[i][1], pe[0], pe[1]);
          tocar(n, t < caiEm[i] ? 'attack' : 'death');
        }
      }
    });
    // Camera: acompanha a entrada e fecha a ~8 m na luta a pe
    if (t < chegada) {
      const foco = [player.mesh.position.x, player.mesh.position.z];
      // Portao maior por inteiro (10,2 m de largura): a camera
      // fecha para tras do samurai e passa pelo vao junto com
      // ele, em vez de ficar escondida atras do pilar.
      const noPortao = suave(trecho(-foco[1], 140, 146)) - suave(trecho(-foco[1], 156, 161));
      cameraEm(foco[0] + mistura(6.0, 1.2, noPortao), 4.0,
        foco[1] + mistura(4.2, 7.0, noPortao), foco[0], 1.5, foco[1] - 2);
    } else {
      cameraEm(pe[0] + 4.7, 3.5, pe[1] + 5.4, pe[0] - 0.9, 1.2, pe[1] - 1.2);
    }
  }
  function fimMuros() {
    abrirPortao(1);
    horseMount.state.mounted = false;
    horseMount.state.caido = true;
    horseMount.mesh.position.set(dados.queda[0], 0.1, dados.queda[1]);
    horseMount.mesh.rotation.order = 'YXZ';
    horseMount.mesh.rotation.set(1.35, Math.PI / 2, 0);
    player.mesh.position.set(3.5, 0.9, -168);
    player.setFacing(0.37, -0.93, 1);
    // Os quatro corpos ficam no chao, nenhum fugitivo
    deixarCorpo(atores[0], 0.15, -162.7, 0.9, -161.4);
    deixarCorpo(atores[1], 1.65, -162.7, 0.9, -161.4);
    deixarCorpo(atores[2], 2.35, -161.75, 0.9, -161.4);
    deixarCorpo(atores[3], -0.55, -161.75, 0.9, -161.4);
  }


  // ---------------- Cena 7b: a luta final contra o ronin ----------------
  // Coreografada para o minifilme (no jogo, quem luta e o jogador):
  // o samurai entra pelo lado do segundo portao, troca golpes com o
  // ronin a ~1,5 m (alcance da katana, camera perto ~8 m) e o ronin
  // cai. A mulher fica ao fundo, perto do castelo. O corpo dele
  // fica no chao; a cena final troca pelo corpo de cena dela.
  function prepararLuta() {
    dados = {
      entrada: [7.6, -185.5], // lado do portao do segundo muro
      frente: [0.4, -199.0], // ponto da luta, diante do ronin
      ronin: [0.9, -200.6],
    };
    duracao = 15.5;
    horseMount.state.mounted = false;
    atores = [];
    if (roninAtor) {
      roninAtor.posAnt = null;
      roninAtor.orientado = false;
      roninAtor.grupo.visible = true;
      pos(roninAtor, dados.ronin[0], dados.ronin[1], dados.entrada[0], dados.entrada[1], true);
      tocar(roninAtor, 'idle');
    }
  }
  function updateLuta() {
    const { entrada, frente, ronin } = dados;
    const r = roninAtor;
    if (r) r.mixer.update(dtAtual);
    const golpe = (chave, quando) => { if (t >= quando) umaVez(chave, () => player.requestAttack(false)); };
    if (t < 3.3) {
      // Corre do portao ate diante do ronin
      const v = trecho(t, 0, 3.3);
      samuraiEm(mistura(entrada[0], frente[0], v), 0.9, mistura(entrada[1], frente[1], v),
        frente[0] - entrada[0], frente[1] - entrada[1], true, false);
      mostrarLegenda('');
      if (r) pos(r, ronin[0], ronin[1], player.mesh.position.x, player.mesh.position.z);
    } else if (t < 4.0) {
      samuraiEm(frente[0], 0.9, frente[1], ronin[0] - frente[0], ronin[1] - frente[1], false, false);
      mostrarLegenda('A luta final!');
      if (r) pos(r, ronin[0], ronin[1], frente[0], frente[1]);
    } else if (t < 6.6) {
      // Ronin ataca, samurai recua pisando (corpo virado p/ onde
      // recua, pes acompanhando) e responde com dois cortes
      const recuo = suave(trecho(t, 4.0, 4.7));
      const recuando = t < 4.7;
      samuraiEm(frente[0] - 0.2 * recuo, 0.9, frente[1] + 0.6 * recuo,
        recuando ? -0.2 : ronin[0] - frente[0],
        recuando ? 0.6 : ronin[1] - frente[1], recuando, false);
      if (r) {
        pos(r, ronin[0], ronin[1], frente[0], frente[1]);
        // Impacto so quando a lamina encosta (golpes 4,8 e 5,5)
        tocar(r, t < 4.8 + CONTATO ? 'attack' : (t < 6.2 ? 'impact' : 'idle'));
      }
      golpe('golpe1', 4.8);
      golpe('golpe2', 5.5);
      mostrarLegenda('');
    } else if (t < 10.2) {
      // Ronin ataca de novo, samurai desvia de lado pisando e faz o combo
      const desvio = suave(trecho(t, 6.6, 7.3));
      const desviando = t < 7.3;
      samuraiEm(mistura(frente[0] - 0.2, frente[0] - 0.9, desvio), 0.9,
        mistura(frente[1] + 0.6, frente[1] + 0.1, desvio),
        desviando ? -0.7 : ronin[0] - frente[0],
        desviando ? -0.5 : ronin[1] - frente[1], desviando, false);
      if (r) {
        // Sem cambalear deslizando: fica no lugar reagindo aos golpes
        pos(r, ronin[0], ronin[1], frente[0], frente[1]);
        tocar(r, t < 7.6 + CONTATO ? 'attack' : (t < 9.0 + CONTATO ? 'impact' : 'idle'));
      }
      golpe('golpe3', 7.6);
      golpe('golpe4', 8.3);
      golpe('golpe5', 9.0);
    } else {
      // Avanco pisando e golpe final: o ronin cai no contato
      const avanco = suave(trecho(t, 10.2, 10.6));
      samuraiEm(mistura(frente[0] - 0.9, frente[0] - 0.15, avanco), 0.9,
        mistura(frente[1] + 0.1, frente[1] - 0.15, avanco),
        ronin[0] - frente[0], ronin[1] - frente[1], t < 10.6, false);
      if (r) {
        pos(r, ronin[0], ronin[1], frente[0], frente[1]);
        tocar(r, t < 10.6 + CONTATO ? 'idle' : 'death');
      }
      golpe('golpeFinal', 10.6);
      mostrarLegenda(t >= 11.4 ? 'O ronin caiu.' : '');
    }
    // Camera pelo nordeste olhando para o castelo: a luta fica em
    // primeiro plano e a arte do castelo com os muros em volta do
    // portaozinho aparece ao fundo, atras do ronin.
    if (t < 3.3) {
      const foco = [player.mesh.position.x, player.mesh.position.z];
      cameraEm(foco[0] + 4.6, 3.6, foco[1] + 5.2, foco[0] - 0.6, 1.3, foco[1] - 2.4);
    } else {
      const empurra = suave(trecho(t, 3.3, duracao));
      cameraEm(mistura(4.7, 4.2, empurra), mistura(3.6, 3.4, empurra),
        mistura(-192.2, -192.9, empurra), 0.3, 1.7, -202.5);
    }
  }
  function fimLuta() {
    horseMount.state.mounted = false;
    player.mesh.position.set(dados.frente[0] - 0.15, 0.9, dados.frente[1] - 0.15);
    player.setFacing(0.5, -1.4, 1);
    deixarCorpo(roninAtor, dados.ronin[0], dados.ronin[1], dados.frente[0], dados.frente[1]);
  }
  function esconderRoninLuta() {
    if (roninAtor) roninAtor.grupo.visible = false;
  }

  const CENAS = {
    cavalo: { preparar: prepararCavalo, update: updateCavalo, fim: fimCavalo },
    ponte: { preparar: prepararPonte, update: updatePonte, fim: fimPonte },
    arrozais: { preparar: prepararArrozais, update: updateArrozais, fim: fimArrozais },
    muros: { preparar: prepararMuros, update: updateMuros, fim: fimMuros },
    luta: { preparar: prepararLuta, update: updateLuta, fim: fimLuta },
  };

  function iniciar(nome, opcoes = {}) {
    if (!CENAS[nome]) return;
    cena = nome;
    ativa = true;
    t = 0;
    espera = 0;
    eventos.clear();
    samuraiPosAnt = null;
    CENAS[nome].preparar(!!opcoes.direta);
    mostrarLegenda('');
    btnPular.style.display = 'block';
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = 'hidden';
    }
    iniciarMusica(duracao);
  }

  function terminar() {
    if (!ativa) return;
    ativa = false;
    pararMusica();
    legenda.style.display = 'none';
    btnPular.style.display = 'none';
    for (const sel of ['#hud', '.touch-ui']) {
      const el = document.querySelector(sel);
      if (el) el.style.visibility = '';
    }
    // Pular ou terminar: mesmo estado final, corpos no chao
    CENAS[cena].fim();
    if (player.setWalkTimeScale) player.setWalkTimeScale(1.15);
    const nome = cena;
    cena = null;
    onFim(nome);
  }
  btnPular.addEventListener('click', terminar);

  function update(dt) {
    if (!ativa) return;
    if (!ninjaPronto || (cena === 'luta' && !roninPronto)) {
      espera += dt;
      if (espera > 8) terminar();
      return;
    }
    dtAtual = dt;
    t += dt;
    for (const a of atores) a.mixer.update(dt);
    player.updateTimersAndVisuals(dt, false);
    CENAS[cena].update();
    player.updatePose(dt, samuraiAndando, samuraiMontado);
    // Cavalo do gameplay acompanha (galope/idle casados com o passo);
    // caido, fica congelado tombado onde caiu
    if (!horseMount.state.caido && !dados.semSync) horseMount.syncHorseTransform(player.mesh, player.state, !!dados.manterCavalo, !!dados.galoparNoLugar);
    dados.semSync = false;
    if (t >= duracao) terminar();
  }

  return { iniciar, update, esconderRoninLuta, get ativa() { return ativa; } };
}
