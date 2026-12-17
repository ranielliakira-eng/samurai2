import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';

export const WORLD_BOUNDS = {
  minX: -120,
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
  scene.fog = new THREE.FogExp2(0x9ec5e8, 0.016);

  const hemiLight = new THREE.HemisphereLight(0xeef6ff, 0x57534e, 0.92);
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);

  const sun = new THREE.DirectionalLight(0xfffbeb, 1.35);
  sun.position.set(8, 14, 9);
  scene.add(sun);

  // Materiais compartilhados para os chunks (zero criação repetida por frame)
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88 });
  const sideWalkMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85 });
  const curbStoneMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.75 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xede6d6, roughness: 0.82 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x272a34, roughness: 0.65, metalness: 0.2 });
  const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.55 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.92 });
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.95 });
  const toriiRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 });
  const lanternPaperMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.7
  });

  const roadGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.2, 8.6);
  const walkBackGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.28, 2.2);
  const walkFrontGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.28, 2.2);
  const curbGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.3, 0.22);
  const grassGeo = new THREE.BoxGeometry(CHUNK_WIDTH, 0.18, 26);
  const wallGeo = new THREE.BoxGeometry(10.5, 4.4, 2.4);
  const roofMainGeo = new THREE.ConeGeometry(7.6, 2.2, 4);
  const roofEaveGeo = new THREE.BoxGeometry(11.4, 0.18, 3.2);
  const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 4.4, 8);
  const hillGeo = new THREE.ConeGeometry(8.5, 6.5, 10);

  const chunks = new Map();
  let lastCenterChunk = null;

  function createChunk(chunkIndex) {
    const group = new THREE.Group();
    const centerX = chunkIndex * CHUNK_WIDTH;
    group.position.set(centerX, 0, 0);

    // Estrada principal + calçadas + guias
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
    grassBack.position.set(0, -0.22, -18.5);

    const grassFront = new THREE.Mesh(grassGeo, grassMat);
    grassFront.position.set(0, -0.22, 18.5);

    group.add(road, walkBack, walkFront, curbBack, curbFront, grassBack, grassFront);

    // Casas tradicionais com beiral e telhado em duas camadas ao fundo (Norte / -Z)
    for (let i = -1; i <= 1; i += 2) {
      const bx = i * 4.4;
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(bx, 2.1, -6.8);

      const eave = new THREE.Mesh(roofEaveGeo, roofTrimMat);
      eave.position.set(bx, 4.35, -6.8);

      const roof = new THREE.Mesh(roofMainGeo, roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.12, 1, 0.55);
      roof.position.set(bx, 5.45, -6.8);

      const postL = new THREE.Mesh(postGeo, darkWoodMat);
      postL.position.set(bx - 4.2, 2.1, -5.5);
      const postR = new THREE.Mesh(postGeo, darkWoodMat);
      postR.position.set(bx + 4.2, 2.1, -5.5);

      group.add(wall, eave, roof, postL, postR);
    }

    // Colinas ao fundo para profundidade rumo ao norte
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(0, 2.6, -24);
    group.add(hill);

    // Portão Torii e lanterna a cada 2 chunks
    if (Math.abs(chunkIndex) % 2 === 0) {
      const torii = new THREE.Group();
      torii.position.set(0, 0, -4.6);

      const pillarGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.2, 10);
      const pL = new THREE.Mesh(pillarGeo, toriiRedMat);
      pL.position.set(-1.9, 2.1, 0);
      const pR = new THREE.Mesh(pillarGeo, toriiRedMat);
      pR.position.set(1.9, 2.1, 0);

      const kasagi = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.28, 0.42), roofMat);
      kasagi.position.set(0, 4.25, 0);
      const nuki = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.2, 0.26), toriiRedMat);
      nuki.position.set(0, 3.55, 0);

      torii.add(pL, pR, kasagi, nuki);
      group.add(torii);
    }

    // Lanterna de pedra com luz quente suave
    const lantern = new THREE.Group();
    lantern.position.set(2.2, 0, -4.35);
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.25, 8), curbStoneMat);
    lBase.position.y = 0.125;
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.0, 8), curbStoneMat);
    lPost.position.y = 0.75;
    const lBox = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 6), lanternPaperMat);
    lBox.position.y = 1.45;
    const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.32, 6), roofMat);
    lCap.position.y = 1.82;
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

  // Inicializa os chunks ao redor do ponto inicial (x = 0)
  updateChunks(0);

  return {
    sun,
    updateChunks
  };
}
