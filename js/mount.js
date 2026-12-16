import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

const MOUNT_START = { x: -4.5, z: 0.2 };
const MOUNT_INTERACT_RADIUS = 2.4;

export function createHorseMount(scene) {
  const horseGroup = new THREE.Group();

  const coatMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  const maneMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.8 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xd6b89c, roughness: 0.7 });

  // Corpo (eixo principal ao longo de X para bater com o +X de frente do jogo)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 0.72), coatMat);
  torso.position.set(0, 1.15, 0);

  // Pescoço e cabeça apontando para +X
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.82, 0.44), coatMat);
  neck.position.set(0.88, 1.55, 0);
  neck.rotation.z = -0.45;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 0.42), coatMat);
  head.position.set(1.32, 1.82, 0);
  head.rotation.z = -0.25;

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.36), snoutMat);
  muzzle.position.set(1.66, 1.72, 0);
  muzzle.rotation.z = -0.25;

  // Crina e rabo
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.14), maneMat);
  mane.position.set(0.82, 1.66, 0);
  mane.rotation.z = -0.45;

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.22), maneMat);
  tail.position.set(-1.05, 1.05, 0);
  tail.rotation.z = 0.35;

  // 4 pernas + cascos
  const legGeo = new THREE.BoxGeometry(0.24, 0.85, 0.24);
  const hoofGeo = new THREE.BoxGeometry(0.26, 0.16, 0.26);
  const legCoords = [
    [0.68, -0.24],
    [0.68, 0.24],
    [-0.68, -0.24],
    [-0.68, 0.24]
  ];

  for (const [lx, lz] of legCoords) {
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(lx, 0.45, lz);
    const hoof = new THREE.Mesh(hoofGeo, hoofMat);
    hoof.position.set(lx, 0.08, lz);
    horseGroup.add(leg, hoof);
  }

  horseGroup.add(torso, neck, head, muzzle, mane, tail);

  const state = {
    mounted: false,
    x: MOUNT_START.x,
    z: MOUNT_START.z,
    yaw: 0
  };

  function syncHorseTransform(playerMesh, playerState) {
    if (state.mounted) {
      state.x = playerMesh.position.x;
      state.z = playerMesh.position.z;
      state.yaw = Math.atan2(-playerState.facingZ, playerState.facingX);
      // Acompanha eventual pulo do cavalo
      const jumpOffset = Math.max(0, playerMesh.position.y - 2.15);
      horseGroup.position.set(state.x, jumpOffset, state.z);
      horseGroup.rotation.set(0, state.yaw, 0);
    } else {
      horseGroup.position.set(state.x, 0, state.z);
      horseGroup.rotation.set(0, state.yaw, 0);
    }
  }

  function canMount(playerMesh) {
    if (state.mounted) return false;
    const dist = Math.hypot(playerMesh.position.x - state.x, playerMesh.position.z - state.z);
    return dist <= MOUNT_INTERACT_RADIUS;
  }

  function toggleMount(playerMesh, playerState) {
    if (state.mounted) {
      // Desmontar ao lado/atrás um pouco para não prender em nada
      state.mounted = false;
      const dismountZ = THREE.MathUtils.clamp(state.z + 0.85, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
      playerMesh.position.set(state.x, 0.9, dismountZ);
      playerState.vy = 0;
      playerState.grounded = true;
      syncHorseTransform(playerMesh, playerState);
      return 'dismounted';
    }

    if (!canMount(playerMesh)) {
      return 'too_far';
    }

    state.mounted = true;
    playerMesh.position.set(state.x, 2.15, state.z);
    playerState.vy = 0;
    playerState.grounded = true;
    syncHorseTransform(playerMesh, playerState);
    return 'mounted';
  }

  function resetMount(playerMesh, playerState) {
    state.mounted = false;
    state.x = THREE.MathUtils.clamp(MOUNT_START.x, WORLD_BOUNDS.minX + 1, WORLD_BOUNDS.maxX - 1);
    state.z = THREE.MathUtils.clamp(MOUNT_START.z, WORLD_BOUNDS.minZ + 0.3, WORLD_BOUNDS.maxZ - 0.3);
    state.yaw = 0;
    syncHorseTransform(playerMesh, playerState);
  }

  scene.add(horseGroup);

  return {
    mesh: horseGroup,
    state,
    canMount,
    toggleMount,
    resetMount,
    syncHorseTransform
  };
}
