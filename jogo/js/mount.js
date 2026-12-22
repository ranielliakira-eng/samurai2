import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WORLD_BOUNDS } from './world.js?v=20261222z77';

export function createHorseMount(scene) {
  const horseBodyMat = new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.78 });
  const horseManeMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
  const horseHoofMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.7 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 });
  const saddleGoldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.65 });

  const horseGroup = new THREE.Group();

  // Tronco principal alinhado ao eixo X (+X = frente do cavalo)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.05, 8, 12), horseBodyMat);
  torso.rotation.z = Math.PI / 2;
  torso.position.set(0, 1.32, 0);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), horseBodyMat);
  chest.position.set(0.56, 1.35, 0);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.41, 12, 10), horseBodyMat);
  rump.position.set(-0.56, 1.34, 0);

  // Pescoço erguido para a frente (+X, +Y) e cabeça voltada para +X
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0.68, 1.48, 0);
  neckGroup.rotation.z = -0.58;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.68, 12), horseBodyMat);
  neck.position.set(0, 0.3, 0);

  const mane = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.64, 10), horseManeMat);
  mane.position.set(-0.13, 0.3, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0.02, 0.6, 0);
  headPivot.rotation.z = 0.88; // traz a cabeça de volta para a horizontal (+X)

  const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.34, 6, 10), horseBodyMat);
  skull.rotation.z = Math.PI / 2;
  skull.position.set(0.18, -0.02, 0);

  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 8), horseBodyMat);
  earL.position.set(0.02, 0.18, -0.09);
  const earR = earL.clone();
  earR.position.z = 0.09;

  headPivot.add(skull, earL, earR);
  neckGroup.add(neck, mane, headPivot);

  // Sela encaixada sobre o dorso
  const saddleCloth = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.54, 14), saddleMat);
  saddleCloth.scale.set(1.12, 0.32, 1.0);
  saddleCloth.position.set(0, 1.64, 0);

  const saddleSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.12, 12), saddleGoldMat);
  saddleSeat.position.set(0, 1.75, 0);

  // Cauda presa diretamente na garupa (-X)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.88, 1.42, 0);
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.56, 6, 8), horseManeMat);
  tail.rotation.z = -0.45;
  tail.position.set(-0.2, -0.22, 0);
  tailPivot.add(tail);

  // 4 pernas bem encaixadas sob o tronco (altura total até y = 0)
  function createHorseLeg(xPos, zPos) {
    const hip = new THREE.Group();
    hip.position.set(xPos, 1.08, zPos);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.5, 10), horseBodyMat);
    upper.position.set(0, -0.24, 0);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.46, 10), horseBodyMat);
    lower.position.set(0, -0.7, 0);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.105, 0.14, 10), horseHoofMat);
    hoof.position.set(0, -1.0, 0);

    hip.add(upper, lower, hoof);
    return hip;
  }

  const legFL = createHorseLeg(0.52, -0.24);
  const legFR = createHorseLeg(0.52, 0.24);
  const legBL = createHorseLeg(-0.52, -0.24);
  const legBR = createHorseLeg(-0.52, 0.24);

  horseGroup.add(
    torso,
    chest,
    rump,
    neckGroup,
    saddleCloth,
    saddleSeat,
    tailPivot,
    legFL,
    legFR,
    legBL,
    legBR
  );
  horseGroup.position.set(-2, 0, -38); // cavalo so na Fase 2 // cavalo no meio do mapa
  scene.add(horseGroup);

  // Cavalo realista animado (Warhorse Lite, licenca livre)
  let horseMixer = null;
  const horseActions = {};
  let horseCurrent = null;
  let horsePrevX = 10, horsePrevZ = 1.15, horseMoving = false, horseLastAnim = 0, horseLastGait = 0;
  new GLTFLoader().load(new URL('../../assets/cavalo.glb?v=20261222z77', import.meta.url).href, (gltf) => { window.dispatchEvent(new Event('modelo-carregado'));
    for (const child of [...horseGroup.children]) child.visible = false;
    const model = gltf.scene;
    model.rotation.y = Math.PI / 2; // modelo olha +Z, grupo anda +X
    model.scale.setScalar(0.98); // cavalo selado do kit: ~1,93 m, sela a ~1,56 m
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    horseGroup.add(model);
    horseMixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) horseActions[clip.name] = horseMixer.clipAction(clip);
    if (horseActions.Idle) { horseActions.Idle.play(); horseCurrent = 'Idle'; }
  }, undefined, (e) => console.error('Falha ao carregar cavalo:', e));

  function playHorse(name) {
    if (!horseMixer || !horseActions[name]) return;
    if (horseCurrent === name) {
      const atual = horseActions[name];
      atual.enabled = true;
      if (atual.getEffectiveWeight() < 1) {
        atual.stopFading(); atual.setEffectiveWeight(1);
      }
      if (!atual.isRunning() && !atual.paused) {
        atual.reset().setEffectiveWeight(1).play();
      }
      return;
    }
    horseActions[name].reset().setEffectiveWeight(1).play();
    if (horseCurrent && horseActions[horseCurrent]) horseActions[horseCurrent].fadeOut(0.25);
    horseCurrent = name;
  }

  const state = {
    mounted: false,
    caido: false, // cavalo derrubado na cena dos muros: nao monta mais
    facingX: 1,
    facingZ: 0,
    alvoX: 1, // direcao pedida; cavalo e samurai giram juntos ate ela
    alvoZ: 0,
    gaitPhase: 0,
    idlePhase: 0
  };

  function setHorseFacing(vx, vz) {
    const len = Math.hypot(vx, vz);
    if (len < 0.05) return;
    state.facingX = vx / len;
    state.facingZ = vz / len;
    state.alvoX = state.facingX;
    state.alvoZ = state.facingZ;
    horseGroup.rotation.y = Math.atan2(-state.facingZ, state.facingX);
  }

  function canMount(playerMesh) {
    if (state.caido) return false;
    if (state.mounted) return true;
    return Math.hypot(playerMesh.position.x - horseGroup.position.x, playerMesh.position.z - horseGroup.position.z) <= 2.6;
  }

  function toggleMount(playerMesh, playerState) {
    if (!state.mounted) {
      if (!canMount(playerMesh)) return 'too_far';
      state.mounted = true;
      setHorseFacing(playerState.facingX, playerState.facingZ);
      playerMesh.position.set(horseGroup.position.x, 1.86, horseGroup.position.z);
      playerState.vy = 0;
      playerState.grounded = true;
      return 'mounted';
    }

    state.mounted = false;
    const dismountZ = THREE.MathUtils.clamp(horseGroup.position.z + 1.15, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
    playerMesh.position.set(horseGroup.position.x, 0.9, dismountZ);
    playerState.vy = 0;
    playerState.grounded = true;
    return 'dismounted';
  }

  function animateLivingMotion(isMoving) {
    if (isMoving) {
      state.gaitPhase += 0.28;
    } else {
      state.gaitPhase += 0.04;
      state.idlePhase += 0.035;
    }

    const stride = Math.sin(state.gaitPhase) * (isMoving ? 0.38 : 0.025);
    const frontLift = Math.max(0, Math.cos(state.gaitPhase)) * (isMoving ? 0.14 : 0.008);
    const backLift = Math.max(0, -Math.cos(state.gaitPhase)) * (isMoving ? 0.12 : 0.008);

    legFL.rotation.z = stride;
    legFL.position.y = 1.08 + frontLift;

    legBR.rotation.z = stride;
    legBR.position.y = 1.08 + backLift;

    legFR.rotation.z = -stride;
    legFR.position.y = 1.08 + backLift;

    legBL.rotation.z = -stride;
    legBL.position.y = 1.08 + frontLift;

    const bob = Math.abs(Math.sin(state.gaitPhase)) * (isMoving ? 0.065 : 0.01);

    const moveNeckBob = isMoving ? Math.sin(state.gaitPhase * 2) * 0.05 : 0;
    const idleBreath = !isMoving ? Math.sin(state.idlePhase) * 0.035 : 0;
    const idleLookY = !isMoving ? Math.sin(state.idlePhase * 0.65) * 0.12 : Math.sin(state.gaitPhase) * 0.03;

    neckGroup.rotation.z = -0.58 - moveNeckBob - idleBreath;
    neckGroup.rotation.y = idleLookY;

    headPivot.rotation.z = 0.88 + moveNeckBob * 0.7 + idleBreath * 0.5;
    headPivot.rotation.y = idleLookY * 0.5;

    const earTwitch = Math.sin(state.idlePhase * 2.1 + state.gaitPhase) * 0.08;
    earL.rotation.x = earTwitch;
    earR.rotation.x = -earTwitch;

    const tailSwingZ = isMoving ? Math.cos(state.gaitPhase) * 0.2 : Math.sin(state.idlePhase * 1.4) * 0.07;
    const tailSwingY = isMoving ? Math.sin(state.gaitPhase * 0.5) * 0.15 : Math.cos(state.idlePhase) * 0.06;
    tailPivot.rotation.z = tailSwingZ;
    tailPivot.rotation.y = tailSwingY;

    return bob;
  }

  function syncHorseTransform(playerMesh, playerState, manterDirecao = false, galoparNoLugar = false) {
    if (state.caido) return; // tombado na cena: fica caido, sem idle
    const moveDist = Math.hypot(
      playerMesh.position.x - horseGroup.position.x,
      playerMesh.position.z - horseGroup.position.z
    );
    const isMoving = moveDist > 0.002;

const nowMs = performance.now();
    const animFrame = nowMs - horseLastAnim > 5; // sync e chamado 2x/frame
    const animDt = Math.min(0.05, (nowMs - horseLastAnim) / 1000);
    if (animFrame) horseLastAnim = nowMs;
    if (horseMixer && animFrame) horseMixer.update(animDt);
    if (!state.mounted) {
      horseMoving = false;
      horsePrevX = playerMesh.position.x; horsePrevZ = playerMesh.position.z;
      horseLastGait = nowMs;
      playHorse('Idle');
      animateLivingMotion(false);
      return;
    }
if (animFrame) {
      if (galoparNoLugar) {
        // Arrozais: corpo parado na posicao, patas galopando no
        // lugar durante os cortes. O clipe Run do kit nao tem
        // deslocamento de raiz, entao nada desliza.
        horseMoving = true;
        horsePrevX = playerMesh.position.x; horsePrevZ = playerMesh.position.z;
        horseLastGait = nowMs;
      } else if (nowMs - horseLastGait >= 40) {
        // O sync e chamado varias vezes no mesmo quadro; medir
        // a velocidade numa janela de tempo (e nao a cada
        // chamada) evita ler velocidade zero entre duas chamadas
        // e trocar o galope por Idle no meio do ataque, com as
        // pernas travadas enquanto o cavalo se desloca.
        const horseSpeed = Math.hypot(playerMesh.position.x - horsePrevX, playerMesh.position.z - horsePrevZ)
          / ((nowMs - horseLastGait) / 1000);
        horsePrevX = playerMesh.position.x; horsePrevZ = playerMesh.position.z;
        horseLastGait = nowMs;
        if (horseSpeed > 0.8) horseMoving = true;
        else if (horseSpeed < 0.25) horseMoving = false;
      }
      playHorse(horseMoving ? 'Run' : 'Idle'); // galope do kit = Run
    }
    if (horseActions.Run) horseActions.Run.timeScale = 1.25; // casa com a velocidade montado

    const moveLen = Math.hypot(playerState.facingX, playerState.facingZ);
    // manterDirecao: a cena comanda a direcao do cavalo (nos
    // arrozais ele vira galopando no lugar para os ninjas de cada
    // lado, com o tronco do samurai sempre para frente), entao o
    // sync nao gira o cavalo por conta propria.
    // No jogo, atacar correndo continua valendo e a virada
    // durante o golpe montado acompanha o comando no mesmo
    // quadro: antes a direcao do cavalo travava no inicio do
    // golpe, mas o deslocamento seguia a direcao nova, e ele
    // deslizava de lado com o corpo virado para outro rumo.
    if (moveLen > 0.05 && !manterDirecao) {
      const len = moveLen;
      state.alvoX = playerState.facingX / len;
      state.alvoZ = playerState.facingZ / len;
    }
    if (!manterDirecao) {
      // Sem delay e sem suavizacao separada: uma unica direcao,
      // a do comando neste quadro, aplicada ao cavalo e ao
      // samurai ao mesmo tempo. Antes o cavalo girava com teto
      // de velocidade e acompanhava o samurai com atraso.
      horseGroup.rotation.y = Math.atan2(-state.alvoZ, state.alvoX);
    }
    // Samurai e cavalo com exatamente a mesma direcao a cada
    // quadro: a rotacao do samurai e derivada da do cavalo
    // neste mesmo quadro, sem suavizacao propria.
    state.facingX = Math.cos(horseGroup.rotation.y);
    state.facingZ = -Math.sin(horseGroup.rotation.y);
    playerMesh.rotation.y = Math.atan2(state.facingX, state.facingZ);

    const bob = horseMixer ? 0 : animateLivingMotion(isMoving || galoparNoLugar); // sem tremer: galope ja tem balanco
    // Samurai sentado mais para tras e para baixo, na sela
    horseGroup.position.set(
      playerMesh.position.x + state.facingX * 0.12, bob,
      playerMesh.position.z + state.facingZ * 0.12
    );
    playerMesh.position.y = 1.86 + bob; // quadril sentado sobre a sela do kit
  }

  function resetMount(playerMesh, playerState) {
    state.mounted = false;
    state.caido = false; // restart: cavalo de volta em pe na vila
    horseGroup.rotation.order = 'XYZ';
    state.facingX = 1;
    state.facingZ = 0;
    state.gaitPhase = 0;
    state.idlePhase = 0;
    horseGroup.position.set(-2, 0, -38); // cavalo so na Fase 2 // cavalo no meio do mapa
    horseGroup.rotation.set(0, 0, 0);
    legFL.rotation.set(0, 0, 0);
    legFR.rotation.set(0, 0, 0);
    legBL.rotation.set(0, 0, 0);
    legBR.rotation.set(0, 0, 0);
    legFL.position.y = 1.08;
    legFR.position.y = 1.08;
    legBL.position.y = 1.08;
    legBR.position.y = 1.08;
    neckGroup.rotation.set(0, 0, -0.58);
    headPivot.rotation.set(0, 0, 0.88);
    tailPivot.rotation.set(0, 0, 0);
    // Nao mexe na posicao do jogador: quem define o ponto inicial
    // e player.reset() (ponto da luta da cena, perto dos corpos).
    playerState.vy = 0;
    playerState.grounded = true;
  }

  return {
    mesh: horseGroup,
    state,
    canMount,
    toggleMount,
    syncHorseTransform,
    resetMount
  };
}
