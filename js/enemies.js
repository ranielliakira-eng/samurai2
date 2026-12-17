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
    color: 0x27272a,
    markerColor: 0xef4444,
    trimColor: 0xdc2626,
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
    color: 0x52525b,
    markerColor: 0xf97316,
    trimColor: 0xd97706,
    damage: 30,
    cooldown: 0.72,
    windup: 1.05,
    invulnDuration: 1.05,
    vulnerableOnlyInCooldown: true,
    scale: 1.2,
    boxSize: [1.14, 2.12, 1.14],
    atkSize: [1.65, 1.5, 1.2]
  }
};

const DEATH_ANIM_DURATION = 0.65;

function addCharacterDetails(group, stats, mat) {
  const trimMat = new THREE.MeshStandardMaterial({ color: stats.trimColor, roughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });

  // Faixa/cinto na cintura
  const sash = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 1.06), trimMat);
  sash.position.set(0, -0.22, 0);
  group.add(sash);

  if (stats.vulnerableOnlyInCooldown) {
    // Detalhes do Ronin: ombreiras e chapéu kasa largo
    const shoulderGeo = new THREE.BoxGeometry(0.45, 0.22, 1.26);
    const shoulders = new THREE.Mesh(shoulderGeo, trimMat);
    shoulders.position.set(0, 0.68, 0);

    const kasaHat = new THREE.Mesh(
      new THREE.ConeGeometry(1.05, 0.45, 16),
      new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.8 })
    );
    kasaHat.position.set(0, 1.12, 0);
    group.add(shoulders, kasaHat);
  } else {
    // Detalhes do Ninja: capuz superior com faixa
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.36, 1.04), mat);
    hood.position.set(0, 0.74, 0);
    const headband = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.14, 1.08), darkMat);
    headband.position.set(0, 0.78, 0);
    group.add(hood, headband);
  }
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

    const body = new THREE.Mesh(new THREE.BoxGeometry(1, 1.8, 1), mat);
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.22, 0.38),
      new THREE.MeshStandardMaterial({ color: stats.markerColor })
    );
    marker.position.set(0.55, 0.35, 0);

    group.add(body, marker);
    addCharacterDetails(group, stats, mat);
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

    const fallY = 0.5 * (enemy.mesh.scale.y || 1);
    enemy.mesh.rotation.z = (Math.PI / 2) * eased;
    enemy.mesh.position.y = THREE.MathUtils.lerp(enemy.baseY, fallY, eased);

    if (enemy.deathTimer === 0) {
      enemy.deathFinished = true;
      enemy.mesh.rotation.z = Math.PI / 2;
      enemy.mesh.position.y = fallY;
      enemy.hurtbox.makeEmpty();
      enemy.hurtboxHelper.visible = false;
      enemy.mesh.visible = false;
    }
  }

  function updateEnemies(dt, playerMesh, gameOver) {
    if (gameOver) return;

    for (const enemy of enemies) {
      if (enemy.hitFlash > 0) {
        enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      }
      if (enemy.invulnTimer > 0) {
        enemy.invulnTimer = Math.max(0, enemy.invulnTimer - dt);
      }
      if (enemy.hurtFeedbackTimer > 0) {
        enemy.hurtFeedbackTimer = Math.max(0, enemy.hurtFeedbackTimer - dt);
      }

      if (enemy.hp <= 0 || enemy.ai === 'dead') {
        enemy.hitbox.makeEmpty();
        enemy.hitboxHelper.visible = false;
        updateDeathAnimation(enemy, dt);
        continue;
      }

      if (enemy.droppingFromRoof) {
        enemy.vy -= 24 * dt;
        enemy.mesh.position.y += enemy.vy * dt;
        enemy.mesh.position.z = Math.min(enemy.targetZ, enemy.mesh.position.z + enemy.vzStep * dt);

        if (enemy.mesh.position.y <= enemy.baseY) {
          enemy.mesh.position.y = enemy.baseY;
          enemy.mesh.position.z = THREE.MathUtils.clamp(
            enemy.mesh.position.z,
            WORLD_BOUNDS.minZ + 0.25,
            WORLD_BOUNDS.maxZ - 0.25
          );
          enemy.vy = 0;
          enemy.droppingFromRoof = false;
        }
        continue;
      }

      if (enemy.emergingFromAlley) {
        enemy.mesh.position.z += enemy.vzStep * dt;
        if (enemy.mesh.position.z >= WORLD_BOUNDS.minZ + 0.35) {
          enemy.mesh.position.z = WORLD_BOUNDS.minZ + 0.35;
          enemy.emergingFromAlley = false;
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
        }
      } else if (enemy.ai === 'windup') {
        enemy.timer -= dt;
        if (enemy.timer <= 0) {
          enemy.ai = 'attack';
          enemy.timer = 0.24;
          enemy.hitApplied = false;
        }
      } else if (enemy.ai === 'attack') {
        enemy.timer -= dt;
        if (enemy.timer <= 0) {
          enemy.ai = 'cooldown';
          enemy.timer = enemy.cooldownDuration;
        }
      } else if (enemy.ai === 'cooldown') {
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
