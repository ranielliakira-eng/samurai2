import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';

export const WORLD_BOUNDS = {
  minX: -46,
  maxX: 46,
  minZ: -2.8,
  maxZ: 2.8
};

const HOUSE_CONFIGS = [
  { x: -38, z: -6.2, w: 8.6, alleyRight: true },
  { x: -26.8, z: -6.2, w: 8.4, alleyRight: true },
  { x: -15.6, z: -6.2, w: 8.4, alleyRight: false },
  { x: -3.5, z: -6.2, w: 8.6, alleyRight: true },
  { x: 7.8, z: -6.2, w: 8.4, alleyRight: true },
  { x: 19.0, z: -6.2, w: 8.4, alleyRight: true },
  { x: 30.2, z: -6.2, w: 8.4, alleyRight: false },
  { x: 41.2, z: -6.2, w: 8.0, alleyRight: false }
];

export const ALLEY_SPAWNS = [
  { x: -32.4, z: -2.65 },
  { x: -21.2, z: -2.65 },
  { x: 2.3, z: -2.65 },
  { x: 13.4, z: -2.65 },
  { x: 24.6, z: -2.65 }
];

export const ROOF_SPAWNS = [
  { x: -26.8, z: -4.1, y: 5.05, targetZ: -1.3 },
  { x: -3.5, z: -4.1, y: 5.05, targetZ: -1.1 },
  { x: 19.0, z: -4.1, y: 5.05, targetZ: -1.4 },
  { x: 30.2, z: -4.1, y: 5.05, targetZ: -1.0 }
];

function createTorii(xPosition) {
  const torii = new THREE.Group();
  const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });

  const pillarGeo = new THREE.CylinderGeometry(0.24, 0.28, 5.4, 12);
  const leftPillar = new THREE.Mesh(pillarGeo, vermilionMat);
  leftPillar.position.set(0, 2.7, -3.65);

  const rightPillar = new THREE.Mesh(pillarGeo, vermilionMat);
  rightPillar.position.set(0, 2.7, 3.65);

  const baseGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.5, 12);
  const leftBase = new THREE.Mesh(baseGeo, darkWoodMat);
  leftBase.position.set(0, 0.25, -3.65);
  const rightBase = new THREE.Mesh(baseGeo, darkWoodMat);
  rightBase.position.set(0, 0.25, 3.65);

  // Viga inferior (Nuki) e central shimaki
  const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 8.5), vermilionMat);
  lowerBeam.position.set(0, 4.1, 0);

  const centerBlock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.46), darkWoodMat);
  centerBlock.position.set(0, 4.68, 0);

  // Viga superior central + pontas levemente erguidas no estilo Torii
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 8.6), vermilionMat);
  topBeam.position.set(0, 5.25, 0);

  const tipGeo = new THREE.BoxGeometry(0.5, 0.36, 1.15);
  const backTip = new THREE.Mesh(tipGeo, vermilionMat);
  backTip.position.set(0, 5.36, -4.65);
  backTip.rotation.x = 0.22;

  const frontTip = new THREE.Mesh(tipGeo, vermilionMat);
  frontTip.position.set(0, 5.36, 4.65);
  frontTip.rotation.x = -0.22;

  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 9.2), darkWoodMat);
  roofCap.position.set(0, 5.52, 0);

  torii.add(
    leftPillar,
    rightPillar,
    leftBase,
    rightBase,
    lowerBeam,
    centerBlock,
    topBeam,
    backTip,
    frontTip,
    roofCap
  );
  torii.position.x = xPosition;
  return torii;
}

function createAlleyShadowPortal(xPosition, zPosition, gapWidth) {
  const portal = new THREE.Group();
  const darkVoidMat = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 1.0 });
  const shadowBeamMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });

  const darkBack = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(1.8, gapWidth + 0.6), 3.6, 2.4),
    darkVoidMat
  );
  darkBack.position.set(0, 1.8, -1.2);

  const overhang = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(2.0, gapWidth + 0.8), 0.35, 2.6),
    shadowBeamMat
  );
  overhang.position.set(0, 3.35, -0.8);

  portal.add(darkBack, overhang);
  portal.position.set(xPosition, 0, zPosition);
  return portal;
}

function createJapaneseHouse(cfg) {
  const house = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.85 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.7 });
  const shojiMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xd97706,
    emissiveIntensity: 0.18,
    roughness: 0.6
  });

  const width = cfg.w;
  const wallHeight = 3.4;
  const wallDepth = 4.4;
  const frontZ = wallDepth / 2;

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, wallHeight, wallDepth), wallMat);
  body.position.set(0, wallHeight / 2, 0);

  // Piso de varanda frontal em madeira escura
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.22, 0.75), timberMat);
  porchDeck.position.set(0, 0.11, frontZ + 0.35);

  // Portas deslizantes shoji na fachada frontal
  const doorWidth = Math.min(2.2, width * 0.28);
  const doorHeight = 2.05;
  for (const offsetX of [-doorWidth * 0.65, doorWidth * 0.65]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth * 0.9, doorHeight, 0.08), shojiMat);
    panel.position.set(offsetX, doorHeight / 2 + 0.15, frontZ + 0.04);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(doorWidth * 0.96, doorHeight + 0.08, 0.12), timberMat);
    frame.position.set(offsetX, doorHeight / 2 + 0.15, frontZ + 0.02);
    house.add(frame, panel);
  }

  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.18, 0.14), timberMat);
  trimFront.position.set(0, 2.35, frontZ + 0.06);

  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.2, 0.14), timberMat);
  trimTop.position.set(0, wallHeight - 0.1, frontZ + 0.06);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-wallDepth / 2 - 0.65, 0);
  roofShape.lineTo(wallDepth / 2 + 0.65, 0);
  roofShape.lineTo(0, 1.65);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: width + 0.5,
    bevelEnabled: false
  });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-(width + 0.5) / 2, wallHeight, 0);

  const roof = new THREE.Mesh(roofGeo, roofMat);

  house.add(body, porchDeck, trimFront, trimTop, roof);
  house.position.set(cfg.x, 0, cfg.z);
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

function isFreeFromHouses(xPos, halfSpan = 0.6) {
  for (const h of HOUSE_CONFIGS) {
    const houseHalfW = h.w / 2 + 0.35;
    if (Math.abs(xPos - h.x) < houseHalfW + halfSpan) {
      return false;
    }
  }
  return true;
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

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(spanX, 1, 7.6),
    new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.92 })
  );
  ground.position.set(centerX, -0.5, 0);
  scene.add(ground);

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.85 });
  const backCurb = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.35, 0.6), curbMat);
  backCurb.position.set(centerX, 0.15, -3.55);
  const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.25, 0.6), curbMat);
  frontCurb.position.set(centerX, 0.1, 3.55);
  scene.add(backCurb, frontCurb);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 });
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 8.2), wallMat);
  leftWall.position.set(WORLD_BOUNDS.minX - 1.5, 1.3, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 8.2), wallMat);
  rightWall.position.set(WORLD_BOUNDS.maxX + 1.5, 1.3, 0);
  scene.add(leftWall, rightWall);

  for (const cfg of HOUSE_CONFIGS) {
    scene.add(createJapaneseHouse(cfg));
  }

  for (let i = 0; i < HOUSE_CONFIGS.length - 1; i++) {
    const a = HOUSE_CONFIGS[i];
    const b = HOUSE_CONFIGS[i + 1];
    const gapWidth = (b.x - b.w / 2) - (a.x + a.w / 2);
    if (gapWidth > 0.8 && gapWidth < 4.0) {
      const midX = (a.x + a.w / 2 + (b.x - b.w / 2)) / 2;
      scene.add(createAlleyShadowPortal(midX, -5.6, gapWidth));
    }
  }

  const candidateToriiX = [-44, -9.5, 13.5, 45.5];
  for (const x of candidateToriiX) {
    if (isFreeFromHouses(x, 0.5)) {
      scene.add(createTorii(x));
    }
  }

  for (let x = -40; x <= 40; x += 10) {
    scene.add(createStoneLantern(x, -3.65));
  }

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
