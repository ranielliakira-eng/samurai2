import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { createCombatSystem } from './combat.js';
import { buildJapaneseWorld, WORLD_BOUNDS } from './world.js';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 4, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Monta o cenário japonês e recupera o sol para acompanhar suavemente o horizonte
const world = buildJapaneseWorld(scene);

// Samurai + Espada 3D
const playerMesh = new THREE.Group();
const playerMat = new THREE.MeshStandardMaterial({ color: 0xef4444 });
const playerBody = new THREE.Mesh(new THREE.BoxGeometry(1, 1.8, 1), playerMat);
const frontMarker = new THREE.Mesh(
  new THREE.BoxGeometry(0.35, 0.25, 0.4),
  new THREE.MeshStandardMaterial({ color: 0xfde047 })
);
frontMarker.position.set(0.55, 0.35, 0);

const swordPivot = new THREE.Group();
swordPivot.position.set(0.45, 0.05, 0.45);
const swordBlade = new THREE.Mesh(
  new THREE.BoxGeometry(1.45, 0.08, 0.12),
  new THREE.MeshStandardMaterial({ color: 0xf4f4f5, metalness: 0.75, roughness: 0.25 })
);
swordBlade.position.set(0.72, 0, 0);
swordPivot.add(swordBlade);

playerMesh.add(playerBody, frontMarker, swordPivot);
scene.add(playerMesh);

// Inimigo
const enemyMesh = new THREE.Group();
const enemyMat = new THREE.MeshStandardMaterial({ color: 0xa1a1aa });
const enemyBody = new THREE.Mesh(new THREE.BoxGeometry(1, 1.8, 1), enemyMat);
const enemyMarker = new THREE.Mesh(
  new THREE.BoxGeometry(0.32, 0.22, 0.38),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8 })
);
enemyMarker.position.set(0.55, 0.35, 0);
enemyMesh.add(enemyBody, enemyMarker);
scene.add(enemyMesh);

const combat = createCombatSystem(scene);

const btnHitbox = document.getElementById('btn-hitbox');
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

const enemyState = {
  hp: 100,
  facing: -1,
  ai: 'chase',
  timer: 0,
  hitApplied: false,
  hitFlash: 0
};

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

  playerMesh.position.set(0, 0.9, 0);
  playerMesh.rotation.set(0, 0, 0);
  playerMesh.scale.set(1, 1, 1);
  swordPivot.rotation.set(0, 0.2, 0);

  enemyState.hp = 100;
  enemyState.facing = -1;
  enemyState.ai = 'chase';
  enemyState.timer = 0;
  enemyState.hitApplied = false;
  enemyState.hitFlash = 0;

  enemyMesh.position.set(6, 0.9, 0);
  enemyMesh.rotation.set(0, Math.PI, 0);

  endBanner.classList.remove('show');
}

resetGame();

document.getElementById('btn-restart').addEventListener('click', resetGame);
document.getElementById('btn-reset-top').addEventListener('click', resetGame);

const keys = {};
const joyVector = { x: 0, y: 0 };

function triggerJump() {
  if (!gameOver && playerState.grounded) {
    playerState.vy = 9;
    playerState.grounded = false;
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
  if (enemyState.hitFlash > 0) enemyState.hitFlash = Math.max(0, enemyState.hitFlash - dt);

  if (!gameOver) {
    let dirX = 0;
    let dirZ = 0;
    if (keys['KeyA'] || keys['ArrowLeft']) dirX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dirX += 1;
    if (keys['KeyW']) dirZ -= 1;
    if (keys['KeyS']) dirZ += 1;

    if (Math.abs(joyVector.x) > 0.12) dirX = joyVector.x;
    if (Math.abs(joyVector.y) > 0.12) dirZ = joyVector.y;

    if (Math.hypot(dirX, dirZ) > 0.12) {
      setPlayerFacing(dirX, dirZ);
    }

    playerMesh.position.x = THREE.MathUtils.clamp(
      playerMesh.position.x + dirX * 6 * dt,
      WORLD_BOUNDS.minX,
      WORLD_BOUNDS.maxX
    );
    playerMesh.position.z = THREE.MathUtils.clamp(
      playerMesh.position.z + dirZ * 4.5 * dt,
      WORLD_BOUNDS.minZ,
      WORLD_BOUNDS.maxZ
    );

    if (!playerState.grounded) {
      playerState.vy -= 24 * dt;
      playerMesh.position.y += playerState.vy * dt;
      if (playerMesh.position.y <= 0.9) {
        playerMesh.position.y = 0.9;
        playerState.vy = 0;
        playerState.grounded = true;
      }
    }

    // IA simples do Inimigo dentro dos limites da pista
    if (enemyState.hp > 0) {
      const diffX = playerMesh.position.x - enemyMesh.position.x;
      const diffZ = playerMesh.position.z - enemyMesh.position.z;
      const dist = Math.hypot(diffX, diffZ);

      if (enemyState.ai === 'chase') {
        if (Math.abs(diffX) > 0.1) {
          enemyState.facing = diffX >= 0 ? 1 : -1;
          enemyMesh.rotation.y = enemyState.facing === 1 ? 0 : Math.PI;
        }

        if (dist <= 1.75) {
          enemyState.ai = 'windup';
          enemyState.timer = 0.65;
        } else {
          enemyMesh.position.x = THREE.MathUtils.clamp(
            enemyMesh.position.x + (diffX / dist) * 2.3 * dt,
            WORLD_BOUNDS.minX,
            WORLD_BOUNDS.maxX
          );
          enemyMesh.position.z = THREE.MathUtils.clamp(
            enemyMesh.position.z + (diffZ / dist) * 1.8 * dt,
            WORLD_BOUNDS.minZ,
            WORLD_BOUNDS.maxZ
          );
        }
      } else if (enemyState.ai === 'windup') {
        enemyState.timer -= dt;
        if (enemyState.timer <= 0) {
          enemyState.ai = 'attack';
          enemyState.timer = 0.24;
          enemyState.hitApplied = false;
        }
      } else if (enemyState.ai === 'attack') {
        enemyState.timer -= dt;
        if (enemyState.timer <= 0) {
          enemyState.ai = 'cooldown';
          enemyState.timer = 0.7;
        }
      } else if (enemyState.ai === 'cooldown') {
        enemyState.timer -= dt;
        if (enemyState.timer <= 0) {
          enemyState.ai = 'chase';
        }
      }
    }
  }

  combat.updateBoxes({ playerMesh, playerState, enemyMesh, enemyState });

  if (!gameOver) {
    if (playerState.attackTime > 0) {
      playerState.attackTime = Math.max(0, playerState.attackTime - dt);
      const scaleX = playerState.comboStep === 3 ? 1.35 : 1.2;
      playerMesh.scale.x = scaleX;

      if (playerState.attackTime === 0) {
        if (playerState.comboQueued && playerState.comboStep < 3) {
          startComboAttack(playerState.comboStep + 1);
        } else {
          playerMesh.scale.x = 1;
        }
      }
    } else {
      playerMesh.scale.x = 1;
      if (playerState.comboWindowTimer > 0) {
        playerState.comboWindowTimer = Math.max(0, playerState.comboWindowTimer - dt);
        if (playerState.comboWindowTimer === 0) {
          playerState.comboStep = 0;
        }
      }
    }

    updateSwordVisual();

    combat.resolveHits({
      playerMesh,
      playerState,
      enemyMesh,
      enemyState,
      onVictory: () => showEnd('Vitória!', '#fde047'),
      onDefeat: () => showEnd('Fim de Jogo', '#fca5a5')
    });
  } else {
    playerMesh.scale.x = 1;
    swordPivot.rotation.set(0, 0.25, 0);
  }

  playerMat.color.setHex(playerState.invuln > 0 ? 0xfca5a5 : 0xef4444);

  if (enemyState.hitFlash > 0) {
    enemyMat.color.setHex(0xfde047);
  } else if (enemyState.ai === 'windup') {
    enemyMat.color.setHex(0xf97316);
  } else if (enemyState.ai === 'attack') {
    enemyMat.color.setHex(0xdc2626);
  } else {
    enemyMat.color.setHex(enemyState.hp > 0 ? 0xa1a1aa : 0x3f3f46);
  }

  const comboLabel = playerState.attackTime > 0
    ? `${playerState.comboStep}/3`
    : (playerState.comboWindowTimer > 0 && playerState.comboStep > 0 ? `próx ${playerState.comboStep + 1}/3` : '-');
  statusText.textContent = `Samurai HP: ${playerState.hp} | Inimigo HP: ${enemyState.hp} | Combo: ${comboLabel}`;

  camera.position.x = playerMesh.position.x;
  camera.lookAt(playerMesh.position.x, 1.5, 0);
  world.sun.position.x = playerMesh.position.x * 0.85 + 8;

  renderer.render(scene, camera);
}

requestAnimationFrame(loop);
