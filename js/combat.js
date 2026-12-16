import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';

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

    // Hitbox do Samurai acompanhando a direção para onde ele olha (X e Z)
    if (playerState.attackTime > 0 && playerState.hp > 0) {
      const reach = 1.55;
      const offsetDist = 0.5 + reach / 2;
      const centerX = playerMesh.position.x + playerState.facingX * offsetDist;
      const centerZ = playerMesh.position.z + playerState.facingZ * offsetDist;
      const boxW = Math.abs(playerState.facingX) > Math.abs(playerState.facingZ) ? reach : 1.1;
      const boxD = Math.abs(playerState.facingZ) > Math.abs(playerState.facingX) ? reach : 1.1;

      swordHitbox.setFromCenterAndSize(
        new THREE.Vector3(centerX, playerMesh.position.y, centerZ),
        new THREE.Vector3(boxW, 1.4, boxD)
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
        playerState.attackHitApplied = true;
        enemyState.hp = Math.max(0, enemyState.hp - 25);
        enemyState.hitFlash = 0.16;
        enemyMesh.position.x = THREE.MathUtils.clamp(
          enemyMesh.position.x + (playerState.facingX || 1) * 1.3,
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