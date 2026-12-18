import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

export const ATTACK_DURATION = 0.28;
export const COMBO_WINDOW_DURATION = 0.65;

export function createPlayerSystem(scene) {
  const armorRedMat = new THREE.MeshStandardMaterial({ color: 0xc9201c, roughness: 0.32, metalness: 0.3 });
  const armorDeepMat = new THREE.MeshStandardMaterial({ color: 0x6b1111, roughness: 0.44, metalness: 0.26 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xf0a500, roughness: 0.22, metalness: 0.85 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.14, metalness: 0.94 });
  const darkClothMat = new THREE.MeshStandardMaterial({ color: 0x16171c, roughness: 0.86, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2c29b, roughness: 0.72 });
  const whiteSashMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.66 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x26272b, roughness: 0.78 });

  const playerMesh = new THREE.Group();
  const pelvisGroup = new THREE.Group();
  const upperBodyGroup = new THREE.Group();

  // Orientação padrão do modelo:
  // Frente = +Z (em direção à câmera quando rotation.y = 0)
  // Trás (nuca) = -Z
  // Esquerda = -X, Direita = +X

  // 1. Quadril, faixa branca (Obi) com laço e Kusazuri detalhado em múltiplas lâminas e rebites
  const hipCore = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.26, 0.23, 20), darkClothMat);
  hipCore.position.set(0, -0.23, 0);

  const sashRing = new THREE.Mesh(new THREE.CylinderGeometry(0.324, 0.324, 0.115, 24), whiteSashMat);
  sashRing.position.set(0, -0.17, 0);

  const sashAccent = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.024, 24), goldTrimMat);
  sashAccent.position.set(0, -0.17, 0);

  const sashKnotL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.12), whiteSashMat);
  sashKnotL.position.set(-0.34, -0.18, -0.025);
  sashKnotL.rotation.z = 0.16;

  const sashKnotR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.12), whiteSashMat);
  sashKnotR.position.set(0.34, -0.18, -0.025);
  sashKnotR.rotation.z = -0.16;

  const sashTailL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.026), whiteSashMat);
  sashTailL.position.set(-0.355, -0.27, -0.055);
  sashTailL.rotation.set(0.2, 0.28, -0.14);

  const sashTailR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.16, 0.026), whiteSashMat);
  sashTailR.position.set(0.355, -0.27, -0.055);
  sashTailR.rotation.set(0.2, -0.28, 0.14);

  const rivetGeo = new THREE.SphereGeometry(0.0085, 6, 6);

  function createKusazuriPlate(xPos, zPos, yRot, arcStart, arcLen) {
    const g = new THREE.Group();
    const rowY = [0.072, -0.004, -0.08, -0.148];
    const rowH = [0.068, 0.068, 0.068, 0.058];
    const rowTopR = [0.148, 0.162, 0.176, 0.19];
    const rowBotR = [0.162, 0.176, 0.19, 0.204];

    for (let i = 0; i < 4; i++) {
      const mat = i % 2 === 1 ? armorDeepMat : armorRedMat;
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(rowTopR[i], rowBotR[i], rowH[i], 16, 1, false, arcStart, arcLen),
        mat
      );
      plate.position.y = rowY[i];

      const goldEdge = new THREE.Mesh(
        new THREE.CylinderGeometry(rowBotR[i] + 0.002, rowBotR[i] + 0.004, i === 3 ? 0.022 : 0.015, 16, 1, true, arcStart, arcLen),
        goldTrimMat
      );
      goldEdge.position.y = rowY[i] - rowH[i] * 0.5;

      // Rebites dourados nas extremidades do arco da placa
      const midAngle = arcStart + arcLen * 0.5;
      const edgeAngles = [arcStart + 0.06, midAngle, arcStart + arcLen - 0.06];
      for (const ang of edgeAngles) {
        const rivet = new THREE.Mesh(rivetGeo, goldTrimMat);
        const r = rowTopR[i] + 0.005;
        rivet.position.set(Math.sin(ang) * r, rowY[i], Math.cos(ang) * r);
        g.add(rivet);
      }

      g.add(plate, goldEdge);
    }

    g.position.set(xPos, -0.31, zPos);
    g.rotation.y = yRot;
    return g;
  }

  const skirtL = createKusazuriPlate(-0.235, 0.015, 0.24, -0.78, 1.56);
  const skirtR = createKusazuriPlate(0.235, 0.015, -0.24, -0.78, 1.56);
  const frontKusazuriL = createKusazuriPlate(-0.098, 0.158, 0.08, -0.45, 0.9);
  const frontKusazuriR = createKusazuriPlate(0.098, 0.158, -0.08, -0.45, 0.9);
  const backKusazuri = createKusazuriPlate(0, -0.152, Math.PI, -0.68, 1.36);

  // 2. Tronco couraçado (Do) em múltiplas camadas lamelares com filetes e rebites dourados
  const torsoShell = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.315, 0.59, 22), armorRedMat);
  torsoShell.scale.set(1.16, 1, 0.89);
  torsoShell.position.set(0, 0.15, 0);

  const chestLamella = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.322, 0.3, 18, 1, false, -0.96, 1.92),
    armorRedMat
  );
  chestLamella.scale.set(1.17, 1, 0.92);
  chestLamella.position.set(0, 0.2, 0.022);

  const backLamella = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.322, 0.3, 18, 1, false, Math.PI - 0.94, 1.88),
    armorDeepMat
  );
  backLamella.scale.set(1.17, 1, 0.92);
  backLamella.position.set(0, 0.18, -0.022);

  // Cordões/detalhes verticais dourados na couraça
  const frontStraps = [-0.14, 0, 0.14].map((xOff) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.44, 0.02), goldTrimMat);
    strap.position.set(xOff, 0.14, 0.292);
    return strap;
  });

  const ribY = [0.36, 0.28, 0.2, 0.12, 0.04, -0.04, -0.1];
  const torsoRibs = ribY.map((yPos, idx) => {
    const rTop = 0.305 + idx * 0.0025;
    const rBot = rTop + 0.0045;
    const isBorder = idx === 0 || idx === ribY.length - 1;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, isBorder ? 0.032 : 0.018, 22),
      goldTrimMat
    );
    band.scale.set(1.18, 1, 0.93);
    band.position.set(0, yPos, 0);
    return band;
  });

  // 3. Cabeça, máscara Menpo expressiva e capacete Kabuto com chifres prateados curvos
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.615, 0.02);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.216, 20, 18), skinMat);

  const menpoMask = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 18, 16, -Math.PI * 0.46, Math.PI * 0.92, 0.48, 1.04),
    armorRedMat
  );
  menpoMask.position.set(0, -0.024, 0.022);

  const menpoCheekR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.068), armorDeepMat);
  menpoCheekR.position.set(0.148, -0.035, 0.145);
  menpoCheekR.rotation.y = -0.54;

  const menpoCheekL = menpoCheekR.clone();
  menpoCheekL.position.x = -0.148;
  menpoCheekL.rotation.y = 0.54;

  const menpoNose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.065, 6), armorRedMat);
  menpoNose.rotation.x = Math.PI / 2 - 0.25;
  menpoNose.position.set(0, 0.005, 0.232);

  const menpoJawGold = new THREE.Mesh(new THREE.BoxGeometry(0.152, 0.024, 0.056), goldTrimMat);
  menpoJawGold.position.set(0, -0.092, 0.218);

  const menpoMustache = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.024, 0.054), armorDeepMat);
  menpoMustache.position.set(0, -0.032, 0.228);

  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), whiteSashMat);
  eyeLeft.position.set(-0.072, 0.035, 0.205);
  const eyeRight = eyeLeft.clone();
  eyeRight.position.x = 0.072;

  const browLeft = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.024, 0.048), armorDeepMat);
  browLeft.position.set(-0.072, 0.068, 0.212);
  browLeft.rotation.z = -0.24;
  const browRight = browLeft.clone();
  browRight.position.x = 0.072;
  browRight.rotation.z = 0.24;

  const kabutoBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.276, 22, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
    armorRedMat
  );
  kabutoBowl.position.set(0, 0.054, -0.015);

  const kabutoGoldBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.281, 0.286, 0.034, 22, 1, true),
    goldTrimMat
  );
  kabutoGoldBand.position.set(0, 0.072, -0.015);

  // Costelas radiais do Kabuto (suji-bachi)
  const kabutoRibs = [-0.7, -0.35, 0, 0.35, 0.7].map((ang) => {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.275, 0.007, 6, 16, Math.PI * 0.45), goldTrimMat);
    rib.position.set(0, 0.054, -0.015);
    rib.rotation.y = ang;
    return rib;
  });

  const tehenRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 8, 16), goldTrimMat);
  tehenRing.rotation.x = Math.PI / 2;
  tehenRing.position.set(0, 0.314, -0.015);

  // Shikoro (protetor de nuca em 3 camadas) estritamente atrás (-Z)
  const neckGuardUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.268, 0.296, 0.072, 20, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    armorRedMat
  );
  neckGuardUpper.position.set(0, 0.015, -0.015);
  neckGuardUpper.rotation.x = -0.14;

  const neckGuardMid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.296, 0.324, 0.072, 20, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    armorDeepMat
  );
  neckGuardMid.position.set(0, -0.05, -0.022);
  neckGuardMid.rotation.x = -0.18;

  const neckGuardLower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.324, 0.352, 0.072, 20, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    armorRedMat
  );
  neckGuardLower.position.set(0, -0.115, -0.03);
  neckGuardLower.rotation.x = -0.22;

  const neckGoldTrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.353, 0.355, 0.022, 20, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    goldTrimMat
  );
  neckGoldTrim.position.set(0, -0.15, -0.032);
  neckGoldTrim.rotation.x = -0.22;

  // Fukigaeshi nas laterais frontais (+Z, ±X) com friso dourado
  function createFukigaeshi(sideSign) {
    const fg = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.13, 0.125), armorRedMat);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.13), goldTrimMat);
    trim.position.y = -0.06;
    fg.add(plate, trim);
    fg.position.set(sideSign * 0.248, 0.015, 0.13);
    fg.rotation.set(0.12, sideSign * -0.46, sideSign * 0.08);
    return fg;
  }

  const fukigaeshiL = createFukigaeshi(-1);
  const fukigaeshiR = createFukigaeshi(1);

  // Chifres crescentes prateados (Kuwagata) com curva mais definida
  function createCrescentHorn(sideSign) {
    const hornGroup = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.054, 0.16, 12), silverMat);
    base.position.set(sideSign * 0.042, 0.055, 0.02);
    base.rotation.set(0.52, 0, sideSign * -0.32);

    const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.18, 12), silverMat);
    mid.position.set(sideSign * 0.088, 0.175, 0.082);
    mid.rotation.set(0.08, 0, sideSign * -0.38);

    const tipHorn = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.19, 10), silverMat);
    tipHorn.position.set(sideSign * 0.132, 0.315, 0.115);
    tipHorn.rotation.set(-0.36, 0, sideSign * -0.14);

    hornGroup.add(base, mid, tipHorn);
    hornGroup.position.set(sideSign * 0.072, 0.125, 0.205);
    return hornGroup;
  }

  const hornL = createCrescentHorn(-1);
  const hornR = createCrescentHorn(1);
  const centerCrest = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 14), goldTrimMat);
  centerCrest.position.set(0, 0.138, 0.225);

  headGroup.add(
    headSphere,
    menpoMask,
    menpoCheekL,
    menpoCheekR,
    menpoNose,
    menpoJawGold,
    menpoMustache,
    eyeLeft,
    eyeRight,
    browLeft,
    browRight,
    kabutoBowl,
    kabutoGoldBand,
    ...kabutoRibs,
    tehenRing,
    neckGuardUpper,
    neckGuardMid,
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

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.124, 0.28, 14), darkClothMat);
    thigh.position.set(0, -0.135, 0);

    const thighGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.153, 0.135, 0.145, 14, 1, false, -0.72, 1.44),
      armorRedMat
    );
    thighGuard.position.set(0, -0.135, 0.02);

    const thighGold = new THREE.Mesh(
      new THREE.CylinderGeometry(0.138, 0.136, 0.02, 14, 1, true, -0.72, 1.44),
      goldTrimMat
    );
    thighGold.position.set(0, -0.205, 0.02);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.27, 0);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), armorRedMat);
    kneeCap.position.set(0, 0, 0.036);

    const kneeGold = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 10), goldTrimMat);
    kneeGold.position.set(0, 0, 0.114);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.09, 0.28, 14), armorRedMat);
    shin.position.set(0, -0.14, 0);

    const shinSpine = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.25, 0.022), goldTrimMat);
    shinSpine.position.set(0, -0.14, 0.096);

    const shinGold1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.105, 0.024, 14), goldTrimMat);
    shinGold1.position.set(0, -0.075, 0);

    const shinGold2 = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.1, 0.024, 14), goldTrimMat);
    shinGold2.position.set(0, -0.15, 0);

    const shinGold3 = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.094, 0.026, 14), goldTrimMat);
    shinGold3.position.set(0, -0.225, 0);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.15, 6, 10), whiteSashMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, -0.28, 0.07);

    const footStrap = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.024, 0.045), darkClothMat);
    footStrap.position.set(0, -0.255, 0.065);

    kneePivot.add(kneeCap, kneeGold, shin, shinSpine, shinGold1, shinGold2, shinGold3, foot, footStrap);
    hipPivot.add(thigh, thighGuard, thighGold, kneePivot);
    return { hipPivot, kneePivot };
  }

  const leftLeg = createSamuraiLeg(-0.175);
  const rightLeg = createSamuraiLeg(0.175);

  // 5. Braços e ombreiras em camadas (Sode) com frisos dourados
  function createSamuraiArm(xOffset, sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(xOffset, 0.34, 0);

    const sodeGroup = new THREE.Group();
    sodeGroup.position.set(sideSign * 0.032, -0.025, 0);
    sodeGroup.rotation.z = sideSign * -0.12;

    const phiStartSode = sideSign > 0 ? 0.18 : -Math.PI * 0.92;
    const phiLenSode = Math.PI * 0.74;

    const sodeTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.124, 0.136, 0.068, 16, 1, false, phiStartSode, phiLenSode),
      armorRedMat
    );
    sodeTop.position.y = 0.062;

    const sodeMid1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.136, 0.148, 0.068, 16, 1, false, phiStartSode, phiLenSode),
      armorDeepMat
    );
    sodeMid1.position.y = -0.002;

    const sodeMid2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.148, 0.16, 0.068, 16, 1, false, phiStartSode, phiLenSode),
      armorRedMat
    );
    sodeMid2.position.y = -0.066;

    const sodeBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.172, 0.068, 16, 1, false, phiStartSode, phiLenSode),
      armorDeepMat
    );
    sodeBot.position.y = -0.13;

    const g1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.137, 0.139, 0.016, 16, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    g1.position.y = 0.028;

    const g2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.149, 0.151, 0.016, 16, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    g2.position.y = -0.036;

    const g3 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.161, 0.163, 0.016, 16, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    g3.position.y = -0.1;

    const g4 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.173, 0.175, 0.02, 16, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    g4.position.y = -0.164;

    sodeGroup.add(sodeTop, sodeMid1, sodeMid2, sodeBot, g1, g2, g3, g4);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.078, 0.22, 12), darkClothMat);
    upperArm.position.set(0, -0.11, 0);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.22, 0);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.074, 0.22, 12), armorRedMat);
    forearm.position.set(0, -0.11, 0);

    const koteMidGold = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.083, 0.02, 12), goldTrimMat);
    koteMidGold.position.set(0, -0.105, 0);

    const cuffGold = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.08, 0.028, 12), goldTrimMat);
    cuffGold.position.set(0, -0.19, 0);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), skinMat);
    hand.position.set(0, -0.23, 0);

    elbowPivot.add(forearm, koteMidGold, cuffGold, hand);
    shoulderPivot.add(sodeGroup, upperArm, elbowPivot);
    return { shoulderPivot, elbowPivot };
  }

  const leftArm = createSamuraiArm(-0.32, -1);
  const rightArm = createSamuraiArm(0.32, 1);

  // 6. Bainha (Saya) e Katana detalhada (lâmina ao longo de +Z)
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

  const hiltWrapBands = [-0.17, -0.12, -0.07, -0.02].map((zOff) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.018, 12), cordMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0, zOff);
    return band;
  });

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.036, 12), goldTrimMat);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, -0.23);

  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.026, 16), goldTrimMat);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.set(0, 0, 0.035);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 1.32), silverMat);
  blade.position.set(0, 0.01, 0.7);
  blade.rotation.x = 0.032;

  const bladeRidge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, 1.26), goldTrimMat);
  bladeRidge.position.set(0, 0.011, 0.68);
  bladeRidge.rotation.x = 0.032;

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.043, 0.14, 4), silverMat);
  tip.rotation.x = Math.PI / 2 + 0.048;
  tip.rotation.y = Math.PI / 4;
  tip.position.set(0, 0.029, 1.4);

  const slashTrailMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  const slashTrail = new THREE.Mesh(
    new THREE.RingGeometry(0.76, 1.44, 22, 1, -0.74, 1.48),
    slashTrailMat
  );
  slashTrail.rotation.y = Math.PI / 2;
  slashTrail.position.set(0, 0.01, 0.12);

  swordPivot.add(hilt, ...hiltWrapBands, pommel, tsuba, blade, bladeRidge, tip, slashTrail);
  rightArm.elbowPivot.add(swordPivot);

  upperBodyGroup.add(
    torsoShell,
    chestLamella,
    backLamella,
    ...frontStraps,
    ...torsoRibs,
    headGroup,
    leftArm.shoulderPivot,
    rightArm.shoulderPivot
  );
  // 7. Camadas de acabamento ilustrado: placas de contorno próprio, não apenas cilindros.
  // Todas ficam presas aos mesmos grupos articulados para preservar as animações.
  const outlineMat = new THREE.MeshStandardMaterial({ color: 0x211719, roughness: 0.88 });
  const armorHighlightMat = new THREE.MeshStandardMaterial({ color: 0xe04a35, roughness: 0.38, metalness: 0.22 });
  const goldDarkMat = new THREE.MeshStandardMaterial({ color: 0x9b5b16, roughness: 0.4, metalness: 0.72 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x090b10, roughness: 0.9 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x242027, roughness: 0.88 });

  function polygonMesh(points, depth, material, bevel = 0.008) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelSegments: 2,
      steps: 1, bevelSize: bevel, bevelThickness: bevel,
      curveSegments: 4
    });
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, material);
  }

  function addRivet(group, x, y, z, radius = 0.012) {
    const r = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), goldTrimMat);
    r.position.set(x, y, z);
    group.add(r);
    return r;
  }

  function addFrontLamella(group, centerY, width, height, count, z, material = armorRedMat) {
    const gap = 0.012;
    const usable = width - gap * (count - 1);
    for (let i = 0; i < count; i++) {
      const w = usable / count;
      const x = -width / 2 + i * (w + gap);
      const points = [
        [x + 0.012, centerY + height / 2],
        [x + w - 0.012, centerY + height / 2],
        [x + w, centerY + height / 2 - 0.025],
        [x + w - 0.018, centerY - height / 2],
        [x + 0.018, centerY - height / 2],
        [x, centerY + height / 2 - 0.025]
      ];
      const plate = polygonMesh(points, 0.025, i % 3 === 1 ? armorDeepMat : material, 0.004);
      plate.position.z = z;
      group.add(plate);
      // Filete dourado inferior de cada lâmina e dois rebites visíveis.
      const edge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.009, 0.012), goldTrimMat);
      edge.position.set(x + w / 2, centerY - height / 2 + 0.012, z + 0.031);
      group.add(edge);
      addRivet(group, x + w * 0.22, centerY + height * 0.24, z + 0.034, 0.0075);
      addRivet(group, x + w * 0.78, centerY + height * 0.24, z + 0.034, 0.0075);
    }
  }

  // Couraça frontal com silhueta trapezoidal e lâminas horizontais individualizadas.
  const breastOutline = polygonMesh([
    [-0.315, 0.405], [0.315, 0.405], [0.355, 0.29], [0.325, -0.12],
    [0.23, -0.235], [-0.23, -0.235], [-0.325, -0.12], [-0.355, 0.29]
  ], 0.035, outlineMat, 0.012);
  breastOutline.position.set(0, 0.12, 0.286);
  upperBodyGroup.add(breastOutline);

  const breastPanel = polygonMesh([
    [-0.294, 0.382], [0.294, 0.382], [0.329, 0.275], [0.302, -0.105],
    [0.215, -0.205], [-0.215, -0.205], [-0.302, -0.105], [-0.329, 0.275]
  ], 0.025, armorRedMat, 0.008);
  breastPanel.position.set(0, 0.12, 0.326);
  upperBodyGroup.add(breastPanel);
  addFrontLamella(upperBodyGroup, 0.405, 0.57, 0.066, 5, 0.356);
  addFrontLamella(upperBodyGroup, 0.325, 0.62, 0.066, 5, 0.356);
  addFrontLamella(upperBodyGroup, 0.245, 0.63, 0.066, 5, 0.356);
  addFrontLamella(upperBodyGroup, 0.165, 0.62, 0.066, 5, 0.356);
  addFrontLamella(upperBodyGroup, 0.085, 0.59, 0.066, 5, 0.356);
  addFrontLamella(upperBodyGroup, 0.005, 0.55, 0.062, 5, 0.356);

  // Contorno escuro e filetes laterais para dar a leitura de ilustração da referência.
  for (const side of [-1, 1]) {
    const piping = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.47, 0.014), goldDarkMat);
    piping.position.set(side * 0.303, 0.13, 0.374);
    upperBodyGroup.add(piping);
  }

  // Ombreiras em placas sobrepostas, largas e anguladas como as Sode da imagem.
  function addShoulderShell(arm, side) {
    const shoulder = new THREE.Group();
    const base = polygonMesh([
      [-0.155, 0.105], [-0.105, 0.17], [0.105, 0.17], [0.16, 0.105],
      [0.145, -0.13], [0.09, -0.18], [-0.105, -0.16], [-0.16, -0.09]
    ], 0.075, outlineMat, 0.012);
    shoulder.add(base);
    for (let row = 0; row < 3; row++) {
      const y = 0.105 - row * 0.075;
      const plate = polygonMesh([
        [-0.145 + row * 0.012, y + 0.035], [0.145 - row * 0.012, y + 0.035],
        [0.13 - row * 0.01, y - 0.035], [-0.13 + row * 0.01, y - 0.035]
      ], 0.018, row === 1 ? armorDeepMat : armorHighlightMat, 0.004);
      plate.position.z = 0.078;
      shoulder.add(plate);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.235 - row * 0.012, 0.012, 0.022), goldTrimMat);
      trim.position.set(0, y - 0.031, 0.101);
      shoulder.add(trim);
      for (const x of [-0.095, 0, 0.095]) addRivet(shoulder, x, y + 0.008, 0.105, 0.008);
    }
    shoulder.position.set(side * 0.005, 0.012, 0.015);
    shoulder.rotation.z = side * -0.13;
    arm.shoulderPivot.add(shoulder);
  }
  addShoulderShell(leftArm, -1);
  addShoulderShell(rightArm, 1);

  // Máscara Menpo redesenhada: bochechas angulares, maxilar e expressão severa.
  const maskOutline = polygonMesh([
    [-0.18, 0.095], [-0.125, 0.145], [0.125, 0.145], [0.18, 0.095],
    [0.155, -0.095], [0.075, -0.19], [0, -0.215], [-0.075, -0.19], [-0.155, -0.095]
  ], 0.035, outlineMat, 0.01);
  maskOutline.position.set(0, -0.028, 0.218);
  headGroup.add(maskOutline);
  const maskFace = polygonMesh([
    [-0.16, 0.09], [-0.115, 0.125], [0.115, 0.125], [0.16, 0.09],
    [0.137, -0.085], [0.065, -0.17], [0, -0.19], [-0.065, -0.17], [-0.137, -0.085]
  ], 0.025, armorRedMat, 0.006);
  maskFace.position.set(0, -0.028, 0.258);
  headGroup.add(maskFace);

  // Olhos estreitos e escuros, com sobrancelhas inclinadas e presas douradas.
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), blackMat);
    eye.scale.set(1.35, 0.48, 0.55);
    eye.position.set(side * 0.071, 0.025, 0.294);
    headGroup.add(eye);
    const brow = polygonMesh([[0, 0], [0.092, 0.018], [0.082, 0.043], [0.012, 0.03]], 0.018, outlineMat, 0.002);
    brow.position.set(side < 0 ? -0.12 : 0.03, 0.055, 0.292);
    if (side > 0) brow.rotation.y = Math.PI;
    headGroup.add(brow);
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.055, 5), goldTrimMat);
    fang.position.set(side * 0.092, -0.105, 0.302);
    fang.rotation.z = Math.PI;
    headGroup.add(fang);
  }
  // Bigode curvo em duas pontas, em vez de uma barra retangular.
  for (const side of [-1, 1]) {
    const mustacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.055, 0.305),
      new THREE.Vector3(side * 0.055, -0.065, 0.314),
      new THREE.Vector3(side * 0.115, -0.045, 0.30),
      new THREE.Vector3(side * 0.145, -0.015, 0.285)
    ]);
    headGroup.add(new THREE.Mesh(new THREE.TubeGeometry(mustacheCurve, 12, 0.012, 6, false), outlineMat));
  }

  // Chifres em crescente com curva contínua e ponta afilada.
  hornL.visible = false;
  hornR.visible = false;
  for (const side of [-1, 1]) {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.095, 0.13, 0.235),
      new THREE.Vector3(side * 0.15, 0.23, 0.235),
      new THREE.Vector3(side * 0.19, 0.34, 0.22),
      new THREE.Vector3(side * 0.17, 0.44, 0.205),
      new THREE.Vector3(side * 0.12, 0.47, 0.19)
    ]);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 24, 0.026, 8, false), silverMat);
    headGroup.add(horn);
    const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.085, 8), silverMat);
    hornTip.position.set(side * 0.12, 0.47, 0.19);
    hornTip.rotation.z = side * -0.55;
    headGroup.add(hornTip);
    const hornBase = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.009, 6, 12), goldTrimMat);
    hornBase.position.set(side * 0.095, 0.13, 0.235);
    headGroup.add(hornBase);
  }

  // Placa frontal do kabuto e faixa central dourada bem marcada.
  const helmetCrest = polygonMesh([
    [-0.17, 0.08], [-0.12, 0.16], [0, 0.205], [0.12, 0.16], [0.17, 0.08],
    [0.12, 0.025], [0, 0.065], [-0.12, 0.025]
  ], 0.025, goldTrimMat, 0.006);
  helmetCrest.position.set(0, 0.105, 0.246);
  headGroup.add(helmetCrest);

  // Placas da saia (kusazuri) com silhueta facetada e filetes frontais.
  function addSkirtPanel(x, y, width, angle = 0) {
    const panel = polygonMesh([
      [-width * 0.48, 0.105], [width * 0.48, 0.105], [width * 0.5, -0.04],
      [width * 0.34, -0.22], [-width * 0.34, -0.22], [-width * 0.5, -0.04]
    ], 0.035, outlineMat, 0.008);
    panel.position.set(x, y, 0.205);
    panel.rotation.z = angle;
    pelvisGroup.add(panel);
    const face = polygonMesh([
      [-width * 0.43, 0.09], [width * 0.43, 0.09], [width * 0.44, -0.035],
      [width * 0.3, -0.19], [-width * 0.3, -0.19], [-width * 0.44, -0.035]
    ], 0.018, armorRedMat, 0.004);
    face.position.set(x, y, 0.246);
    face.rotation.z = angle;
    pelvisGroup.add(face);
    for (let r = 0; r < 3; r++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(width * (0.72 - r * 0.08), 0.009, 0.012), goldTrimMat);
      line.position.set(x, y + 0.035 - r * 0.065, 0.269);
      line.rotation.z = angle;
      pelvisGroup.add(line);
    }
    addRivet(pelvisGroup, x - width * 0.28, y + 0.055, 0.272, 0.008);
    addRivet(pelvisGroup, x + width * 0.28, y + 0.055, 0.272, 0.008);
  }
  addSkirtPanel(-0.205, -0.34, 0.29, 0.08);
  addSkirtPanel(0.205, -0.34, 0.29, -0.08);
  addSkirtPanel(0, -0.36, 0.31, 0);

  // Grevas com placa frontal facetada e botas escuras como na referência.
  for (const leg of [leftLeg, rightLeg]) {
    const shinPlate = polygonMesh([
      [-0.095, 0.105], [0.095, 0.105], [0.082, -0.13], [0.045, -0.19],
      [-0.045, -0.19], [-0.082, -0.13]
    ], 0.035, outlineMat, 0.006);
    shinPlate.position.set(0, -0.14, 0.082);
    leg.kneePivot.add(shinPlate);
    const shinFace = polygonMesh([
      [-0.078, 0.09], [0.078, 0.09], [0.068, -0.12], [0.035, -0.17],
      [-0.035, -0.17], [-0.068, -0.12]
    ], 0.022, armorHighlightMat, 0.004);
    shinFace.position.set(0, -0.14, 0.12);
    leg.kneePivot.add(shinFace);
    for (const yy of [-0.07, -0.14, -0.21]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.012, 0.016), goldTrimMat);
      band.position.set(0, yy, 0.148);
      leg.kneePivot.add(band);
    }
    // Corrige a leitura clara do calçado original: botas pretas/marrom-escuras.
    leg.kneePivot.traverse((obj) => {
      if (obj.isMesh && obj.geometry && obj.geometry.type === 'CapsuleGeometry') obj.material = bootMat;
    });
  }

  // Lâmina curva de katana em geometria própria; substitui a aparência de barra reta.
  blade.visible = false;
  bladeRidge.visible = false;
  tip.visible = false;
  const katanaShape = new THREE.Shape();
  katanaShape.moveTo(-0.026, 0.02);
  katanaShape.lineTo(0.026, 0.02);
  katanaShape.quadraticCurveTo(0.034, 0.48, 0.018, 0.94);
  katanaShape.quadraticCurveTo(0.012, 1.18, 0.0, 1.31);
  katanaShape.lineTo(-0.018, 1.29);
  katanaShape.quadraticCurveTo(-0.006, 0.82, -0.026, 0.02);
  const katanaGeo = new THREE.ExtrudeGeometry(katanaShape, { depth: 0.012, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.004, bevelThickness: 0.004 });
  const katanaBlade = new THREE.Mesh(katanaGeo, silverMat);
  katanaBlade.position.set(0, 0.005, 0.045);
  katanaBlade.rotation.x = Math.PI / 2; // eixo longitudinal da lâmina alinhado ao +Z, como a katana original.
  swordPivot.add(katanaBlade);
  const katanaSpine = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 1.18), goldDarkMat);
  katanaSpine.position.set(0.012, 0.012, 0.69);
  katanaSpine.rotation.x = -Math.PI / 2;
  katanaSpine.visible = false; // o brilho da lâmina fica limpo, sem falsa nervura dourada.

  // A bainha recebe uma faixa de acabamento e ponteira metálica.
  const sayaRing = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 12), goldTrimMat);
  sayaRing.position.set(0, 0.24, 0);
  sheathGroup.add(sayaRing);

  // Fim das camadas adicionais de fidelidade visual.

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
