import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';

const COMBO_CONFIG = {
  1: { reach: 1.5, sizeX: 1.5, sizeY: 1.35, sizeZ: 1.1, damage: 25, knockback: 1.2 },
  2: { reach: 1.65, sizeX: 1.65, sizeY: 1.45, sizeZ: 1.2, damage: 30, knockback: 1.45 },
  3: { reach: 1.9, sizeX: 1.9, sizeY: 1.65, sizeZ: 1.35, damage: 45, knockback: 2.1 }
};

export function createCombatSystem(scene) {
  const playerHurtbox = new THREE.Box3();
  const enemyHurtbox = new THREE.Box3();
  const swordHitbox = new THREE.Box3();
  const enemyHitbox = new THREE.Box3();

  const playerBoxHelper = new THREE.Box3Helper(playerHurtbox, 0x22c55e); // verde
  const enemyBoxHelper = new THREE.Box3Helper(enemyHurtbox, 0x38bdf8);   // azul
  const swordBoxHelper = new THREE.Box3Helper(swordHitbox, 0xef4444);   // vermelho
  const enemyAtkHelper = new THREE.Box3Helper(enemyHitbox, 0xfacc15);   // amarelo

  swordBoxHelper.visible = false;
  enemyAtkHelper.visible = false;
  scene.add(playerBoxHelper, enemyBoxHelper, swordBoxHelper, enemyAtkHelper);

  let showBoxes = true;

  function toggleBoxes() {
    showBoxes = !showBoxes;
    return showBoxes;
  }

  function isShowingBoxes() {
    return showBoxes;
  }

  function updateBoxes({ playerMesh, playerState, enemyMesh, enemyState }) {
    playerHurtbox.setFromCenterAndSize(
      new THREE.Vector3(playerMesh.position.x, playerMesh.position.y, playerMesh.position.z),
      new THREE.Vector3(0.95, 1.8, 0.95)
    );

    enemyHurtbox.setFromCenterAndSize(
      new THREE.Vector3(enemyMesh.position.x, enemyMesh.position.y, enemyMesh.position.z),
      new THREE.Vector3(0.95, 1.8, 0.95)
    );

    playerBoxHelper.visible = showBoxes && playerState.hp > 0;
    enemyBoxHelper.visible = showBoxes && enemyState.hp > 0;

    // Hitbox do Samurai acompanhando o golpe atual e a direção para onde ele olha
    if (playerState.attackTime > 0 && playerState.hp > 0) {
      const cfg = COMBO_CONFIG[playerState.comboStep] || COMBO_CONFIG[1];
      const offsetDist = 0.5 + cfg.reach / 2;
      const centerX = playerMesh.position.x + playerState.facingX * offsetDist;
      const centerZ = playerMesh.position.z + playerState.facingZ * offsetDist;
      const boxW = Math.abs(playerState.facingX) > Math.abs(playerState.facingZ) ? cfg.sizeX : cfg.sizeZ;
      const boxD = Math.abs(playerState.facingZ) > Math.abs(playerState.facingX) ? cfg.sizeX : cfg.sizeZ;

      swordHitbox.setFromCenterAndSize(
        new THREE.Vector3(centerX, playerMesh.position.y + 0.05, centerZ),
        new THREE.Vector3(boxW, cfg.sizeY, boxD)
      );
      swordBoxHelper.visible = showBoxes;
    } else {
      swordHitbox.makeEmpty();
      swordBoxHelper.visible = false;
    }

    // Hitbox do Inimigo
    if (enemyState.ai === 'attack' && enemyState.hp > 0) {
      const reach = 1.4;
      const centerX = enemyMesh.position.x + enemyState.facing * (0.5 + reach / 2);
      enemyHitbox.setFromCenterAndSize(
        new THREE.Vector3(centerX, enemyMesh.position.y, enemyMesh.position.z),
        new THREE.Vector3(reach, 1.3, 1.0)
      );
      enemyAtkHelper.visible = showBoxes;
    } else {
      enemyHitbox.makeEmpty();
      enemyAtkHelper.visible = false;
    }
  }

  function resolveHits({ playerMesh, playerState, enemyMesh, enemyState, onVictory, onDefeat }) {
    // Golpe do Samurai -> Hurtbox do Inimigo (sem dano por contato)
    if (playerState.attackTime > 0 && !playerState.attackHitApplied && enemyState.hp > 0) {
      if (swordHitbox.intersectsBox(enemyHurtbox)) {
        const cfg = COMBO_CONFIG[playerState.comboStep] || COMBO_CONFIG[1];
        playerState.attackHitApplied = true;
        enemyState.hp = Math.max(0, enemyState.hp - cfg.damage);
        enemyState.hitFlash = playerState.comboStep === 3 ? 0.24 : 0.16;
        enemyMesh.position.x = THREE.MathUtils.clamp(
          enemyMesh.position.x + (playerState.facingX || 1) * cfg.knockback,
          -28,
          28
        );

        if (enemyState.hp === 0) {
          enemyMesh.rotation.z = Math.PI / 2;
          enemyMesh.position.y = 0.5;
          onVictory();
        }
      }
    }

    // Golpe do Inimigo -> Hurtbox do Samurai
    if (enemyState.ai === 'attack' && !enemyState.hitApplied && playerState.invuln <= 0) {
      if (enemyHitbox.intersectsBox(playerHurtbox)) {
        enemyState.hitApplied = true;
        playerState.hp = Math.max(0, playerState.hp - 20);
        playerState.invuln = 0.5;
        playerMesh.position.x = THREE.MathUtils.clamp(
          playerMesh.position.x + enemyState.facing * 1.1,
          -28,
          28
        );

        if (playerState.hp === 0) {
          playerMesh.rotation.z = Math.PI / 2;
          playerMesh.position.y = 0.5;
          onDefeat();
        }
      }
    }
  }

  return {
    toggleBoxes,
    isShowingBoxes,
    updateBoxes,
    resolveHits
  };
}
