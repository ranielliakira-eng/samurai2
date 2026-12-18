import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

export const ATTACK_DURATION = 0.28;
export const COMBO_WINDOW_DURATION = 0.65;

export function createPlayerSystem(scene) {
  const armorRedMat = new THREE.MeshStandardMaterial({ color: 0xc9201c, roughness: 0.34, metalness: 0.28 });
  const armorDeepMat = new THREE.MeshStandardMaterial({ color: 0x6e1212, roughness: 0.45, metalness: 0.24 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf0a500, roughness: 0.24, metalness: 0.82 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.16, metalness: 0.92 });
  const darkClothMat = new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.86, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2c29b, roughness: 0.72 });
  const whiteSashMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.68 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x26272b, roughness: 0.78 });

  const playerMesh = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  const upperBodyGroup = new THREE.Group();

  // Orientação padrão do modelo:
  // Frente = +Z (em direção à câmera quando rotation.y = 0)
  // Trás (nuca) = -Z
  // Esquerda = -X, Direita = +X

  // 1. Quadril, faixa branca (Obi) com laço e saia de placas (Kusazuri) em camadas
  const hipCore = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.255, 0.22, 18), darkClothMat);
  hipCore.position.set(0, -0.23, 0);

  const sashRing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.11, 22), whiteSashMat);
  sashRing.position.set(0, -0.17, 0);

  const sashAccent = new THREE.Mesh(new THREE.CylinderGeometry(0.326, 0.326, 0.022, 22), goldTrimMat);
  sashAccent.position.set(0, -0.17, 0);

  const sashKnotL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.115), whiteSashMat);
  sashKnotL.position.set(-0.335, -0.18, -0.025);
  sashKnotL.rotation.z = 0.14;

  const sashKnotR = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.115), whiteSashMat);
  sashKnotR.position.set(0.335, -0.18, -0.025);
  sashKnotR.rotation.z = -0.14;

  const sashTailL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.14, 0.024), whiteSashMat);
  sashTailL.position.set(-0.35, -0.26, -0.055);
  sashTailL.rotation.set(0.18, 0.25, -0.12);

  const sashTailR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.14, 0.024), whiteSashMat);
  sashTailR.position.set(0.35, -0.26, -0.055);
  sashTailR.rotation.set(0.18, -0.25, 0.12);

  function createKusazuriPlate(xPos, zPos, yRot, arcStart, arcLen) {
    const g = new THREE.Group();
    const rowY = [0.068, -0.008, -0.084];
    const rowH = [0.072, 0.072, 0.076];
    const rowTopR = [0.148, 0.162, 0.178];
    const rowBotR = [0.16, 0.176, 0.194];

    for (let i = 0; i < 3; i++) {
      const mat = i === 1 ? armorDeepMat : armorRedMat;
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(rowTopR[i], rowBotR[i], rowH[i], 14, 1, false, arcStart, arcLen),
        mat
      );
      plate.position.y = rowY[i];

      const goldEdge = new THREE.Mesh(
        new THREE.CylinderGeometry(rowBotR[i] + 0.002, rowBotR[i] + 0.004, i === 2 ? 0.022 : 0.016, 14, 1, true, arcStart, arcLen),
        goldTrimMat
      );
      goldEdge.position.y = rowY[i] - rowH[i] * 0.5;

      g.add(plate, goldEdge);
    }

    g.position.set(xPos, -0.31, zPos);
    g.rotation.y = yRot;
    return g;
  }

  const skirtL = createKusazuriPlate(-0.23, 0.015, 0.22, -0.78, 1.56);
  const skirtR = createKusazuriPlate(0.23, 0.015, -0.22, -0.78, 1.56);
  const frontKusazuriL = createKusazuriPlate(-0.095, 0.155, 0.08, -0.45, 0.9);
  const frontKusazuriR = createKusazuriPlate(0.095, 0.155, -0.08, -0.45, 0.9);
  const backKusazuri = createKusazuriPlate(0, -0.15, Math.PI, -0.66, 1.32);

  // 2. Tronco couraçado (Do) em camadas lamelares horizontais com acabamento dourado
  const torsoShell = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.31, 0.58, 20), armorRedMat);
  torsoShell.scale.set(1.14, 1, 0.88);
  torsoShell.position.set(0, 0.15, 0);

  const chestLamella = new THREE.Mesh(
    new THREE.CylinderGeometry(0.305, 0.318, 0.28, 16, 1, false, -0.95, 1.9),
    armorRedMat
  );
  chestLamella.scale.set(1.15, 1, 0.91);
  chestLamella.position.set(0, 0.2, 0.02);

  const backLamella = new THREE.Mesh(
    new THREE.CylinderGeometry(0.305, 0.318, 0.28, 16, 1, false, Math.PI - 0.92, 1.84),
    armorDeepMat
  );
  backLamella.scale.set(1.15, 1, 0.91);
  backLamella.position.set(0, 0.18, -0.02);

  const ribY = [0.35, 0.26, 0.17, 0.08, -0.01, -0.09];
  const torsoRibs = ribY.map((yPos, idx) => {
    const rTop = 0.302 + idx * 0.003;
    const rBot = rTop + 0.005;
    const isBorder = idx === 0 || idx === ribY.length - 1;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, isBorder ? 0.032 : 0.02, 20),
      goldTrimMat
    );
    band.scale.set(1.16, 1, 0.92);
    band.position.set(0, yPos, 0);
    return band;
  });

  // 3. Cabeça, máscara Menpo expressiva e capacete Kabuto (frente = +Z, nuca = -Z)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.61, 0.02);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.218, 18, 16), skinMat);

  const menpoMask = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 16, 14, -Math.PI * 0.45, Math.PI * 0.9, 0.5, 1.02),
    armorRedMat
  );
  menpoMask.position.set(0, -0.024, 0.022);

  const menpoCheekR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.065), armorDeepMat);
  menpoCheekR.position.set(0.145, -0.035, 0.145);
  menpoCheekR.rotation.y = -0.52;

  const menpoCheekL = menpoCheekR.clone();
  menpoCheekL.position.x = -0.145;
  menpoCheekL.rotation.y = 0.52;

  const menpoJawGold = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.024, 0.054), goldTrimMat);
  menpoJawGold.position.set(0, -0.09, 0.218);

  const menpoMustache = new THREE.Mesh(new THREE.BoxGeometry(0.162, 0.022, 0.052), armorDeepMat);
  menpoMustache.position.set(0, -0.032, 0.226);

  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), whiteSashMat);
  eyeLeft.position.set(-0.072, 0.034, 0.204);
  const eyeRight = eyeLeft.clone();
  eyeRight.position.x = 0.072;

  const browLeft = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.022, 0.045), armorDeepMat);
  browLeft.position.set(-0.072, 0.066, 0.21);
  browLeft.rotation.z = -0.22;
  const browRight = browLeft.clone();
  browRight.position.x = 0.072;
  browRight.rotation.z = 0.22;

  const kabutoBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.274, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.54),
    armorRedMat
  );
  kabutoBowl.position.set(0, 0.052, -0.015);

  const kabutoGoldBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.279, 0.284, 0.034, 20, 1, true),
    goldTrimMat
  );
  kabutoGoldBand.position.set(0, 0.07, -0.015);

  const tehenRing = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 8, 16), goldTrimMat);
  tehenRing.rotation.x = Math.PI / 2;
  tehenRing.position.set(0, 0.312, -0.015);

  // Shikoro (protetor de nuca) estritamente atrás (-Z)
  const neckGuardUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.265, 0.296, 0.082, 18, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    armorRedMat
  );
  neckGuardUpper.position.set(0, 0.01, -0.015);
  neckGuardUpper.rotation.x = -0.15;

  const neckGuardLower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.296, 0.328, 0.082, 18, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    armorDeepMat
  );
  neckGuardLower.position.set(0, -0.065, -0.025);
  neckGuardLower.rotation.x = -0.2;

  const neckGoldTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.329, 0.331, 0.02, 18, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    goldTrimMat
  );
  neckGoldTrim.position.set(0, -0.105, -0.025);
  neckGoldTrim.rotation.x = -0.2;

  // Fukigaeshi nas laterais frontais (+Z, ±X)
  const fukigaeshiL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.12, 0.115), armorRedMat);
  fukigaeshiL.position.set(-0.245, 0.015, 0.13);
  fukigaeshiL.rotation.set(0.12, 0.44, 0.08);

  const fukigaeshiR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.12, 0.115), armorRedMat);
  fukigaeshiR.position.set(0.245, 0.015, 0.13);
  fukigaeshiR.rotation.set(0.12, -0.44, -0.08);

  function createCrescentHorn(sideSign) {
    const hornGroup = new THREE.Group();
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.048, 0.22, 12), silverMat);
    lower.position.set(sideSign * 0.055, 0.075, 0.03);
    lower.rotation.set(0.46, 0, sideSign * -0.34);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.024, 0.25, 12), silverMat);
    upper.position.set(sideSign * 0.105, 0.225, 0.105);
    upper.rotation.set(-0.24, 0, sideSign * -0.24);

    hornGroup.add(lower, upper);
    hornGroup.position.set(sideSign * 0.075, 0.125, 0.2);
    return hornGroup;
  }

  const hornL = createCrescentHorn(-1);
  const hornR = createCrescentHorn(1);
  const centerCrest = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), goldTrimMat);
  centerCrest.position.set(0, 0.136, 0.222);

  headGroup.add(
    headSphere,
    menpoMask,
    menpoCheekL,
    menpoCheekR,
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

  // 4. Pernas articuladas com Suneate (grevas) e detalhes dourados (frente = +Z)
  function createSamuraiLeg(xOffset) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOffset, -0.28, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.122, 0.28, 14), darkClothMat);
    thigh.position.set(0, -0.135, 0);

    const thighGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.132, 0.14, 14, 1, false, -0.7, 1.4),
      armorRedMat
    );
    thighGuard.position.set(0, -0.135, 0.02);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.27, 0);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.108, 12, 12), armorRedMat);
    kneeCap.position.set(0, 0, 0.036);

    const kneeGold = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), goldTrimMat);
    kneeGold.position.set(0, 0, 0.112);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.28, 14), armorRedMat);
    shin.position.set(0, -0.14, 0);

    const shinGold1 = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.104, 0.026, 14), goldTrimMat);
    shinGold1.position.set(0, -0.085, 0);

    const shinGold2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.096, 0.028, 14), goldTrimMat);
    shinGold2.position.set(0, -0.21, 0);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.145, 6, 10), whiteSashMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, -0.28, 0.068);

    kneePivot.add(kneeCap, kneeGold, shin, shinGold1, shinGold2, foot);
    hipPivot.add(thigh, thighGuard, kneePivot);
    return { hipPivot, kneePivot };
  }

  const leftLeg = createSamuraiLeg(-0.175);
  const rightLeg = createSamuraiLeg(0.175);

  // 5. Braços e ombreiras em camadas (Sode) ajustadas ao corpo
  function createSamuraiArm(xOffset, sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(xOffset, 0.34, 0);

    const sodeGroup = new THREE.Group();
    sodeGroup.position.set(sideSign * 0.032, -0.025, 0);
    sodeGroup.rotation.z = sideSign * -0.12;

    const phiStartSode = sideSign > 0 ? 0.18 : -Math.PI * 0.92;
    const phiLenSode = Math.PI * 0.74;

    const sodeTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.122, 0.134, 0.072, 16, 1, false, phiStartSode, phiLenSode),
      armorRedMat
    );
    sodeTop.position.y = 0.055;

    const sodeMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.134, 0.146, 0.072, 16, 1, false, phiStartSode, phiLenSode),
      armorDeepMat
    );
    sodeMid.position.y = -0.015;

    const sodeBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.146, 0.158, 0.072, 16, 1, false, phiStartSode, phiLenSode),
      armorRedMat
    );
    sodeBot.position.y = -0.085;

    const gTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.137, 0.016, 16, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    gTop.position.y = 0.02;

    const gMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.147, 0.149, 0.016, 16, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    gMid.position.y = -0.05;

    const gBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.159, 0.161, 0.02, 16, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    gBot.position.y = -0.12;

    sodeGroup.add(sodeTop, sodeMid, sodeBot, gTop, gMid, gBot);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.22, 12), darkClothMat);
    upperArm.position.set(0, -0.11, 0);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.22, 0);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.074, 0.22, 12), armorRedMat);
    forearm.position.set(0, -0.11, 0);

    const koteMidGold = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.082, 0.02, 12), goldTrimMat);
    koteMidGold.position.set(0, -0.105, 0);

    const cuffGold = new THREE.Mesh(new THREE.CylinderGeometry(0.081, 0.079, 0.028, 12), goldTrimMat);
    cuffGold.position.set(0, -0.19, 0);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), skinMat);
    hand.position.set(0, -0.23, 0);

    elbowPivot.add(forearm, koteMidGold, cuffGold, hand);
    shoulderPivot.add(sodeGroup, upperArm, elbowPivot);
    return { shoulderPivot, elbowPivot };
  }

  const leftArm = createSamuraiArm(-0.32, -1);
  const rightArm = createSamuraiArm(0.32, 1);

  // 6. Bainha (Saya) e Katana (lâmina ao longo de +Z)
  const sheathGroup = new THREE.Group();
  sheathGroup.position.set(-0.325, -0.19, -0.075);
  sheathGroup.rotation.set(Math.PI / 2 - 0.2, 0, -0.24);

  const sheathBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.88, 12), armorRedMat);
  const sheathGoldCap = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.05, 12), goldTrimMat);
  sheathGoldCap.position.y = 0.41;
  const sageoCord = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.034, 12), cordMat);
  sageoCord.position.y = 0.2;
  sheathGroup.add(sheathBody, sheathGoldCap, sageoCord);

  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.02, -0.21, 0.02);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.25, 12), darkClothMat);
  hilt.rotation.x = Math.PI / 2;
  hilt.position.set(0, 0, -0.1);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.036, 12), goldTrimMat);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, -0.23);

  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.096, 0.026, 16), goldTrimMat);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.set(0, 0, 0.035);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 1.3), silverMat);
  blade.position.set(0, 0.01, 0.69);
  blade.rotation.x = 0.03;

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.043, 0.135, 4), silverMat);
  tip.rotation.x = Math.PI / 2 + 0.045;
  tip.rotation.y = Math.PI / 4;
  tip.position.set(0, 0.028, 1.38);

  const slashTrailMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  const slashTrail = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 1.42, 20, 1, -0.72, 1.44),
    slashTrailMat
  );
  slashTrail.rotation.y = Math.PI / 2;
  slashTrail.position.set(0, 0.01, 0.12);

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
    sashTailL,
    sashTailR,
    skirtL,
    skirtR,
    frontKusazuriL,
    frontKusazuriR,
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
      slashTrailMat.opacity = Math.sin(progress * Math.PI) * (state.comboStep === 3 ? 0.72 : 0.48);
      slashTrailMat.color.setHex(state.comboStep === 3 ? 0xfef08a : 0xf1f5f9);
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
      walkPhase += dt * 9.0;
      const step = Math.sin(walkPhase);
      pelvisGroup.position.y = -0.055 + Math.abs(step) * 0.032;
      leftLeg.hipPivot.rotation.x = -step * 0.42;
      leftLeg.kneePivot.rotation.x = 0.28 + Math.max(0, step) * 0.42;
      rightLeg.hipPivot.rotation.x = step * 0.42;
      rightLeg.kneePivot.rotation.x = 0.28 + Math.max(0, -step) * 0.42;
    } else {
      pelvisGroup.position.y = -0.065 + Math.sin(performance.now() * 0.0035) * 0.02;
      leftLeg.hipPivot.rotation.x = 0.26;
      leftLeg.kneePivot.rotation.x = 0.28;
      rightLeg.hipPivot.rotation.x = -0.28;
      rightLeg.kneePivot.rotation.x = 0.3;
    }

    if (!isAttacking) {
      const walkSwing = isMoving && !isMounted ? Math.sin(walkPhase) : 0;
      const idleBreath = !isMoving ? Math.sin(performance.now() * 0.0035) * 0.025 : 0;

      upperBodyGroup.rotation.y = isMoving ? walkSwing * 0.1 : 0.12;
      upperBodyGroup.rotation.x = isMoving ? -0.04 : -0.02;
      headGroup.rotation.y = -upperBodyGroup.rotation.y * 0.5;

      leftArm.shoulderPivot.rotation.x = walkSwing * 0.36 - 0.14 + idleBreath;
      leftArm.shoulderPivot.rotation.z = -0.09;
      leftArm.elbowPivot.rotation.x = -0.48 - Math.max(0, -walkSwing) * 0.22;

      const mountArmX = isMounted ? -0.35 : -0.3;
      rightArm.shoulderPivot.rotation.x = mountArmX - walkSwing * 0.3 + idleBreath;
      rightArm.shoulderPivot.rotation.z = 0.09;
      rightArm.elbowPivot.rotation.x = isMounted ? -0.58 : -0.52;

      swordPivot.rotation.set(0.24, -0.12, 0);
      slashTrail.rotation.set(0, Math.PI / 2, 0);
      return;
    }

    if (state.comboStep === 1) {
      slashTrail.rotation.set(0, Math.PI / 2, 0);
      upperBodyGroup.rotation.y = -0.08 + progress * 0.16;
      upperBodyGroup.rotation.x = -0.14 * Math.sin(progress * Math.PI);
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.x = -1.52 + progress * 1.26;
      rightArm.shoulderPivot.rotation.z = 0.06;
      rightArm.elbowPivot.rotation.x = -0.22;

      leftArm.shoulderPivot.rotation.x = -1.05 + progress * 0.85;
      leftArm.elbowPivot.rotation.x = -0.25;

      swordPivot.rotation.set(-0.38 + progress * 0.58, 0, 0);
    } else if (state.comboStep === 2) {
      slashTrail.rotation.set(Math.PI / 2, Math.PI / 2, 0);
      upperBodyGroup.rotation.y = -0.55 + progress * 1.15;
      upperBodyGroup.rotation.x = -0.04;
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.x = -0.75;
      rightArm.shoulderPivot.rotation.z = 0.28;
      rightArm.elbowPivot.rotation.x = -0.12;

      leftArm.shoulderPivot.rotation.x = -0.28;
      leftArm.elbowPivot.rotation.x = -0.25;

      swordPivot.rotation.set(0.08, -1.1 + progress * 2.2, 0);
    } else {
      slashTrail.rotation.set(0, 0, 0);
      const thrust = Math.sin(progress * Math.PI);
      upperBodyGroup.rotation.y = 0.05 * thrust;
      upperBodyGroup.rotation.x = -0.14 * thrust;
      headGroup.rotation.y = 0;

      rightArm.shoulderPivot.rotation.x = -0.68 - 0.38 * thrust;
      rightArm.shoulderPivot.rotation.z = 0;
      rightArm.elbowPivot.rotation.x = -0.05;

      leftArm.shoulderPivot.rotation.x = -0.28 - 0.16 * thrust;
      leftArm.elbowPivot.rotation.x = -0.18;

      swordPivot.rotation.set(0.16 * thrust, 0, 0);
    }
  }

  function updateTimersAndVisuals(dt, gameOver) {
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);
    armorRedMat.color.setHex(state.invuln > 0 ? 0xfca5a5 : 0xc9201c);

    if (gameOver) {
      playerMesh.scale.set(1, 1, 1);
      slashTrailMat.opacity = 0;
      swordPivot.rotation.set(0.24, -0.12, 0);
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
    swordPivot.rotation.set(0.24, -0.12, 0);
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
