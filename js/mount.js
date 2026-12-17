import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

export function createHorseMount(scene) {
  const horseBodyMat = new THREE.MeshStandardMaterial({ color: 0x7c4a27, roughness: 0.78 });
  const horseManeMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
  const horseHoofMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.7 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55 });
  const saddleGoldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.65 });

  const horseGroup = new THREE.Group();

  // Corpo mais encorpado e proporcional ao samurai
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.15, 8, 12), horseBodyMat);
  torso.rotation.z = Math.PI / 2;
  torso.position.set(0, 1.38, 0);

  // Peito e garupa suavizados
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), horseBodyMat);
  chest.position.set(0.62, 1.42, 0);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.43, 12, 10), horseBodyMat);
  rump.position.set(-0.62, 1.4, 0);

  // Pescoço e cabeça mais orgânicos
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0.75, 1.56, 0);
  neckGroup.rotation.z = 0.58;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.72, 12), horseBodyMat);
  neck.position.set(0, 0.32, 0);

  const mane = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.68, 10), horseManeMat);
  mane.position.set(-0.14, 0.32, 0);

  const headPivot = new THREE.Group();
  headPivot.position.set(0.05, 0.66, 0);
  headPivot.rotation.z = -0.82;

  const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 6, 10), horseBodyMat);
  skull.rotation.z = Math.PI / 2;
  skull.position.set(0.2, -0.04, 0);

  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), horseBodyMat);
  earL.position.set(0.04, 0.18, -0.1);
  const earR = earL.clone();
  earR.position.z = 0.1;

  headPivot.add(skull, earL, earR);
  neckGroup.add(neck, mane, headPivot);

  // Sela e manta decorativa
  const saddleCloth = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.58, 14), saddleMat);
  saddleCloth.scale.set(1.15, 0.35, 1.02);
  saddleCloth.position.set(0, 1.72, 0);

  const saddleSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 12), saddleGoldMat);
  saddleSeat.position.set(0, 1.84, 0);

  // Cauda mais fluida
  const tailPivot = new THREE.Group();
  tailPivot.position.set(-0.95, 1.48, 0);
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.62, 6, 8), horseManeMat);
  tail.rotation.z = 0.48;
  tail.position.set(-0.22, -0.22, 0);
  tailPivot.add(tail);

  // 4 pernas articuladas com cascos
  function createHorseLeg(xPos, zPos) {
    const hip = new THREE.Group();
    hip.position.set(xPos, 1.12, zPos);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.52, 10), horseBodyMat);
    upper.position.set(0, -0.25, 0);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.48, 10), horseBodyMat);
    lower.position.set(0, -0.72, 0);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.14, 10), horseHoofMat);
    hoof.position.set(0, -1.0, 0);

    hip.add(upper, lower, hoof);
    return hip;
  }

  const legFL = createHorseLeg(0.56, -0.25);
  const legFR = createHorseLeg(0.56, 0.25);
  const legBL = createHorseLeg(-0.56, -0.25);
  const legBR = createHorseLeg(-0.56, 0.25);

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
  horseGroup.position.set(4.2, 0, 1.15);
  scene.add(horseGroup);

  const state = {
    mounted: false,
    facingX: 1,
    facingZ: 0,
    gaitPhase: 0,
    idlePhase: 0
  };

  function setHorseFacing(vx, vz) {
    const len = Math.hypot(vx, vz);
    if (len < 0.05) return;
    state.facingX = vx / len;
    state.facingZ = vz / len;
    horseGroup.rotation.y = Math.atan2(-state.facingZ, state.facingX);
  }

  function canMount(playerMesh) {
    if (state.mounted) return true;
    return Math.hypot(playerMesh.position.x - horseGroup.position.x, playerMesh.position.z - horseGroup.position.z) <= 2.6;
  }

  function toggleMount(playerMesh, playerState) {
    if (!state.mounted) {
      if (!canMount(playerMesh)) return 'too_far';
      state.mounted = true;
      setHorseFacing(playerState.facingX, playerState.facingZ);
      playerMesh.position.set(horseGroup.position.x, 2.22, horseGroup.position.z);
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

    const stride = Math.sin(state.gaitPhase) * (isMoving ? 0.42 : 0.03);
    const frontLift = Math.max(0, Math.cos(state.gaitPhase)) * (isMoving ? 0.16 : 0.01);
    const backLift = Math.max(0, -Math.cos(state.gaitPhase)) * (isMoving ? 0.14 : 0.01);

    // Diagonais alternadas com leve elevação no passo
    legFL.rotation.z = stride;
    legFL.position.y = 1.12 + frontLift;

    legBR.rotation.z = stride;
    legBR.position.y = 1.12 + backLift;

    legFR.rotation.z = -stride;
    legFR.position.y = 1.12 + backLift;

    legBL.rotation.z = -stride;
    legBL.position.y = 1.12 + frontLift;

    const bob = Math.abs(Math.sin(state.gaitPhase)) * (isMoving ? 0.075 : 0.012);

    // Pescoço e cabeça: balanço no trote/passo + respiração e olhar vivo quando parado
    const moveNeckBob = isMoving ? Math.sin(state.gaitPhase * 2) * 0.06 : 0;
    const idleBreath = !isMoving ? Math.sin(state.idlePhase) * 0.045 : 0;
    const idleLookY = !isMoving ? Math.sin(state.idlePhase * 0.65) * 0.14 : Math.sin(state.gaitPhase) * 0.04;

    neckGroup.rotation.z = 0.58 + moveNeckBob + idleBreath;
    neckGroup.rotation.y = idleLookY;

    headPivot.rotation.z = -0.82 - moveNeckBob * 0.8 - idleBreath * 0.6;
    headPivot.rotation.y = idleLookY * 0.6;

    // Orelhas reagem com pequena alternância
    const earTwitch = Math.sin(state.idlePhase * 2.1 + state.gaitPhase) * 0.09;
    earL.rotation.x = earTwitch;
    earR.rotation.x = -earTwitch;

    // Cauda balança com mais amplitude em movimento e de leve quando parado
    const tailSwingZ = isMoving ? Math.cos(state.gaitPhase) * 0.24 : Math.sin(state.idlePhase * 1.4) * 0.09;
    const tailSwingY = isMoving ? Math.sin(state.gaitPhase * 0.5) * 0.18 : Math.cos(state.idlePhase) * 0.08;
    tailPivot.rotation.z = tailSwingZ;
    tailPivot.rotation.y = tailSwingY;

    return bob;
  }

  function syncHorseTransform(playerMesh, playerState) {
    const moveDist = Math.hypot(
      playerMesh.position.x - horseGroup.position.x,
      playerMesh.position.z - horseGroup.position.z
    );
    const isMoving = moveDist > 0.002;

    if (!state.mounted) {
      // Mesmo quando o jogador não está montado, o cavalo mantém vida sutil no local
      animateLivingMotion(false);
      return;
    }

    const moveLen = Math.hypot(playerState.facingX, playerState.facingZ);
    if (moveLen > 0.05) {
      setHorseFacing(playerState.facingX, playerState.facingZ);
    }

    const bob = animateLivingMotion(isMoving);
    horseGroup.position.set(playerMesh.position.x, bob, playerMesh.position.z);
    playerMesh.position.y = 2.22 + bob;
  }

  function resetMount(playerMesh, playerState) {
    state.mounted = false;
    state.facingX = 1;
    state.facingZ = 0;
    state.gaitPhase = 0;
    state.idlePhase = 0;
    horseGroup.position.set(4.2, 0, 1.15);
    horseGroup.rotation.set(0, 0, 0);
    legFL.rotation.set(0, 0, 0);
    legFR.rotation.set(0, 0, 0);
    legBL.rotation.set(0, 0, 0);
    legBR.rotation.set(0, 0, 0);
    legFL.position.y = 1.12;
    legFR.position.y = 1.12;
    legBL.position.y = 1.12;
    legBR.position.y = 1.12;
    neckGroup.rotation.set(0, 0, 0.58);
    headPivot.rotation.set(0, 0, -0.82);
    tailPivot.rotation.set(0, 0, 0);
    playerMesh.position.set(0, 0.9, 0);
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
