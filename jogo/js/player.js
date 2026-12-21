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
import { WORLD_BOUNDS } from './world.js';
import { attachKatanaToRightHand, findRightHandBone } from './katana.js?v=20261221g';

export const ATTACK_DURATION = 0.5; // golpe mais lento e natural
export const COMBO_WINDOW_DURATION = 0.8;

// Caminho do modelo relativo a este arquivo (js/player.js -> ../assets/)
export const MODEL_URL = new URL('../../assets/samurai.glb?v=20261221g', import.meta.url).href;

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
  // Luz extra para a armadura nao ficar escura/vermelha demais
  const fill = new THREE.HemisphereLight(0xfff2e0, 0x8a7a66, 1.35);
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
  let rightArmBone = null;
  let modelRef = null;
  const legBones = [];
  const sittingLegPose = new Map();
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
        obj.receiveShadow = false;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat && mat.isMeshStandardMaterial && !armorRedMats.includes(mat)) {
            armorRedMats.push(mat);
            // Clareia a textura no cenario claro do jogo
            mat.emissiveMap = mat.map; mat.emissive.setHex(0x888888); mat.roughness = 0.85; mat.metalness = 0.05;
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
    rightHandBone = findRightHandBone(model);
    model.traverse((o) => {
      if (!o.isBone) return;
      if (o.name.includes('RightArm')) rightArmBone = o;
      if (/(UpLeg|Leg|Foot)/.test(o.name)) legBones.push(o);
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
    for (const name of ['attack1', 'attack2', 'attack3', 'jump', 'impact', 'death']) {
      if (actions[name]) {
        actions[name].setLoop(THREE.LoopOnce, 1);
        actions[name].clampWhenFinished = true;
      }
    }
    if (actions.walk) actions.walk.timeScale = 1.15;
    if (actions.death) actions.death.timeScale = 1.5;
    loaded = true;
    playAction('idle', 0);
  }, undefined, (error) => {
    console.error('Falha ao carregar o modelo do samurai:', error);
  });

  function playAction(name, fade = 0.15) {
    const next = actions[name];
    if (!next || next === currentAction) return;
    next.reset().fadeIn(fade).play();
    if (currentAction) currentAction.fadeOut(fade);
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
    comboQueued: false,
    attackHitApplied: false,
    invuln: 0
  };

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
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

  function startComboAttack(step, clipName, sliceStep = step) {
    state.comboStep = step;
    state.attackTime = ATTACK_DURATION;
    state.comboWindowTimer = COMBO_WINDOW_DURATION;
    state.comboQueued = false;
    state.attackHitApplied = false;
    if (loaded) {
      const name = clipName || `attack${step}`;
      if (actions[name]) {
        const clip = actions[name].getClip();
        // Toca so o trecho deste golpe do combo, acelerado para caber
        // no tempo de ataque do jogo (0,5 s por golpe).
        const [sliceStart, sliceEnd] = COMBO_SLICES[sliceStep] || COMBO_SLICES[1];
        actions[name].reset().setEffectiveWeight(1).fadeIn(0.05).play();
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
      // Ataque montado unico: golpe de cima para baixo, forca do combo 3,
      // sem encadear combo
      if (state.attackTime <= 0) {
        startComboAttack(3, 'attack2', 2); // trecho do golpe de cima para baixo
        state.comboWindowTimer = 0;
      }
      return;
    }
    if (state.attackTime <= 0) {
      const nextStep = state.comboWindowTimer > 0 && state.comboStep < 3
        ? state.comboStep + 1
        : 1;
      startComboAttack(nextStep);
    } else if (state.comboStep < 3) {
      state.comboQueued = true;
    }
  }

  function updateMovement(dt, dirX, dirZ, moveSpeedX, moveSpeedZ, floorY) {
    // Trava o deslocamento durante o golpe: sem deslizar pelo chao atacando
    if (state.attackTime > 0 && state.grounded) { dirX = 0; dirZ = 0; }
    const isMoving = Math.hypot(dirX, dirZ) > 0.12;
    if (isMoving) setFacing(dirX, dirZ, dt);

    playerMesh.position.x = THREE.MathUtils.clamp(
      playerMesh.position.x + dirX * moveSpeedX * dt,
      WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX
    );
    playerMesh.position.z = THREE.MathUtils.clamp(
      playerMesh.position.z + dirZ * moveSpeedZ * dt,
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

  const wristBend = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.4));
  const wristBendInv = wristBend.clone().invert();
  let wristBent = false;
  // Braco direito levantado montado, pronto para desferir o golpe
  const armRaise = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.35, 0, -0.85));
  const armRaiseInv = armRaise.clone().invert();
  let armRaised = false;
  function updatePose(dt, isMoving, isMounted) {
    if (mixer) mixer.update(dt);
    // Dobra o pulso para a katana apontar para cima andando/parado.
    // Desfaz a dobra do frame anterior antes: na pose montada (clipe
    // parado) a animacao nao reescreve o osso e a dobra acumulava,
    // fazendo a katana girar sem parar.
    if (rightHandBone) {
      if (wristBent) rightHandBone.quaternion.multiply(wristBendInv);
      wristBent = state.attackTime <= 0 && state.hp > 0;
      if (wristBent) rightHandBone.quaternion.multiply(wristBend);
    }
    // Metade sentado, metade atacando: guarda a pose das pernas sentado
    // e reaplica durante o ataque montado (so o tronco/braco golpeiam)
    if (isMounted && state.attackTime <= 0) {
      for (const b of legBones) sittingLegPose.set(b, b.quaternion.clone());
    }
    if (isMounted && state.attackTime > 0) {
      for (const b of legBones) {
        const q = sittingLegPose.get(b);
        if (q) b.quaternion.copy(q);
      }
    }
    if (rightArmBone) {
      if (armRaised) rightArmBone.quaternion.multiply(armRaiseInv);
      armRaised = isMounted && state.attackTime <= 0 && state.hp > 0;
      if (armRaised) rightArmBone.quaternion.multiply(armRaise);
    }

    const isAttacking = state.attackTime > 0;
    if (slashTrailMat) {
      const progress = isAttacking ? 1 - Math.max(0, state.attackTime / ATTACK_DURATION) : 0;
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
    if (modelRef && modelRef.position.y !== -0.86) { modelRef.position.y = -0.86; modelRef.rotation.set(0, 0, 0); }
    if (!loaded || isAttacking) return;
    if (isMounted) playAction('mounted');
    else if (!state.grounded) playAction('jump');
    else if (isMoving) playAction('walk');
    else playAction('idle');
  }

  function updateTimersAndVisuals(dt, gameOver) {
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    for (const mat of armorRedMats) {
      mat.emissive.setHex(state.invuln > 0 ? 0xff6666 : 0x888888);
    }

    if (gameOver) {
      playerMesh.scale.set(1, 1, 1);
      if (slashTrailMat) slashTrailMat.opacity = 0;
      return;
    }

    playerMesh.scale.set(1, 1, 1);

    if (state.attackTime > 0) {
      state.attackTime = Math.max(0, state.attackTime - dt);
      if (state.attackTime === 0 && state.comboQueued && state.comboStep < 3) {
        startComboAttack(state.comboStep + 1);
      }
    } else if (state.comboWindowTimer > 0) {
      state.comboWindowTimer = Math.max(0, state.comboWindowTimer - dt);
      if (state.comboWindowTimer === 0) state.comboStep = 0;
    }
  }

  function reset() {
    playerMesh.rotation.set(0, 0, 0); // desfaz a queda da morte
    wristBent = false;
    armRaised = false;
    state.hp = 100;
    state.facingX = 0;
    state.facingZ = 1;
    state.vy = 0;
    state.grounded = true;
    state.attackTime = 0;
    state.comboStep = 0;
    state.comboWindowTimer = 0;
    state.comboQueued = false;
    state.attackHitApplied = false;
    state.invuln = 0;

    playerMesh.position.set(-20, 0.9, 6); // inicio a esquerda, perto da praia
    playerMesh.rotation.set(0, 0, 0);
    playerMesh.scale.set(1, 1, 1);
    if (slashTrailMat) slashTrailMat.opacity = 0;
    currentAction = null;
    if (mixer) mixer.stopAllAction(); // limpa a pose de morte
    if (loaded) playAction('idle', 0);
  }

  return {
    mesh: playerMesh,
    state,
    setFacing,
    requestAttack,
    updateMovement,
    updatePose,
    updateTimersAndVisuals,
    reset
  };
}
