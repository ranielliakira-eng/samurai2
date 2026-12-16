import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';

export const WORLD_BOUNDS = {
  minX: -28,
  maxX: 28,
  minZ: -2.3,
  maxZ: 2.3
};

function createTorii(xPosition) {
  const torii = new THREE.Group();
  const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });

  // Pilares ficam fora da área jogável (Z = -3.6 e +3.6) para nunca travar personagens
  const pillarGeo = new THREE.CylinderGeometry(0.24, 0.28, 5.4, 12);
  const leftPillar = new THREE.Mesh(pillarGeo, vermilionMat);
  leftPillar.position.set(0, 2.7, -3.6);

  const rightPillar = new THREE.Mesh(pillarGeo, vermilionMat);
  rightPillar.position.set(0, 2.7, 3.6);

  // Bases escuras dos pilares
  const baseGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.5, 12);
  const leftBase = new THREE.Mesh(baseGeo, darkWoodMat);
  leftBase.position.set(0, 0.25, -3.6);
  const rightBase = new THREE.Mesh(baseGeo, darkWoodMat);
  rightBase.position.set(0, 0.25, 3.6);

  // Viga inferior (Nuki)
  const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 8.4), vermilionMat);
  lowerBeam.position.set(0, 4.1, 0);

  // Viga superior vermelha (Kasagi)
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 9.6), vermilionMat);
  topBeam.position.set(0, 5.25, 0);

  // Topo escuro (Kuroki)
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 10.0), darkWoodMat);
  roofCap.position.set(0, 5.52, 0);

  torii.add(leftPillar, rightPillar, leftBase, rightBase, lowerBeam, topBeam, roofCap);
  torii.position.x = xPosition;
  return torii;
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
  // Céu pôr do sol e neblina suave
  const skyColor = new THREE.Color(0x2a1829);
  scene.background = skyColor;
  scene.fog = new THREE.Fog(0x2a1829, 18, 48);

  // Sol grande ao fundo
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(7, 32),
    new THREE.MeshBasicMaterial({ color: 0xf97316, fog: false })
  );
  sun.position.set(8, 8.5, -26);
  scene.add(sun);

  // Luzes quentes de entardecer
  scene.add(new THREE.AmbientLight(0xffedd5, 0.72));
  const sunLight = new THREE.DirectionalLight(0xfdba74, 1.15);
  sunLight.position.set(6, 12, 8);
  scene.add(sunLight);

  // Chão principal (pista jogável)
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(62, 1, 6.4),
    new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.92 })
  );
  ground.position.y = -0.5;
  scene.add(ground);

  // Meio-fio de pedra no fundo e na frente para delimitar a pista visualmente
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.85 });
  const backCurb = new THREE.Mesh(new THREE.BoxGeometry(62, 0.35, 0.6), curbMat);
  backCurb.position.set(0, 0.15, -3.1);
  const frontCurb = new THREE.Mesh(new THREE.BoxGeometry(62, 0.25, 0.6), curbMat);
  frontCurb.position.set(0, 0.1, 3.1);
  scene.add(backCurb, frontCurb);

  // Muros nas pontas esquerda e direita (fecham o limite X = -28 e +28)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.85 });
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 7.2), wallMat);
  leftWall.position.set(-29.5, 1.2, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 7.2), wallMat);
  rightWall.position.set(29.5, 1.2, 0);
  scene.add(leftWall, rightWall);

  // Portões Torii ao longo da estrada
  [-20, -6, 8, 22].forEach((x) => {
    scene.add(createTorii(x));
  });

  // Lanternas de pedra ao longo do fundo (Z = -3.15, fora da zona de combate)
  for (let x = -24; x <= 24; x += 8) {
    scene.add(createStoneLantern(x, -3.15));
  }

  // Montanhas distantes no fundo para dar profundidade
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 1 });
  [-22, -4, 14, 30].forEach((x, idx) => {
    const height = 9 + (idx % 2) * 3.5;
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(11, height, 4), mountainMat);
    mountain.position.set(x, height / 2 - 1, -18);
    mountain.rotation.y = Math.PI / 4;
    scene.add(mountain);
  });

  return { sun };
}
