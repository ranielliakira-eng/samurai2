import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

export const ATTACK_DURATION = 0.28;
export const COMBO_WINDOW_DURATION = 0.65;

export function createPlayerSystem(scene) {
  const armorRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38, metalness: 0.28 });
  const armorDeepMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.45, metalness: 0.22 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.75 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.18, metalness: 0.9 });
  const darkClothMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf3c69f, roughness: 0.72 });
  const whiteSashMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.78 });

  const playerMesh = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  const upperBodyGroup = new THREE.Group();

  // Nota de orientação local do samurai:
  // +X = frente do personagem (para onde o rosto e o ataque olham)
  // -X = trás do personagem (onde fica a nuca e o shikoro)
  // +Z / -Z = lados esquerdo e direito

  // 1. Quadril, faixa (Obi) e saia de placas (Kusazuri)
  const hipCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.22, 16), darkClothMat);
  hipCore.position.set(0, -0.24, 0);

  const sashRing = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.13, 18), whiteSashMat);
  sashRing.position.set(0, -0.18, 0);

  const sashAccent = new THREE.Mesh(new THREE.CylinderGeometry(0.362, 0.362, 0.035, 18), goldTrimMat);
  sashAccent.position.set(0, -0.18, 0);

  const sashKnotL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.08), whiteSashMat);
  sashKnotL.position.set(-0.04, -0.19, -0.37);
  sashKnotL.rotation.y = 0.25;

  const sashKnotR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.08), whiteSashMat);
  sashKnotR.position.set(-0.04, -0.19, 0.37);
  sashKnotR.rotation.y = -0.25;

  function createKusazuriPlate(zPos, tiltZ) {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.21, 0.31, 12, 1, false, -0.8, 1.6),
      armorRedMat
    );
    plate.rotation.y = Math.PI / 2;

    const midRib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.192, 0.028, 12, 1, true, -0.8, 1.6),
      armorDeepMat
    );
    midRib.rotation.y = Math.PI / 2;
    midRib.position.y = -0.02;

    const trim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.213, 0.215, 0.045, 12, 1, true, -0.8, 1.6),
      goldTrimMat
    );
    trim.rotation.y = Math.PI / 2;
    trim.position.y = -0.135;

    g.add(plate, midRib, trim);
    g.position.set(0.02, -0.35, zPos);
    g.rotation.z = tiltZ;
    return g;
  }

  const skirtL = createKusazuriPlate(-0.26, 0.08);
  const skirtR = createKusazuriPlate(0.26, 0.08);

  // 2. Tronco couraçado (Do)
  const torsoShell = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.345, 0.62, 16), armorRedMat);
  torsoShell.scale.set(0.92, 1, 1.12);
  torsoShell.position.set(0, 0.16, 0);

  const chestPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.24, 14, 1, false, -0.95, 1.9),
    armorDeepMat
  );
  chestPlate.rotation.y = Math.PI / 2;
  chestPlate.scale.set(0.95, 1, 1.12);
  chestPlate.position.set(0.03, 0.24, 0);

  const ribGold1 = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.335, 0.048, 16), goldTrimMat);
  ribGold1.scale.set(0.95, 1, 1.14);
  ribGold1.position.set(0, 0.34, 0);

  const ribGold2 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.048, 16), goldTrimMat);
  ribGold2.scale.set(0.95, 1, 1.14);
  ribGold2.position.set(0, 0.14, 0);

  const ribGold3 = new THREE.Mesh(new THREE.CylinderGeometry(0.352, 0.36, 0.05, 16), goldTrimMat);
  ribGold3.scale.set(0.95, 1, 1.14);
  ribGold3.position.set(0, -0.06, 0);

  // 3. Cabeça, Menpo e Kabuto com Shikoro realmente atrás (-X)
  const headGroup = new THREE.Group();
  headGroup.position.set(0.02, 0.64, 0);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 14), skinMat);

  // Menpo na frente (+X)
  const menpoShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.242, 14, 12, -Math.PI * 0.45, Math.PI * 0.9, 0.48, 1.05),
    armorDeepMat
  );
  menpoShell.position.set(0.02, -0.02, 0);

  const menpoGold = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.16), goldTrimMat);
  menpoGold.position.set(0.23, -0.06, 0);

  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), darkClothMat);
  eyeLeft.position.set(0.21, 0.04, -0.075);
  const eyeRight = eyeLeft.clone();
  eyeRight.position.z = 0.075;

  const kabutoBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    armorRedMat
  );
  kabutoBowl.position.set(-0.02, 0.05, 0);

  const kabutoGoldBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.295, 0.04, 18, 1, true),
    goldTrimMat
  );
  kabutoGoldBand.position.set(-0.02, 0.07, 0);

  const tehenRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 8, 14), goldTrimMat);
  tehenRing.rotation.x = Math.PI / 2;
  tehenRing.position.set(-0.02, 0.33, 0);

  // Shikoro (protetor de nuca): arco centrado em -X (trás)
  const neckGuardUpper = new THREE.Mesh(
    new THREE.SphereGeometry(0.315, 16, 8, Math.PI * 0.62, Math.PI * 0.76, Math.PI * 0.45, Math.PI * 0.22),
    armorRedMat
  );
  neckGuardUpper.position.set(-0.02, 0.02, 0);

  const neckGuardLower = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 16, 8, Math.PI * 0.62, Math.PI * 0.76, Math.PI * 0.58, Math.PI * 0.24),
    armorDeepMat
  );
  neckGuardLower.position.set(-0.03, -0.02, 0);

  // Fukigaeshi simétricos nas laterais frontais
  const fukigaeshiL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.022), armorRedMat);
  fukigaeshiL.position.set(0.15, 0.01, -0.25);
  fukigaeshiL.rotation.y = -0.38;
  fukigaeshiL.rotation.z = -0.12;

  const fukigaeshiR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.022), armorRedMat);
  fukigaeshiR.position.set(0.15, 0.01, 0.25);
  fukigaeshiR.rotation.y = 0.38;
  fukigaeshiR.rotation.z = -0.12;

  function createCrescentHorn(sideSign) {
    const hornGroup = new THREE.Group();
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.05, 0.21, 10), silverMat);
    lower.position.set(0.05, 0.08, 0);
    lower.rotation.z = -0.55;

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.026, 0.23, 10), silverMat);
    upper.position.set(0.14, 0.23, sideSign * 0.03);
    upper.rotation.z = 0.25;
    upper.rotation.x = sideSign * -0.22;

    hornGroup.add(lower, upper);
    hornGroup.position.set(0.22, 0.13, sideSign * 0.08);
    return hornGroup;
  }

  const hornL = createCrescentHorn(-1);
  const hornR = createCrescentHorn(1);
  const centerCrest = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), goldTrimMat);
  centerCrest.position.set(0.24, 0.14, 0);

  headGroup.add(
    headSphere,
    menpoShell,
    menpoGold,
    eyeLeft,
    eyeRight,
    kabutoBowl,
    kabutoGoldBand,
    tehenRing,
    neckGuardUpper,
    neckGuardLower,
    fukigaeshiL,
    fukigaeshiR,
    hornL,
    hornR,
    centerCrest
  );

  // 4. Pernas articuladas
  function createSamuraiLeg(zOffset) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(0, -0.3, zOffset);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.29, 12), darkClothMat);
    thigh.position.set(0, -0.14, 0);

    const thighGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.135, 0.14, 12, 1, false, -0.7, 1.4),
      armorDeepMat
    );
    thighGuard.rotation.y = Math.PI / 2;
    thighGuard.position.set(0.02, -0.14, 0);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.28, 0);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), armorRedMat);
    kneeCap.position.set(0.04, 0, 0);

    const kneeGold = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldTrimMat);
    kneeGold.position.set(0.11, 0, 0);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.29, 12), armorRedMat);
    shin.position.set(0, -0.145, 0);

    const shinGold1 = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.104, 0.032, 12), goldTrimMat);
    shinGold1.position.set(0, -0.09, 0);

    const shinGold2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.096, 0.036, 12), goldTrimMat);
    shinGold2.position.set(0, -0.22, 0);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.15, 6, 10), whiteSashMat);
    foot.rotation.z = Math.PI / 2;
    foot.position.set(0.07, -0.29, 0);

    kneePivot.add(kneeCap, kneeGold, shin, shinGold1, shinGold2, foot);
    hipPivot.add(thigh, thighGuard, kneePivot);
    return { hipPivot, kneePivot };
  }

  const leftLeg = createSamuraiLeg(-0.17);
  const rightLeg = createSamuraiLeg(0.17);

  // 5. Braços e ombreiras (Sode) viradas para FORA (eixo Z)
  function createSamuraiArm(zOffset, sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(0, 0.36, zOffset);

    const sodeGroup = new THREE.Group();
    sodeGroup.position.set(0, -0.03, sideSign * 0.11);
    sodeGroup.rotation.z = sideSign * -0.18;

    const phiStartSode = sideSign > 0 ? -Math.PI * 0.45 : Math.PI * 0.55;
    const sode = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 0.26, 14, 1, false, phiStartSode, Math.PI * 0.9),
      armorRedMat
    );
    sode.rotation.y = Math.PI / 2;

    const sodeMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.182, 0.184, 0.028, 14, 1, true, phiStartSode, Math.PI * 0.9),
      goldTrimMat
    );
    sodeMid.rotation.y = Math.PI / 2;
    sodeMid.position.y = 0.01;

    const sodeGold = new THREE.Mesh(
      new THREE.CylinderGeometry(0.204, 0.206, 0.04, 14, 1, true, phiStartSode, Math.PI * 0.9),
      goldTrimMat
    );
    sodeGold.rotation.y = Math.PI / 2;
    sodeGold.position.y = -0.11;

    sodeGroup.add(sode, sodeMid, sodeGold);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.23, 10), darkClothMat);
    upperArm.position.set(0, -0.115, 0);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.23, 0);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.23, 10), armorRedMat);
    forearm.position.set(0, -0.115, 0);

    const cuffGold = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.08, 0.035, 10), goldTrimMat);
    cuffGold.position.set(0, -0.2, 0);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), skinMat);
    hand.position.set(0, -0.24, 0);

    elbowPivot.add(forearm, cuffGold, hand);
    shoulderPivot.add(sodeGroup, upperArm, elbowPivot);
    return { shoulderPivot, elbowPivot };
  }

  const leftArm = createSamuraiArm(-0.36, -1);
  const rightArm = createSamuraiArm(0.36, 1);

  // 6. Bainha (Saya) e Katana
  const sheathGroup = new THREE.Group();
  sheathGroup.position.set(-0.18, -0.2, -0.35);
  sheathGroup.rotation.set(-0.22, -0.35, Math.PI / 2);

  const sheathBody = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.9, 10), armorDeepMat);
  const sheathGoldCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.06, 10), goldTrimMat);
  sheathGoldCap.position.y = 0.42;
  const sageoCord = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), cordMat);
  sageoCord.position.y = 0.22;
  sheathGroup.add(sheathBody, sheathGoldCap, sageoCord);

  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.02, -0.22, 0.02);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 10), darkClothMat);
  hilt.rotation.z = Math.PI / 2;
  hilt.position.set(-0.11, 0, 0);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10), goldTrimMat);
  pommel.rotation.z = Math.PI / 2;
  pommel.position.set(-0.25, 0, 0);

  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.03, 14), goldTrimMat);
  tsuba.rotation.z = Math.PI / 2;
  tsuba.position.set(0.04, 0, 0);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.02, 0.06), silverMat);
  blade.position.set(0.69, 0, 0);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), silverMat);
  tip.rotation.z = -Math.PI / 2;
  tip.rotation.x = Math.PI / 4;
  tip.position.set(1.38, 0, 0);

  const slashTrailMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  const slashTrail = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.38, 18, 1, -0.65, 1.3),
    slashTrailMat
  );
  slashTrail.position.set(0.1, 0, 0);

  swordPivot.add(hilt, pommel, tsuba, blade, tip, slashTrail);
  rightArm.elbowPivot.add(swordPivot);

  upperBodyGroup.add(
    torsoShell,
    chestPlate,
    ribGold1,
    ribGold2,
    ribGold3,
    headGroup,
    leftArm.shoulderPivot,
    rightArm.shoulderPivot
  );
  pelvisGroup.add(
    hipCore,
    sashRing,
    sashAccent,
    sashKnotL,
    sashKnotR,
    skirtL,
    skirtR,
    leftLeg.hipPivot,
    rightLeg.hipPivot,
    sheathGroup,
    upperBodyGroup
  );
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
      slashTrailMat.opacity = Math.sin(progress * Math.PI) * (state.comboStep === 3 ? 0.75 : 0.5);
      slashTrailMat.color.setHex(state.comboStep === 3 ? 0xfef08a : 0xe0f2fe);
    } else {
      slashTrailMat.opacity = 0;
    }

    if (isMounted) {
      pelvisGroup.position.y = 0.02;
      leftLeg.hipPivot.rotation.z = 0.36;
      leftLeg.kneePivot.rotation.z = -0.58;
      rightLeg.hipPivot.rotation.z = 0.36;
      rightLeg.kneePivot.rotation.z = -0.58;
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
      leftLeg.hipPivot.rotation.z = step * 0.36;
      leftLeg.kneePivot.rotation.z = -0.25 - Math.max(0, -step) * 0.36;
      rightLeg.hipPivot.rotation.z = -step * 0.36;
      rightLeg.kneePivot.rotation.z = -0.25 - Math.max(0, step) * 0.36;
    } else {
      pelvisGroup.position.y = -0.06 + Math.sin(performance.now() * 0.0035) * 0.02;
      leftLeg.hipPivot.rotation.z = -0.24;
      leftLeg.kneePivot.rotation.z = -0.26;
      rightLeg.hipPivot.rotation.z = 0.26;
      rightLeg.kneePivot.rotation.z = -0.28;
    }

    if (!isAttacking) {
      const walkSwing = isMoving && !isMounted ? Math.sin(walkPhase) : 0;
      const idleBreath = !isMoving ? Math.sin(performance.now() * 0.0035) * 0.025 : 0;

      upperBodyGroup.rotation.y = isMoving ? walkSwing * 0.1 : 0.14;
      upperBodyGroup.rotation.z = isMoving ? -0.05 - Math.abs(walkSwing) * 0.03 : -0.02;
      headGroup.rotation.y = -upperBodyGroup.rotation.y * 0.5;

      leftArm.shoulderPivot.rotation.z = -0.25 - walkSwing * 0.38 + idleBreath;
      leftArm.shoulderPivot.rotation.x = 0.12;
      leftArm.elbowPivot.rotation.z = -0.48 - Math.max(0, -walkSwing) * 0.25;

      const mountArmZ = isMounted ? -0.34 : -0.28;
      rightArm.shoulderPivot.rotation.z = mountArmZ + walkSwing * 0.34 + idleBreath;
      rightArm.shoulderPivot.rotation.x = isMounted ? -0.14 : -0.08;
      rightArm.elbowPivot.rotation.z = isMounted ? -0.62 : -0.52;

      swordPivot.rotation.set(0, 0.1, 0.25);
      slashTrail.rotation.set(0, 0, 0);
      return;
    }

    if (state.comboStep === 1) {
      slashTrail.rotation.set(0, 0, 0);
      upperBodyGroup.rotation.y = -0.08 + progress * 0.18;
      upperBodyGroup.rotation.z = -0.12 * Math.sin(progress * Math.PI);
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.z = -1.48 + progress * 1.12;
      rightArm.shoulderPivot.rotation.x = 0;
      rightArm.elbowPivot.rotation.z = -0.2;

      leftArm.shoulderPivot.rotation.z = -1.1 + progress * 0.85;
      leftArm.elbowPivot.rotation.z = -0.25;

      swordPivot.rotation.set(0, 0.05, -0.35 + progress * 0.55);
    } else if (state.comboStep === 2) {
      slashTrail.rotation.set(Math.PI / 2, 0, 0);
      upperBodyGroup.rotation.y = -0.55 + progress * 1.15;
      upperBodyGroup.rotation.z = -0.04;
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.z = -0.65;
      rightArm.shoulderPivot.rotation.x = -0.25;
      rightArm.elbowPivot.rotation.z = -0.12;

      leftArm.shoulderPivot.rotation.z = -0.3;
      leftArm.elbowPivot.rotation.z = -0.25;

      swordPivot.rotation.set(0, -1.1 + progress * 2.2, 0.1);
    } else {
      slashTrail.rotation.set(0, Math.PI / 2, 0);
      const thrust = Math.sin(progress * Math.PI);
      upperBodyGroup.rotation.y = 0.04 * thrust;
      upperBodyGroup.rotation.z = -0.1 * thrust;
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.z = -0.55 - 0.25 * thrust;
      rightArm.shoulderPivot.rotation.x = 0;
      rightArm.elbowPivot.rotation.z = -0.05;

      leftArm.shoulderPivot.rotation.z = -0.25 - 0.15 * thrust;
      leftArm.elbowPivot.rotation.z = -0.18;

      swordPivot.rotation.set(0, 0.1 * thrust, 0.25);
    }
  }

  function updateTimersAndVisuals(dt, gameOver) {
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    armorRedMat.color.setHex(state.invuln > 0 ? 0xfca5a5 : 0xb91c1c);

    if (gameOver) {
      playerMesh.scale.set(1, 1, 1);
      slashTrailMat.opacity = 0;
      swordPivot.rotation.set(0, 0.1, 0.25);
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
    headGroup.rotation.set(0, 0, 0);
    swordPivot.rotation.set(0, 0.1, 0.25);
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
