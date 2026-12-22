import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { WORLD_BOUNDS } from './world.js?v=20261222z76';
import { attachKatanaToRightHand } from './katana.js?v=20261222z76';
import { saidaAudio } from './audio.js?v=20261222z76';

// Ninja realista (Tripo + Mixamo): carrega uma vez e clona por inimigo
const NINJA_URL = new URL('../../assets/ninja.glb?v=20261222z76', import.meta.url).href;
let ninjaTemplate = null;
let ninjaClips = {};
const ninjaWaiters = [];
new GLTFLoader().load(NINJA_URL, (gltf) => { window.dispatchEvent(new Event('modelo-carregado'));
  ninjaTemplate = gltf.scene;
  for (const clip of gltf.animations) ninjaClips[clip.name] = clip;
  for (const fn of ninjaWaiters.splice(0)) fn();
}, undefined, (e) => console.error('Falha ao carregar ninja:', e));

const RONIN_URL = new URL('../../assets/ronin.glb?v=20261222z76', import.meta.url).href;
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

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createEnemySystem(scene) {
  const enemies = [];

  function clearEnemies() {
    while (enemies.length > 0) {
      const item = enemies.pop();
      scene.remove(item.mesh);
    }
  }

  function createEnemyEntity(spawn) {
    const stats = KIND_STATS[spawn.kind] || KIND_STATS.ninja;
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: stats.color });

    const limbs = dummyLimbs();
    group.scale.setScalar(stats.scale);

    const safeX = THREE.MathUtils.clamp(spawn.x ?? 12, WORLD_BOUNDS.minX + 1.5, WORLD_BOUNDS.maxX - 1.5);
    const baseY = 0.9 * stats.scale;
    const startY = baseY;
    const startZ = THREE.MathUtils.clamp(spawn.z ?? 0, WORLD_BOUNDS.minZ - 0.3, WORLD_BOUNDS.maxZ - 0.25);

    group.position.set(safeX, startY, startZ);
    scene.add(group);

    const hurtbox = new THREE.Box3();
    const hitbox = new THREE.Box3();
    const initialFacing = safeX >= 0 ? -1 : 1;
    group.rotation.y = initialFacing === 1 ? 0 : Math.PI;

    const entity = {
      kind: spawn.kind,
      mesh: group,
      mat,
      limbs,
      animPhase: Math.random() * Math.PI * 2,
      baseY,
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
      hitbox
    };
    if (spawn.kind === 'ronin') {
      const attach = () => attachNinjaModel(entity, roninTemplate, roninClips, 1.0);
      if (roninTemplate) attach();
      else roninWaiters.push(() => { if (enemies.includes(entity)) attach(); });
    } else {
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
  }

  function limparInimigos() {
    clearEnemies(); // sem ondas: ninjas nascem por ponto no mapa
  }

  function updateEnemies(dt, playerMesh, gameOver) {
    if (gameOver) return;

    for (const enemy of enemies) {
      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.invulnTimer > 0) enemy.invulnTimer = Math.max(0, enemy.invulnTimer - dt);
      if (enemy.hurtFeedbackTimer > 0) enemy.hurtFeedbackTimer = Math.max(0, enemy.hurtFeedbackTimer - dt);

      if (enemy.mixer && enemy.ai !== 'dead') {
        if (enemy.hurtFeedbackTimer > 0.12) playNinja(enemy, 'impact', 0.05);
        else if (enemy.ai === 'windup') playNinja(enemy, enemy.kind === 'ronin' ? 'idle' : 'attack', 0.08);
        else if (enemy.ai === 'attack') {
          if (enemy.prevAi !== 'attack' && enemy.kind === 'ronin' && enemy.actions.attack) {
            playNinja(enemy, 'attack', 0.05);
            enemy.actions.attack.time = enemy.actions.attack.getClip().duration * 0.4;
          } else playNinja(enemy, 'attack', 0.08);
        }
        else if (enemy.ai === 'chase') playNinja(enemy, 'walk');
        else playNinja(enemy, 'idle');
        enemy.mixer.update(dt);
        enemy.prevAi = enemy.ai;
      }

      if (enemy.hp <= 0 || enemy.ai === 'dead') {
        enemy.hitbox.makeEmpty();
        updateDeathAnimation(enemy, dt);
        continue;
      }

      const { bodyRoot, leftLeg, rightLeg, leftArm, rightArm, swordGroup } = enemy.limbs;
      enemy.animPhase += dt * 10;
      animateRibbons(enemy);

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
      } else {
        enemy.mat.color.setHex(enemy.baseColor);
      }
    }
  }

  function getAliveCount() {
    return enemies.filter((e) => e.hp > 0 && e.ai !== 'dead').length;
  }

  function spawnExtra(x, z, kind = 'ninja') {
    for (let i = 0; i < (kind === 'ronin' ? 1 : 2); i++) {
      enemies.push(createEnemyEntity({ x: x + i * 3 - 1.5, z, kind }));
    }
  }
  return {
    enemies,
    spawnExtra,
    limparInimigos,
    startEnemyDeath,
    updateEnemies,
    updateVisuals,
    getAliveCount,
  };
}
