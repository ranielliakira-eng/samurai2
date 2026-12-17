import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

export const ATTACK_DURATION = 0.22;
export const COMBO_WINDOW_DURATION = 0.55;

export function createPlayerSystem(scene) {
  const armorRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.25 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.7 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.22, metalness: 0.85 });
  const darkClothMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf3c69f, roughness: 0.72 });
  const whiteSashMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.7 });

  const playerMesh = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  const upperBodyGroup = new THREE.Group();

  // Quadril, faixa e saia de placas (Kusazuri)
  const hipCore = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.24, 14), darkClothMat);
  hipCore.position.set(0, -0.24, 0);

  const sashRing = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.13, 16), whiteSashMat);
  sashRing.position.set(0, -0.18, 0);

  function createKusazuriPlate(zPos) {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.32, 10, 1, false, -0.8, 1.6),
      armorRedMat
    );
    plate.rotation.y = Math.PI / 2;
    const trim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.223, 0.225, 0.05, 10, 1, true, -0.8, 1.6),
      goldTrimMat
    );
    trim.rotation.y = Math.PI / 2;
    trim.position.y = -0.14;
    g.add(plate, trim);
    g.position.set(0.02, -0.38, zPos);
    return g;
  }

  const skirtL = createKusazuriPlate(-0.26);
  const skirtR = createKusazuriPlate(0.26);

  // Tronco curvo (Do)
  const torsoShell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.64, 14), armorRedMat);
  torsoShell.scale.set(0.92, 1, 1.12);
  torsoShell.position.set(0, 0.16, 0);

  const ribGold1 = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.345, 0.06, 14), goldTrimMat);
  ribGold1.scale.set(0.94, 1, 1.14);
  ribGold1.position.set(0, 0.28, 0);

  const ribGold2 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.06, 14), goldTrimMat);
  ribGold2.scale.set(0.94, 1, 1.14);
  ribGold2.position.set(0, 0.06, 0);

  // Cabeça, Menpo e Kabuto com chifres Kuwagata
  const headGroup = new THREE.Group();
  headGroup.position.set(0.02, 0.66, 0);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 14), skinMat);
  const menpoShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.255, 14, 12, 0, Math.PI, 0.45, 1.1),
    armorRedMat
  );
  menpoShell.rotation.y = -Math.PI / 2;
  menpoShell.position.set(0.02, -0.02, 0);

  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), darkClothMat);
  eyeLeft.position.set(0.22, 0.04, -0.08);
  const eyeRight = eyeLeft.clone();
  eyeRight.position.z = 0.08;

  const kabutoBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    armorRedMat
  );
  kabutoBowl.position.set(-0.02, 0.05, 0);

  const neckGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.39, 0.22, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9),
    armorRedMat
  );
  neckGuard.position.set(-0.06, -0.08, 0);
  neckGuard.rotation.z = 0.25;

  function createCrescentHorn(sideSign) {
    const hornGroup = new THREE.Group();
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.22, 10), silverMat);
    lower.position.set(0.05, 0.08, 0);
    lower.rotation.z = -0.55;

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.24, 10), silverMat);
    upper.position.set(0.14, 0.24, sideSign * 0.03);
    upper.rotation.z = 0.25;
    upper.rotation.x = sideSign * -0.22;

    hornGroup.add(lower, upper);
    hornGroup.position.set(0.22, 0.12, sideSign * 0.08);
    return hornGroup;
  }

  const hornL = createCrescentHorn(-1);
  const hornR = createCrescentHorn(1);
  const centerCrest = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), goldTrimMat);
  centerCrest.position.set(0.24, 0.14, 0);

  headGroup.add(headSphere, menpoShell, eyeLeft, eyeRight, kabutoBowl, neckGuard, hornL, hornR, centerCrest);

  // Pernas articuladas
  function createSamuraiLeg(zOffset) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(0, -0.3, zOffset);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.3, 12), darkClothMat);
    thigh.position.set(0, -0.14, 0);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.29, 0);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), armorRedMat);
    kneeCap.position.set(0.04, 0, 0);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.3, 12), armorRedMat);
    shin.position.set(0, -0.15, 0);

    const shinGold = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.1, 0.05, 12), goldTrimMat);
    shinGold.position.set(0, -0.22, 0);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.16, 6, 10), darkClothMat);
    foot.rotation.z = Math.PI / 2;
    foot.position.set(0.07, -0.31, 0);

    kneePivot.add(kneeCap, shin, shinGold, foot);
    hipPivot.add(thigh, kneePivot);
    return { hipPivot, kneePivot };
  }

  const leftLeg = createSamuraiLeg(-0.18);
  const rightLeg = createSamuraiLeg(0.18);

  // Braços com ombreiras (Sode)
  function createSamuraiArm(zOffset, sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(0, 0.38, zOffset);

    const sode = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.21, 0.28, 12, 1, false, -0.9, 1.8),
      armorRedMat
    );
    sode.rotation.y = Math.PI / 2;
    sode.position.set(0, -0.02, sideSign * 0.08);
    sode.rotation.x = sideSign * -0.25;

    const sodeGold = new THREE.Mesh(
      new THREE.CylinderGeometry(0.213, 0.215, 0.045, 12, 1, true, -0.9, 1.8),
      goldTrimMat
    );
    sodeGold.rotation.y = Math.PI / 2;
    sodeGold.position.set(0, -0.14, sideSign * 0.11);
    sodeGold.rotation.x = sideSign * -0.25;

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.24, 10), darkClothMat);
    upperArm.position.set(0, -0.12, 0);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.24, 0);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.24, 10), armorRedMat);
    forearm.position.set(0, -0.12, 0);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat);
    hand.position.set(0, -0.25, 0);

    elbowPivot.add(forearm, hand);
    shoulderPivot.add(sode, sodeGold, upperArm, elbowPivot);
    return { shoulderPivot, elbowPivot };
  }

  const leftArm = createSamuraiArm(-0.38, -1);
  const rightArm = createSamuraiArm(0.38, 1);

  // Bainha e Katana com rastro de corte
  const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.96, 10), armorRedMat);
  sheath.rotation.z = Math.PI / 2;
  sheath.position.set(-0.22, -0.22, -0.36);
  sheath.rotation.y = -0.32;
  sheath.rotation.x = -0.22;

  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.12, -0.24, 0.42);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.34, 10), armorRedMat);
  hilt.rotation.z = Math.PI / 2;
  hilt.position.set(-0.14, 0, 0);

  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.035, 14), goldTrimMat);
  tsuba.rotation.z = Math.PI / 2;
  tsuba.position.set(0.04, 0, 0);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.025, 0.075), silverMat);
  blade.position.set(0.81, 0, 0);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), silverMat);
  tip.rotation.z = -Math.PI / 2;
  tip.rotation.x = Math.PI / 4;
  tip.position.set(1.62, 0, 0);

  const slashTrailMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  const slashTrail = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.72, 20, 1, -0.8, 1.6),
    slashTrailMat
  );
  slashTrail.rotation.x = Math.PI / 2;
  slashTrail.position.set(0.28, 0, 0);

  swordPivot.add(hilt, tsuba, blade, tip, slashTrail);
  rightArm.elbowPivot.add(swordPivot);

  upperBodyGroup.add(torsoShell, ribGold1, ribGold2, headGroup, leftArm.shoulderPivot, rightArm.shoulderPivot);
  pelvisGroup.add(hipCore, sashRing, skirtL, skirtR, leftLeg.hipPivot, rightLeg.hipPivot, sheath, upperBodyGroup);
  playerMesh.add(pelvisGroup);
  scene.add(playerMesh);

  const state = {
    hp: 100,
    facingX: 1,
    facingZ: 0,
    vy: 0,
    grounded: true,
    attackTime: 0,
    comboStep: 0,
    comboWindowTimer: 0,
    comboQueued: false,
    attackHitApplied: false,
    invuln: 0
  };

  let walkPhase = 0;

  function setFacing(vx, vz) {
    const len = Math.hypot(vx, vz);
    if (len < 0.05) return;
    state.facingX = vx / len;
    state.facingZ = vz / len;
    playerMesh.rotation.y = Math.atan2(-state.facingZ, state.facingX);
  }

  function startComboAttack(step) {
    state.comboStep = step;
    state.attackTime = ATTACK_DURATION;
    state.comboWindowTimer = COMBO_WINDOW_DURATION;
    state.comboQueued = false;
    state.attackHitApplied = false;
  }

  function requestAttack() {
    if (state.attackTime <= 0) {
      const nextStep = state.comboWindowTimer > 0 && state.comboStep < 3
        ? state.comboStep + 1
        : 1;
      startComboAttack(nextStep);
    } else if (state.comboStep < 3) {
      state.comboQueued = true;
    }
  }

  function updateMovement(dt, dirX, dirZ, moveSpeedX, moveSpeedZ, floorY) {
    const isMoving = Math.hypot(dirX, dirZ) > 0.12;
    if (isMoving) {
      setFacing(dirX, dirZ);
    }

    playerMesh.position.x = THREE.MathUtils.clamp(
      playerMesh.position.x + dirX * moveSpeedX * dt,
      WORLD_BOUNDS.minX,
      WORLD_BOUNDS.maxX
    );
    playerMesh.position.z = THREE.MathUtils.clamp(
      playerMesh.position.z + dirZ * moveSpeedZ * dt,
      WORLD_BOUNDS.minZ,
      WORLD_BOUNDS.maxZ
    );

    if (!state.grounded) {
      state.vy -= 24 * dt;
      playerMesh.position.y += state.vy * dt;
      if (playerMesh.position.y <= floorY) {
        playerMesh.position.y = floorY;
        state.vy = 0;
        state.grounded = true;
      }
    } else if (playerMesh.position.y !== floorY && state.hp > 0) {
      playerMesh.position.y = floorY;
    }

    return isMoving;
  }

  function updatePose(dt, isMoving, isMounted) {
    const isAttacking = state.attackTime > 0;
    const progress = isAttacking ? 1 - Math.max(0, state.attackTime / ATTACK_DURATION) : 0;

    if (isAttacking) {
      slashTrailMat.opacity = Math.sin(progress * Math.PI) * (state.comboStep === 3 ? 0.9 : 0.65);
      slashTrailMat.color.setHex(state.comboStep === 3 ? 0xfef08a : 0xe0f2fe);
    } else {
      slashTrailMat.opacity = 0;
    }

    if (isMounted) {
      pelvisGroup.position.y = 0.04;
      leftLeg.hipPivot.rotation.z = 0.42;
      leftLeg.kneePivot.rotation.z = -0.68;
      rightLeg.hipPivot.rotation.z = 0.42;
      rightLeg.kneePivot.rotation.z = -0.68;
    } else if (!state.grounded) {
      pelvisGroup.position.y = 0.05;
      leftLeg.hipPivot.rotation.z = -0.45;
      leftLeg.kneePivot.rotation.z = -0.55;
      rightLeg.hipPivot.rotation.z = 0.35;
      rightLeg.kneePivot.rotation.z = -0.35;
    } else if (isMoving) {
      walkPhase += dt * 8.5;
      const step = Math.sin(walkPhase);
      pelvisGroup.position.y = -0.05 + Math.abs(step) * 0.03;
      leftLeg.hipPivot.rotation.z = step * 0.34;
      leftLeg.kneePivot.rotation.z = -0.25 - Math.max(0, -step) * 0.35;
      rightLeg.hipPivot.rotation.z = -step * 0.34;
      rightLeg.kneePivot.rotation.z = -0.25 - Math.max(0, step) * 0.35;
    } else {
      pelvisGroup.position.y = -0.06 + Math.sin(performance.now() * 0.0035) * 0.02;
      leftLeg.hipPivot.rotation.z = -0.24;
      leftLeg.kneePivot.rotation.z = -0.26;
      rightLeg.hipPivot.rotation.z = 0.26;
      rightLeg.kneePivot.rotation.z = -0.28;
    }

    if (!isAttacking) {
      upperBodyGroup.rotation.y = isMoving ? 0.14 : 0.22;
      upperBodyGroup.rotation.z = isMoving ? -0.07 : -0.03;

      leftArm.shoulderPivot.rotation.z = -0.28;
      leftArm.shoulderPivot.rotation.x = 0.15;
      leftArm.elbowPivot.rotation.z = -0.55;

      rightArm.shoulderPivot.rotation.z = isMounted ? -0.45 : -0.38;
      rightArm.shoulderPivot.rotation.x = isMounted ? -0.25 : -0.15;
      rightArm.elbowPivot.rotation.z = isMounted ? -0.85 : -0.7;

      // Mantém a katana mais próxima do eixo do braço e apontando levemente para trás/baixo em repouso
      swordPivot.rotation.set(0.15, 0.1, isMounted ? -1.15 : -0.85);
      return;
    }

    if (state.comboStep === 1) {
      // Corte de cima para baixo
      upperBodyGroup.rotation.y = -0.18 + progress * 0.42;
      upperBodyGroup.rotation.z = -0.24 * Math.sin(progress * Math.PI);
      rightArm.shoulderPivot.rotation.z = -1.25 + progress * 1.65;
      rightArm.elbowPivot.rotation.z = -0.15;
      leftArm.shoulderPivot.rotation.z = -0.95 + progress * 1.3;
      leftArm.elbowPivot.rotation.z = -0.2;
      swordPivot.rotation.set(0, 0.15, -0.95 + progress * 1.55);
    } else if (state.comboStep === 2) {
      // Corte de lado
      upperBodyGroup.rotation.y = -0.65 + progress * 1.35;
      upperBodyGroup.rotation.z = -0.08;
      rightArm.shoulderPivot.rotation.z = -0.45;
      rightArm.elbowPivot.rotation.z = -0.12;
      leftArm.shoulderPivot.rotation.z = -0.22;
      leftArm.elbowPivot.rotation.z = -0.25;
      swordPivot.rotation.set(0, -1.2 + progress * 2.35, 0.1);
    } else {
      // Estocada para frente
      const thrust = Math.sin(progress * Math.PI);
      upperBodyGroup.rotation.y = 0.08 * thrust;
      upperBodyGroup.rotation.z = -0.18 * thrust;
      rightArm.shoulderPivot.rotation.z = -0.25 - 0.55 * thrust;
      rightArm.elbowPivot.rotation.z = -0.05;
      leftArm.shoulderPivot.rotation.z = -0.15 - 0.35 * thrust;
      leftArm.elbowPivot.rotation.z = -0.15;
      swordPivot.rotation.set(0, 0.35 * thrust, 0);
    }
  }

  function updateTimersAndVisuals(dt, gameOver) {
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    armorRedMat.color.setHex(state.invuln > 0 ? 0xfca5a5 : 0xb91c1c);

    if (gameOver) {
      playerMesh.scale.set(1, 1, 1);
      slashTrailMat.opacity = 0;
      swordPivot.rotation.set(0.2, 0.28, -0.35);
      return;
    }

    playerMesh.scale.set(1, 1, 1);

    if (state.attackTime > 0) {
      state.attackTime = Math.max(0, state.attackTime - dt);
      if (state.attackTime === 0 && state.comboQueued && state.comboStep < 3) {
        startComboAttack(state.comboStep + 1);
      }
    } else if (state.comboWindowTimer > 0) {
      state.comboWindowTimer = Math.max(0, state.comboWindowTimer - dt);
      if (state.comboWindowTimer === 0) {
        state.comboStep = 0;
      }
    }
  }

  function reset() {
    state.hp = 100;
    state.facingX = 1;
    state.facingZ = 0;
    state.vy = 0;
    state.grounded = true;
    state.attackTime = 0;
    state.comboStep = 0;
    state.comboWindowTimer = 0;
    state.comboQueued = false;
    state.attackHitApplied = false;
    state.invuln = 0;
    walkPhase = 0;

    playerMesh.position.set(0, 0.9, 0);
    playerMesh.rotation.set(0, 0, 0);
    playerMesh.scale.set(1, 1, 1);
    pelvisGroup.position.set(0, 0, 0);
    upperBodyGroup.rotation.set(0, 0, 0);
    swordPivot.rotation.set(0.2, 0.28, -0.35);
    slashTrailMat.opacity = 0;
  }

  return {
    mesh: playerMesh,
    state,
    setFacing,
    requestAttack,
    updateMovement,
    updatePose,
    updateTimersAndVisuals,
    reset
  };
}
