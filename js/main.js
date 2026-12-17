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

// Samurai bonequinho articulado + Espada 3D
const playerMesh = new THREE.Group();
const playerMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.75 });

const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.74, 0.72), playerMat);
torso.position.set(0, 0.02, 0);

const sashMesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.78), darkMat);
sashMesh.position.set(0, -0.22, 0);

const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), skinMat);
head.position.set(0, 0.64, 0);

const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.28), darkMat);
eyes.position.set(0.26, 0.65, 0);

const kasaHat = new THREE.Mesh(
  new THREE.ConeGeometry(0.92, 0.38, 16),
  new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.75 })
);
kasaHat.position.set(0, 0.94, 0);

// Pernas articuladas
const legGeo = new THREE.BoxGeometry(0.24, 0.54, 0.24);
const footGeo = new THREE.BoxGeometry(0.32, 0.12, 0.24);

const leftLegPivot = new THREE.Group();
leftLegPivot.position.set(0, -0.32, -0.17);
const leftLeg = new THREE.Mesh(legGeo, darkMat);
leftLeg.position.set(0, -0.27, 0);
const leftFoot = new THREE.Mesh(footGeo, darkMat);
leftFoot.position.set(0.05, -0.52, 0);
leftLegPivot.add(leftLeg, leftFoot);

const rightLegPivot = new THREE.Group();
rightLegPivot.position.set(0, -0.32, 0.17);
const rightLeg = new THREE.Mesh(legGeo, darkMat);
rightLeg.position.set(0, -0.27, 0);
const rightFoot = new THREE.Mesh(footGeo, darkMat);
rightFoot.position.set(0.05, -0.52, 0);
rightLegPivot.add(rightLeg, rightFoot);

// Braços articulados
const armGeo = new THREE.BoxGeometry(0.22, 0.5, 0.22);
const handGeo = new THREE.BoxGeometry(0.2, 0.16, 0.2);

const leftArmPivot = new THREE.Group();
leftArmPivot.position.set(0, 0.26, -0.48);
const leftArm = new THREE.Mesh(armGeo, playerMat);
leftArm.position.set(0, -0.22, 0);
const leftHand = new THREE.Mesh(handGeo, skinMat);
leftHand.position.set(0, -0.46, 0);
leftArmPivot.add(leftArm, leftHand);

const rightArmPivot = new THREE.Group();
rightArmPivot.position.set(0, 0.26, 0.48);
const rightArm = new THREE.Mesh(armGeo, playerMat);
rightArm.position.set(0, -0.22, 0);
const rightHand = new THREE.Mesh(handGeo, skinMat);
rightHand.position.set(0, -0.46, 0);
rightArmPivot.add(rightArm, rightHand);

const swordPivot = new THREE.Group();
swordPivot.position.set(0.42, 0.02, 0.48);

const swordGuard = new THREE.Mesh(
  new THREE.BoxGeometry(0.08, 0.24, 0.24),
  new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.6, roughness: 0.35 })
);
swordGuard.position.set(0.04, 0, 0);

const swordBlade = new THREE.Mesh(
  new THREE.BoxGeometry(1.45, 0.08, 0.12),
  new THREE.MeshStandardMaterial({ color: 0xf4f4f5, metalness: 0.75, roughness: 0.25 })
);
swordBlade.position.set(0.76, 0, 0);
swordPivot.add(swordGuard, swordBlade);

playerMesh.add(
  torso,
  sashMesh,
  head,
  eyes,
  kasaHat,
  leftLegPivot,
  rightLegPivot,
  leftArmPivot,
  rightArmPivot,
  swordPivot
);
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
  swordPivot.rotation.set(0, 0.2, 0);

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

function updateSwordVisual() {
  if (playerState.attackTime <= 0) {
    swordPivot.rotation.set(0, 0.25, 0);
    return;
  }

  const progress = 1 - Math.max(0, playerState.attackTime / ATTACK_DURATION);

  if (playerState.comboStep === 1) {
    swordPivot.rotation.y = -1.1 + progress * 2.2;
    swordPivot.rotation.z = 0;
  } else if (playerState.comboStep === 2) {
    swordPivot.rotation.y = 1.1 - progress * 2.2;
    swordPivot.rotation.z = 0.25;
  } else {
    swordPivot.rotation.y = -1.35 + progress * 2.7;
    swordPivot.rotation.z = -0.35 + progress * 0.7;
  }
}

function updatePlayerLimbs(dt, isMoving) {
  if (horseMount.state.mounted) {
    leftLegPivot.rotation.z = 0.55;
    rightLegPivot.rotation.z = 0.55;
  } else if (!playerState.grounded) {
    leftLegPivot.rotation.z = -0.35;
    rightLegPivot.rotation.z = 0.35;
  } else if (isMoving) {
    walkPhase += dt * 11;
    const swing = Math.sin(walkPhase) * 0.55;
    leftLegPivot.rotation.z = swing;
    rightLegPivot.rotation.z = -swing;
    leftArmPivot.rotation.z = -swing * 0.75;
    rightArmPivot.rotation.z = playerState.attackTime > 0 ? 0.9 : swing * 0.5;
    return;
  } else {
    leftLegPivot.rotation.z = 0;
    rightLegPivot.rotation.z = 0;
  }

  leftArmPivot.rotation.z = 0;
  rightArmPivot.rotation.z = playerState.attackTime > 0 ? 0.9 : 0;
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

  if (!gameOver) {
    let dirX = 0;
    let dirZ = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) dirX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dirX += 1;
    if (keys['KeyW']) dirZ -= 1;
    if (keys['KeyS']) dirZ += 1;

    if (Math.abs(joyVector.x) > 0.12) dirX = joyVector.x;
    if (Math.abs(joyVector.y) > 0.12) dirZ = joyVector.y;

    const isMoving = Math.hypot(dirX, dirZ) > 0.12;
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

    updatePlayerLimbs(dt, isMoving);
    horseMount.syncHorseTransform(playerMesh, playerState);
    enemySystem.updateEnemies(dt, playerMesh, gameOver);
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

    updateSwordVisual();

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
    swordPivot.rotation.set(0, 0.25, 0);
  }

  enemySystem.updateVisuals();
  updateMountButtonUI();
  playerMat.color.setHex(playerState.invuln > 0 ? 0xfca5a5 : 0xef4444);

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
