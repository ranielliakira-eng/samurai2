import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';

export const WORLD_BOUNDS = {
  minX: -46,
  maxX: 46,
  minZ: -2.8,
  maxZ: 2.8
};

export const ALLEY_SPAWNS = [
  { x: -24, z: -2.5 },
  { x: -6, z: -2.5 },
  { x: 14, z: -2.5 },
  { x: 32, z: -2.5 }
];

export const ROOF_SPAWNS = [
  { x: -16, z: -1.4, y: 5.2 },
  { x: 6, z: -1.2, y: 5.2 },
  { x: 24, z: -1.5, y: 5.2 }
];

function createTorii(xPosition) {
  const torii = new THREE.Group();
  const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });

  const pillarGeo = new THREE.CylinderGeometry(0.24, 0.28, 5.4, 12);
  const leftPillar = new THREE.Mesh(pillarGeo, vermilionMat);
  leftPillar.position.set(0, 2.7, -4.2);

  const rightPillar = new THREE.Mesh(pillarGeo, vermilionMat);
  rightPillar.position.set(0, 2.7, 4.2);

  const baseGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.5, 12);
  const leftBase = new THREE.Mesh(baseGeo, darkWoodMat);
  leftBase.position.set(0, 0.25, -4.2);
  const rightBase = new THREE.Mesh(baseGeo, darkWoodMat);
  rightBase.position.set(0, 0.25, 4.2);

  const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 9.6), vermilionMat);
  lowerBeam.position.set(0, 4.1, 0);

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 10.8), vermilionMat);
  topBeam.position.set(0, 5.25, 0);

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 11.2), darkWoodMat);
  roofCap.position.set(0, 5.52, 0);

  torii.add(leftPillar, rightPillar, leftBase, rightBase, lowerBeam, topBeam, roofCap);
  torii.position.x = xPosition;
  return torii;
}

function createJapaneseHouse(xPosition, zPosition, width = 7.2, hasAlleyGap = false) {
  const house = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.85 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 });

  // Corpo principal da casa (fora da pista jogável Z <= -3.7)
  const wallHeight = 3.4;
  const wallDepth = 4.6;
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, wallHeight, wallDepth), wallMat);
  body.position.set(0, wallHeight / 2, 0);

  // Vigas horizontais e verticais em madeira escura
  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.18, 0.14), timberMat);
  trimFront.position.set(0, 1.3, wallDepth / 2 + 0.04);

  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.2, 0.14), timberMat);
  trimTop.position.set(0, wallHeight - 0.1, wallDepth / 2 + 0.04);

  // Telhado inclinado estilizado (prisma triangular alongado em X)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-wallDepth / 2 - 0.55, 0);
  roofShape.lineTo(wallDepth / 2 + 0.55, 0);
  roofShape.lineTo(0, 1.65);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: width + 0.7,
    bevelEnabled: false
  });
  // Extrude cria ao longo de +Z; rotaciona para alinhar com +X
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-(width + 0.7) / 2, wallHeight, 0);

  const roof = new THREE.Mesh(roofGeo, roofMat);

  house.add(body, trimFront, trimTop, roof);

  // Marcador visual de viela estreita na lateral quando solicitado
  if (hasAlleyGap) {
    const alleyPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, wallHeight + 0.6, 0.4), timberMat);
    alleyPost.position.set(width / 2 + 0.9, (wallHeight + 0.6) / 2, wallDepth / 2 - 0.2);
    house.add(alleyPost);
  }

  house.position.set(xPosition, 0, zPosition);
  return house;
}

function createStoneLantern(xPosition, zPosition) {
  const lantern = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x71717a, roughness: 0.9 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4
  });

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.3, 0.32), stoneMat);
  post.position.y = 0.65;

  const lightBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), glowMat);
  lightBox.position.y = 1.5;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.38, 4), stoneMat);
  roof.position.y = 1.88;
  roof.rotation.y = Math.PI / 4;

  lantern.add(post, lightBox, roof);
  lantern.position.set(xPosition, 0, zPosition);
  return lantern;
}

export function buildJapaneseWorld(scene) {
  const skyColor = new THREE.Color(0x2a1829);
  scene.background = skyColor;
  scene.fog = new THREE.Fog(0x2a1829, 24, 68);

  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(8, 32),
    new THREE.MeshBasicMaterial({ color: 0xf97316, fog: false })
  );
  sun.position.set(10, 9.5, -30);
  scene.add(sun);

  scene.add(new THREE.AmbientLight(0xffedd5, 0.72));
  const sunLight = new THREE.DirectionalLight(0xfdba74, 1.15);
  sunLight.position.set(8, 14, 9);
  scene.add(sunLight);

  const spanX = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + 6;
  const centerX = (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) / 2;

  // Chão principal ampliado
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(spanX, 1, 7.6),
    new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.92 })
  );
  ground.position.set(centerX, -0.5, 0);
  scene.add(ground);

  // Meio-fios da pista
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.85 });
  const backCurb = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.35, 0.6), curbMat);
  backCurb.position.set(centerX, 0.15, -3.55);
  const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.25, 0.6), curbMat);
  frontCurb.position.set(centerX, 0.1, 3.55);
  scene.add(backCurb, frontCurb);

  // Muros laterais nas pontas esquerda e direita
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 });
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 8.2), wallMat);
  leftWall.position.set(WORLD_BOUNDS.minX - 1.5, 1.3, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 8.2), wallMat);
  rightWall.position.set(WORLD_BOUNDS.maxX + 1.5, 1.3, 0);
  scene.add(leftWall, rightWall);

  // Casas japonesas ao longo da vila (deixando espaços de vielas entre elas)
  const houseConfigs = [
    { x: -34, z: -6.2, w: 8.0, alley: true },
    { x: -16, z: -6.2, w: 7.4, alley: true },
    { x: 6, z: -6.2, w: 8.2, alley: true },
    { x: 24, z: -6.2, w: 7.6, alley: true },
    { x: 40, z: -6.2, w: 7.2, alley: false }
  ];
  for (const cfg of houseConfigs) {
    scene.add(createJapaneseHouse(cfg.x, cfg.z, cfg.w, cfg.alley));
  }

  // Portões Torii ao longo da estrada ampliada
  [-36, -18, 0, 18, 36].forEach((x) => {
    scene.add(createTorii(x));
  });

  // Lanternas de pedra
  for (let x = -40; x <= 40; x += 10) {
    scene.add(createStoneLantern(x, -3.65));
  }

  // Montanhas distantes
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 1 });
  [-38, -16, 6, 28, 46].forEach((x, idx) => {
    const height = 9.5 + (idx % 2) * 3.5;
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(12, height, 4), mountainMat);
    mountain.position.set(x, height / 2 - 1, -22);
    mountain.rotation.y = Math.PI / 4;
    scene.add(mountain);
  });

  return { sun };
}
