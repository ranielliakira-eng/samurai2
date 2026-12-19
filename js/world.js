import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const WORLD_BOUNDS = {
  minX: -38,
  maxX: 120,
  minZ: -5.2,
  maxZ: 4.8
};

export const ALLEY_SPAWNS = [
  { x: -3.2, z: -2.65 },
  { x: 2.3, z: -2.65 },
  { x: 7.8, z: -2.65 },
  { x: 13.5, z: -2.65 },
  { x: 19.2, z: -2.65 }
];

export const ROOF_SPAWNS = [
  { x: -4.5, z: -4.2, y: 5.1, targetZ: -1.1 },
  { x: 3.5, z: -4.2, y: 5.1, targetZ: -1.1 },
  { x: 11.5, z: -4.2, y: 5.1, targetZ: -1.1 },
  { x: 20.0, z: -4.2, y: 5.1, targetZ: -1.1 }
];

const CHUNK_WIDTH = 18;
const VIEW_RADIUS_CHUNKS = 2;

export function buildJapaneseWorld(scene) {
  scene.background = new THREE.Color(0x9ec5e8);
  scene.fog = new THREE.FogExp2(0x9ec5e8, 0.014);

  const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x57534e, 0.98);
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);

  const sun = new THREE.DirectionalLight(0xfffbeb, 1.35);
  sun.position.set(8, 14, 9);
  scene.add(sun);

  // Materiais compartilhados e equilibrados
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
  const sideWalkMat = new THREE.MeshStandardMaterial({ color: 0xa1a1aa, roughness: 0.85 });
  const curbStoneMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.75 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf3ede0, roughness: 0.82 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x452c1e, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68, metalness: 0.15 });
  const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.58 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.92 });
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x567d24, roughness: 0.94 });
  const toriiRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
  const lanternPaperMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.7
  });

  const roadGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.2, 8.6);
  const walkBackGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.26, 2.2);
  const walkFrontGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.26, 2.2);
  const curbGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.28, 0.22);
  const grassGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.18, 28);

  // Casas baixas e recuadas para não invadir o topo da tela
  const wallGeo = new THREE.BoxGeometry(7.6, 2.7, 2.0);
  const roofEaveGeo = new THREE.BoxGeometry(8.4, 0.14, 2.6);
  const roofMainGeo = new THREE.ConeGeometry(5.6, 1.35, 4);
  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 2.7, 8);
  const hillGeo = new THREE.ConeGeometry(9.5, 5.2, 12);

  const chunks = new Map();
  let lastCenterChunk = null;

  function createChunk(chunkIndex) {
    const group = new THREE.Group();
    const centerX = chunkIndex * CHUNK_WIDTH;
    group.position.set(centerX, 0, 0);

    // Estrada + calçadas + guias + gramado
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.set(0, -0.1, 0);

    const walkBack = new THREE.Mesh(walkBackGeo, sideWalkMat);
    walkBack.position.set(0, -0.06, -5.2);

    const walkFront = new THREE.Mesh(walkFrontGeo, sideWalkMat);
    walkFront.position.set(0, -0.06, 5.2);

    const curbBack = new THREE.Mesh(curbGeo, curbStoneMat);
    curbBack.position.set(0, -0.04, -4.15);

    const curbFront = new THREE.Mesh(curbGeo, curbStoneMat);
    curbFront.position.set(0, -0.04, 4.15);

    const grassBack = new THREE.Mesh(grassGeo, grassMat);
    grassBack.position.set(0, -0.22, -20.5);

    const grassFront = new THREE.Mesh(grassGeo, grassMat);
    grassFront.position.set(0, -0.22, 18.5);

    group.add(road, walkBack, walkFront, curbBack, curbFront, grassBack, grassFront);

    // Casas tradicionais baixas e bem afastadas ao norte (-Z)
    for (let i = -1; i <= 1; i += 2) {
      const bx = i * 4.8;
      const bz = -9.2;

      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(bx, 1.3, bz);

      const eave = new THREE.Mesh(roofEaveGeo, roofTrimMat);
      eave.position.set(bx, 2.7, bz);

      const roof = new THREE.Mesh(roofMainGeo, roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.08, 1, 0.56);
      roof.position.set(bx, 3.42, bz);

      const postL = new THREE.Mesh(postGeo, darkWoodMat);
      postL.position.set(bx - 3.1, 1.3, bz + 0.95);
      const postR = new THREE.Mesh(postGeo, darkWoodMat);
      postR.position.set(bx + 3.1, 1.3, bz + 0.95);

      group.add(wall, eave, roof, postL, postR);
    }

    // Colinas suaves ao fundo
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(0, 2.0, -25);
    group.add(hill);

    // Portão Torii a cada 2 chunks
    if (Math.abs(chunkIndex) % 2 === 0) {
      const torii = new THREE.Group();
      torii.position.set(0, 0, -4.6);

      const pillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 3.8, 10);
      const pL = new THREE.Mesh(pillarGeo, toriiRedMat);
      pL.position.set(-1.8, 1.9, 0);
      const pR = new THREE.Mesh(pillarGeo, toriiRedMat);
      pR.position.set(1.8, 1.9, 0);

      const kasagi = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.24, 0.36), roofMat);
      kasagi.position.set(0, 3.85, 0);
      const nuki = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 0.24), toriiRedMat);
      nuki.position.set(0, 3.22, 0);

      torii.add(pL, pR, kasagi, nuki);
      group.add(torii);
    }

    // Lanterna de pedra
    const lantern = new THREE.Group();
    lantern.position.set(2.3, 0, -4.35);
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.24, 8), curbStoneMat);
    lBase.position.y = 0.12;
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.95, 8), curbStoneMat);
    lPost.position.y = 0.72;
    const lBox = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.38, 6), lanternPaperMat);
    lBox.position.y = 1.38;
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 6), roofMat);
    lCap.position.y = 1.7;
    lantern.add(lBase, lPost, lBox, lCap);
    group.add(lantern);

    scene.add(group);
    return group;
  }

  function updateChunks(playerX) {
    const centerChunk = Math.round(playerX / CHUNK_WIDTH);
    if (centerChunk === lastCenterChunk) return;
    lastCenterChunk = centerChunk;

    const minChunk = Math.max(
      Math.floor(WORLD_BOUNDS.minX / CHUNK_WIDTH),
      centerChunk - VIEW_RADIUS_CHUNKS
    );
    const maxChunk = Math.min(
      Math.ceil(WORLD_BOUNDS.maxX / CHUNK_WIDTH),
      centerChunk + VIEW_RADIUS_CHUNKS
    );

    const needed = new Set();
    for (let idx = minChunk; idx <= maxChunk; idx++) {
      needed.add(idx);
      if (!chunks.has(idx)) {
        chunks.set(idx, createChunk(idx));
      }
    }

    for (const [idx, group] of chunks.entries()) {
      if (!needed.has(idx)) {
        scene.remove(group);
        chunks.delete(idx);
      }
    }
  }

  // Vila feudal inteira como cenario de fundo
  new GLTFLoader().load(new URL('../assets/vila.glb?v=20261219f', import.meta.url).href, (gltf) => {
    for (let i = -3; i <= 3; i++) {
      const vila = gltf.scene.clone(true);
      vila.scale.setScalar(8);
      vila.position.set(i * 16, 4.1, -26);
      scene.add(vila);
    }
  });

  // Casas do kit + castelo no final do mapa a direita
  new GLTFLoader().load(new URL('../assets/castelo.glb?v=20261219f', import.meta.url).href, (gltf) => {
    const byName = {};
    gltf.scene.traverse((o) => { if (o.name) byName[o.name.replace(/^\d+-/, '')] = o; });
    const houseNames = ['merchant-house', 'townhouse-middle', 'tea-house'];
    for (let i = -4; i <= 6; i++) {
      const src = byName[houseNames[Math.abs(i) % 3]];
      if (!src) continue;
      const house = src.clone(true);
      house.position.set(i * 11, 0, -9.5);
      house.rotation.set(0, 0, 0);
      scene.add(house);
    }
    const castle = new THREE.Group();
    for (const name of ['keep-stone-base','keep-tier-1','keep-tier-2','keep-tier-3','keep-top-tier']) {
      const part = byName[name];
      if (part) castle.add(part.clone(true));
    }
    castle.position.set(58, 0, -15);
    castle.scale.setScalar(1.15);
    scene.add(castle);
  });

  // Praia a esquerda, atras do inicio
  const sand = new THREE.Mesh(new THREE.BoxGeometry(26, 0.18, 30), new THREE.MeshStandardMaterial({ color: 0xe7d8a8, roughness: 1 }));
  sand.position.set(-48, 0.02, 0); scene.add(sand);
  const sea = new THREE.Mesh(new THREE.BoxGeometry(60, 0.14, 60), new THREE.MeshStandardMaterial({ color: 0x2e7fb8, roughness: 0.35, metalness: 0.1 }));
  sea.position.set(-88, 0.0, 0); scene.add(sea);

  updateChunks(0);

  return {
    sun,
    updateChunks
  };
}
