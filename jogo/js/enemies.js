import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { WORLD_BOUNDS, ALLEY_SPAWNS, ROOF_SPAWNS } from './world.js?v=20261222z71';
import { attachKatanaToRightHand } from './katana.js?v=20261222z71';
import { saidaAudio } from './audio.js?v=20261222z71';

// Ninja realista (Tripo + Mixamo): carrega uma vez e clona por inimigo
const NINJA_URL = new URL('../../assets/ninja.glb?v=20261222z71', import.meta.url).href;
let ninjaTemplate = null;
let ninjaClips = {};
const ninjaWaiters = [];
new GLTFLoader().load(NINJA_URL, (gltf) => { window.dispatchEvent(new Event('modelo-carregado'));
  ninjaTemplate = gltf.scene;
  for (const clip of gltf.animations) ninjaClips[clip.name] = clip;
  for (const fn of ninjaWaiters.splice(0)) fn();
}, undefined, (e) => console.error('Falha ao carregar ninja:', e));

const RONIN_URL = new URL('../../assets/ronin.glb?v=20261222z71', import.meta.url).href;
let roninTemplate = null;
let roninClips = {};
const roninWaiters = [];
new GLTFLoader().load(RONIN_URL, (gltf) => { window.dispatchEvent(new Event('modelo-carregado'));
  roninTemplate = gltf.scene;
  for (const clip of gltf.animations) roninClips[clip.name] = clip;
  for (const fn of roninWaiters.splice(0)) fn();
}, undefined, (e) => console.error('Falha ao carregar ronin:', e));

function dummyLimbs() {
  const g = () => new THREE.Group();
  return {
    bodyRoot: g(),
    leftLeg: { hipPivot: g(), kneePivot: g() },
    rightLeg: { hipPivot: g(), kneePivot: g() },
    leftArm: { shoulderPivot: g(), elbowPivot: g() },
    rightArm: { shoulderPivot: g(), elbowPivot: g() },
    swordGroup: g()
  };
}

function attachNinjaModel(enemy, template = ninjaTemplate, clips = ninjaClips, modelScale = 1.02) {
  const model = cloneSkeleton(template);
  model.rotation.y = Math.PI / 2; // modelo olha +Z, inimigo anda em +X
  model.position.y = -0.9;
  model.scale.setScalar(modelScale);
  const mats = [];
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      if (enemy.kind === 'ronin') {
        // Armadura preta de verdade (o kit vem marrom escuro)
    const cores = o.geometry?.attributes?.color;
    if (cores && !o.geometry.userData.preto) {
      o.geometry.userData.preto = true;
      for (let i = 0; i < cores.count; i++) {
        const r = cores.getX(i), g = cores.getY(i), b = cores.getZ(i);
        const pele = r > 0.55 && r > g && g > b;
        if (!pele) {
          const lum = (0.3 * r + 0.59 * g + 0.11 * b) * 0.32;
          cores.setXYZ(i, lum, lum, lum * 1.12);
        }
      }
      cores.needsUpdate = true;
    }
      }
      o.material = o.material.clone();
      if (o.material.map) { o.material.emissiveMap = o.material.map; o.material.emissive.setHex(0x333333); }
      mats.push(o.material);
    }
  });
  enemy.mesh.add(model);
  // Kit: katana na mao direita (lamina no eixo +Y da mao do
  // ronin/ninja, medido nas poses idle/ataque). O ninja do kit nao
  // traz espada no modelo, entao ele tambem recebe a de codigo.
  attachKatanaToRightHand(model, {
    scale: enemy.kind === 'ronin' ? 1 : 0.92,
    position: new THREE.Vector3(-0.085, 0, 0.11),
    rotation: new THREE.Euler(Math.PI / 2, 0, 0), cabo: 0.15,
  });
  enemy.ninjaMats = mats;
  enemy.mixer = new THREE.AnimationMixer(model);
  enemy.actions = {};
  for (const [name, clip] of Object.entries(clips)) {
    enemy.actions[name] = enemy.mixer.clipAction(clip);
  }
  for (const name of ['attack', 'impact', 'death', 'jump']) {
    if (enemy.actions[name]) {
      enemy.actions[name].setLoop(THREE.LoopOnce, 1);
      enemy.actions[name].clampWhenFinished = true;
    }
  }
  // Ritmo dos passos casado com velocidade e tamanho: o ronin e
  // maior (passada maior) e anda mais devagar que o ninja, entao o
  // walk dele roda mais lento (0.95), senao os pes deslizam.
  if (enemy.actions.walk) enemy.actions.walk.timeScale = enemy.kind === 'ronin' ? 0.95 : 1.4;
  if (enemy.actions.attack) enemy.actions.attack.timeScale = enemy.kind === 'ronin' ? 5.5 : 3.0;
  if (enemy.actions.death) enemy.actions.death.timeScale = 1.6;
  enemy.currentAction = null;
}

function playNinja(enemy, name, fade = 0.15) {
  if (!enemy.actions || !enemy.actions[name]) return;
  const next = enemy.actions[name];
  if (enemy.currentAction === next) {
    next.enabled = true;
    if (next.getEffectiveWeight() < 1) {
      next.stopFading(); next.setEffectiveWeight(1);
    }
    if (!next.isRunning() && !next.paused) {
      next.reset().setEffectiveWeight(1).play();
    }
    return;
  }
  next.reset().setEffectiveWeight(1).play();
  if (enemy.currentAction) enemy.currentAction.fadeOut(fade);
  enemy.currentAction = next;
}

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
    { x: 52, z: 0.0, spawnType: 'road', kind: 'ninja' }
  ]
];

const KIND_STATS = {
  ninja: {
    hp: 50,
    speedX: 2.28,
    speedZ: 1.80,
    color: 0x262129,
    markerColor: 0xef4444,
    trimColor: 0x4c1d95,
    damage: 12, // era 18: em dupla derretia o HP rapido demais
    cooldown: 0.95,
    windup: 0.56,
    invulnDuration: 0,
    vulnerableOnlyInCooldown: false,
    scale: 0.96,
    boxSize: [0.92, 1.75, 0.92],
    atkSize: [0.90, 0.81, 0.81]
  },
  ronin: {
    hp: 150,
    speedX: 1.96,
    speedZ: 1.56,
    color: 0x3f3f46,
    markerColor: 0xf97316,
    trimColor: 0xd97706,
    damage: 30,
    cooldown: 0.72,
    windup: 2.2, // ronin trava e telegrafa antes do golpe
    invulnDuration: 1.05,
    vulnerableOnlyInCooldown: true,
    scale: 1.06, // mesmo tamanho do samurai, nem maior nem menor
    boxSize: [1.0, 1.86, 1.0],
    atkSize: [1.45, 1.32, 1.28]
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

    const isNinja = spawn.kind === 'ninja' || spawn.kind === 'ronin';
    const limbs = isNinja ? dummyLimbs() : buildEnemyFigure(group, stats, mat);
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

    const entity = {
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
    if (spawn.kind === 'ronin') {
      const attach = () => attachNinjaModel(entity, roninTemplate, roninClips, 1.0);
      if (roninTemplate) attach();
      else roninWaiters.push(() => { if (enemies.includes(entity)) attach(); });
    } else if (isNinja) {
      if (ninjaTemplate) attachNinjaModel(entity);
      else ninjaWaiters.push(() => { if (enemies.includes(entity)) attachNinjaModel(entity); });
    }
    return entity;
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
    enemy.deathDuration = enemy.actions && enemy.actions.death
      ? enemy.actions.death.getClip().duration / 1.6 + 0.5 // clipe inteiro + corpo no chao
      : DEATH_ANIM_DURATION;
    enemy.deathTimer = enemy.deathDuration;
    if (enemy.mixer) playNinja(enemy, 'death', 0.08);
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
    clearEnemies(); currentWave = 0; // sem ondas: ninjas nascem por ponto no mapa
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

    if (enemy.mixer) {
      enemy.mixer.update(dt);
    } else {
      enemy.mesh.rotation.z = (Math.PI / 2.6) * eased;
      enemy.mesh.position.y = THREE.MathUtils.lerp(enemy.baseY, fallY, eased);
    }

    if (enemy.deathTimer === 0) {
      enemy.deathFinished = true;
      if (!enemy.mixer) {
        enemy.mesh.rotation.z = Math.PI / 2.6;
        enemy.mesh.position.y = fallY;
      }
      enemy.hurtbox.makeEmpty();
      enemy.hurtboxHelper.visible = false;
      // corpo fica caido no chao (antes sumia de repente)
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

      if (enemy.mixer && enemy.ai !== 'dead') {
        if (enemy.droppingFromRoof) playNinja(enemy, 'jump');
        else if (enemy.hurtFeedbackTimer > 0.12) playNinja(enemy, 'impact', 0.05);
        else if (enemy.ai === 'windup') playNinja(enemy, enemy.kind === 'ronin' ? 'idle' : 'attack', 0.08);
        else if (enemy.ai === 'attack') {
          if (enemy.prevAi !== 'attack' && enemy.kind === 'ronin' && enemy.actions.attack) {
            playNinja(enemy, 'attack', 0.05);
            enemy.actions.attack.time = enemy.actions.attack.getClip().duration * 0.4;
          } else playNinja(enemy, 'attack', 0.08);
        }
        else if (enemy.ai === 'chase' || enemy.emergingFromAlley) playNinja(enemy, 'walk');
        else playNinja(enemy, 'idle');
        enemy.mixer.update(dt);
        enemy.prevAi = enemy.ai;
      }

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

      if (enemy.ai === 'chase' && !(enemy.kind === 'ronin' && (dist > 14 || playerMesh.position.z > -182))) {
        aimEnemyToward(enemy, diffX, diffZ, dt, 12);

        if (dist <= (enemy.kind === 'ronin' ? 1.95 : 1.25)) { // ninja chega mais perto antes de atacar
          enemy.ai = 'windup';
          enemy.attackDirX = enemy.dirX;
          enemy.attackDirZ = enemy.dirZ;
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
        if (Math.abs(enemy.mesh.position.z + 66) < 2.2 && Math.abs(enemy.mesh.position.x + 12) > 1.9 && Math.abs(enemy.mesh.position.x - 8) > 1.9) {
          enemy.mesh.position.z = enemy.mesh.position.z > -66 ? -63.8 : -68.2;
        }
        for (const [cx, cz, cr] of (window.__colisores || [])) {
          const ddx = enemy.mesh.position.x - cx, ddz = enemy.mesh.position.z - cz;
          const dd = Math.hypot(ddx, ddz), min = cr + 0.35;
          if (dd > 0.001 && dd < min) { enemy.mesh.position.x = cx + ddx / dd * min; enemy.mesh.position.z = cz + ddz / dd * min; }
        }
      } else if (enemy.ai === 'windup') {
        if (enemy.kind !== 'ronin') aimEnemyToward(enemy, diffX, diffZ, dt, 8); // ronin trava a rotacao no windup/ataque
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
          try { const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)()); const t0 = AC.currentTime; const o = AC.createOscillator(); const g = AC.createGain(); const f = AC.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime((enemy.kind === 'ronin' ? 95 : 230), t0); o.frequency.exponentialRampToValueAtTime((enemy.kind === 'ronin' ? 95 : 230) * 0.55, t0 + 0.28); f.type = 'bandpass'; f.frequency.value = (enemy.kind === 'ronin' ? 95 : 230) * 3.2; f.Q.value = 1.1; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.85, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32); o.connect(f); f.connect(g); g.connect(saidaAudio()); o.start(t0); o.stop(t0 + 0.35); } catch (e) {}
          enemy.timer = enemy.kind === 'ronin' ? 0.45 : 0.24;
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
      if (enemy.ninjaMats) {
        const hex = enemy.hitFlash > 0 ? 0x8a6d00
          : enemy.ai === 'windup' ? 0x5a2a00
          : enemy.ai === 'attack' ? 0x5a0000 : null;
        // Kit sem textura: base sem emissive (cinza chapado lavava
        // as cores); so os flashes de estado acendem.
        for (const m of enemy.ninjaMats) m.emissive.setHex(hex ?? (m.map ? 0x333333 : 0x000000));
      }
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
    return 'playing'; // sem ondas
  }

  function spawnExtra(x, z, kind = 'ninja') {
    for (let i = 0; i < (kind === 'ronin' ? 1 : 2); i++) {
      enemies.push(createEnemyEntity({ x: x + i * 3 - 1.5, z, spawnType: 'road', kind }));
    }
  }
  return {
    enemies,
    spawnExtra,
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
