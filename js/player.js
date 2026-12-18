import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

export const ATTACK_DURATION = 0.28;
export const COMBO_WINDOW_DURATION = 0.65;

export function createPlayerSystem(scene) {
  const armorRedMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.34, metalness: 0.3 });
  const armorDeepMat = new THREE.MeshStandardMaterial({ color: 0x781414, roughness: 0.42, metalness: 0.25 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xeba007, roughness: 0.24, metalness: 0.82 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.14, metalness: 0.94 });
  const darkClothMat = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf3c69f, roughness: 0.7 });
  const whiteSashMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.75 });

  const playerMesh = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  const upperBodyGroup = new THREE.Group();

  // Orientação padrão do modelo:
  // Frente = +Z (em direção à câmera quando rotation.y = 0)
  // Trás (nuca) = -Z
  // Esquerda = -X, Direita = +X

  // 1. Quadril, faixa branca (Obi) e saia de placas (Kusazuri) em 3 níveis
  const hipCore = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.26, 0.22, 16), darkClothMat);
  hipCore.position.set(0, -0.23, 0);

  const sashRing = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.325, 0.115, 20), whiteSashMat);
  sashRing.position.set(0, -0.17, 0);

  const sashAccent = new THREE.Mesh(new THREE.CylinderGeometry(0.332, 0.332, 0.026, 20), goldTrimMat);
  sashAccent.position.set(0, -0.17, 0);

  const sashKnotL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.105, 0.11), whiteSashMat);
  sashKnotL.position.set(-0.34, -0.18, -0.02);

  const sashKnotR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.105, 0.11), whiteSashMat);
  sashKnotR.position.set(0.34, -0.18, -0.02);

  function createKusazuriPlate(xPos, zPos, yRot, arcStart, arcLen) {
    const g = new THREE.Group();
    const t1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.158, 0.08, 12, 1, false, arcStart, arcLen),
      armorRedMat
    );
    t1.position.y = 0.065;

    const t2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.174, 0.08, 12, 1, false, arcStart, arcLen),
      armorRedMat
    );
    t2.position.y = -0.015;

    const t3 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.176, 0.192, 0.085, 12, 1, false, arcStart, arcLen),
      armorRedMat
    );
    t3.position.y = -0.095;

    const g1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.162, 0.018, 12, 1, true, arcStart, arcLen),
      goldTrimMat
    );
    g1.position.y = 0.025;

    const g2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.176, 0.178, 0.018, 12, 1, true, arcStart, arcLen),
      goldTrimMat
    );
    g2.position.y = -0.055;

    const g3 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.194, 0.196, 0.024, 12, 1, true, arcStart, arcLen),
      goldTrimMat
    );
    g3.position.y = -0.135;

    g.add(t1, t2, t3, g1, g2, g3);
    g.position.set(xPos, -0.31, zPos);
    g.rotation.y = yRot;
    return g;
  }

  const skirtL = createKusazuriPlate(-0.225, 0.02, 0.15, -0.75, 1.5);
  const skirtR = createKusazuriPlate(0.225, 0.02, -0.15, -0.75, 1.5);
  const frontKusazuri = createKusazuriPlate(0, 0.155, 0, -0.55, 1.1);
  const backKusazuri = createKusazuriPlate(0, -0.145, Math.PI, -0.6, 1.2);

  // 2. Tronco couraçado (Do) em camadas lamelares horizontais
  const torsoShell = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.315, 0.58, 18), armorRedMat);
  torsoShell.scale.set(1.1, 1, 0.9);
  torsoShell.position.set(0, 0.15, 0);

  const chestLamella = new THREE.Mesh(
    new THREE.CylinderGeometry(0.298, 0.32, 0.24, 14, 1, false, -0.9, 1.8),
    armorDeepMat
  );
  chestLamella.scale.set(1.11, 1, 0.93);
  chestLamella.position.set(0, 0.21, 0.025);

  const backLamella = new THREE.Mesh(
    new THREE.CylinderGeometry(0.298, 0.32, 0.26, 14, 1, false, Math.PI - 0.85, 1.7),
    armorDeepMat
  );
  backLamella.scale.set(1.11, 1, 0.93);
  backLamella.position.set(0, 0.18, -0.02);

  const ribY = [0.34, 0.24, 0.14, 0.04, -0.06, -0.12];
  const torsoRibs = ribY.map((yPos, idx) => {
    const rTop = 0.295 + idx * 0.005;
    const rBot = rTop + 0.006;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, idx === 0 || idx === ribY.length - 1 ? 0.036 : 0.024, 18),
      goldTrimMat
    );
    band.scale.set(1.12, 1, 0.93);
    band.position.set(0, yPos, 0);
    return band;
  });

  // 3. Cabeça, máscara Menpo e capacete Kabuto (frente = +Z, nuca = -Z)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.61, 0.02);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.222, 16, 14), skinMat);

  const menpoMask = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 14, 12, -Math.PI * 0.44, Math.PI * 0.88, 0.52, 1.0),
    armorRedMat
  );
  menpoMask.position.set(0, -0.025, 0.02);

  const menpoJawGold = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.026, 0.052), goldTrimMat);
  menpoJawGold.position.set(0, -0.088, 0.218);

  const menpoMustache = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.02, 0.048), armorDeepMat);
  menpoMustache.position.set(0, -0.032, 0.225);

  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), whiteSashMat);
  eyeLeft.position.set(-0.072, 0.035, 0.202);
  const eyeRight = eyeLeft.clone();
  eyeRight.position.x = 0.072;

  const browLeft = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.042), armorDeepMat);
  browLeft.position.set(-0.072, 0.065, 0.208);
  browLeft.rotation.z = -0.18;
  const browRight = browLeft.clone();
  browRight.position.x = 0.072;
  browRight.rotation.z = 0.18;

  const kabutoBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.272, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
    armorRedMat
  );
  kabutoBowl.position.set(0, 0.05, -0.015);

  const kabutoGoldBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.277, 0.282, 0.036, 18, 1, true),
    goldTrimMat
  );
  kabutoGoldBand.position.set(0, 0.07, -0.015);

  const tehenRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 8, 14), goldTrimMat);
  tehenRing.rotation.x = Math.PI / 2;
  tehenRing.position.set(0, 0.31, -0.015);

  // Shikoro (protetor de nuca) estritamente atrás (-Z)
  const neckGuardUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.262, 0.292, 0.085, 16, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    armorRedMat
  );
  neckGuardUpper.position.set(0, 0.01, -0.015);
  neckGuardUpper.rotation.x = -0.14;

  const neckGuardLower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.292, 0.322, 0.085, 16, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    armorDeepMat
  );
  neckGuardLower.position.set(0, -0.065, -0.025);
  neckGuardLower.rotation.x = -0.18;

  const neckGoldTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.323, 0.325, 0.022, 16, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    goldTrimMat
  );
  neckGoldTrim.position.set(0, -0.105, -0.025);
  neckGoldTrim.rotation.x = -0.18;

  // Fukigaeshi nas laterais frontais (+Z, ±X)
  const fukigaeshiL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.115, 0.105), armorRedMat);
  fukigaeshiL.position.set(-0.24, 0.015, 0.13);
  fukigaeshiL.rotation.y = 0.36;
  fukigaeshiL.rotation.x = 0.1;

  const fukigaeshiR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.115, 0.105), armorRedMat);
  fukigaeshiR.position.set(0.24, 0.015, 0.13);
  fukigaeshiR.rotation.y = -0.36;
  fukigaeshiR.rotation.x = 0.1;

  function createCrescentHorn(sideSign) {
    const hornGroup = new THREE.Group();
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.048, 0.21, 10), silverMat);
    lower.position.set(sideSign * 0.05, 0.07, 0.03);
    lower.rotation.x = 0.48;
    lower.rotation.z = sideSign * -0.28;

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.026, 0.23, 10), silverMat);
    upper.position.set(sideSign * 0.09, 0.21, 0.1);
    upper.rotation.x = -0.2;
    upper.rotation.z = sideSign * -0.2;

    hornGroup.add(lower, upper);
    hornGroup.position.set(sideSign * 0.075, 0.125, 0.2);
    return hornGroup;
  }

  const hornL = createCrescentHorn(-1);
  const hornR = createCrescentHorn(1);
  const centerCrest = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), goldTrimMat);
  centerCrest.position.set(0, 0.135, 0.22);

  headGroup.add(
    headSphere,
    menpoMask,
    menpoJawGold,
    menpoMustache,
    eyeLeft,
    eyeRight,
    browLeft,
    browRight,
    kabutoBowl,
    kabutoGoldBand,
    tehenRing,
    neckGuardUpper,
    neckGuardLower,
    neckGoldTrim,
    fukigaeshiL,
    fukigaeshiR,
    hornL,
    hornR,
    centerCrest
  );

  // 4. Pernas articuladas (frente = +Z)
  function createSamuraiLeg(xOffset) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOffset, -0.28, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.118, 0.28, 12), darkClothMat);
    thigh.position.set(0, -0.135, 0);

    const thighGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.143, 0.128, 0.135, 12, 1, false, -0.65, 1.3),
      armorRedMat
    );
    thighGuard.position.set(0, -0.135, 0.02);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.27, 0);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), armorRedMat);
    kneeCap.position.set(0, 0, 0.035);

    const kneeGold = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), goldTrimMat);
    kneeGold.position.set(0, 0, 0.108);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.103, 0.088, 0.28, 12), armorRedMat);
    shin.position.set(0, -0.14, 0);

    const shinGold1 = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.102, 0.028, 12), goldTrimMat);
    shinGold1.position.set(0, -0.085, 0);

    const shinGold2 = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.094, 0.032, 12), goldTrimMat);
    shinGold2.position.set(0, -0.21, 0);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.14, 6, 10), whiteSashMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, -0.28, 0.065);

    kneePivot.add(kneeCap, kneeGold, shin, shinGold1, shinGold2, foot);
    hipPivot.add(thigh, thighGuard, kneePivot);
    return { hipPivot, kneePivot };
  }

  const leftLeg = createSamuraiLeg(-0.165);
  const rightLeg = createSamuraiLeg(0.165);

  // 5. Braços e ombreiras em camadas (Sode) ajustadas ao corpo
  function createSamuraiArm(xOffset, sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(xOffset, 0.34, 0);

    const sodeGroup = new THREE.Group();
    sodeGroup.position.set(sideSign * 0.03, -0.025, 0);
    sodeGroup.rotation.z = sideSign * -0.08;

    const phiStartSode = sideSign > 0 ? 0.18 : -Math.PI * 0.92;
    const phiLenSode = Math.PI * 0.74;

    const sodeTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.118, 0.13, 0.075, 14, 1, false, phiStartSode, phiLenSode),
      armorRedMat
    );
    sodeTop.position.y = 0.055;

    const sodeMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.142, 0.075, 14, 1, false, phiStartSode, phiLenSode),
      armorRedMat
    );
    sodeMid.position.y = -0.015;

    const sodeBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.142, 0.154, 0.075, 14, 1, false, phiStartSode, phiLenSode),
      armorRedMat
    );
    sodeBot.position.y = -0.085;

    const gTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.131, 0.133, 0.018, 14, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    gTop.position.y = 0.02;

    const gMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.143, 0.145, 0.018, 14, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    gMid.position.y = -0.05;

    const gBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.157, 0.022, 14, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    gBot.position.y = -0.12;

    sodeGroup.add(sodeTop, sodeMid, sodeBot, gTop, gMid, gBot);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.076, 0.22, 10), darkClothMat);
    upperArm.position.set(0, -0.11, 0);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.22, 0);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.072, 0.22, 10), armorRedMat);
    forearm.position.set(0, -0.11, 0);

    const koteMidGold = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.08, 0.022, 10), goldTrimMat);
    koteMidGold.position.set(0, -0.105, 0);

    const cuffGold = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.077, 0.03, 10), goldTrimMat);
    cuffGold.position.set(0, -0.19, 0);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), skinMat);
    hand.position.set(0, -0.23, 0);

    elbowPivot.add(forearm, koteMidGold, cuffGold, hand);
    shoulderPivot.add(sodeGroup, upperArm, elbowPivot);
    return { shoulderPivot, elbowPivot };
  }

  const leftArm = createSamuraiArm(-0.3, -1);
  const rightArm = createSamuraiArm(0.3, 1);

  // 6. Bainha (Saya) e Katana (lâmina ao longo de +Z)
  const sheathGroup = new THREE.Group();
  sheathGroup.position.set(-0.315, -0.19, -0.08);
  sheathGroup.rotation.set(Math.PI / 2 - 0.18, 0, -0.22);

  const sheathBody = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.033, 0.86, 10), armorRedMat);
  const sheathGoldCap = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.052, 10), goldTrimMat);
  sheathGoldCap.position.y = 0.4;
  const sageoCord = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.036, 10), cordMat);
  sageoCord.position.y = 0.2;
  sheathGroup.add(sheathBody, sheathGoldCap, sageoCord);

  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.02, -0.21, 0.02);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.25, 10), darkClothMat);
  hilt.rotation.x = Math.PI / 2;
  hilt.position.set(0, 0, -0.1);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.038, 10), goldTrimMat);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, -0.23);

  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.028, 14), goldTrimMat);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.set(0, 0, 0.035);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.018, 1.26), silverMat);
  blade.position.set(0, 0.008, 0.67);
  blade.rotation.x = 0.025;

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.13, 4), silverMat);
  tip.rotation.x = Math.PI / 2 + 0.04;
  tip.rotation.y = Math.PI / 4;
  tip.position.set(0, 0.024, 1.35);

  const slashTrailMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  const slashTrail = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 1.35, 18, 1, -0.65, 1.3),
    slashTrailMat
  );
  slashTrail.rotation.y = Math.PI / 2;
  slashTrail.position.set(0, 0, 0.1);

  swordPivot.add(hilt, pommel, tsuba, blade, tip, slashTrail);
  rightArm.elbowPivot.add(swordPivot);

  upperBodyGroup.add(
    torsoShell,
    chestLamella,
    backLamella,
    ...torsoRibs,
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
    frontKusazuri,
    backKusazuri,
    leftLeg.hipPivot,
    rightLeg.hipPivot,
    sheathGroup,
    upperBodyGroup
  );
  playerMesh.add(pelvisGroup);
  scene.add(playerMesh);

  const state = {
    hp: 100,
    facingX: 0,
    facingZ: 1,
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

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function setFacing(vx, vz, dt = 0.016) {
    const len = Math.hypot(vx, vz);
    if (len < 0.05) return;
    state.facingX = vx / len;
    state.facingZ = vz / len;
    const targetYaw = Math.atan2(state.facingX, state.facingZ);
    const diff = normalizeAngle(targetYaw - playerMesh.rotation.y);
    const turnRate = Math.min(1, dt * 16);
    playerMesh.rotation.y = normalizeAngle(playerMesh.rotation.y + diff * turnRate);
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
      setFacing(dirX, dirZ, dt);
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
      leftLeg.hipPivot.rotation.x = -0.36;
      leftLeg.kneePivot.rotation.x = 0.58;
      rightLeg.hipPivot.rotation.x = -0.36;
      rightLeg.kneePivot.rotation.x = 0.58;
    } else if (!state.grounded) {
      pelvisGroup.position.y = 0.05;
      leftLeg.hipPivot.rotation.x = 0.45;
      leftLeg.kneePivot.rotation.x = 0.55;
      rightLeg.hipPivot.rotation.x = -0.35;
      rightLeg.kneePivot.rotation.x = 0.35;
    } else if (isMoving) {
      walkPhase += dt * 8.5;
      const step = Math.sin(walkPhase);
      pelvisGroup.position.y = -0.05 + Math.abs(step) * 0.03;
      leftLeg.hipPivot.rotation.x = -step * 0.36;
      leftLeg.kneePivot.rotation.x = 0.25 + Math.max(0, step) * 0.36;
      rightLeg.hipPivot.rotation.x = step * 0.36;
      rightLeg.kneePivot.rotation.x = 0.25 + Math.max(0, -step) * 0.36;
    } else {
      pelvisGroup.position.y = -0.06 + Math.sin(performance.now() * 0.0035) * 0.02;
      leftLeg.hipPivot.rotation.x = 0.22;
      leftLeg.kneePivot.rotation.x = 0.24;
      rightLeg.hipPivot.rotation.x = -0.24;
      rightLeg.kneePivot.rotation.x = 0.26;
    }

    if (!isAttacking) {
      const walkSwing = isMoving && !isMounted ? Math.sin(walkPhase) : 0;
      const idleBreath = !isMoving ? Math.sin(performance.now() * 0.0035) * 0.025 : 0;

      upperBodyGroup.rotation.y = isMoving ? walkSwing * 0.08 : 0.1;
      upperBodyGroup.rotation.x = isMoving ? -0.04 : -0.02;
      headGroup.rotation.y = -upperBodyGroup.rotation.y * 0.5;

      leftArm.shoulderPivot.rotation.x = walkSwing * 0.34 - 0.12 + idleBreath;
      leftArm.shoulderPivot.rotation.z = -0.08;
      leftArm.elbowPivot.rotation.x = -0.45 - Math.max(0, -walkSwing) * 0.2;

      const mountArmX = isMounted ? -0.35 : -0.28;
      rightArm.shoulderPivot.rotation.x = mountArmX - walkSwing * 0.28 + idleBreath;
      rightArm.shoulderPivot.rotation.z = 0.08;
      rightArm.elbowPivot.rotation.x = isMounted ? -0.58 : -0.5;

      swordPivot.rotation.set(0.22, -0.1, 0);
      slashTrail.rotation.set(0, Math.PI / 2, 0);
      return;
    }

    if (state.comboStep === 1) {
      slashTrail.rotation.set(0, Math.PI / 2, 0);
      upperBodyGroup.rotation.y = -0.06 + progress * 0.14;
      upperBodyGroup.rotation.x = -0.12 * Math.sin(progress * Math.PI);
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.x = -1.45 + progress * 1.2;
      rightArm.shoulderPivot.rotation.z = 0.05;
      rightArm.elbowPivot.rotation.x = -0.22;

      leftArm.shoulderPivot.rotation.x = -1.0 + progress * 0.8;
      leftArm.elbowPivot.rotation.x = -0.25;

      swordPivot.rotation.set(-0.35 + progress * 0.55, 0, 0);
    } else if (state.comboStep === 2) {
      slashTrail.rotation.set(Math.PI / 2, Math.PI / 2, 0);
      upperBodyGroup.rotation.y = -0.5 + progress * 1.05;
      upperBodyGroup.rotation.x = -0.04;
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.x = -0.72;
      rightArm.shoulderPivot.rotation.z = 0.25;
      rightArm.elbowPivot.rotation.x = -0.12;

      leftArm.shoulderPivot.rotation.x = -0.25;
      leftArm.elbowPivot.rotation.x = -0.25;

      swordPivot.rotation.set(0.08, -1.05 + progress * 2.1, 0);
    } else {
      slashTrail.rotation.set(0, 0, 0);
      const thrust = Math.sin(progress * Math.PI);
      upperBodyGroup.rotation.y = 0.04 * thrust;
      upperBodyGroup.rotation.x = -0.12 * thrust;
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.x = -0.65 - 0.35 * thrust;
      rightArm.shoulderPivot.rotation.z = 0;
      rightArm.elbowPivot.rotation.x = -0.05;

      leftArm.shoulderPivot.rotation.x = -0.25 - 0.15 * thrust;
      leftArm.elbowPivot.rotation.x = -0.18;

      swordPivot.rotation.set(0.15 * thrust, 0, 0);
    }
  }

  function updateTimersAndVisuals(dt, gameOver) {
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    armorRedMat.color.setHex(state.invuln > 0 ? 0xfca5a5 : 0xc81e1e);

    if (gameOver) {
      playerMesh.scale.set(1, 1, 1);
      slashTrailMat.opacity = 0;
      swordPivot.rotation.set(0.22, -0.1, 0);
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
    state.facingX = 0;
    state.facingZ = 1;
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
    swordPivot.rotation.set(0.22, -0.1, 0);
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
