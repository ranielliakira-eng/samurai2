import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS, ALLEY_SPAWNS, ROOF_SPAWNS } from './world.js';

const WAVES = [
  [
    { spawnType: 'alley', slot: 2, kind: 'ninja' },
    { spawnType: 'roof', slot: 1, kind: 'ninja' }
  ],
  [
    { spawnType: 'alley', slot: 1, kind: 'ninja' },
    { spawnType: 'roof', slot: 2, kind: 'ninja' },
    { spawnType: 'alley', slot: 3, kind: 'ninja' }
  ],
  [
    { spawnType: 'roof', slot: 1, kind: 'ninja' },
    { spawnType: 'alley', slot: 4, kind: 'ninja' },
    { x: 22, z: 0.0, spawnType: 'road', kind: 'ronin' }
  ]
];

const KIND_STATS = {
  ninja: {
    hp: 70,
    speedX: 2.85,
    speedZ: 2.25,
    color: 0x262129,
    markerColor: 0xef4444,
    trimColor: 0x4c1d95,
    damage: 18,
    cooldown: 0.72,
    windup: 0.56,
    invulnDuration: 0,
    vulnerableOnlyInCooldown: false,
    scale: 0.96,
    boxSize: [0.92, 1.75, 0.92],
    atkSize: [1.38, 1.25, 1.0]
  },
  ronin: {
    hp: 150,
    speedX: 2.45,
    speedZ: 1.95,
    color: 0x3f3f46,
    markerColor: 0xf97316,
    trimColor: 0xd97706,
    damage: 30,
    cooldown: 0.72,
    windup: 1.05,
    invulnDuration: 1.05,
    vulnerableOnlyInCooldown: true,
    scale: 1.22,
    boxSize: [1.14, 2.12, 1.14],
    atkSize: [1.65, 1.5, 1.2]
  }
};

const DEATH_ANIM_DURATION = 0.65;

function buildNinjaFigure(group, stats, mat) {
  const darkOutlineMat = new THREE.MeshStandardMaterial({ color: 0x110e16, roughness: 0.85 });
  const sashMat = new THREE.MeshStandardMaterial({ color: stats.trimColor, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb07d62, roughness: 0.75 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.75
  });

  const bodyRoot = new THREE.Group();

  // Tronco, proteção peitoral, faixa e adorno metálico
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.7, 0.66), mat);
  torso.position.set(0, 0.04, 0);

  const chestWrap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.68), darkOutlineMat);
  chestWrap.position.set(0, 0.22, 0);

  const crossStrap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.14), darkOutlineMat);
  crossStrap.position.set(0.02, 0.04, 0);
  crossStrap.rotation.z = -0.68;

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.72), sashMat);
  belt.position.set(0, -0.22, 0);

  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.18), darkOutlineMat);
  pouch.position.set(-0.24, -0.22, -0.24);

  const shurikenBadge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.16), steelMat);
  shurikenBadge.position.set(0.32, -0.22, 0);
  shurikenBadge.rotation.x = Math.PI / 4;

  // Cabeça encapuzada com máscara e olhos vermelhos
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 12), mat);
  head.position.set(0.03, 0.63, 0);

  const maskPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.3), darkOutlineMat);
  maskPlate.position.set(0.21, 0.56, 0);

  const eyeLeft = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.1), eyeMat);
  eyeLeft.position.set(0.27, 0.65, -0.09);
  eyeLeft.rotation.y = 0.25;

  const eyeRight = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.1), eyeMat);
  eyeRight.position.set(0.27, 0.65, 0.09);
  eyeRight.rotation.y = -0.25;

  // Duas fitas esvoaçantes atrás do capuz
  const ribbonTopPivot = new THREE.Group();
  ribbonTopPivot.position.set(-0.22, 0.72, -0.06);
  const ribbonTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.11), darkOutlineMat);
  ribbonTop.position.set(-0.24, 0, 0);
  ribbonTopPivot.add(ribbonTop);

  const ribbonBottomPivot = new THREE.Group();
  ribbonBottomPivot.position.set(-0.22, 0.65, 0.06);
  const ribbonBottom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.11), sashMat);
  ribbonBottom.position.set(-0.22, 0, 0);
  ribbonBottomPivot.add(ribbonBottom);

  // Pernas articuladas (calça larga + joelheira + caneleira/bota)
  const thighGeo = new THREE.BoxGeometry(0.28, 0.3, 0.28);
  const kneeGeo = new THREE.BoxGeometry(0.22, 0.1, 0.22);
  const shinGeo = new THREE.BoxGeometry(0.2, 0.28, 0.2);
  const bootGeo = new THREE.BoxGeometry(0.32, 0.12, 0.22);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(0, -0.3, -0.16);
  const leftThigh = new THREE.Mesh(thighGeo, mat);
  leftThigh.position.set(0, -0.13, 0);
  const leftKnee = new THREE.Mesh(kneeGeo, sashMat);
  leftKnee.position.set(0.06, -0.26, 0);
  const leftShin = new THREE.Mesh(shinGeo, darkOutlineMat);
  leftShin.position.set(0, -0.38, 0);
  const leftBoot = new THREE.Mesh(bootGeo, darkOutlineMat);
  leftBoot.position.set(0.05, -0.5, 0);
  leftLegPivot.add(leftThigh, leftKnee, leftShin, leftBoot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0, -0.3, 0.16);
  const rightThigh = new THREE.Mesh(thighGeo, mat);
  rightThigh.position.set(0, -0.13, 0);
  const rightKnee = new THREE.Mesh(kneeGeo, sashMat);
  rightKnee.position.set(0.06, -0.26, 0);
  const rightShin = new THREE.Mesh(shinGeo, darkOutlineMat);
  rightShin.position.set(0, -0.38, 0);
  const rightBoot = new THREE.Mesh(bootGeo, darkOutlineMat);
  rightBoot.position.set(0.05, -0.5, 0);
  rightLegPivot.add(rightThigh, rightKnee, rightShin, rightBoot);

  // Braços articulados + braceletes + espada ninja
  const armGeo = new THREE.BoxGeometry(0.2, 0.46, 0.2);
  const cuffGeo = new THREE.BoxGeometry(0.23, 0.12, 0.23);
  const handGeo = new THREE.BoxGeometry(0.18, 0.14, 0.18);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0, 0.26, -0.43);
  const leftArm = new THREE.Mesh(armGeo, mat);
  leftArm.position.set(0, -0.2, 0);
  const leftCuff = new THREE.Mesh(cuffGeo, darkOutlineMat);
  leftCuff.position.set(0, -0.33, 0);
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0, -0.43, 0);
  leftArmPivot.add(leftArm, leftCuff, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0, 0.26, 0.43);
  const rightArm = new THREE.Mesh(armGeo, mat);
  rightArm.position.set(0, -0.2, 0);
  const rightCuff = new THREE.Mesh(cuffGeo, darkOutlineMat);
  rightCuff.position.set(0, -0.33, 0);
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0, -0.43, 0);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.18), darkOutlineMat);
  guard.position.set(0.06, -0.43, 0);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 0.08), steelMat);
  blade.position.set(0.54, -0.43, 0);
  rightArmPivot.add(rightArm, rightCuff, rightHand, guard, blade);

  bodyRoot.add(
    torso,
    chestWrap,
    crossStrap,
    belt,
    pouch,
    shurikenBadge,
    head,
    maskPlate,
    eyeLeft,
    eyeRight,
    ribbonTopPivot,
    ribbonBottomPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot
  );
  group.add(bodyRoot);

  return {
    bodyRoot,
    ribbonTopPivot,
    ribbonBottomPivot,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot
  };
}

function buildRoninFigure(group, stats, mat) {
  const trimMat = new THREE.MeshStandardMaterial({ color: stats.trimColor, roughness: 0.4, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe5b887, roughness: 0.75 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.82, roughness: 0.22 });
  const kasaMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.82 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: stats.markerColor,
    emissive: stats.markerColor,
    emissiveIntensity: 0.6
  });

  const bodyRoot = new THREE.Group();

  // Tronco robusto com haori, placas e faixa dourada
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.74, 0.84), mat);
  torso.position.set(0, 0.02, 0);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.88), darkMat);
  chestPlate.position.set(0, 0.2, 0);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.18, 0.9), trimMat);
  sash.position.set(0, -0.22, 0);

  const frontSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.56), darkMat);
  frontSkirt.position.set(0.24, -0.38, 0);
  const backSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.56), darkMat);
  backSkirt.position.set(-0.24, -0.38, 0);

  // Cabeça com barba/faixa e olhos laranja
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skinMat);
  head.position.set(0, 0.62, 0);

  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.32), darkMat);
  beard.position.set(0.21, 0.49, 0);

  const eyeStrip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.34), eyeMat);
  eyeStrip.position.set(0.27, 0.65, 0);

  // Chapéu Kasa largo em duas camadas
  const kasaHat = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.42, 16), kasaMat);
  kasaHat.position.set(0, 0.98, 0);
  const kasaRim = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.08, 0.07, 16), darkMat);
  kasaRim.position.set(0, 0.79, 0);

  // Ombreiras reforçadas com friso dourado
  const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.38), darkMat);
  shoulderL.position.set(0, 0.34, -0.5);
  const shoulderLTrim = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.4), trimMat);
  shoulderLTrim.position.set(0, 0.22, -0.5);

  const shoulderR = shoulderL.clone();
  shoulderR.position.z = 0.5;
  const shoulderRTrim = shoulderLTrim.clone();
  shoulderRTrim.position.z = 0.5;

  // Pernas articuladas
  const legGeo = new THREE.BoxGeometry(0.26, 0.54, 0.26);
  const shinGuardGeo = new THREE.BoxGeometry(0.28, 0.26, 0.28);
  const footGeo = new THREE.BoxGeometry(0.36, 0.12, 0.26);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(0, -0.32, -0.19);
  const leftLeg = new THREE.Mesh(legGeo, darkMat);
  leftLeg.position.set(0, -0.27, 0);
  const leftShinGuard = new THREE.Mesh(shinGuardGeo, trimMat);
  leftShinGuard.position.set(0, -0.36, 0);
  const leftFoot = new THREE.Mesh(footGeo, darkMat);
  leftFoot.position.set(0.05, -0.52, 0);
  leftLegPivot.add(leftLeg, leftShinGuard, leftFoot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0, -0.32, 0.19);
  const rightLeg = new THREE.Mesh(legGeo, darkMat);
  rightLeg.position.set(0, -0.27, 0);
  const rightShinGuard = new THREE.Mesh(shinGuardGeo, trimMat);
  rightShinGuard.position.set(0, -0.36, 0);
  const rightFoot = new THREE.Mesh(footGeo, darkMat);
  rightFoot.position.set(0.05, -0.52, 0);
  rightLegPivot.add(rightLeg, rightShinGuard, rightFoot);

  // Braços articulados + Nodachi/Katana longa na mão direita
  const armGeo = new THREE.BoxGeometry(0.24, 0.5, 0.24);
  const handGeo = new THREE.BoxGeometry(0.21, 0.16, 0.21);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0, 0.26, -0.55);
  const leftArm = new THREE.Mesh(armGeo, mat);
  leftArm.position.set(0, -0.22, 0);
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0, -0.46, 0);
  leftArmPivot.add(leftArm, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0, 0.26, 0.55);
  const rightArm = new THREE.Mesh(armGeo, mat);
  rightArm.position.set(0, -0.22, 0);
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0, -0.46, 0);

  const tsuba = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.26), trimMat);
  tsuba.position.set(0.08, -0.46, 0);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.1), steelMat);
  blade.position.set(0.84, -0.46, 0);
  rightArmPivot.add(rightArm, rightHand, tsuba, blade);

  bodyRoot.add(
    torso,
    chestPlate,
    sash,
    frontSkirt,
    backSkirt,
    head,
    beard,
    eyeStrip,
    kasaHat,
    kasaRim,
    shoulderL,
    shoulderLTrim,
    shoulderR,
    shoulderRTrim,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot
  );
  group.add(bodyRoot);

  return {
    bodyRoot,
    ribbonTopPivot: null,
    ribbonBottomPivot: null,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot
  };
}

function buildEnemyFigure(group, stats, mat) {
  if (stats.vulnerableOnlyInCooldown) {
    return buildRoninFigure(group, stats, mat);
  }
  return buildNinjaFigure(group, stats, mat);
}

function resolveSpawnPosition(spawn) {
  if (spawn.spawnType === 'alley') {
    const spot = ALLEY_SPAWNS[spawn.slot % ALLEY_SPAWNS.length] || { x: 2.3, z: -2.65 };
    return {
      x: spot.x,
      z: spot.z,
      y: 0.9,
      vy: 0,
      vzStep: 3.4,
      droppingFromRoof: false,
      emergingFromAlley: true
    };
  }

  if (spawn.spawnType === 'roof') {
    const spot = ROOF_SPAWNS[spawn.slot % ROOF_SPAWNS.length] || { x: -3.5, z: -4.1, y: 5.05, targetZ: -1.1 };
    return {
      x: spot.x,
      z: spot.z,
      y: spot.y,
      targetZ: spot.targetZ,
      vy: 1.8,
      vzStep: 3.8,
      droppingFromRoof: true,
      emergingFromAlley: false
    };
  }

  return {
    x: spawn.x ?? 12,
    z: spawn.z ?? 0,
    y: 0.9,
    vy: 0,
    vzStep: 0,
    droppingFromRoof: false,
    emergingFromAlley: false
  };
}

export function createEnemySystem(scene) {
  const enemies = [];
  let currentWave = 0;

  function clearEnemies() {
    while (enemies.length > 0) {
      const item = enemies.pop();
      scene.remove(item.mesh);
      if (item.hurtboxHelper) scene.remove(item.hurtboxHelper);
      if (item.hitboxHelper) scene.remove(item.hitboxHelper);
    }
  }

  function createEnemyEntity(spawn) {
    const stats = KIND_STATS[spawn.kind] || KIND_STATS.ninja;
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: stats.color });

    const limbs = buildEnemyFigure(group, stats, mat);
    group.scale.setScalar(stats.scale);

    const pos = resolveSpawnPosition(spawn);
    const safeX = THREE.MathUtils.clamp(pos.x, WORLD_BOUNDS.minX + 1.5, WORLD_BOUNDS.maxX - 1.5);
    const baseY = 0.9 * stats.scale;
    const startY = pos.droppingFromRoof ? Math.max(baseY, pos.y) : baseY;
    const startZ = pos.droppingFromRoof
      ? pos.z
      : THREE.MathUtils.clamp(pos.z, WORLD_BOUNDS.minZ - 0.3, WORLD_BOUNDS.maxZ - 0.25);

    group.position.set(safeX, startY, startZ);
    scene.add(group);

    const hurtbox = new THREE.Box3();
    const hitbox = new THREE.Box3();
    const hurtboxHelper = new THREE.Box3Helper(hurtbox, stats.vulnerableOnlyInCooldown ? 0xf97316 : 0x38bdf8);
    const hitboxHelper = new THREE.Box3Helper(hitbox, 0xfacc15);
    hitboxHelper.visible = false;
    scene.add(hurtboxHelper, hitboxHelper);

    const initialFacing = safeX >= 0 ? -1 : 1;
    group.rotation.y = initialFacing === 1 ? 0 : Math.PI;

    return {
      kind: spawn.kind,
      spawnType: spawn.spawnType || 'road',
      mesh: group,
      mat,
      limbs,
      animPhase: Math.random() * Math.PI * 2,
      baseY,
      vy: pos.vy,
      vzStep: pos.vzStep,
      targetZ: pos.targetZ ?? -1.2,
      droppingFromRoof: pos.droppingFromRoof,
      emergingFromAlley: pos.emergingFromAlley,
      hp: stats.hp,
      maxHp: stats.hp,
      speedX: stats.speedX,
      speedZ: stats.speedZ,
      baseColor: stats.color,
      damage: stats.damage,
      cooldownDuration: stats.cooldown,
      windupDuration: stats.windup,
      invulnDuration: stats.invulnDuration,
      invulnTimer: 0,
      vulnerableOnlyInCooldown: stats.vulnerableOnlyInCooldown,
      boxSize: stats.boxSize,
      atkSize: stats.atkSize,
      facing: initialFacing,
      ai: 'chase',
      timer: 0,
      deathTimer: 0,
      deathDuration: DEATH_ANIM_DURATION,
      deathFinished: false,
      hitApplied: false,
      hitFlash: 0,
      hurtFeedbackTimer: 0,
      hurtbox,
      hitbox,
      hurtboxHelper,
      hitboxHelper
    };
  }

  function startEnemyDeath(enemy) {
    if (enemy.ai === 'dead') return;
    enemy.hp = 0;
    enemy.ai = 'dead';
    enemy.timer = 0;
    enemy.invulnTimer = 0;
    enemy.hurtFeedbackTimer = 0;
    enemy.deathTimer = enemy.deathDuration;
    enemy.deathFinished = false;
    enemy.hitbox.makeEmpty();
    enemy.hitboxHelper.visible = false;
  }

  function spawnWave(waveIndex) {
    clearEnemies();
    currentWave = waveIndex;
    const list = WAVES[waveIndex] || [];
    for (const spawn of list) {
      enemies.push(createEnemyEntity(spawn));
    }
  }

  function resetWaves() {
    spawnWave(0);
  }

  function updateDeathAnimation(enemy, dt) {
    if (enemy.deathFinished) return;

    enemy.deathTimer = Math.max(0, enemy.deathTimer - dt);
    const progress = 1 - enemy.deathTimer / enemy.deathDuration;
    const eased = 1 - Math.pow(1 - progress, 2);

    const { bodyRoot, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot } = enemy.limbs;
    const fallY = 0.45 * (enemy.mesh.scale.y || 1);

    bodyRoot.rotation.z = -0.35 * eased;
    leftLegPivot.rotation.z = 0.65 * eased;
    rightLegPivot.rotation.z = -0.45 * eased;
    leftArmPivot.rotation.z = 0.55 * eased;
    rightArmPivot.rotation.z = 0.4 * eased;

    enemy.mesh.rotation.z = (Math.PI / 2.6) * eased;
    enemy.mesh.position.y = THREE.MathUtils.lerp(enemy.baseY, fallY, eased);

    if (enemy.deathTimer === 0) {
      enemy.deathFinished = true;
      enemy.mesh.rotation.z = Math.PI / 2.6;
      enemy.mesh.position.y = fallY;
      enemy.hurtbox.makeEmpty();
      enemy.hurtboxHelper.visible = false;
      enemy.mesh.visible = false;
    }
  }

  function animateRibbons(enemy) {
    const { ribbonTopPivot, ribbonBottomPivot } = enemy.limbs;
    if (!ribbonTopPivot || !ribbonBottomPivot) return;
    const wave = Math.sin(enemy.animPhase * 1.45) * 0.3;
    ribbonTopPivot.rotation.z = -0.22 + wave;
    ribbonBottomPivot.rotation.z = -0.44 - wave * 0.85;
  }

  function updateEnemies(dt, playerMesh, gameOver) {
    if (gameOver) return;

    for (const enemy of enemies) {
      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.invulnTimer > 0) enemy.invulnTimer = Math.max(0, enemy.invulnTimer - dt);
      if (enemy.hurtFeedbackTimer > 0) enemy.hurtFeedbackTimer = Math.max(0, enemy.hurtFeedbackTimer - dt);

      if (enemy.hp <= 0 || enemy.ai === 'dead') {
        enemy.hitbox.makeEmpty();
        enemy.hitboxHelper.visible = false;
        updateDeathAnimation(enemy, dt);
        continue;
      }

      const { bodyRoot, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot } = enemy.limbs;
      enemy.animPhase += dt * 11;
      animateRibbons(enemy);

      if (enemy.droppingFromRoof) {
        enemy.vy -= 24 * dt;
        enemy.mesh.position.y += enemy.vy * dt;
        enemy.mesh.position.z = Math.min(enemy.targetZ, enemy.mesh.position.z + enemy.vzStep * dt);

        bodyRoot.rotation.z = -0.25;
        leftLegPivot.rotation.z = -0.55;
        rightLegPivot.rotation.z = 0.55;
        leftArmPivot.rotation.z = -0.8;
        rightArmPivot.rotation.z = -1.0;

        if (enemy.mesh.position.y <= enemy.baseY) {
          enemy.mesh.position.y = enemy.baseY;
          enemy.mesh.position.z = THREE.MathUtils.clamp(
            enemy.mesh.position.z,
            WORLD_BOUNDS.minZ + 0.25,
            WORLD_BOUNDS.maxZ - 0.25
          );
          enemy.vy = 0;
          enemy.droppingFromRoof = false;
          bodyRoot.rotation.z = 0;
        }
        continue;
      }

      if (enemy.emergingFromAlley) {
        enemy.mesh.position.z += enemy.vzStep * dt;
        const swing = Math.sin(enemy.animPhase) * 0.58;
        bodyRoot.rotation.z = -0.14;
        leftLegPivot.rotation.z = swing;
        rightLegPivot.rotation.z = -swing;
        leftArmPivot.rotation.z = -swing * 0.75;
        rightArmPivot.rotation.z = swing * 0.65;

        if (enemy.mesh.position.z >= WORLD_BOUNDS.minZ + 0.35) {
          enemy.mesh.position.z = WORLD_BOUNDS.minZ + 0.35;
          enemy.emergingFromAlley = false;
          bodyRoot.rotation.z = 0;
        }
        continue;
      }

      const diffX = playerMesh.position.x - enemy.mesh.position.x;
      const diffZ = playerMesh.position.z - enemy.mesh.position.z;
      const dist = Math.hypot(diffX, diffZ);

      if (enemy.ai === 'chase') {
        if (Math.abs(diffX) > 0.1) {
          enemy.facing = diffX >= 0 ? 1 : -1;
          enemy.mesh.rotation.y = enemy.facing === 1 ? 0 : Math.PI;
        }

        if (dist <= 1.85) {
          enemy.ai = 'windup';
          enemy.timer = enemy.windupDuration;
          if (enemy.invulnDuration > 0) {
            enemy.invulnTimer = enemy.invulnDuration;
          }
        } else {
          enemy.mesh.position.x = THREE.MathUtils.clamp(
            enemy.mesh.position.x + (diffX / dist) * enemy.speedX * dt,
            WORLD_BOUNDS.minX,
            WORLD_BOUNDS.maxX
          );
          enemy.mesh.position.z = THREE.MathUtils.clamp(
            enemy.mesh.position.z + (diffZ / dist) * enemy.speedZ * dt,
            WORLD_BOUNDS.minZ,
            WORLD_BOUNDS.maxZ
          );

          const swing = Math.sin(enemy.animPhase) * 0.58;
          bodyRoot.rotation.z = -0.12;
          leftLegPivot.rotation.z = swing;
          rightLegPivot.rotation.z = -swing;
          leftArmPivot.rotation.z = -swing * 0.75;
          rightArmPivot.rotation.z = swing * 0.65;
        }
      } else if (enemy.ai === 'windup') {
        bodyRoot.rotation.z = 0.08;
        leftLegPivot.rotation.z = -0.22;
        rightLegPivot.rotation.z = 0.24;
        leftArmPivot.rotation.z = -0.65;
        rightArmPivot.rotation.z = -1.45;
        enemy.timer -= dt;
        if (enemy.timer <= 0) {
          enemy.ai = 'attack';
          enemy.timer = 0.24;
          enemy.hitApplied = false;
        }
      } else if (enemy.ai === 'attack') {
        bodyRoot.rotation.z = -0.25;
        leftLegPivot.rotation.z = 0.35;
        rightLegPivot.rotation.z = -0.35;
        leftArmPivot.rotation.z = 0.55;
        rightArmPivot.rotation.z = 1.25;
        enemy.timer -= dt;
        if (enemy.timer <= 0) {
          enemy.ai = 'cooldown';
          enemy.timer = enemy.cooldownDuration;
        }
      } else if (enemy.ai === 'cooldown') {
        bodyRoot.rotation.z = 0.05;
        leftLegPivot.rotation.z = 0;
        rightLegPivot.rotation.z = 0;
        leftArmPivot.rotation.z = 0.15;
        rightArmPivot.rotation.z = 0.2;
        enemy.timer -= dt;
        if (enemy.timer <= 0) {
          enemy.ai = 'chase';
        }
      }
    }
  }

  function updateVisuals() {
    for (const enemy of enemies) {
      if (enemy.hitFlash > 0) {
        enemy.mat.color.setHex(0xfde047);
      } else if (enemy.hurtFeedbackTimer > 0) {
        enemy.mat.color.setHex(0xfdba74);
      } else if (enemy.hp <= 0 || enemy.ai === 'dead') {
        enemy.mat.color.setHex(0x3f3f46);
      } else if (enemy.ai === 'windup' || enemy.invulnTimer > 0) {
        enemy.mat.color.setHex(enemy.invulnDuration > 0 ? 0xc084fc : 0xf97316);
      } else if (enemy.ai === 'attack') {
        enemy.mat.color.setHex(0xdc2626);
      } else if (enemy.vulnerableOnlyInCooldown && enemy.ai === 'cooldown') {
        enemy.mat.color.setHex(0x38bdf8);
      } else if (enemy.emergingFromAlley) {
        enemy.mat.color.setHex(0x18181b);
      } else {
        enemy.mat.color.setHex(enemy.baseColor);
      }
    }
  }

  function getAliveCount() {
    return enemies.filter((e) => e.hp > 0 && e.ai !== 'dead').length;
  }

  function areAllDeathsFinished() {
    return enemies.every((e) => e.hp > 0 || e.deathFinished);
  }

  function getWaveInfo() {
    return {
      currentWave: currentWave + 1,
      totalWaves: WAVES.length,
      aliveCount: getAliveCount()
    };
  }

  function advanceWaveIfCleared() {
    if (getAliveCount() > 0 || !areAllDeathsFinished()) {
      return 'playing';
    }
    if (currentWave + 1 < WAVES.length) {
      spawnWave(currentWave + 1);
      return 'next_wave';
    }
    return 'all_cleared';
  }

  return {
    enemies,
    resetWaves,
    startEnemyDeath,
    updateEnemies,
    updateVisuals,
    getAliveCount,
    areAllDeathsFinished,
    getWaveInfo,
    advanceWaveIfCleared
  };
}
