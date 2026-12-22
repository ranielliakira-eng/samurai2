// player.js (versão GLTF) — carrega assets/samurai.glb
//
// Mesma API do player.js procedural, para o main.js não precisar mudar:
// createPlayerSystem(scene) -> { mesh, state, setFacing, requestAttack,
// updateMovement, updatePose, updateTimersAndVisuals, reset }
//
// Requer o importmap no index.html (three + three/addons), porque o
// GLTFLoader importa o pacote "three" pelo nome.
//
// As animações vêm embutidas no .glb: idle, walk, attack1, attack2,
// attack3, mounted e jump. O estado do jogo (hp, combo, invencibilidade)
// continua aqui, igual ao original.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WORLD_BOUNDS } from './world.js?v=20261222z75';
import { attachKatanaToRightHand, findRightHandBone } from './katana.js?v=20261222z75';

export const ATTACK_DURATION = 0.5; // golpe mais lento e natural
export const COMBO_WINDOW_DURATION = 1.15; // janela confortavel para encadear
export const MOUNTED_SPIN_DURATION = 0.9; // giro procedural de reserva (modelo antigo)
export const MOUNTED_ATTACK_DURATION = 1.55; // clipe mountedAttack (1,87 s): golpes 2/3+3/3 do combo sentado

// Caminho do modelo relativo a este arquivo (js/player.js -> ../assets/)
export const MODEL_URL = new URL('../../assets/samurai.glb?v=20261222z75', import.meta.url).href;

export function createPlayerSystem(scene) {
  const playerMesh = new THREE.Group();
  playerMesh.name = 'samurai';

  // Placeholder simples enquanto o modelo carrega (some ao terminar)
  const placeholder = new THREE.Group();
  const phBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3, 0.7, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xc9201c, roughness: 0.6 })
  );
  phBody.position.y = 0;
  const phHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xf2c29b, roughness: 0.7 })
  );
  phHead.position.y = 0.68;
  placeholder.add(phBody, phHead);
  // Luz extra suave: a forte (1,35) era do modelo realista antigo e
  // lavava as cores do samurai do kit, deixando ele palido (z23).
  const fill = new THREE.HemisphereLight(0xfff2e0, 0x8a7a66, 0.55);
  fill.position.set(0, 3, 0);
  playerMesh.add(fill);
  playerMesh.add(placeholder);
  scene.add(playerMesh);

  let mixer = null;
  let actions = {};
  let currentAction = null;
  let armorRedMats = [];
  let slashTrailMat = null;
  let slashTrail = null;
  let rightHandBone = null;
  let katanaNode = null;
  let katanaBaseQ = null; // rotacao base da katana na mao (sem torcer o pulso)
  let armFixQ = null; // abertura do braco aplicada no quadro anterior
  let rightArmBone = null;
  let leftArmBone = null;
  let rightUpLegBone = null;
  let leftUpLegBone = null;
  let leftLegBone = null;
  let spineBone = null;
  const spineBones = []; // Spine/Spine1/Spine2 p/ girar so o tronco
  let hipsBone = null;
  let hipsBaseX = null; // posicao do quadril no idle (sem avanco)
  let hipsBaseZ = null;
  let modelRef = null;
  const legBones = [];
  const sittingLegPose = new Map();
  const trunkBones = []; // pescoco/cabeca: tambem ficam para frente no corte
  const leftArmBones = []; // braco sem katana nao acompanha o corte
  const sittingTrunkPose = new Map(); // tronco sentado, sem torcao no corte
  let sittingHipsY = null; // altura do quadril sentado (corte montado)
  let sittingHipsQ = null; // rotacao do quadril sentado (corte montado)
  // Pose sentada LIMPA, lida direto das trilhas do clipe mounted
  // no carregamento: e a referencia do sentado reto. Guardar a
  // pose do mixer nao basta, porque ela pode ja vir torcida da
  // montada (tronco de costas p/ a direcao do cavalo na ponte).
  const mountedCleanPose = new Map(); // osso -> quaternion do clipe
  let mountedCleanHipsPos = null;
  let loaded = false;

  const loader = new GLTFLoader();
  loader.load(MODEL_URL, (gltf) => { window.dispatchEvent(new Event('modelo-carregado'));
    const model = gltf.scene;
    // O .glb tem origem no chão; o jogo espera os pés em y = -0.86
    // (mesh em y = 0.9 a pé), então compensamos aqui.
    model.position.y = -0.86;
    model.scale.setScalar(1.06); // 1,75 m -> altura do personagem do jogo
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        // Samurai VERMELHO, como a armadura do Ranielli: o kit vem
        // marrom, entao remapeia as cores de vertice quentes da
        // armadura para vermelho vivo no carregamento (sem trocar
        // o arquivo). Dourados alaranjados ficam dourados e a pele
        // (quente clara) nao muda.
        const cores = obj.geometry?.attributes?.color;
        if (cores && !obj.geometry.userData.vermelho) {
          obj.geometry.userData.vermelho = true;
          for (let i = 0; i < cores.count; i++) {
            const r = cores.getX(i), g = cores.getY(i), b = cores.getZ(i);
            if (r > 0.12 && r > g && g > b && g / r > 0.3 && g / r < 0.68 && b / r < 0.45) {
              if (b / r < 0.12) cores.setXYZ(i, Math.min(1, r * 1.35), g * 0.75, b * 0.6); // dourado
              else cores.setXYZ(i, Math.min(1, r * 1.5), g * 0.38, b * 0.35); // armadura vermelha
            }
          }
          cores.needsUpdate = true;
        }
        obj.receiveShadow = false;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat && mat.isMeshStandardMaterial && !armorRedMats.includes(mat)) {
            armorRedMats.push(mat);
            // Clareia a textura no cenario claro do jogo. Modelo do
            // kit nao tem textura (cores de vertice): sem emissive,
            // senao um cinza chapado lava as cores do bonequinho.
            // Cor reforcada no material (multiplica as cores de
            // vertice): armadura marrom/vermelha e dourados mais
            // vivos, pele menos palida, sem trocar o arquivo .glb.
            mat.userData.semTextura = !mat.map;
            if (mat.map) { mat.emissiveMap = mat.map; mat.emissive.setHex(0x888888); }
            else { mat.emissive.setHex(0x000000); mat.color.setRGB(1.1, 0.95, 0.9); }
            mat.roughness = 0.85; mat.metalness = 0.05;
          }
        }
      }
    });
    playerMesh.remove(placeholder);
    playerMesh.add(model);
    modelRef = model;

    // Katana no código, presa ao osso da mão direita. O tamanho é detectado
    // pelo rig (modelo novo em metros, antigo em cm). A bainha já vem no modelo.
    const swordNode = attachKatanaToRightHand(model);
    katanaNode = swordNode;
    if (swordNode) katanaBaseQ = swordNode.quaternion.clone();
    rightHandBone = findRightHandBone(model);
    model.traverse((o) => {
      if (!o.isBone) return;
      if (o.name.includes('RightArm') && !o.name.includes('ForeArm')) rightArmBone = o;
      if (/(^|:)LeftArm$/.test(o.name)) leftArmBone = o;
      if (/(^|:)RightUpLeg$/.test(o.name)) rightUpLegBone = o;
      if (/(^|:)LeftUpLeg$/.test(o.name)) leftUpLegBone = o;
      if (/(^|:)LeftLeg$/.test(o.name)) leftLegBone = o;
      if (/Spine1?$/.test(o.name) && !spineBone) spineBone = o;
      if (/^Spine[12]?$/.test(o.name)) spineBones.push(o);
      if (/Hips$/.test(o.name)) hipsBone = o;
      if (/(UpLeg|Leg|Foot)/.test(o.name)) legBones.push(o);
      if (/(^|:)Neck$|(^|:)Head$/.test(o.name)) trunkBones.push(o);
      if (o.name.includes('LeftShoulder') || o.name.includes('LeftArm') ||
          o.name.includes('LeftForeArm') || o.name.includes('LeftHand')) leftArmBones.push(o);
    });
    if (swordNode) {
      slashTrailMat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0, transparent: true, opacity: 0, side: THREE.DoubleSide
      });
      slashTrail = new THREE.Mesh(
        new THREE.RingGeometry(0.76, 1.44, 24, 1, -0.74, 1.48), slashTrailMat
      );
      slashTrail.rotation.y = Math.PI / 2;
      slashTrail.scale.setScalar(0.5);
      slashTrail.visible = false; // arco removido: parecia um disco no chao
      slashTrail.position.set(0, 0.12, 0);
      swordNode.add(slashTrail);
    }

    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      actions[clip.name] = mixer.clipAction(clip);
    }
    for (const name of ['attack1', 'attack2', 'attack3', 'jump', 'impact', 'death', 'mountedAttack']) {
      if (actions[name]) {
        actions[name].setLoop(THREE.LoopOnce, 1);
        actions[name].clampWhenFinished = true;
      }
    }
    if (actions.mountedAttack) {
      // 1,60 s de clipe em 1,35 s de jogo; o congelamento final do
      // clipe (~0,40 s) vira ~0,34 s parado na pose final, sem deslize
      actions.mountedAttack.timeScale =
        actions.mountedAttack.getClip().duration / MOUNTED_ATTACK_DURATION;
    }
    // Captura a pose sentada limpa das trilhas do clipe mounted
    // (primeiro quadro): tronco, pescoco, cabeca, braco esquerdo,
    // quadril e pernas retos, alinhados com o cavalo.
    const mountedClip = actions.mounted?.getClip();
    if (mountedClip) {
      const ossosPorNome = {};
      model.traverse((o) => { if (o.isBone) ossosPorNome[o.name] = o; });
      for (const track of mountedClip.tracks) {
        const m = track.name.match(/^(.+)\.(quaternion|position)$/);
        if (!m) continue;
        const osso = ossosPorNome[m[1]];
        if (!osso) continue;
        if (m[2] === 'quaternion' && !/Right(Shoulder|Arm|ForeArm|Hand)/.test(m[1])) {
          mountedCleanPose.set(osso, new THREE.Quaternion(
            track.values[0], track.values[1], track.values[2], track.values[3]));
        }
        if (m[2] === 'position' && /Hips$/.test(m[1])) {
          mountedCleanHipsPos = new THREE.Vector3(
            track.values[0], track.values[1], track.values[2]);
        }
      }
    }
    // Base do quadril vem do idle: os clipes de combo avancam ~1,5 m
    // (root motion) e ao voltar ao idle ele escorregava para tras.
    // Travando x/z nessa base durante o combo, golpeia no lugar.
    const idleHips = actions.idle?.getClip().tracks.find(t => /Hips\.position$/.test(t.name));
    if (idleHips) { hipsBaseX = idleHips.values[0]; hipsBaseZ = idleHips.values[2]; }
    if (actions.walk) actions.walk.timeScale = 1.15;
    if (actions.death) actions.death.timeScale = 1.5;
    loaded = true;
    playAction('idle', 0);
  }, undefined, (error) => {
    console.error('Falha ao carregar o modelo do samurai:', error);
  });

  function playAction(name, fade = 0.15) {
    const next = actions[name];
    if (!next) return;
    // Mesma acao pedida de novo (walk/idle a cada quadro): NUNCA
    // reiniciar nem aplicar fadeOut nela mesma. Era isso que
    // deixava o peso oscilando abaixo de 1 e a pose misturada
    // com a pose de bind (T-pose andando/parado no filme).
    // So garante peso cheio; clipe LoopOnce ja terminado e
    // congelado na pose final (death/jump) fica como esta.
    if (next === currentAction) {
      next.enabled = true;
      if (next.getEffectiveWeight() < 1) {
        next.stopFading();
        next.setEffectiveWeight(1);
      }
      if (!next.isRunning() && !next.paused) {
        next.reset().setEffectiveWeight(1).play();
      }
      return;
    }
    // Acao nova entra com peso CHEIO e a anterior sai em fade:
    // a soma dos pesos nunca fica abaixo de 1, entao o mixer
    // nunca mistura com a pose de bind (sem T-pose na troca).
    const prev = currentAction;
    next.reset().setEffectiveWeight(1).play();
    if (prev) prev.fadeOut(fade);
    currentAction = next;
  }

  const state = {
    hp: 100,
    facingX: 0,
    facingZ: 1,
    vy: 0,
    grounded: true,
    attackTime: 0,
    comboStep: 0,
    comboWindowTimer: 0,
    comboQueued: 0, // toques guardados durante o golpe (buffer de combo)
    attackHitApplied: false,
    mountedSpin: false,
    mountedClipAttack: false, // golpe montado tocando o clipe mountedAttack
    mountedCut: false, // corte avulso sentado (cena dos arrozais)
    mountedAttackDuration: MOUNTED_SPIN_DURATION,
    mountedSpinAngle: 0,
    mountedChopSide: 0, // -1 corte direito, +1 esquerdo, 0 levantando/parado
    mountedChopIndex: 0, // 1a ou 2a descida (hitbox por descida)
    spinHitEnemies: new Set(),
    invuln: 0
  };

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  // Giro so do tronco (cena dos arrozais): quadril e pernas ficam
  // fixos na sela, so o tronco vira para o lado do corte. O angulo
  // e o desvio de yaw em relacao a frente; aplicado no updatePose
  // depois do mixer, distribuido pelas vertebras, sem acumular.
  let trunkTwist = 0;
  let trunkTwistTarget = 0;
  function setTrunkTwist(angulo) { trunkTwistTarget = angulo || 0; }

  // Pose de montar no cavalo (cena do filme), feita em codigo sobre
  // o clipe: nao ha clipe de montada no modelo. v de 0 a 1:
  // 0-0,25 apoia a mao esquerda na sela; 0,25-0,85 sobe com a
  // perna direita passando por cima da garupa; 0,85-1 acomoda
  // sentado. -1 desliga. Rotacoes em eixo do mundo (cavalo virado
  // para -z, montada pelo lado esquerdo/oeste), aplicadas depois
  // do mixer sem acumular, como o giro do tronco.
  let mountPose = -1;
  // Rotacoes da montada guardadas p/ restaurar antes do mixer:
  // sem isso elas vazam para a base da mistura de clipes e
  // acumulam quadro a quadro, deixando ele todo torcido sentado
  // (ombros a 180 graus do quadril, medido no modelo).
  let mountPoseRestore = null;
  function setMountPose(v) { mountPose = v; }
  function girarOssoMundo(osso, eixo, angulo) {
    if (!osso || Math.abs(angulo) < 0.001) return;
    const paiQ = new THREE.Quaternion();
    osso.parent.updateWorldMatrix(true, false);
    osso.parent.getWorldQuaternion(paiQ);
    const giro = new THREE.Quaternion().setFromAxisAngle(eixo, angulo);
    osso.quaternion.premultiply(paiQ.clone().invert().multiply(giro).multiply(paiQ));
  }

  function setFacing(vx, vz, dt = 0.016) {
    const len = Math.hypot(vx, vz);
    if (len < 0.05) return;
    state.facingX = vx / len;
    state.facingZ = vz / len;
    const targetYaw = Math.atan2(state.facingX, state.facingZ);
    const diff = normalizeAngle(targetYaw - playerMesh.rotation.y);
    const turnRate = Math.min(1, dt * 16);
    playerMesh.rotation.y = normalizeAngle(playerMesh.rotation.y + diff * turnRate);
  }

  // O modelo novo tem UM clipe de combo (Two Hand Sword Combo, ~3,27 s)
  // repetido como attack1/2/3. Cada passo toca so o trecho do seu golpe
  // (fracoes do clipe, medidas na trajetoria da mao): 1o golpe ~0,15-0,85 s,
  // 2o ~1,05-1,65 s, 3o ~1,96-2,56 s. Antes tocava de 32% a 87% do clipe
  // inteiro num toque so, entao um toque ja mostrava o combo todo.
  const COMBO_SLICES = {
    1: [0.046, 0.260],
    2: [0.321, 0.505],
    3: [0.600, 0.784]
  };

  function startComboAttack(step, clipName, sliceStep = step, keepQueue = false) {
    state.comboStep = step;
    state.attackTime = ATTACK_DURATION;
    state.comboWindowTimer = COMBO_WINDOW_DURATION;
    if (!keepQueue) state.comboQueued = 0;
    state.attackHitApplied = false;
    if (loaded) {
      const name = clipName || `attack${step}`;
      if (actions[name]) {
        const clip = actions[name].getClip();
        // Toca so o trecho deste golpe do combo, acelerado para caber
        // no tempo de ataque do jogo (0,5 s por golpe).
        const [sliceStart, sliceEnd] = COMBO_SLICES[sliceStep] || COMBO_SLICES[1];
        actions[name].reset().setEffectiveWeight(1).play();
        actions[name].time = clip.duration * sliceStart;
        actions[name].timeScale = (clip.duration * (sliceEnd - sliceStart)) / ATTACK_DURATION;
        if (currentAction && currentAction !== actions[name]) {
          currentAction.fadeOut(0.05);
        }
        currentAction = actions[name];
      }
    }
  }

  function requestAttack(isMounted = false) {
    if (isMounted) {
      // Ataque montado: clipe mountedAttack do modelo (golpes 2/3 e
      // 3/3 do combo reaproveitados sentado, diagonal na frente,
      // termina congelado na pose final),
      // forca do combo 3, sem encadear combo. Se o clipe nao existir
      // (modelo antigo em cache), cai para o giro procedural em codigo.
      if (state.attackTime <= 0) {
        state.comboStep = 3;
        state.comboWindowTimer = 0;
        state.comboQueued = 0;
        state.attackHitApplied = false;
        state.mountedSpin = true;
        state.mountedSpinAngle = 0;
        state.mountedChopSide = 0;
        state.mountedChopIndex = 0;
        state.spinHitEnemies = new Set();
        if (loaded && actions.mountedAttack) {
          state.mountedClipAttack = true;
          state.mountedAttackDuration = MOUNTED_ATTACK_DURATION;
          state.attackTime = MOUNTED_ATTACK_DURATION;
          playAction('mountedAttack', 0.05);
        } else {
          state.mountedClipAttack = false;
          state.mountedAttackDuration = MOUNTED_SPIN_DURATION;
          state.attackTime = MOUNTED_SPIN_DURATION;
          if (loaded) playAction('mounted', 0.05);
        }
      }
      return;
    }
    if (state.attackTime <= 0) {
      const nextStep = state.comboWindowTimer > 0 && state.comboStep < 3
        ? state.comboStep + 1
        : 1;
      startComboAttack(nextStep);
    } else if (state.comboStep + state.comboQueued < 3) {
      // Buffer: toque durante o golpe fica guardado (conta os toques,
      // entao 3 toques rapidos encadeiam 1->2->3 sem perder nenhum)
      state.comboQueued += 1;
    }
  }

  // Corte montado avulso (cena dos arrozais): um corte do combo
  // (2/3 ou 3/3) sentado, para dar um golpe para cada lado em vez
  // do clipe mountedAttack inteiro, que se lia como um golpe so.
  // As pernas continuam na pose sentada (updatePose reaplica).
  function requestMountedCut(step = 2) {
    if (state.attackTime > 0) return;
    state.mountedSpin = false;
    state.mountedClipAttack = false;
    state.mountedCut = true;
    startComboAttack(step, undefined, step);
    state.comboWindowTimer = 0; // nao encadeia sozinho
  }

  function updateMovement(dt, dirX, dirZ, moveSpeedX, moveSpeedZ, floorY) {
    // Trava o deslocamento durante o golpe: sem deslizar pelo chao atacando
    if (state.attackTime > 0 && state.grounded && !state.mountedSpin) { dirX = 0; dirZ = 0; }
    const isMoving = Math.hypot(dirX, dirZ) > 0.12;
    if (isMoving) setFacing(dirX, dirZ, dt);

    // Velocidade igual nos dois eixos, na direcao do comando:
    // com velocidades diferentes em x e z, o deslocamento saia
    // em diagonal diferente da orientacao do corpo e o cavalo
    // parecia escorregar de lado (bem visivel entrando no portao).
    const dirLen = Math.hypot(dirX, dirZ);
    const speed = Math.sqrt(moveSpeedX * moveSpeedZ);
    const mag = Math.min(dirLen, 1);
    const velX = dirLen > 0.0001 ? (dirX / dirLen) * mag * speed : 0;
    const velZ = dirLen > 0.0001 ? (dirZ / dirLen) * mag * speed : 0;
    playerMesh.position.x = THREE.MathUtils.clamp(
      playerMesh.position.x + velX * dt,
      WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX
    );
    playerMesh.position.z = THREE.MathUtils.clamp(
      playerMesh.position.z + velZ * dt,
      WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ
    );

    if (!state.grounded) {
      state.vy -= 24 * dt;
      playerMesh.position.y += state.vy * dt;
      if (playerMesh.position.y <= floorY) {
        playerMesh.position.y = floorY;
        state.vy = 0;
        state.grounded = true;
      }
    } else if (playerMesh.position.y !== floorY && state.hp > 0) {
      playerMesh.position.y = floorY;
    }
    return isMoving;
  }

  // Braco direito levantado montado, pronto para desferir o golpe
  // Idem: braco levantado montado equivalente ao antigo (-1.35,0,-0.85)
  // nos eixos locais do kit (conferido em render de lado no cavalo).
  const armRaise = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.838, 0.165, -1.424));
  const armRaiseInv = armRaise.clone().invert();
  let armRaised = false;
  let idleTime = 0;
  let spinBaseArmQ = null;
  let spinBaseSpineQ = null;
  function updatePose(dt, isMoving, isMounted) {
    if (mountPoseRestore) {
      for (const [osso, q] of mountPoseRestore) osso.quaternion.copy(q);
      mountPoseRestore = null;
    }
    if (mixer) mixer.update(dt);
    if (mountPose >= 0) {
      mountPoseRestore = new Map();
      for (const osso of [leftArmBone, rightUpLegBone, leftUpLegBone,
          leftLegBone, ...spineBones]) {
        if (osso) mountPoseRestore.set(osso, osso.quaternion.clone());
      }
      const faixa = (a, b) => {
        const v = Math.max(0, Math.min(1, (mountPose - a) / (b - a)));
        return v * v * (3 - 2 * v);
      };
      const apoio = faixa(0, 0.25) * (1 - faixa(0.8, 1));
      const subida = Math.sin(faixa(0.25, 0.85) * Math.PI);
      // Mao esquerda para frente, apoiada na sela (eixo z do mundo:
      // ele esta de frente para o cavalo, +x)
      girarOssoMundo(leftArmBone, new THREE.Vector3(0, 0, 1), apoio * 1.05);
      // Perna direita sobe e passa por cima da garupa (eixo x do
      // mundo: a perna varre para tras, +z, por cima do cavalo)
      girarOssoMundo(rightUpLegBone, new THREE.Vector3(1, 0, 0), -subida * 1.85);
      // Perna esquerda dobra como no estribo durante a subida
      girarOssoMundo(leftUpLegBone, new THREE.Vector3(0, 0, 1), subida * 0.55);
      girarOssoMundo(leftLegBone, new THREE.Vector3(0, 0, 1), -subida * 0.8);
      // Tronco inclina para o cavalo no apoio e endireita sentado
      for (const osso of spineBones) {
        girarOssoMundo(osso, new THREE.Vector3(0, 0, 1), apoio * 0.16);
      }
    }
    // Giro do tronco: suaviza ate o alvo e aplica nas vertebras
    // (o mixer ja resetou a pose neste quadro, entao nao acumula;
    // quadril/pernas nao sao tocados e ficam fixos na sela)
    trunkTwist += (trunkTwistTarget - trunkTwist) * Math.min(1, dt * 7);
    if (Math.abs(trunkTwist) > 0.001 && spineBones.length) {
      const pesos = [0.4, 0.35, 0.25];
      spineBones.forEach((osso, i) => {
        const paiQ = new THREE.Quaternion();
        osso.parent.updateWorldMatrix(true, false);
        osso.parent.getWorldQuaternion(paiQ);
        const giroY = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0), trunkTwist * (pesos[i] ?? 0.25));
        osso.quaternion.premultiply(
          paiQ.clone().invert().multiply(giroY).multiply(paiQ));
      });
    }
    // A correcao da posicao da katana gira so a katana na mao, nunca
    // o osso da mao: girar o pulso deixava ele torcido para dentro
    // do braco. Volta a rotacao base a cada quadro e reaplica.
    if (katanaNode && katanaBaseQ) katanaNode.quaternion.copy(katanaBaseQ);
    if (armFixQ && rightArmBone) {
      rightArmBone.quaternion.premultiply(armFixQ.clone().invert());
      armFixQ = null;
    }
    // Combo a pe sem root motion: trava o avanco do quadril na base do
    // idle durante o golpe e a janela do combo (inclui o fade de volta,
    // que era quando ele escorregava para a posicao inicial)
    if (hipsBone && hipsBaseX !== null && !state.mountedSpin &&
        state.comboStep > 0 && state.hp > 0) {
      hipsBone.position.x = hipsBaseX;
      hipsBone.position.z = hipsBaseZ;
    }
    // Respiracao sutil parado: sobe/desce e inclina o tronco de leve
    // (valores absolutos no modelo, nao acumulam de um quadro a outro)
    const idleNow = loaded && !isMoving && !isMounted && state.attackTime <= 0 && state.grounded && state.hp > 0;
    if (idleNow && modelRef) {
      idleTime += dt;
      const breath = Math.sin(idleTime * 1.7);
      modelRef.position.y = -0.86 + breath * 0.014;
      modelRef.rotation.x = breath * 0.022;
    } else {
      idleTime = 0;
    }
    if (modelRef && state.hp > 0) {
      // Centralizado na sela: o clipe sentado deixa o quadril ~15 cm
      // para o lado (medido no modelo); desloca o modelo para o
      // outro lado so montado, alinhado com o corpo do cavalo.
      modelRef.position.x = isMounted ? 0.14 : 0;
      // Portoes maiores por inteiro (vao de ~3,6 m): passa montado reto, com
      // folga. Nao existe mais abaixar no portao.
      if (!idleNow) {
        modelRef.rotation.x = 0;
        modelRef.position.y = -0.86;
      }
    }
    // Pulso sem dobra forcada: a mao segue a animacao, natural,
    // segurando o cabo; quem gira para a guarda e a katana (abaixo).
    // Metade sentado, metade atacando: guarda a pose das pernas sentado
    // e reaplica durante o ataque montado (so o tronco/braco golpeiam)
    // Sentado reto em TODA cena montada (ponte, arrozais, muros e
    // jogo): fora do golpe e da montada, tronco/cabeca/quadril/
    // pernas voltam a pose limpa do clipe mounted, sem herdar a
    // torcao da subida. O braco direito fica fora (katana erguida).
    if (isMounted && state.attackTime <= 0 && mountPose < 0 &&
        mountedCleanPose.size) {
      for (const [osso, q] of mountedCleanPose) osso.quaternion.copy(q);
      if (hipsBone && mountedCleanHipsPos) {
        hipsBone.position.copy(mountedCleanHipsPos);
      }
    }
    if (isMounted && state.attackTime <= 0 && mountPose < 0) {
      // So guarda a pose quando o clipe sentado ja domina o mixer:
      // no fade de volta do corte, a pose ainda vem misturada com o
      // combo a pe e contaminaria o tronco do corte seguinte.
      const acaoSentada = actions.mounted;
      const poseSentadaLimpa = !acaoSentada ||
        (currentAction === acaoSentada && acaoSentada.getEffectiveWeight() > 0.95);
      if (poseSentadaLimpa) {
        for (const b of legBones) sittingLegPose.set(b, b.quaternion.clone());
        for (const b of [...spineBones, ...trunkBones, ...leftArmBones]) {
          sittingTrunkPose.set(b, {
            quaternion: b.quaternion.clone(),
            position: b.position.clone()
          });
        }
        if (hipsBone) {
          sittingHipsY = hipsBone.position.y;
          sittingHipsQ = hipsBone.quaternion.clone();
        }
      }
    }
    if (isMounted && state.attackTime > 0) {
      for (const b of legBones) {
        const q = sittingLegPose.get(b);
        if (q) b.quaternion.copy(q);
      }
      // Corte avulso usa trecho do combo a pe: sem travar o quadril
      // na altura sentada ele levantava ~30 cm sobre o cavalo.
      if (state.mountedCut && hipsBone && sittingHipsY !== null) {
        hipsBone.position.y = sittingHipsY;
        // O trecho do combo a pe gira o quadril ~160 graus no
        // clipe (medido no modelo): sem travar a rotacao na pose
        // sentada, a parte de cima girava e girava nos arrozais
        // em vez de so torcer um pouco para cada lado.
        if (sittingHipsQ) hipsBone.quaternion.copy(sittingHipsQ);
      }
      // Sem torcao nenhuma do tronco: o trecho do combo a pe gira
      // as vertebras ate a barriga ficar nas costas. Reaplica a pose
      // sentada em tronco, pescoco, cabeca e braco esquerdo; quem
      // corta para cada lado e so o braco direito com a katana.
      if (state.mountedCut) {
        if (mountedCleanPose.size) {
          for (const [osso, q] of mountedCleanPose) {
            if (!/Right(Shoulder|Arm|ForeArm|Hand)/.test(osso.name)) {
              osso.quaternion.copy(q);
            }
          }
          if (hipsBone && mountedCleanHipsPos) {
            hipsBone.position.copy(mountedCleanHipsPos);
          }
        } else {
          for (const [b, pose] of sittingTrunkPose) {
            b.quaternion.copy(pose.quaternion);
            b.position.copy(pose.position);
          }
        }
      }
    }
    if (rightArmBone) {
      if (armRaised) rightArmBone.quaternion.multiply(armRaiseInv);
      armRaised = isMounted && state.attackTime <= 0 && state.hp > 0;
      if (armRaised) rightArmBone.quaternion.multiply(armRaise);
    }
    // Giro circular montado: braco levantado (armRaise) varrendo em
    // circulo ao redor do corpo (rotacao no eixo Y do mundo convertida
    // para o espaco do osso), com leve giro do tronco acompanhando.
    // Parte sempre da pose sentada guardada no inicio do giro, entao
    // nao acumula rotacao de um quadro para o outro. Pernas intactas.
    // Com o clipe mountedAttack o braco ja gira na animacao; o giro
    // procedural so roda na reserva (modelo sem o clipe)
    const spinning = isMounted && state.mountedSpin && !state.mountedClipAttack && state.attackTime > 0 && state.hp > 0 && rightArmBone;
    if (isMounted && state.mountedClipAttack && state.attackTime > 0) {
      // Golpes 2/3+3/3 sentados: descida do 2/3 em ~22-36% do clipe,
      // descida do 3/3 em ~68-81%; fora disso esta levantando a
      // katana ou parado na pose final, sem hitbox. Diagonal na
      // frente, levemente para a direita dele (side -0.5)
      const progress = 1 - state.attackTime / MOUNTED_ATTACK_DURATION;
      if (progress >= 0.20 && progress <= 0.38) {
        state.mountedChopSide = -0.5; state.mountedChopIndex = 1;
      } else if (progress >= 0.66 && progress <= 0.83) {
        state.mountedChopSide = -0.5; state.mountedChopIndex = 2;
      } else {
        state.mountedChopSide = 0;
      }
      state.mountedSpinAngle = state.mountedChopSide;
    }
    if (spinning) {
      if (!spinBaseArmQ) {
        spinBaseArmQ = rightArmBone.quaternion.clone();
        spinBaseSpineQ = spineBone ? spineBone.quaternion.clone() : null;
      }
      const progress = 1 - state.attackTime / MOUNTED_SPIN_DURATION;
      // Acelera no meio do giro e freia no fim, voltando a pose montada
      const eased = progress < 0.5
        ? 2 * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      const angle = eased * Math.PI * 2;
      state.mountedSpinAngle = angle;
      rightArmBone.quaternion.copy(spinBaseArmQ).multiply(armRaise);
      const parentWorldQ = new THREE.Quaternion();
      rightArmBone.parent.updateWorldMatrix(true, false);
      rightArmBone.parent.getWorldQuaternion(parentWorldQ);
      const worldY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), angle);
      const localDelta = parentWorldQ.clone().invert().multiply(worldY).multiply(parentWorldQ);
      rightArmBone.quaternion.premultiply(localDelta);
      if (spineBone && spinBaseSpineQ) {
        const twist = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0), Math.sin(angle) * 0.45);
        spineBone.quaternion.copy(spinBaseSpineQ).multiply(twist);
      }
    } else if (spinBaseArmQ) {
      // Fim do giro (ou desmontou no meio): volta a pose sentada
      rightArmBone.quaternion.copy(spinBaseArmQ);
      if (spineBone && spinBaseSpineQ) spineBone.quaternion.copy(spinBaseSpineQ);
      spinBaseArmQ = null;
      spinBaseSpineQ = null;
    }
    const isAttacking = state.attackTime > 0;
    // Katana sempre ao lado do corpo, sem entrar no tronco/pescoco:
    // fora de ataque, gira a katana na mao ate a lamina ficar na
    // guarda de cada estado (ver desejada abaixo).
    // Durante os golpes a lamina ja passa longe da cabeca
    // (ponta a >=0,38 m) e o arco do combo fica como gravado.
    if (katanaNode && rightHandBone && state.hp > 0 && !isAttacking) {
      const frente = new THREE.Vector3(state.facingX || 0, 0, state.facingZ || -1).normalize();
      const direita = new THREE.Vector3(-frente.z, 0, frente.x);
      // Alternativa escolhida (orientacao do Ranielli): braco aberto
      // para o lado, afastando a mao do corpo; correndo a lamina
      // fica em guarda diagonal para tras e para cima (apontando
      // para o chao ficou estranho, ele pediu para corrigir);
      // montado, guarda diagonal para frente e para cima, pronta
      // para o golpe; parado, lamina para cima ao lado do corpo.
      // Medido nos clipes: 39 graus acima da horizontal correndo,
      // distancia minima ao tronco ~0,48-0,56 m a pe e ~0,21 m
      // montado (a mao montada ja fica perto do tronco).
      if (rightArmBone) {
        const qMundo = new THREE.Quaternion().setFromAxisAngle(frente, -0.42);
        const paiQ = new THREE.Quaternion();
        rightArmBone.parent.updateWorldMatrix(true, false);
        rightArmBone.parent.getWorldQuaternion(paiQ);
        armFixQ = paiQ.clone().invert().multiply(qMundo).multiply(paiQ);
        rightArmBone.quaternion.premultiply(armFixQ);
      }
      // Andando a katana fica na posicao aprovada no jogo (um
      // empurraozinho alem do idle: mais para cima e para frente,
      // menos para o lado). Vale igual no jogo e no filme: nas
      // cenas o walk acelera para correr, mas a posicao da katana
      // nao muda com o ritmo, senao no filme ela parecia a versao
      // antiga (guarda diagonal para tras).
      const andando = isMoving;
      const desejada = isMounted
        ? direita.multiplyScalar(0.65).add(new THREE.Vector3(0, 0.65, 0))
            .addScaledVector(frente, 0.45).normalize()
        : andando
        ? direita.multiplyScalar(0.30).add(new THREE.Vector3(0, 1.18, 0))
            .addScaledVector(frente, 0.28).normalize()
        : isMoving
        ? direita.multiplyScalar(0.55).add(new THREE.Vector3(0, 0.62, 0))
            .addScaledVector(frente, -0.55).normalize()
        : direita.multiplyScalar(0.38).add(new THREE.Vector3(0, 1.05, 0))
            .addScaledVector(frente, 0.12).normalize();
      // Gira SO a katana dentro da mao ate a lamina ficar na guarda
      // desejada (mesma posicao boa de antes), sem torcer o pulso:
      // o cabo continua atravessando a palma e a mao fica natural.
      katanaNode.updateWorldMatrix(true, false);
      const baseK = katanaNode.localToWorld(new THREE.Vector3(0, 0, 0));
      const ponta = katanaNode.localToWorld(new THREE.Vector3(0, 0.78, 0));
      const dir = ponta.sub(baseK).normalize();
      if (dir.angleTo(desejada) >= 0.02) {
        const q = new THREE.Quaternion().setFromUnitVectors(dir, desejada);
        const maoQ = new THREE.Quaternion();
        rightHandBone.updateWorldMatrix(true, false);
        rightHandBone.getWorldQuaternion(maoQ);
        const local = maoQ.clone().invert().multiply(q).multiply(maoQ);
        katanaNode.quaternion.premultiply(local);
      }
    }
    if (slashTrailMat) {
      const progress = isAttacking ? 1 - Math.max(0, state.attackTime / (state.mountedSpin ? state.mountedAttackDuration : ATTACK_DURATION)) : 0;
      slashTrailMat.opacity = isAttacking
        ? Math.sin(progress * Math.PI) * (state.comboStep === 3 ? 0.72 : 0.48)
        : 0;
      slashTrailMat.color.setHex(state.comboStep === 3 ? 0xfef08a : 0xf1f5f9);
      if (slashTrail) {
        if (state.comboStep === 2) slashTrail.rotation.set(Math.PI / 2, Math.PI / 2, 0);
        else if (state.comboStep === 3) slashTrail.rotation.set(0, 0, 0);
        else slashTrail.rotation.set(0, Math.PI / 2, 0);
      }
    }

    if (loaded && state.hp <= 0) {
      playAction('death', 0.1);
      // Corpo no chao ao morrer, sem flutuar de lado
      if (modelRef) {
        modelRef.position.y = Math.max(-1.52, modelRef.position.y - dt * 1.1);
        modelRef.rotation.z = Math.min(1.35, modelRef.rotation.z + dt * 1.6); // chao da morte a esquerda: gira o corpo
      }
      return;
    }
    if (modelRef && !idleNow && modelRef.position.y !== -0.86) { modelRef.position.y = -0.86; modelRef.rotation.set(0, 0, 0); }
    if (!loaded || isAttacking) return;
    if (isMounted) playAction('mounted');
    else if (!state.grounded) playAction('jump');
    else if (isMoving) playAction('walk');
    else playAction('idle');
  }

  function updateTimersAndVisuals(dt, gameOver) {
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    for (const mat of armorRedMats) {
      // Modelo do kit (sem textura): emissivo cinza aqui era o que
      // deixava o samurai palido; so pisca vermelho ao levar golpe.
      if (mat.userData.semTextura) mat.emissive.setHex(state.invuln > 0 ? 0x7a1616 : 0x000000);
      else mat.emissive.setHex(state.invuln > 0 ? 0xff6666 : 0x888888);
    }

    if (gameOver) {
      playerMesh.scale.set(1, 1, 1);
      if (slashTrailMat) slashTrailMat.opacity = 0;
      return;
    }

    playerMesh.scale.set(1, 1, 1);

    if (state.attackTime > 0) {
      state.attackTime = Math.max(0, state.attackTime - dt);
      if (state.attackTime === 0) state.mountedCut = false;
      if (state.attackTime === 0 && state.mountedSpin) {
        state.mountedSpin = false;
        state.mountedClipAttack = false;
        state.mountedSpinAngle = 0;
        state.mountedChopSide = 0;
        state.mountedChopIndex = 0;
        state.comboStep = 0;
        // Fade da pose final congelada de volta a pose montada
        if (loaded && state.hp > 0) playAction('mounted', 0.18);
      }
      // Encadeia um pouquinho antes do fim do golpe para responder
      // ao toque guardado sem sensacao de atraso
      if (state.attackTime <= 0.08 && state.comboQueued > 0 && state.comboStep < 3 && !state.mountedSpin) {
        state.comboQueued -= 1;
        startComboAttack(state.comboStep + 1, undefined, state.comboStep + 1, true);
      }
    } else if (state.comboWindowTimer > 0) {
      state.comboWindowTimer = Math.max(0, state.comboWindowTimer - dt);
      if (state.comboWindowTimer === 0) state.comboStep = 0;
    }
  }

  function reset() {
    playerMesh.rotation.set(0, 0, 0); // desfaz a queda da morte
    state.hp = 100;
    state.facingX = 0;
    state.facingZ = -1; // olhando para o castelo, como no fim da cena
    state.vy = 0;
    state.grounded = true;
    state.attackTime = 0;
    state.comboStep = 0;
    state.comboWindowTimer = 0;
    state.comboQueued = 0;
    state.attackHitApplied = false;
    state.mountedSpin = false;
    state.mountedClipAttack = false;
    state.mountedSpinAngle = 0;
    state.spinHitEnemies = new Set();
    spinBaseArmQ = null;
    spinBaseSpineQ = null;
    armRaised = false;
    trunkTwist = 0;
    trunkTwistTarget = 0;
    mountPose = -1;
    mountPoseRestore = null;
    state.invuln = 0;

    playerMesh.position.set(-12.8, 0.9, -14.5); // mesmo ponto onde termina a luta da cena de abertura
    playerMesh.rotation.set(0, Math.PI, 0); // de frente para o castelo (-z)
    playerMesh.scale.set(1, 1, 1);
    if (slashTrailMat) slashTrailMat.opacity = 0;
    currentAction = null;
    if (actions.walk) actions.walk.timeScale = 1.15;
    if (mixer) mixer.stopAllAction(); // limpa a pose de morte
    if (loaded) playAction('idle', 0);
  }

  // Cena final: garante idle (ou pose montada) rodando com peso
  // cheio. Se a acao parou ou ficou com peso baixo, reinicia na
  // hora e aplica a pose ja neste quadro, sem T-pose.
  function garantirPoseParada(isMounted) {
    if (!loaded || !mixer) return;
    const nome = isMounted && actions.mounted ? 'mounted' : 'idle';
    const acao = actions[nome];
    if (!acao) return;
    if (currentAction === acao && acao.isRunning() &&
        acao.getEffectiveWeight() > 0.9) return;
    for (const a of Object.values(actions)) {
      if (a !== acao) a.stop();
    }
    acao.reset();
    acao.enabled = true;
    acao.paused = false;
    acao.setEffectiveWeight(1);
    acao.play();
    currentAction = acao;
    mixer.update(0);
  }

  // Cena de abertura: casa o ritmo dos passos com a velocidade
  // do deslocamento na cena (restaurado ao terminar a cena/reset)
  function setWalkTimeScale(v) {
    if (actions.walk) actions.walk.timeScale = v;
  }

  return {
    mesh: playerMesh,
    state,
    setFacing,
    setTrunkTwist,
    setMountPose,
    setWalkTimeScale,
    requestAttack,
    requestMountedCut,
    updateMovement,
    updatePose,
    garantirPoseParada,
    updateTimersAndVisuals,
    reset
  };
}
