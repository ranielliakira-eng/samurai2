import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { createCombatSystem } from './combat.js';
import { buildJapaneseWorld, WORLD_BOUNDS } from './world.js';
import { createEnemySystem } from './enemies.js';
import { createHorseMount } from './mount.js';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 4, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const world = buildJapaneseWorld(scene);

// Materiais orgânicos e metálicos mais suaves e naturais
const armorRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.25 });
const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.7 });
const silverMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.22, metalness: 0.85 });
const darkClothMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xf3c69f, roughness: 0.72 });
const whiteSashMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.7 });

const playerMesh = new THREE.Group();
const pelvisGroup = new THREE.Group(); // base do quadril e pernas
const upperBodyGroup = new THREE.Group(); // tronco + cabeça + braços (gira na postura/golpe)

// 1. Quadril, faixa e saia de placas arredondada
const hipCore = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.24, 14), darkClothMat);
hipCore.position.set(0, -0.24, 0);

const sashRing = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.13, 16), whiteSashMat);
sashRing.position.set(0, -0.18, 0);

function createKusazuriPlate(zPos) {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.32, 10, 1, false, -0.8, 1.6), armorRedMat);
  plate.rotation.y = Math.PI / 2;
  const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.223, 0.225, 0.05, 10, 1, true, -0.8, 1.6), goldTrimMat);
  trim.rotation.y = Math.PI / 2;
  trim.position.y = -0.14;
  g.add(plate, trim);
  g.position.set(0.02, -0.38, zPos);
  return g;
}

const skirtL = createKusazuriPlate(-0.26);
const skirtR = createKusazuriPlate(0.26);

// 2. Tronco curvo (Do)
const torsoShell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.64, 14), armorRedMat);
torsoShell.scale.set(0.92, 1, 1.12);
torsoShell.position.set(0, 0.16, 0);

const ribGold1 = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.345, 0.06, 14), goldTrimMat);
ribGold1.scale.set(0.94, 1, 1.14);
ribGold1.position.set(0, 0.28, 0);

const ribGold2 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.06, 14), goldTrimMat);
ribGold2.scale.set(0.94, 1, 1.14);
ribGold2.position.set(0, 0.06, 0);

// 3. Cabeça, Menpo e Kabuto com chifres Kuwagata
const headGroup = new THREE.Group();
headGroup.position.set(0.02, 0.66, 0);

const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 14), skinMat);
const menpoShell = new THREE.Mesh(new THREE.SphereGeometry(0.255, 14, 12, 0, Math.PI, 0.45, 1.1), armorRedMat);
menpoShell.rotation.y = -Math.PI / 2;
menpoShell.position.set(0.02, -0.02, 0);

const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), darkClothMat);
eyeLeft.position.set(0.22, 0.04, -0.08);
const eyeRight = eyeLeft.clone();
eyeRight.position.z = 0.08;

const kabutoBowl = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), armorRedMat);
kabutoBowl.position.set(-0.02, 0.05, 0);

const neckGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.39, 0.22, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9), armorRedMat);
neckGuard.position.set(-0.06, -0.08, 0);
neckGuard.rotation.z = 0.25;

// Chifres crescentes mais orgânicos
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

// 4. Pernas articuladas com formato de coxa/canela/pé mais orgânico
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

// 5. Braços com ombreiras arredondadas (Sode)
function createSamuraiArm(zOffset, sideSign) {
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(0, 0.38, zOffset);

  const sode = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.28, 12, 1, false, -0.9, 1.8), armorRedMat);
  sode.rotation.y = Math.PI / 2;
  sode.position.set(0, -0.02, sideSign * 0.08);
  sode.rotation.x = sideSign * -0.25;

  const sodeGold = new THREE.Mesh(new THREE.CylinderGeometry(0.213, 0.215, 0.045, 12, 1, true, -0.9, 1.8), goldTrimMat);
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

// 6. Bainha (Saya) e Katana com lâmina afilada e rastro de corte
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

const horseMount = createHorseMount(scene);
const enemySystem = createEnemySystem(scene);
const combat = createCombatSystem(scene);

const btnHitbox = document.getElementById('btn-hitbox');
const btnMount = document.getElementById('btn-mount');
const statusText = document.getElementById('status-text');
const endBanner = document.getElementById('end-banner');
const endTitle = document.getElementById('end-title');

function handleToggleBoxes() {
  const active = combat.toggleBoxes();
  btnHitbox.textContent = active ? 'Boxes: ON (H)' : 'Boxes: OFF (H)';
  btnHitbox.classList.toggle('active', active);
}
btnHitbox.addEventListener('click', handleToggleBoxes);

let gameOver = false;
let walkPhase = 0;

const ATTACK_DURATION = 0.22;
const COMBO_WINDOW_DURATION = 0.55;

const playerState = {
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

function getGroundY() {
  return horseMount.state.mounted ? 2.15 : 0.9;
}

function setPlayerFacing(vx, vz) {
  const len = Math.hypot(vx, vz);
  if (len < 0.05) return;
  playerState.facingX = vx / len;
  playerState.facingZ = vz / len;
  playerMesh.rotation.y = Math.atan2(-playerState.facingZ, playerState.facingX);
}

function startComboAttack(step) {
  playerState.comboStep = step;
  playerState.attackTime = ATTACK_DURATION;
  playerState.comboWindowTimer = COMBO_WINDOW_DURATION;
  playerState.comboQueued = false;
  playerState.attackHitApplied = false;
}

function showEnd(title, color) {
  gameOver = true;
  endTitle.textContent = title;
  endTitle.style.color = color;
  endBanner.classList.add('show');
}

function resetGame() {
  playerState.hp = 100;
  playerState.facingX = 1;
  playerState.facingZ = 0;
  playerState.vy = 0;
  playerState.grounded = true;
  playerState.attackTime = 0;
  playerState.comboStep = 0;
  playerState.comboWindowTimer = 0;
  playerState.comboQueued = false;
  playerState.attackHitApplied = false;
  playerState.invuln = 0;
  gameOver = false;
  walkPhase = 0;

  playerMesh.position.set(0, 0.9, 0);
  playerMesh.rotation.set(0, 0, 0);
  playerMesh.scale.set(1, 1, 1);
  pelvisGroup.position.set(0, 0, 0);
  upperBodyGroup.rotation.set(0, 0, 0);
  swordPivot.rotation.set(0, 0, 0);

  horseMount.resetMount(playerMesh, playerState);
  enemySystem.resetWaves();
  endBanner.classList.remove('show');
}

resetGame();

document.getElementById('btn-restart').addEventListener('click', resetGame);
document.getElementById('btn-reset-top').addEventListener('click', resetGame);

const keys = {};
const joyVector = { x: 0, y: 0 };

function triggerJump() {
  if (!gameOver && playerState.grounded) {
    playerState.vy = horseMount.state.mounted ? 10.5 : 9;
    playerState.grounded = false;
  }
}

function triggerMountToggle() {
  if (gameOver || playerState.hp <= 0) return;
  const result = horseMount.toggleMount(playerMesh, playerState);
  if (result === 'mounted') {
    setPlayerFacing(playerState.facingX, playerState.facingZ);
  }
}

function triggerAttack() {
  if (gameOver) return;

  if (playerState.attackTime <= 0) {
    const nextStep = playerState.comboWindowTimer > 0 && playerState.comboStep < 3
      ? playerState.comboStep + 1
      : 1;
    startComboAttack(nextStep);
  } else if (playerState.comboStep < 3) {
    playerState.comboQueued = true;
  }
}

function updateSwordAndMartialPose(dt, isMoving) {
  const isAttacking = playerState.attackTime > 0;
  const progress = isAttacking ? 1 - Math.max(0, playerState.attackTime / ATTACK_DURATION) : 0;

  if (isAttacking) {
    slashTrailMat.opacity = Math.sin(progress * Math.PI) * (playerState.comboStep === 3 ? 0.9 : 0.65);
    slashTrailMat.color.setHex(playerState.comboStep === 3 ? 0xfef08a : 0xe0f2fe);
  } else {
    slashTrailMat.opacity = 0;
  }

  // Base firme de samurai (posição de guarda)
  if (horseMount.state.mounted) {
    pelvisGroup.position.y = 0.04;
    leftLeg.hipPivot.rotation.z = 0.42;
    leftLeg.kneePivot.rotation.z = -0.68;
    rightLeg.hipPivot.rotation.z = 0.42;
    rightLeg.kneePivot.rotation.z = -0.68;
  } else if (!playerState.grounded) {
    pelvisGroup.position.y = 0.05;
    leftLeg.hipPivot.rotation.z = -0.45;
    leftLeg.kneePivot.rotation.z = -0.55;
    rightLeg.hipPivot.rotation.z = 0.35;
    rightLeg.kneePivot.rotation.z = -0.35;
  } else if (isMoving) {
    // Passo firme de samurai (deslizamento controlado sem saltitar excessivamente)
    walkPhase += dt * 8.5;
    const step = Math.sin(walkPhase);
    pelvisGroup.position.y = -0.05 + Math.abs(step) * 0.03;
    leftLeg.hipPivot.rotation.z = step * 0.34;
    leftLeg.kneePivot.rotation.z = -0.25 - Math.max(0, -step) * 0.35;
    rightLeg.hipPivot.rotation.z = -step * 0.34;
    rightLeg.kneePivot.rotation.z = -0.25 - Math.max(0, step) * 0.35;
  } else {
    // Postura de guarda (kamae) com respiração serena
    pelvisGroup.position.y = -0.06 + Math.sin(performance.now() * 0.0035) * 0.02;
    leftLeg.hipPivot.rotation.z = -0.24;
    leftLeg.kneePivot.rotation.z = -0.26;
    rightLeg.hipPivot.rotation.z = 0.26;
    rightLeg.kneePivot.rotation.z = -0.28;
  }

  // Movimento do tronco e braços no golpe da katana
  if (!isAttacking) {
    upperBodyGroup.rotation.y = isMoving ? 0.14 : 0.22;
    upperBodyGroup.rotation.z = isMoving ? -0.07 : -0.03;

    leftArm.shoulderPivot.rotation.z = -0.28;
    leftArm.shoulderPivot.rotation.x = 0.15;
    leftArm.elbowPivot.rotation.z = -0.55;

    rightArm.shoulderPivot.rotation.z = -0.35;
    rightArm.shoulderPivot.rotation.x = -0.18;
    rightArm.elbowPivot.rotation.z = -0.65;

    swordPivot.rotation.set(0.2, 0.28, -0.35);
    return;
  }

  if (playerState.comboStep === 1) {
    // Corte horizontal rápido com giro do tronco
    upperBodyGroup.rotation.y = -0.45 + progress * 0.95;
    upperBodyGroup.rotation.z = -0.08;
    rightArm.shoulderPivot.rotation.z = -0.55;
    rightArm.elbowPivot.rotation.z = -0.2;
    leftArm.shoulderPivot.rotation.z = -0.2;
    leftArm.elbowPivot.rotation.z = -0.35;
    swordPivot.rotation.set(0, -1.0 + progress * 2.0, 0);
  } else if (playerState.comboStep === 2) {
    // Corte ascendente / cruzado inverso
    upperBodyGroup.rotation.y = 0.5 - progress * 1.0;
    upperBodyGroup.rotation.z = -0.1;
    rightArm.shoulderPivot.rotation.z = -0.4;
    rightArm.elbowPivot.rotation.z = -0.15;
    leftArm.shoulderPivot.rotation.z = -0.35;
    leftArm.elbowPivot.rotation.z = -0.25;
    swordPivot.rotation.set(0.25, 1.0 - progress * 2.0, 0.25);
  } else {
    // Golpe final pesado de cima para baixo (avanco de tronco)
    upperBodyGroup.rotation.y = -0.25 + progress * 0.55;
    upperBodyGroup.rotation.z = -0.22 * Math.sin(progress * Math.PI);
    rightArm.shoulderPivot.rotation.z = -1.15 + progress * 1.55;
    rightArm.elbowPivot.rotation.z = -0.15;
    leftArm.shoulderPivot.rotation.z = -0.95 + progress * 1.3;
    leftArm.elbowPivot.rotation.z = -0.2;
    swordPivot.rotation.set(0, -1.25 + progress * 2.35, -0.4 + progress * 0.75);
  }
}

function updateMountButtonUI() {
  const ready = horseMount.canMount(playerMesh);
  btnMount.classList.toggle('ready', ready);
  btnMount.classList.toggle('mounted', horseMount.state.mounted);
  btnMount.textContent = horseMount.state.mounted ? 'DESCER' : 'CAVALO';
}

// --- JOYSTICK VIRTUAL ---
const joyBase = document.getElementById('joystick-base');
const joyKnob = document.getElementById('joystick-knob');
const maxRadius = 36;
let activePointerId = null;

function updateJoystick(clientX, clientY) {
  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);

  if (dist > maxRadius) {
    dx = (dx / dist) * maxRadius;
    dy = (dy / dist) * maxRadius;
  }

  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVector.x = dx / maxRadius;
  joyVector.y = dy / maxRadius;
}

function resetJoystick() {
  activePointerId = null;
  joyVector.x = 0;
  joyVector.y = 0;
  joyKnob.style.transform = 'translate(0px, 0px)';
}

joyBase.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  activePointerId = e.pointerId;
  joyBase.setPointerCapture(e.pointerId);
  updateJoystick(e.clientX, e.clientY);
});
joyBase.addEventListener('pointermove', (e) => {
  if (e.pointerId !== activePointerId) return;
  e.preventDefault();
  updateJoystick(e.clientX, e.clientY);
});
joyBase.addEventListener('pointerup', (e) => {
  if (e.pointerId === activePointerId) resetJoystick();
});
joyBase.addEventListener('pointercancel', (e) => {
  if (e.pointerId === activePointerId) resetJoystick();
});

// --- BOTÕES DIREITOS ---
const btnJump = document.getElementById('btn-jump');
const btnAttack = document.getElementById('btn-attack');

btnMount.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  btnMount.classList.add('active');
  triggerMountToggle();
});
btnMount.addEventListener('pointerup', () => btnMount.classList.remove('active'));
btnMount.addEventListener('pointercancel', () => btnMount.classList.remove('active'));

btnJump.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  btnJump.classList.add('active');
  triggerJump();
});
btnJump.addEventListener('pointerup', () => btnJump.classList.remove('active'));
btnJump.addEventListener('pointercancel', () => btnJump.classList.remove('active'));

btnAttack.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  btnAttack.classList.add('active');
  triggerAttack();
});
btnAttack.addEventListener('pointerup', () => btnAttack.classList.remove('active'));
btnAttack.addEventListener('pointercancel', () => btnAttack.classList.remove('active'));

// --- TECLADO ---
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyH') handleToggleBoxes();
  if (e.code === 'KeyR') resetGame();
  if (e.code === 'KeyE' || e.code === 'KeyF') triggerMountToggle();
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerJump();
  if (e.code === 'Space') {
    e.preventDefault();
    triggerAttack();
  }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (playerState.invuln > 0) playerState.invuln = Math.max(0, playerState.invuln - dt);

  let isMoving = false;

  if (!gameOver) {
    let dirX = 0;
    let dirZ = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) dirX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dirX += 1;
    if (keys['KeyW']) dirZ -= 1;
    if (keys['KeyS']) dirZ += 1;

    if (Math.abs(joyVector.x) > 0.12) dirX = joyVector.x;
    if (Math.abs(joyVector.y) > 0.12) dirZ = joyVector.y;

    isMoving = Math.hypot(dirX, dirZ) > 0.12;
    if (isMoving) {
      setPlayerFacing(dirX, dirZ);
    }

    const moveSpeedX = horseMount.state.mounted ? 7.8 : 6.0;
    const moveSpeedZ = horseMount.state.mounted ? 5.6 : 4.5;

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

    const floorY = getGroundY();
    if (!playerState.grounded) {
      playerState.vy -= 24 * dt;
      playerMesh.position.y += playerState.vy * dt;
      if (playerMesh.position.y <= floorY) {
        playerMesh.position.y = floorY;
        playerState.vy = 0;
        playerState.grounded = true;
      }
    } else if (playerMesh.position.y !== floorY && playerState.hp > 0) {
      playerMesh.position.y = floorY;
    }

    horseMount.syncHorseTransform(playerMesh, playerState);
    enemySystem.updateEnemies(dt, playerMesh, gameOver);
    combat.resolveBodyCollisions({
      playerMesh,
      playerState,
      enemies: enemySystem.enemies,
      isMounted: horseMount.state.mounted
    });
    horseMount.syncHorseTransform(playerMesh, playerState);
  }

  combat.updateBoxes({
    playerMesh,
    playerState,
    enemies: enemySystem.enemies,
    isMounted: horseMount.state.mounted
  });

  if (!gameOver) {
    playerMesh.scale.set(1, 1, 1);

    if (playerState.attackTime > 0) {
      playerState.attackTime = Math.max(0, playerState.attackTime - dt);

      if (playerState.attackTime === 0 && playerState.comboQueued && playerState.comboStep < 3) {
        startComboAttack(playerState.comboStep + 1);
      }
    } else if (playerState.comboWindowTimer > 0) {
      playerState.comboWindowTimer = Math.max(0, playerState.comboWindowTimer - dt);
      if (playerState.comboWindowTimer === 0) {
        playerState.comboStep = 0;
      }
    }

    updateSwordAndMartialPose(dt, isMoving);

    combat.resolveHits({
      playerMesh,
      playerState,
      enemies: enemySystem.enemies,
      onEnemyDefeated: (enemy) => enemySystem.startEnemyDeath(enemy),
      onDefeat: () => showEnd('Fim de Jogo', '#fca5a5'),
      isMounted: horseMount.state.mounted
    });

    if (!gameOver) {
      const waveStatus = enemySystem.advanceWaveIfCleared();
      if (waveStatus === 'all_cleared') {
        showEnd('Vitória! Todas as ondas derrotadas', '#fde047');
      }
    }
  } else {
    playerMesh.scale.set(1, 1, 1);
    slashTrailMat.opacity = 0;
    swordPivot.rotation.set(0.2, 0.28, -0.35);
  }

  enemySystem.updateVisuals();
  updateMountButtonUI();
  armorRedMat.color.setHex(playerState.invuln > 0 ? 0xfca5a5 : 0xb91c1c);

  const waveInfo = enemySystem.getWaveInfo();
  const comboLabel = playerState.attackTime > 0
    ? `${playerState.comboStep}/3`
    : (playerState.comboWindowTimer > 0 && playerState.comboStep > 0 ? `próx ${playerState.comboStep + 1}/3` : '-');
  const mountLabel = horseMount.state.mounted
    ? 'Montado'
    : (horseMount.canMount(playerMesh) ? 'Cavalo perto (E)' : 'A pé');

  statusText.textContent =
    `HP: ${playerState.hp} | Onda: ${waveInfo.currentWave}/${waveInfo.totalWaves} | Inimigos: ${waveInfo.aliveCount} | ${mountLabel} | Combo: ${comboLabel}`;

  camera.position.x = playerMesh.position.x;
  camera.lookAt(playerMesh.position.x, horseMount.state.mounted ? 2.1 : 1.5, 0);
  world.sun.position.x = playerMesh.position.x * 0.85 + 8;

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);
