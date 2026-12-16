import * as THREE from 'https://unpkg.com/three@0.169.0/build/three.module.js';
import { WORLD_BOUNDS } from './world.js';

const COMBO_CONFIG = {
  1: { reach: 1.5, sizeX: 1.5, sizeY: 1.35, sizeZ: 1.1, damage: 25, knockback: 1.2 },
  2: { reach: 1.65, sizeX: 1.65, sizeY: 1.45, sizeZ: 1.2, damage: 30, knockback: 1.45 },
  3: { reach: 1.9, sizeX: 1.9, sizeY: 1.65, sizeZ: 1.35, damage: 45, knockback: 2.1 }
};

export function createCombatSystem(scene) {
  const playerHurtbox = new THREE.Box3();
  const swordHitbox = new THREE.Box3();

  const playerBoxHelper = new THREE.Box3Helper(playerHurtbox, 0x22c55e); // verde
  const swordBoxHelper = new THREE.Box3Helper(swordHitbox, 0xef4444);   // vermelho
  swordBoxHelper.visible = false;
  scene.add(playerBoxHelper, swordBoxHelper);

  let showBoxes = true;

  function toggleBoxes() {
    showBoxes = !showBoxes;
    return showBoxes;
  }

  function isShowingBoxes() {
    return showBoxes;
  }

  function updateBoxes({ playerMesh, playerState, enemies, isMounted = false }) {
    const hurtCenterY = isMounted ? playerMesh.position.y - 0.35 : playerMesh.position.y;
    const hurtHeight = isMounted ? 2.5 : 1.8;

    playerHurtbox.setFromCenterAndSize(
      new THREE.Vector3(playerMesh.position.x, hurtCenterY, playerMesh.position.z),
      new THREE.Vector3(isMounted ? 1.35 : 0.95, hurtHeight, isMounted ? 1.1 : 0.95)
    );
    playerBoxHelper.visible = showBoxes && playerState.hp > 0;

    if (playerState.attackTime > 0 && playerState.hp > 0) {
      const cfg = COMBO_CONFIG[playerState.comboStep] || COMBO_CONFIG[1];
      const mountReachBonus = isMounted ? 0.25 : 0;
      const reach = cfg.reach + mountReachBonus;
      const offsetDist = (isMounted ? 0.85 : 0.5) + reach / 2;
      const centerX = playerMesh.position.x + playerState.facingX * offsetDist;
      const centerZ = playerMesh.position.z + playerState.facingZ * offsetDist;
      const boxW = Math.abs(playerState.facingX) > Math.abs(playerState.facingZ) ? reach : cfg.sizeZ;
      const boxD = Math.abs(playerState.facingZ) > Math.abs(playerState.facingX) ? reach : cfg.sizeZ;

      swordHitbox.setFromCenterAndSize(
        new THREE.Vector3(centerX, playerMesh.position.y + 0.05, centerZ),
        new THREE.Vector3(boxW, cfg.sizeY, boxD)
      );
      swordBoxHelper.visible = showBoxes;
    } else {
      swordHitbox.makeEmpty();
      swordBoxHelper.visible = false;
    }

    for (const enemy of enemies) {
      if (enemy.hp <= 0 || enemy.ai === 'dead' || enemy.deathFinished) {
        enemy.hurtbox.makeEmpty();
        enemy.hurtboxHelper.visible = false;
        enemy.hitbox.makeEmpty();
        enemy.hitboxHelper.visible = false;
        continue;
      }

      const [bw, bh, bd] = enemy.boxSize;
      enemy.hurtbox.setFromCenterAndSize(
        new THREE.Vector3(enemy.mesh.position.x, enemy.mesh.position.y, enemy.mesh.position.z),
        new THREE.Vector3(bw, bh, bd)
      );
      enemy.hurtboxHelper.visible = showBoxes;

      if (enemy.ai === 'attack') {
        const [aw, ah, ad] = enemy.atkSize;
        const reach = aw;
        const centerX = enemy.mesh.position.x + enemy.facing * (bw * 0.5 + reach * 0.5);
        enemy.hitbox.setFromCenterAndSize(
          new THREE.Vector3(centerX, enemy.mesh.position.y, enemy.mesh.position.z),
          new THREE.Vector3(reach, ah, ad)
        );
        enemy.hitboxHelper.visible = showBoxes;
      } else {
        enemy.hitbox.makeEmpty();
        enemy.hitboxHelper.visible = false;
      }
    }
  }

  function resolveHits({ playerMesh, playerState, enemies, onEnemyDefeated, onDefeat, isMounted = false }) {
    const cfg = COMBO_CONFIG[playerState.comboStep] || COMBO_CONFIG[1];
    const mountKnockBonus = isMounted ? 0.55 : 0;

    if (playerState.attackTime > 0 && !playerState.attackHitApplied) {
      let hitSomeone = false;

      for (const enemy of enemies) {
        if (enemy.hp > 0 && enemy.ai !== 'dead' && swordHitbox.intersectsBox(enemy.hurtbox)) {
          hitSomeone = true;

          // Ronin fica invulnerável durante windup e só toma dano durante cooldown
          const isInvulnWindup = enemy.invulnDuringWindup && enemy.ai === 'windup';
          const blockedByCooldownRule = enemy.vulnerableOnlyInCooldown && enemy.ai !== 'cooldown';
          if (isInvulnWindup || blockedByCooldownRule) {
            continue;
          }

          enemy.hp = Math.max(0, enemy.hp - cfg.damage);
          enemy.hitFlash = playerState.comboStep === 3 ? 0.24 : 0.16;
          enemy.mesh.position.x = THREE.MathUtils.clamp(
            enemy.mesh.position.x + (playerState.facingX || 1) * (cfg.knockback + mountKnockBonus),
            WORLD_BOUNDS.minX,
            WORLD_BOUNDS.maxX
          );

          if (enemy.hp === 0 && typeof onEnemyDefeated === 'function') {
            onEnemyDefeated(enemy);
          }
        }
      }

      if (hitSomeone) {
        playerState.attackHitApplied = true;
      }
    }

    if (playerState.invuln <= 0 && playerState.hp > 0) {
      for (const enemy of enemies) {
        if (enemy.ai === 'attack' && !enemy.hitApplied && enemy.hitbox.intersectsBox(playerHurtbox)) {
          enemy.hitApplied = true;
          playerState.hp = Math.max(0, playerState.hp - enemy.damage);
          playerState.invuln = 0.55;
          playerMesh.position.x = THREE.MathUtils.clamp(
            playerMesh.position.x + enemy.facing * 1.1,
            WORLD_BOUNDS.minX,
            WORLD_BOUNDS.maxX
          );

          if (playerState.hp === 0) {
            playerMesh.rotation.z = Math.PI / 2;
            playerMesh.position.y = 0.5;
            onDefeat();
          }
          break;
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
