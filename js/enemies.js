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
    atkSize: [1.38, 1.25, 1.25]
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
    atkSize: [1.65, 1.5, 1.45]
  }
};

const DEATH_ANIM_DURATION = 0.65;

function createLimbPair(zOffset, mat, trimMat, skinMat, hasArmorPlates) {
  const hipPivot = new THREE.Group();
  hipPivot.position.set(0, -0.3, zOffset);

  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.28, 12), mat);
  thigh.position.set(0, -0.13, 0);

  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -0.28, 0);

  const knee = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), hasArmorPlates ? trimMat : mat);
  knee.position.set(0.04, 0, 0);

  const shin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.088, 0.28, 12),
    hasArmorPlates ? trimMat : new THREE.MeshStandardMaterial({ color: 0x121016, roughness: 0.85 })
  );
  shin.position.set(0, -0.14, 0);

  const foot = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.06, 0.14, 6, 8),
    new THREE.MeshStandardMaterial({ color: 0x121016, roughness: 0.85 })
  );
  foot.rotation.z = Math.PI / 2;
  foot.position.set(0.06, -0.29, 0);

  kneePivot.add(knee, shin, foot);
  hipPivot.add(thigh, kneePivot);
  return { hipPivot, kneePivot, skinMat };
}

function createArmUnit(zOffset, mat, trimMat, skinMat, sideSign) {
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(0, 0.34, zOffset);

  const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), trimMat);
  shoulderCap.position.set(0, 0, sideSign * 0.04);

  const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.22, 10), mat);
  upperArm.position.set(0, -0.11, 0);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(0, -0.22, 0);

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.07, 0.22, 10), mat);
  forearm.position.set(0, -0.11, 0);

  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), skinMat);
  hand.position.set(0, -0.23, 0);

  elbowPivot.add(forearm, hand);
  shoulderPivot.add(shoulderCap, upperArm, elbowPivot);
  return { shoulderPivot, elbowPivot };
}

function buildNinjaFigure(group, stats, mat) {
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x121016, roughness: 0.85 });
  const sashMat = new THREE.MeshStandardMaterial({ color: stats.trimColor, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb07d62, roughness: 0.75 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.25 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.75
  });

  const bodyRoot = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.62, 12), mat);
  torso.scale.set(0.9, 1, 1.08);
  torso.position.set(0, 0.08, 0);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 14), sashMat);
  belt.position.set(0, -0.18, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), mat);
  head.position.set(0.03, 0.58, 0);

  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), eyeMat);
  eyeLeft.position.set(0.24, 0.6, -0.07);
  const eyeRight = eyeLeft.clone();
  eyeRight.position.z = 0.07;

  const ribbonTopPivot = new THREE.Group();
  ribbonTopPivot.position.set(-0.2, 0.66, -0.05);
  const ribbonTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.34, 4, 8), darkMat);
  ribbonTop.rotation.z = Math.PI / 2;
  ribbonTop.position.set(-0.2, 0, 0);
  ribbonTopPivot.add(ribbonTop);

  const ribbonBottomPivot = new THREE.Group();
  ribbonBottomPivot.position.set(-0.2, 0.59, 0.05);
  const ribbonBottom = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.3, 4, 8), sashMat);
  ribbonBottom.rotation.z = Math.PI / 2;
  ribbonBottom.position.set(-0.18, 0, 0);
  ribbonBottomPivot.add(ribbonBottom);

  const leftLeg = createLimbPair(-0.15, mat, sashMat, skinMat, false);
  const rightLeg = createLimbPair(0.15, mat, sashMat, skinMat, false);
  const leftArm = createArmUnit(-0.36, mat, darkMat, skinMat, -1);
  const rightArm = createArmUnit(0.36, mat, darkMat, skinMat, 1);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0.06, -0.23, 0);
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 10), darkMat);
  guard.rotation.z = Math.PI / 2;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.02, 0.055), steelMat);
  blade.position.set(0.5, 0, 0);
  swordGroup.add(guard, blade);
  rightArm.elbowPivot.add(swordGroup);

  bodyRoot.add(
    torso,
    belt,
    head,
    eyeLeft,
    eyeRight,
    ribbonTopPivot,
    ribbonBottomPivot,
    leftLeg.hipPivot,
    rightLeg.hipPivot,
    leftArm.shoulderPivot,
    rightArm.shoulderPivot
  );
  group.add(bodyRoot);

  return {
    bodyRoot,
    ribbonTopPivot,
    ribbonBottomPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    swordGroup
  };
}

function buildRoninFigure(group, stats, mat) {
  const trimMat = new THREE.MeshStandardMaterial({ color: stats.trimColor, roughness: 0.35, metalness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe5b887, roughness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.85, roughness: 0.2 });
  const kasaMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.8 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: stats.markerColor,
    emissive: stats.markerColor,
    emissiveIntensity: 0.65
  });

  const bodyRoot = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.66, 14), mat);
  torso.scale.set(0.92, 1, 1.12);
  torso.position.set(0, 0.08, 0);

  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 16), trimMat);
  sash.position.set(0, -0.18, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), skinMat);
  head.position.set(0.02, 0.6, 0);

  const eyeStrip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeMat);
  eyeStrip.position.set(0.24, 0.62, 0);
  eyeStrip.scale.set(0.6, 0.8, 2.4);

  const kasaHat = new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.4, 20), kasaMat);
  kasaHat.position.set(0, 0.94, 0);

  const kasaBrim = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.02, 0.04, 20), trimMat);
  kasaBrim.position.set(0, 0.74, 0);

  const leftLeg = createLimbPair(-0.18, darkMat, trimMat, skinMat, true);
  const rightLeg = createLimbPair(0.18, darkMat, trimMat, skinMat, true);
  const leftArm = createArmUnit(-0.44, mat, trimMat, skinMat, -1);
  const rightArm = createArmUnit(0.44, mat, trimMat, skinMat, 1);

  const swordGroup = new THREE.Group();
  swordGroup.position.set(0.08, -0.24, 0);
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), trimMat);
  tsuba.rotation.z = Math.PI / 2;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.025, 0.07), steelMat);
  blade.position.set(0.78, 0, 0);
  swordGroup.add(tsuba, blade);
  rightArm.elbowPivot.add(swordGroup);

  bodyRoot.add(
    torso,
    sash,
    head,
    eyeStrip,
    kasaHat,
    kasaBrim,
    leftLeg.hipPivot,
    rightLeg.hipPivot,
    leftArm.shoulderPivot,
    rightArm.shoulderPivot
  );
  group.add(bodyRoot);

  return {
    bodyRoot,
    ribbonTopPivot: null,
    ribbonBottomPivot: null,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    swordGroup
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

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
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
      dirX: initialFacing,
      dirZ: 0,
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

  function aimEnemyToward(enemy, dx, dz, dt, turnSpeed = 12) {
    const dist = Math.hypot(dx, dz);
    if (dist < 0.0001) return;
    enemy.dirX = dx / dist;
    enemy.dirZ = dz / dist;
    if (Math.abs(enemy.dirX) > 0.05) {
      enemy.facing = enemy.dirX >= 0 ? 1 : -1;
    }
    const targetYaw = Math.atan2(-enemy.dirZ, enemy.dirX);
    const diff = normalizeAngle(targetYaw - enemy.mesh.rotation.y);
    enemy.mesh.rotation.y = normalizeAngle(enemy.mesh.rotation.y + diff * Math.min(1, dt * turnSpeed));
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

    const { bodyRoot, leftLeg, rightLeg, leftArm, rightArm } = enemy.limbs;
    const fallY = 0.45 * (enemy.mesh.scale.y || 1);

    bodyRoot.rotation.z = -0.35 * eased;
    leftLeg.hipPivot.rotation.z = 0.65 * eased;
    leftLeg.kneePivot.rotation.z = -0.45 * eased;
    rightLeg.hipPivot.rotation.z = -0.45 * eased;
    rightLeg.kneePivot.rotation.z = -0.3 * eased;
    leftArm.shoulderPivot.rotation.z = 0.55 * eased;
    rightArm.shoulderPivot.rotation.z = 0.4 * eased;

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
    const wave = Math.sin(enemy.animPhase * 1.45) * 0.28;
    ribbonTopPivot.rotation.z = -0.15 + wave;
    ribbonBottomPivot.rotation.z = -0.35 - wave * 0.8;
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

      const { bodyRoot, leftLeg, rightLeg, leftArm, rightArm, swordGroup } = enemy.limbs;
      enemy.animPhase += dt * 10;
      animateRibbons(enemy);

      if (enemy.droppingFromRoof) {
        enemy.vy -= 24 * dt;
        enemy.mesh.position.y += enemy.vy * dt;
        enemy.mesh.position.z = Math.min(enemy.targetZ, enemy.mesh.position.z + enemy.vzStep * dt);

        bodyRoot.rotation.z = -0.22;
        leftLeg.hipPivot.rotation.z = -0.5;
        leftLeg.kneePivot.rotation.z = -0.6;
        rightLeg.hipPivot.rotation.z = 0.45;
        rightLeg.kneePivot.rotation.z = -0.4;
        leftArm.shoulderPivot.rotation.z = -0.7;
        rightArm.shoulderPivot.rotation.z = -0.9;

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
        const swing = Math.sin(enemy.animPhase) * 0.45;
        bodyRoot.rotation.z = -0.14;
        leftLeg.hipPivot.rotation.z = swing;
        leftLeg.kneePivot.rotation.z = -0.25;
        rightLeg.hipPivot.rotation.z = -swing;
        rightLeg.kneePivot.rotation.z = -0.25;
        leftArm.shoulderPivot.rotation.z = -0.35;
        rightArm.shoulderPivot.rotation.z = -0.5;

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
        aimEnemyToward(enemy, diffX, diffZ, dt, 12);

        if (dist <= 1.95) {
          enemy.ai = 'windup';
          enemy.timer = enemy.windupDuration;
          if (enemy.invulnDuration > 0) {
            enemy.invulnTimer = enemy.invulnDuration;
          }
        } else {
          const moveAngle = Math.atan2(diffZ, diffX);
          enemy.mesh.position.x = THREE.MathUtils.clamp(
            enemy.mesh.position.x + Math.cos(moveAngle) * enemy.speedX * dt,
            WORLD_BOUNDS.minX,
            WORLD_BOUNDS.maxX
          );
          enemy.mesh.position.z = THREE.MathUtils.clamp(
            enemy.mesh.position.z + Math.sin(moveAngle) * enemy.speedZ * dt,
            WORLD_BOUNDS.minZ,
            WORLD_BOUNDS.maxZ
          );

          const swing = Math.sin(enemy.animPhase) * 0.45;
          bodyRoot.rotation.z = -0.12;
          leftLeg.hipPivot.rotation.z = swing;
          leftLeg.kneePivot.rotation.z = -0.25 - Math.max(0, -swing) * 0.3;
          rightLeg.hipPivot.rotation.z = -swing;
          rightLeg.kneePivot.rotation.z = -0.25 - Math.max(0, swing) * 0.3;
          leftArm.shoulderPivot.rotation.z = -0.3;
          leftArm.elbowPivot.rotation.z = -0.45;
          rightArm.shoulderPivot.rotation.z = -0.45;
          rightArm.elbowPivot.rotation.z = -0.55;
          swordGroup.rotation.set(0, 0.2, -0.4);
        }
      } else if (enemy.ai === 'windup') {
        aimEnemyToward(enemy, diffX, diffZ, dt, 8);
        bodyRoot.rotation.z = 0.06;
        leftLeg.hipPivot.rotation.z = -0.24;
        leftLeg.kneePivot.rotation.z = -0.3;
        rightLeg.hipPivot.rotation.z = 0.24;
        rightLeg.kneePivot.rotation.z = -0.3;
        leftArm.shoulderPivot.rotation.z = -0.6;
        leftArm.elbowPivot.rotation.z = -0.4;
        rightArm.shoulderPivot.rotation.z = -1.35;
        rightArm.elbowPivot.rotation.z = -0.35;
        swordGroup.rotation.set(0, -0.4, 0.35);
        enemy.timer -= dt;
        if (enemy.timer <= 0) {
          enemy.ai = 'attack';
          enemy.timer = 0.24;
          enemy.hitApplied = false;
        }
      } else if (enemy.ai === 'attack') {
        bodyRoot.rotation.z = -0.22;
        leftLeg.hipPivot.rotation.z = 0.32;
        leftLeg.kneePivot.rotation.z = -0.25;
        rightLeg.hipPivot.rotation.z = -0.32;
        rightLeg.kneePivot.rotation.z = -0.35;
        leftArm.shoulderPivot.rotation.z = 0.35;
        leftArm.elbowPivot.rotation.z = -0.2;
        rightArm.shoulderPivot.rotation.z = 0.95;
        rightArm.elbowPivot.rotation.z = -0.1;
        swordGroup.rotation.set(0, 0.85, -0.2);
        enemy.timer -= dt;
        if (enemy.timer <= 0) {
          enemy.ai = 'cooldown';
          enemy.timer = enemy.cooldownDuration;
        }
      } else if (enemy.ai === 'cooldown') {
        bodyRoot.rotation.z = 0.04;
        leftLeg.hipPivot.rotation.z = -0.15;
        leftLeg.kneePivot.rotation.z = -0.2;
        rightLeg.hipPivot.rotation.z = 0.15;
        rightLeg.kneePivot.rotation.z = -0.2;
        leftArm.shoulderPivot.rotation.z = -0.15;
        rightArm.shoulderPivot.rotation.z = -0.2;
        swordGroup.rotation.set(0, 0.1, -0.25);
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
``` [file-tag: code-generated-file-e89314a9-6a4d-40a4-839d-16001558d162]

```javascript
import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

const COMBO_CONFIG = {
  1: { reach: 1.5, sizeX: 1.5, sizeY: 1.35, sizeZ: 1.1, damage: 25, knockback: 1.2 },
  2: { reach: 1.65, sizeX: 1.65, sizeY: 1.45, sizeZ: 1.2, damage: 30, knockback: 1.45 },
  3: { reach: 1.9, sizeX: 1.9, sizeY: 1.65, sizeZ: 1.35, damage: 45, knockback: 2.1 }
};

export function createCombatSystem(scene) {
  const playerHurtbox = new THREE.Box3();
  const swordHitbox = new THREE.Box3();

  const playerBoxHelper = new THREE.Box3Helper(playerHurtbox, 0x22c55e); // verde
  const swordBoxHelper = new THREE.Box3Helper(swordHitbox, 0xef4444);   // vermelho
  swordBoxHelper.visible = false;
  scene.add(playerBoxHelper, swordBoxHelper);

  let showBoxes = true;

  function toggleBoxes() {
    showBoxes = !showBoxes;
    return showBoxes;
  }

  function isShowingBoxes() {
    return showBoxes;
  }

  function updateBoxes({ playerMesh, playerState, enemies, isMounted = false }) {
    const hurtCenterY = isMounted ? playerMesh.position.y - 0.35 : playerMesh.position.y;
    const hurtHeight = isMounted ? 2.5 : 1.8;

    playerHurtbox.setFromCenterAndSize(
      new THREE.Vector3(playerMesh.position.x, hurtCenterY, playerMesh.position.z),
      new THREE.Vector3(isMounted ? 1.35 : 0.95, hurtHeight, isMounted ? 1.1 : 0.95)
    );
    playerBoxHelper.visible = showBoxes && playerState.hp > 0;

    if (playerState.attackTime > 0 && playerState.hp > 0) {
      const cfg = COMBO_CONFIG[playerState.comboStep] || COMBO_CONFIG[1];
      const mountReachBonus = isMounted ? 0.25 : 0;
      const reach = cfg.reach + mountReachBonus;
      const offsetDist = (isMounted ? 0.85 : 0.5) + reach / 2;

      const fx = playerState.facingX ?? 0;
      const fz = playerState.facingZ ?? 1;
      const fLen = Math.hypot(fx, fz) || 1;
      const nx = fx / fLen;
      const nz = fz / fLen;

      const centerX = playerMesh.position.x + nx * offsetDist;
      const centerZ = playerMesh.position.z + nz * offsetDist;
      const isDiagonal = Math.abs(nx) > 0.25 && Math.abs(nz) > 0.25;

      const boxW = isDiagonal
        ? reach * 0.9
        : Math.abs(nx) > Math.abs(nz)
          ? reach
          : cfg.sizeZ;
      const boxD = isDiagonal
        ? reach * 0.9
        : Math.abs(nz) > Math.abs(nx)
          ? reach
          : cfg.sizeZ;

      swordHitbox.setFromCenterAndSize(
        new THREE.Vector3(centerX, playerMesh.position.y + 0.05, centerZ),
        new THREE.Vector3(boxW, cfg.sizeY, boxD)
      );
      swordBoxHelper.visible = showBoxes;
    } else {
      swordHitbox.makeEmpty();
      swordBoxHelper.visible = false;
    }

    for (const enemy of enemies) {
      if (enemy.hp <= 0 || enemy.ai === 'dead' || enemy.deathFinished) {
        enemy.hurtbox.makeEmpty();
        enemy.hurtboxHelper.visible = false;
        enemy.hitbox.makeEmpty();
        enemy.hitboxHelper.visible = false;
        continue;
      }

      const [bw, bh, bd] = enemy.boxSize;
      enemy.hurtbox.setFromCenterAndSize(
        new THREE.Vector3(enemy.mesh.position.x, enemy.mesh.position.y, enemy.mesh.position.z),
        new THREE.Vector3(bw, bh, bd)
      );
      enemy.hurtboxHelper.visible = showBoxes;

      if (enemy.ai === 'attack') {
        const [aw, ah, ad] = enemy.atkSize;
        const dirX = enemy.dirX ?? (enemy.facing || 1);
        const dirZ = enemy.dirZ ?? 0;
        const dirLen = Math.hypot(dirX, dirZ) || 1;
        const ndx = dirX / dirLen;
        const ndz = dirZ / dirLen;

        const baseRadius = Math.max(bw, bd) * 0.5;
        const offsetDist = baseRadius + aw * 0.45;
        const centerX = enemy.mesh.position.x + ndx * offsetDist;
        const centerZ = enemy.mesh.position.z + ndz * offsetDist;

        const isDiagonal = Math.abs(ndx) > 0.25 && Math.abs(ndz) > 0.25;
        const boxW = isDiagonal
          ? Math.max(aw * 0.92, ad)
          : Math.abs(ndx) >= Math.abs(ndz)
            ? aw
            : ad;
        const boxD = isDiagonal
          ? Math.max(aw * 0.92, ad)
          : Math.abs(ndz) > Math.abs(ndx)
            ? aw
            : ad;

        enemy.hitbox.setFromCenterAndSize(
          new THREE.Vector3(centerX, enemy.mesh.position.y, centerZ),
          new THREE.Vector3(boxW, ah, boxD)
        );
        enemy.hitboxHelper.visible = showBoxes;
      } else {
        enemy.hitbox.makeEmpty();
        enemy.hitboxHelper.visible = false;
      }
    }
  }

  function resolveBodyCollisions({ playerMesh, playerState, enemies, isMounted = false }) {
    const activeEnemies = enemies.filter(
      (e) => e.hp > 0 && e.ai !== 'dead' && !e.deathFinished && !e.droppingFromRoof && !e.emergingFromAlley
    );

    const playerRadius = isMounted ? 0.68 : 0.48;
    const clampPos = (mesh) => {
      mesh.position.x = THREE.MathUtils.clamp(mesh.position.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
      mesh.position.z = THREE.MathUtils.clamp(mesh.position.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
    };

    // 1. Jogador vs. Inimigos (permite pular por cima quando há diferença de altura)
    if (playerState.hp > 0) {
      for (const enemy of activeEnemies) {
        const verticalGap = Math.abs(playerMesh.position.y - enemy.mesh.position.y);
        if (verticalGap > 1.25) continue;

        const enemyRadius = (enemy.boxSize?.[0] || 0.92) * 0.5;
        const minDist = playerRadius + enemyRadius;

        let dx = playerMesh.position.x - enemy.mesh.position.x;
        let dz = playerMesh.position.z - enemy.mesh.position.z;
        let dist = Math.hypot(dx, dz);

        if (dist < minDist) {
          if (dist < 0.0001) {
            dx = playerState.facingX >= 0 ? -1 : 1;
            dz = 0;
            dist = 1;
          }

          const overlap = minDist - dist;
          const nx = dx / dist;
          const nz = dz / dist;

          // Quando montado, o jogador empurra mais o inimigo
          const playerShare = isMounted ? 0.25 : 0.5;
          const enemyShare = 1 - playerShare;

          playerMesh.position.x += nx * overlap * playerShare;
          playerMesh.position.z += nz * overlap * playerShare;
          enemy.mesh.position.x -= nx * overlap * enemyShare;
          enemy.mesh.position.z -= nz * overlap * enemyShare;

          clampPos(playerMesh);
          clampPos(enemy.mesh);
        }
      }
    }

    // 2. Inimigo vs. Inimigo (evita empilhar todos no mesmo ponto)
    for (let i = 0; i < activeEnemies.length; i++) {
      for (let j = i + 1; j < activeEnemies.length; j++) {
        const a = activeEnemies[i];
        const b = activeEnemies[j];

        const rA = (a.boxSize?.[0] || 0.92) * 0.5;
        const rB = (b.boxSize?.[0] || 0.92) * 0.5;
        const minDist = rA + rB;

        let dx = a.mesh.position.x - b.mesh.position.x;
        let dz = a.mesh.position.z - b.mesh.position.z;
        let dist = Math.hypot(dx, dz);

        if (dist < minDist) {
          if (dist < 0.0001) {
            dx = 1;
            dz = 0;
            dist = 1;
          }
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;

          a.mesh.position.x += nx * push;
          a.mesh.position.z += nz * push;
          b.mesh.position.x -= nx * push;
          b.mesh.position.z -= nz * push;

          clampPos(a.mesh);
          clampPos(b.mesh);
        }
      }
    }
  }

  function resolveHits({ playerMesh, playerState, enemies, onEnemyDefeated, onDefeat, isMounted = false }) {
    const cfg = COMBO_CONFIG[playerState.comboStep] || COMBO_CONFIG[1];
    const mountKnockBonus = isMounted ? 0.55 : 0;

    if (playerState.attackTime > 0 && !playerState.attackHitApplied) {
      let hitSomeone = false;

      const fx = playerState.facingX ?? 1;
      const fz = playerState.facingZ ?? 0;
      const fLen = Math.hypot(fx, fz) || 1;
      const pnx = fx / fLen;
      const pnz = fz / fLen;

      for (const enemy of enemies) {
        if (enemy.hp > 0 && enemy.ai !== 'dead' && swordHitbox.intersectsBox(enemy.hurtbox)) {
          hitSomeone = true;

          const isInvuln = enemy.invulnTimer > 0 || (enemy.invulnDuration > 0 && enemy.ai === 'windup');
          const blockedByCooldownRule = enemy.vulnerableOnlyInCooldown && enemy.ai !== 'cooldown';

          if (isInvuln || blockedByCooldownRule) {
            enemy.hurtFeedbackTimer = 0.14;
            enemy.mesh.position.x = THREE.MathUtils.clamp(
              enemy.mesh.position.x + pnx * 0.25,
              WORLD_BOUNDS.minX,
              WORLD_BOUNDS.maxX
            );
            enemy.mesh.position.z = THREE.MathUtils.clamp(
              enemy.mesh.position.z + pnz * 0.25,
              WORLD_BOUNDS.minZ,
              WORLD_BOUNDS.maxZ
            );
            continue;
          }

          enemy.hp = Math.max(0, enemy.hp - cfg.damage);
          enemy.hitFlash = playerState.comboStep === 3 ? 0.24 : 0.16;
          const totalKnock = cfg.knockback + mountKnockBonus;
          enemy.mesh.position.x = THREE.MathUtils.clamp(
            enemy.mesh.position.x + pnx * totalKnock,
            WORLD_BOUNDS.minX,
            WORLD_BOUNDS.maxX
          );
          enemy.mesh.position.z = THREE.MathUtils.clamp(
            enemy.mesh.position.z + pnz * totalKnock,
            WORLD_BOUNDS.minZ,
            WORLD_BOUNDS.maxZ
          );

          if (enemy.hp === 0 && typeof onEnemyDefeated === 'function') {
            onEnemyDefeated(enemy);
          }
        }
      }

      if (hitSomeone) {
        playerState.attackHitApplied = true;
      }
    }

    if (playerState.invuln <= 0 && playerState.hp > 0) {
      for (const enemy of enemies) {
        if (enemy.ai === 'attack' && !enemy.hitApplied && enemy.hitbox.intersectsBox(playerHurtbox)) {
          enemy.hitApplied = true;
          playerState.hp = Math.max(0, playerState.hp - enemy.damage);
          playerState.invuln = 0.55;

          const edx = enemy.dirX ?? (enemy.facing || 1);
          const edz = enemy.dirZ ?? 0;
          const eLen = Math.hypot(edx, edz) || 1;
          const enx = edx / eLen;
          const enz = edz / eLen;

          playerMesh.position.x = THREE.MathUtils.clamp(
            playerMesh.position.x + enx * 1.1,
            WORLD_BOUNDS.minX,
            WORLD_BOUNDS.maxX
          );
          playerMesh.position.z = THREE.MathUtils.clamp(
            playerMesh.position.z + enz * 1.1,
            WORLD_BOUNDS.minZ,
            WORLD_BOUNDS.maxZ
          );

          if (playerState.hp === 0) {
            playerMesh.rotation.z = Math.PI / 2;
            playerMesh.position.y = 0.5;
            onDefeat();
          }
          break;
        }
      }
    }
  }

  return {
    toggleBoxes,
    isShowingBoxes,
    updateBoxes,
    resolveBodyCollisions,
    resolveHits
  };
}
