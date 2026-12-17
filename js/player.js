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

  // Observando a captura:
  // A câmera olha para -Z e o personagem gira com rotation.y = Math.atan2(-facingZ, facingX).
  // Quando facingX = 1, facingZ = 0: rotation.y = 0 -> +X aponta para a DIREITA da tela,
  // -X aponta para a ESQUERDA da tela, +Z aponta para a FRENTE da tela (em direção à câmera),
  // e -Z aponta para o FUNDO da tela.
  //
  // Na captura anterior:
  // - O rosto e os chifres estavam voltados para +Z (em direção à câmera/frente da tela),
  //   mas o neckGuard foi criado em -X (que na tela é a esquerda), parecendo estar "no rosto/lado"!
  // - As ombreiras em CylinderGeometry(rTop, rBot, h, seg, 1, false, thetaStart, thetaLength):
  //   no cilindro sem rotação, o eixo principal é Y, e o ângulo theta começa em +Z (theta=0) e vai
  //   para +X (theta=PI/2). Quando girávamos rotation.y = PI/2, o arco acabava abrindo em +X (frente)
  //   em vez de abrir para fora no eixo Z!
  //
  // Vamos orientar TUDO de forma explícita e limpa:
  // Frente visual do personagem no modelo = +Z (em direção à câmera quando rotation.y = 0),
  // Trás (nuca) = -Z,
  // Esquerda = -X, Direita = +X.

  // 1. Quadril, faixa (Obi) e saia de placas (Kusazuri)
  const hipCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.22, 16), darkClothMat);
  hipCore.position.set(0, -0.24, 0);

  const sashRing = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.13, 18), whiteSashMat);
  sashRing.position.set(0, -0.18, 0);

  const sashAccent = new THREE.Mesh(new THREE.CylinderGeometry(0.362, 0.362, 0.035, 18), goldTrimMat);
  sashAccent.position.set(0, -0.18, 0);

  const sashKnotL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.11), whiteSashMat);
  sashKnotL.position.set(-0.37, -0.19, -0.04);

  const sashKnotR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.11), whiteSashMat);
  sashKnotR.position.set(0.37, -0.19, -0.04);

  function createKusazuriPlate(xPos) {
    const g = new THREE.Group();
    // Placa curva aberta para +Z (frente)
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.21, 0.31, 12, 1, false, -0.8, 1.6),
      armorRedMat
    );

    const midRib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.192, 0.028, 12, 1, true, -0.8, 1.6),
      armorDeepMat
    );
    midRib.position.y = -0.02;

    const trim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.213, 0.215, 0.045, 12, 1, true, -0.8, 1.6),
      goldTrimMat
    );
    trim.position.y = -0.135;

    g.add(plate, midRib, trim);
    g.position.set(xPos, -0.35, 0.02);
    return g;
  }

  const skirtL = createKusazuriPlate(-0.24);
  const skirtR = createKusazuriPlate(0.24);

  // 2. Tronco couraçado (Do)
  const torsoShell = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.345, 0.62, 16), armorRedMat);
  torsoShell.scale.set(1.12, 1, 0.92);
  torsoShell.position.set(0, 0.16, 0);

  const chestPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.24, 14, 1, false, -0.95, 1.9),
    armorDeepMat
  );
  chestPlate.scale.set(1.12, 1, 0.95);
  chestPlate.position.set(0, 0.24, 0.03);

  const ribGold1 = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.335, 0.048, 16), goldTrimMat);
  ribGold1.scale.set(1.14, 1, 0.95);
  ribGold1.position.set(0, 0.34, 0);

  const ribGold2 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.35, 0.048, 16), goldTrimMat);
  ribGold2.scale.set(1.14, 1, 0.95);
  ribGold2.position.set(0, 0.14, 0);

  const ribGold3 = new THREE.Mesh(new THREE.CylinderGeometry(0.352, 0.36, 0.05, 16), goldTrimMat);
  ribGold3.scale.set(1.14, 1, 0.95);
  ribGold3.position.set(0, -0.06, 0);

  // 3. Cabeça, Menpo e Kabuto:
  // Frente = +Z, Trás (nuca) = -Z
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0.02);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 14), skinMat);

  // Menpo na frente (+Z)
  const menpoShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.242, 14, 12, -Math.PI * 0.45, Math.PI * 0.9, 0.48, 1.05),
    armorDeepMat
  );
  menpoShell.position.set(0, -0.02, 0.02);

  const menpoGold = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.06), goldTrimMat);
  menpoGold.position.set(0, -0.06, 0.23);

  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), darkClothMat);
  eyeLeft.position.set(-0.075, 0.04, 0.21);
  const eyeRight = eyeLeft.clone();
  eyeRight.position.x = 0.075;

  const kabutoBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    armorRedMat
  );
  kabutoBowl.position.set(0, 0.05, -0.02);

  const kabutoGoldBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.295, 0.04, 18, 1, true),
    goldTrimMat
  );
  kabutoGoldBand.position.set(0, 0.07, -0.02);

  const tehenRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 8, 14), goldTrimMat);
  tehenRing.rotation.x = Math.PI / 2;
  tehenRing.position.set(0, 0.33, -0.02);

  // Shikoro (protetor de nuca) ESTRITAMENTE ATRÁS (-Z):
  // Usamos um cilindro aberto centrado em -Z (phiStart = Math.PI * 0.65, phiLength = Math.PI * 0.7)
  // e girado em rotation.y = Math.PI / 2 para o arco apontar para -Z (trás da cabeça)!
  const neckGuardUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.295, 0.335, 0.11, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7),
    armorRedMat
  );
  neckGuardUpper.rotation.y = Math.PI / 2;
  neckGuardUpper.position.set(0, 0.02, -0.03);
  neckGuardUpper.rotation.x = -0.18;

  const neckGuardLower = new THREE.Mesh(
    new THREE.CylinderGeometry(0.335, 0.38, 0.11, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7),
    armorDeepMat
  );
  neckGuardLower.rotation.y = Math.PI / 2;
  neckGuardLower.position.set(0, -0.08, -0.05);
  neckGuardLower.rotation.x = -0.24;

  // Fukigaeshi nas laterais frontais (+Z, ±X)
  const fukigaeshiL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.13, 0.12), armorRedMat);
  fukigaeshiL.position.set(-0.25, 0.01, 0.15);
  fukigaeshiL.rotation.y = 0.38;
  fukigaeshiL.rotation.x = 0.12;

  const fukigaeshiR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.13, 0.12), armorRedMat);
  fukigaeshiR.position.set(0.25, 0.01, 0.15);
  fukigaeshiR.rotation.y = -0.38;
  fukigaeshiR.rotation.x = 0.12;

  function createCrescentHorn(sideSign) {
    const hornGroup = new THREE.Group();
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.05, 0.2, 10), silverMat);
    lower.position.set(sideSign * 0.04, 0.07, 0.04);
    lower.rotation.x = 0.55;
    lower.rotation.z = sideSign * -0.22;

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.026, 0.22, 10), silverMat);
    upper.position.set(sideSign * 0.07, 0.21, 0.12);
    upper.rotation.x = -0.25;
    upper.rotation.z = sideSign * -0.15;

    hornGroup.add(lower, upper);
    hornGroup.position.set(sideSign * 0.08, 0.13, 0.22);
    return hornGroup;
  }

  const hornL = createCrescentHorn(-1);
  const hornR = createCrescentHorn(1);
  const centerCrest = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), goldTrimMat);
  centerCrest.position.set(0, 0.14, 0.24);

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

  // 4. Pernas articuladas (frente = +Z)
  function createSamuraiLeg(xOffset) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(xOffset, -0.3, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.125, 0.29, 12), darkClothMat);
    thigh.position.set(0, -0.14, 0);

    const thighGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.135, 0.14, 12, 1, false, -0.7, 1.4),
      armorDeepMat
    );
    thighGuard.position.set(0, -0.14, 0.02);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.28, 0);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), armorRedMat);
    kneeCap.position.set(0, 0, 0.04);

    const kneeGold = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldTrimMat);
    kneeGold.position.set(0, 0, 0.11);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.09, 0.29, 12), armorRedMat);
    shin.position.set(0, -0.145, 0);

    const shinGold1 = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.104, 0.032, 12), goldTrimMat);
    shinGold1.position.set(0, -0.09, 0);

    const shinGold2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.096, 0.036, 12), goldTrimMat);
    shinGold2.position.set(0, -0.22, 0);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.15, 6, 10), whiteSashMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, -0.29, 0.07);

    kneePivot.add(kneeCap, kneeGold, shin, shinGold1, shinGold2, foot);
    hipPivot.add(thigh, thighGuard, kneePivot);
    return { hipPivot, kneePivot };
  }

  const leftLeg = createSamuraiLeg(-0.17);
  const rightLeg = createSamuraiLeg(0.17);

  // 5. Braços e ombreiras (Sode) viradas para os LADOS externos (-X / +X):
  // Em CylinderGeometry, theta = 0 é +Z e theta = PI/2 é +X.
  // Para a placa envolver a parte externa do ombro (-X para esquerda, +X para direita)
  // sem apontar para a frente (+Z):
  // - Lado direito (+X): centro do arco em +X (theta em torno de +PI/2, ex: phiStart = 0.15, phiLength = PI * 0.85)
  // - Lado esquerdo (-X): centro do arco em -X (theta em torno de -PI/2, ex: phiStart = -PI * 0.95, phiLength = PI * 0.85)
  function createSamuraiArm(xOffset, sideSign) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(xOffset, 0.36, 0);

    const sodeGroup = new THREE.Group();
    sodeGroup.position.set(sideSign * 0.11, -0.02, 0);
    sodeGroup.rotation.z = sideSign * -0.22; // abre levemente para fora na lateral

    const phiStartSode = sideSign > 0 ? 0.12 : -Math.PI * 0.97;
    const phiLenSode = Math.PI * 0.85;

    const sode = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.195, 0.26, 14, 1, false, phiStartSode, phiLenSode),
      armorRedMat
    );

    const sodeMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.177, 0.179, 0.028, 14, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
    sodeMid.position.y = 0.01;

    const sodeGold = new THREE.Mesh(
      new THREE.CylinderGeometry(0.199, 0.201, 0.04, 14, 1, true, phiStartSode, phiLenSode),
      goldTrimMat
    );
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

  // 6. Bainha (Saya) e Katana:
  // No braço pendurado em -Y, para o ataque ir para a FRENTE (+Z),
  // usamos rotation.x NEGATIVO para mover o braço para +Z (frente)!
  // Na espada, vamos apontar a lâmina ao longo de +Z (frente) no swordPivot:
  // hilt em -Z, tsuba em +Z, blade em +Z.
  const sheathGroup = new THREE.Group();
  sheathGroup.position.set(-0.34, -0.2, -0.12);
  sheathGroup.rotation.set(Math.PI / 2 - 0.2, 0, -0.25);

  const sheathBody = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.9, 10), armorDeepMat);
  const sheathGoldCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.06, 10), goldTrimMat);
  sheathGoldCap.position.y = 0.42;
  const sageoCord = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), cordMat);
  sageoCord.position.y = 0.22;
  sheathGroup.add(sheathBody, sheathGoldCap, sageoCord);

  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.02, -0.22, 0.02);

  // Lâmina alinhada ao longo do eixo +Z (frente)
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.26, 10), darkClothMat);
  hilt.rotation.x = Math.PI / 2;
  hilt.position.set(0, 0, -0.1);

  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10), goldTrimMat);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, -0.24);

  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.03, 14), goldTrimMat);
  tsuba.rotation.x = Math.PI / 2;
  tsuba.position.set(0, 0, 0.04);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 1.26), silverMat);
  blade.position.set(0, 0, 0.68);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), silverMat);
  tip.rotation.x = Math.PI / 2;
  tip.rotation.y = Math.PI / 4;
  tip.position.set(0, 0, 1.36);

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
  slashTrail.rotation.y = Math.PI / 2;
  slashTrail.position.set(0, 0, 0.1);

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

  function setFacing(vx, vz) {
    const len = Math.hypot(vx, vz);
    if (len < 0.05) return;
    state.facingX = vx / len;
    state.facingZ = vz / len;
    // Modelo tem frente local em +Z: atan2(vx, vz) faz +Z apontar exatamente para (vx, vz)
    playerMesh.rotation.y = Math.atan2(state.facingX, state.facingZ);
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

    // Pernas (frente = +Z: rotation.x negativo leva a perna para +Z)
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

    // Braços e postura fora de ataque
    // Como a frente do modelo é +Z, rotation.x NEGATIVO leva o braço para a FRENTE (+Z),
    // e rotation.x POSITIVO leva o braço para TRÁS (-Z).
    // Nunca usamos rotação que "quebra" para trás na guarda.
    if (!isAttacking) {
      const walkSwing = isMoving && !isMounted ? Math.sin(walkPhase) : 0;
      const idleBreath = !isMoving ? Math.sin(performance.now() * 0.0035) * 0.025 : 0;

      upperBodyGroup.rotation.y = isMoving ? walkSwing * 0.08 : 0.1;
      upperBodyGroup.rotation.x = isMoving ? -0.04 : -0.02;
      headGroup.rotation.y = -upperBodyGroup.rotation.y * 0.5;

      // Braço esquerdo balança em oposição à perna esquerda
      leftArm.shoulderPivot.rotation.x = walkSwing * 0.34 - 0.12 + idleBreath;
      leftArm.shoulderPivot.rotation.z = -0.08;
      leftArm.elbowPivot.rotation.x = -0.45 - Math.max(0, -walkSwing) * 0.2;

      // Braço direito em guarda frontal natural, sem ir para trás
      const mountArmX = isMounted ? -0.35 : -0.28;
      rightArm.shoulderPivot.rotation.x = mountArmX - walkSwing * 0.28 + idleBreath;
      rightArm.shoulderPivot.rotation.z = 0.08;
      rightArm.elbowPivot.rotation.x = isMounted ? -0.58 : -0.5;

      // Lâmina (+Z) apontada levemente para frente/baixo
      swordPivot.rotation.set(0.22, -0.1, 0);
      slashTrail.rotation.set(0, Math.PI / 2, 0);
      return;
    }

    if (state.comboStep === 1) {
      // Golpe 1: corte de cima para baixo na frente (+Z):
      // shoulderPivot.rotation.x vai de -1.45 (alto/frente) até -0.25 (altura do peito/frente)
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
      // Golpe 2: corte lateral horizontal na frente (+Z)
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
      // Golpe 3: estocada frontal reta (+Z)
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
    armorRedMat.color.setHex(state.invuln > 0 ? 0xfca5a5 : 0xb91c1c);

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
