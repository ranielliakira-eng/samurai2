
import * as THREE from 'three';
import { WORLD_BOUNDS } from './world.js';

// Hitbox em meia-lua: alcance menor para frente, arco largo pegando os lados
const COMBO_CONFIG = {
  // Mesmo tamanho de caixa nos tres golpes; muda so dano e empurrao
  1: { reach: 1.45, sizeX: 1.45, sizeY: 1.3, sizeZ: 2.2, damage: 25, knockback: 0.7 },
  2: { reach: 1.45, sizeX: 1.45, sizeY: 1.3, sizeZ: 2.2, damage: 30, knockback: 0.7 },
  3: { reach: 1.45, sizeX: 1.45, sizeY: 1.3, sizeZ: 2.2, damage: 45, knockback: 0.7 }
};

// Setor de 150 graus a frente do samurai (meia-lua), raio = reach + margem
function inSwordArc(playerMesh, enemy, nx, nz, reach) {
  const dx = enemy.mesh.position.x - playerMesh.position.x;
  const dz = enemy.mesh.position.z - playerMesh.position.z;
  const dist = Math.hypot(dx, dz);
  if (dist > reach + 0.55) return false;
  if (dist < 0.7) return true; // colado no corpo, pega de qualquer lado
  const dot = (dx * nx + dz * nz) / dist;
  return dot >= 0.26; // cos(75 graus)
}

export function createCombatSystem(scene) {
  const playerHurtbox = new THREE.Box3();
  const swordHitbox = new THREE.Box3();

  const playerBoxHelper = new THREE.Box3Helper(playerHurtbox, 0x22c55e); // verde
  const swordBoxHelper = new THREE.Box3Helper(swordHitbox, 0xef4444);   // vermelho
  swordBoxHelper.visible = false;
  scene.add(playerBoxHelper, swordBoxHelper);

  let showBoxes = false;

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

    if (playerState.attackTime > 0 && playerState.hp > 0 && isMounted && playerState.mountedSpin) {
      // Cortes diagonais montados (2/3+3/3): caixa na frente do
      // cavalo, levemente a direita (sem caixa enquanto levanta)
      const cfg = COMBO_CONFIG[3];
      const side = playerState.mountedClipAttack ? (playerState.mountedChopSide || 0) : 0;
      if (playerState.mountedClipAttack && side === 0) {
        swordHitbox.makeEmpty();
      } else if (playerState.mountedClipAttack) {
        const fx = playerState.facingX ?? 0, fz = playerState.facingZ ?? 1;
        const fLen = Math.hypot(fx, fz) || 1;
        const rightX = -fz / fLen, rightZ = fx / fLen;
        const off = cfg.reach * 0.75;
        const fx2 = fx / fLen, fz2 = fz / fLen;
        swordHitbox.setFromCenterAndSize(
          new THREE.Vector3(
            playerMesh.position.x + rightX * side * off + fx2 * off * 0.8,
            playerMesh.position.y + 0.05,
            playerMesh.position.z + rightZ * side * off + fz2 * off * 0.8),
          new THREE.Vector3(cfg.reach + 0.8, cfg.sizeY, cfg.reach + 0.8)
        );
      } else {
        const diameter = (cfg.reach + 0.8) * 2;
        swordHitbox.setFromCenterAndSize(
          new THREE.Vector3(playerMesh.position.x, playerMesh.position.y + 0.05, playerMesh.position.z),
          new THREE.Vector3(diameter, cfg.sizeY, diameter)
        );
      }
      swordBoxHelper.visible = showBoxes;
    } else if (playerState.attackTime > 0 && playerState.hp > 0) {
      const cfg = COMBO_CONFIG[playerState.comboStep] || COMBO_CONFIG[1];
      const mountReachBonus = isMounted ? 0.25 : 0;
      const reach = cfg.reach + mountReachBonus;
      const offsetDist = (isMounted ? 0.85 : 0.5) + reach / 2;

      const fx = playerState.facingX ?? 0;
      const fz = playerState.facingZ ?? 1;
      const fLen = Math.hypot(fx, fz) || 1;
      const nx = fx / fLen;
      const nz = fz / fLen;

      const centerX = playerMesh.position.x + nx * offsetDist;
      const centerZ = playerMesh.position.z + nz * offsetDist;
      const isDiagonal = Math.abs(nx) > 0.25 && Math.abs(nz) > 0.25;

      const boxW = isDiagonal
        ? reach * 0.9
        : Math.abs(nx) > Math.abs(nz)
          ? reach
          : cfg.sizeZ;
      const boxD = isDiagonal
        ? reach * 0.9
        : Math.abs(nz) > Math.abs(nx)
          ? reach
          : cfg.sizeZ;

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

      if (enemy.ai === 'attack' && !(enemy.kind === 'ronin' && enemy.timer > 0.27)) {
        const [aw, ah, ad] = enemy.atkSize;
        const dirX = (enemy.kind === 'ronin' ? enemy.attackDirX : enemy.dirX) ?? (enemy.facing || 1);
        const dirZ = (enemy.kind === 'ronin' ? enemy.attackDirZ : enemy.dirZ) ?? 0;
        const dirLen = Math.hypot(dirX, dirZ) || 1;
        const ndx = dirX / dirLen;
        const ndz = dirZ / dirLen;

        const baseRadius = Math.max(bw, bd) * 0.5;
        const offsetDist = enemy.kind === 'ronin' ? aw * 0.62 : baseRadius + aw * 0.45; // ronin: caixa colada na frente do corpo
        const centerX = enemy.mesh.position.x + ndx * offsetDist;
        const centerZ = enemy.mesh.position.z + ndz * offsetDist;

        const isDiagonal = Math.abs(ndx) > 0.25 && Math.abs(ndz) > 0.25;
        const boxW = isDiagonal
          ? Math.max(aw * 0.92, ad)
          : Math.abs(ndx) >= Math.abs(ndz)
            ? aw
            : ad;
        const boxD = isDiagonal
          ? Math.max(aw * 0.92, ad)
          : Math.abs(ndz) > Math.abs(ndx)
            ? aw
            : ad;

        enemy.hitbox.setFromCenterAndSize(
          new THREE.Vector3(centerX, enemy.mesh.position.y, centerZ),
          new THREE.Vector3(boxW, ah, boxD)
        );
        enemy.hitboxHelper.visible = showBoxes;
      } else {
        enemy.hitbox.makeEmpty();
        enemy.hitboxHelper.visible = false;
      }
    }
  }

  function resolveBodyCollisions({ playerMesh, playerState, enemies, isMounted = false }) {
    const activeEnemies = enemies.filter(
      (e) => e.hp > 0 && e.ai !== 'dead' && !e.deathFinished && !e.droppingFromRoof && !e.emergingFromAlley
    );

    const playerRadius = isMounted ? 0.68 : 0.48;
    const clampPos = (mesh) => {
      mesh.position.x = THREE.MathUtils.clamp(mesh.position.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
      mesh.position.z = THREE.MathUtils.clamp(mesh.position.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
    };

    // 1. Jogador vs. Inimigos (permite pular por cima quando há diferença de altura)
    if (playerState.hp > 0) {
      for (const enemy of activeEnemies) {
        const verticalGap = Math.abs(playerMesh.position.y - enemy.mesh.position.y);
        if (verticalGap > 1.25) continue;

        const enemyRadius = (enemy.boxSize?.[0] || 0.92) * 0.5;
        const minDist = playerRadius + enemyRadius;

        let dx = playerMesh.position.x - enemy.mesh.position.x;
        let dz = playerMesh.position.z - enemy.mesh.position.z;
        let dist = Math.hypot(dx, dz);

        if (dist < minDist) {
          if (dist < 0.0001) {
            dx = playerState.facingX >= 0 ? -1 : 1;
            dz = 0;
            dist = 1;
          }

          const overlap = minDist - dist;
          const nx = dx / dist;
          const nz = dz / dist;

          // Quando montado, o jogador empurra mais o inimigo
          const playerShare = isMounted ? 0.25 : 0.5;
          const enemyShare = 1 - playerShare;

          playerMesh.position.x += nx * overlap * playerShare;
          playerMesh.position.z += nz * overlap * playerShare;
          enemy.mesh.position.x -= nx * overlap * enemyShare;
          enemy.mesh.position.z -= nz * overlap * enemyShare;

          clampPos(playerMesh);
          clampPos(enemy.mesh);
        }
      }
    }

    // 2. Inimigo vs. Inimigo (evita empilhar todos no mesmo ponto)
    for (let i = 0; i < activeEnemies.length; i++) {
      for (let j = i + 1; j < activeEnemies.length; j++) {
        const a = activeEnemies[i];
        const b = activeEnemies[j];

        const rA = (a.boxSize?.[0] || 0.92) * 0.5;
        const rB = (b.boxSize?.[0] || 0.92) * 0.5;
        const minDist = rA + rB;

        let dx = a.mesh.position.x - b.mesh.position.x;
        let dz = a.mesh.position.z - b.mesh.position.z;
        let dist = Math.hypot(dx, dz);

        if (dist < minDist) {
          if (dist < 0.0001) {
            dx = 1;
            dz = 0;
            dist = 1;
          }
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const nz = dz / dist;

          a.mesh.position.x += nx * push;
          a.mesh.position.z += nz * push;
          b.mesh.position.x -= nx * push;
          b.mesh.position.z -= nz * push;

          clampPos(a.mesh);
          clampPos(b.mesh);
        }
      }
    }
  }

  function resolveHits({ playerMesh, playerState, enemies, onEnemyDefeated, onDefeat, isMounted = false }) {
    const cfg = COMBO_CONFIG[playerState.comboStep] || COMBO_CONFIG[1];
    const mountKnockBonus = 0;

    if (isMounted && playerState.mountedSpin && playerState.attackTime > 0 && playerState.hp > 0) {
      // Ataque montado: golpes 2/3+3/3 do combo, diagonal na frente.
      // Com o clipe novo a hitbox so existe durante cada descida, no lado
      // da descida, e cada inimigo toma no maximo um golpe por descida.
      // Sem o clipe (modelo antigo), mantem o giro procedural de reserva.
      const spinCfg = COMBO_CONFIG[3];
      const spinReach = spinCfg.reach + 0.8;
      const fx = playerState.facingX ?? 0;
      const fz = playerState.facingZ ?? 1;
      const fLen = Math.hypot(fx, fz) || 1;
      const fnx = fx / fLen;
      const fnz = fz / fLen;
      const rightX = -fnz;
      const rightZ = fnx;
      let bladeX, bladeZ;
      if (playerState.mountedClipAttack) {
        const side = playerState.mountedChopSide || 0;
        if (side === 0) return; // levantando a katana: sem corte
        if (playerState._lastChopIndex !== playerState.mountedChopIndex) {
          playerState._lastChopIndex = playerState.mountedChopIndex;
          playerState.spinHitEnemies = new Set(); // um acerto por descida
        }
        // Direcao do corte: diagonal na frente, levemente a direita
        bladeX = rightX * side + fnx * 0.85;
        bladeZ = rightZ * side + fnz * 0.85;
        const bLen = Math.hypot(bladeX, bladeZ) || 1;
        bladeX /= bLen; bladeZ /= bLen;
      } else {
        const ang = playerState.mountedSpinAngle || 0;
        bladeX = rightX * Math.cos(ang) + rightZ * Math.sin(ang);
        bladeZ = -rightX * Math.sin(ang) + rightZ * Math.cos(ang);
      }
      if (!playerState.spinHitEnemies) playerState.spinHitEnemies = new Set();

      for (const enemy of enemies) {
        if (enemy.hp <= 0 || enemy.ai === 'dead' || playerState.spinHitEnemies.has(enemy)) continue;
        const dx = enemy.mesh.position.x - playerMesh.position.x;
        const dz = enemy.mesh.position.z - playerMesh.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > spinReach + 0.55) continue;
        const inBladeSector = dist < 0.9 || (dx * bladeX + dz * bladeZ) / (dist || 1) >= (playerState.mountedClipAttack ? 0.35 : 0.5);
        if (!inBladeSector) continue;
        playerState.spinHitEnemies.add(enemy);

        const isInvuln = enemy.invulnTimer > 0 || (enemy.invulnDuration > 0 && enemy.ai === 'windup');
        const blockedByCooldownRule = enemy.vulnerableOnlyInCooldown && enemy.ai !== 'cooldown';
        const outX = dist > 0.01 ? dx / dist : bladeX;
        const outZ = dist > 0.01 ? dz / dist : bladeZ;
        if (isInvuln || blockedByCooldownRule) {
          enemy.hurtFeedbackTimer = 0.14;
          enemy.mesh.position.x = THREE.MathUtils.clamp(enemy.mesh.position.x + outX * 0.25, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
          enemy.mesh.position.z = THREE.MathUtils.clamp(enemy.mesh.position.z + outZ * 0.25, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
          continue;
        }
        enemy.hp = Math.max(0, enemy.hp - spinCfg.damage);
        enemy.hitFlash = 0.24;
        // Empurra para fora do cavalo, para o lado em que foi cortado
        enemy.mesh.position.x = THREE.MathUtils.clamp(enemy.mesh.position.x + outX * spinCfg.knockback, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
        enemy.mesh.position.z = THREE.MathUtils.clamp(enemy.mesh.position.z + outZ * spinCfg.knockback, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
        if (enemy.hp === 0 && typeof onEnemyDefeated === 'function') onEnemyDefeated(enemy);
      }
    } else if (playerState.attackTime > 0 && !playerState.attackHitApplied) {
      let hitSomeone = false;

      const fx = playerState.facingX ?? 1;
      const fz = playerState.facingZ ?? 0;
      const fLen = Math.hypot(fx, fz) || 1;
      const pnx = fx / fLen;
      const pnz = fz / fLen;

      for (const enemy of enemies) {
        if (enemy.hp > 0 && enemy.ai !== 'dead' && inSwordArc(playerMesh, enemy, pnx, pnz, cfg.reach + mountKnockBonus)) {
          hitSomeone = true;

          const isInvuln = enemy.invulnTimer > 0 || (enemy.invulnDuration > 0 && enemy.ai === 'windup');
          const blockedByCooldownRule = enemy.vulnerableOnlyInCooldown && enemy.ai !== 'cooldown';

          if (isInvuln || blockedByCooldownRule) {
            enemy.hurtFeedbackTimer = 0.14;
            enemy.mesh.position.x = THREE.MathUtils.clamp(
              enemy.mesh.position.x + pnx * 0.25,
              WORLD_BOUNDS.minX,
              WORLD_BOUNDS.maxX
            );
            enemy.mesh.position.z = THREE.MathUtils.clamp(
              enemy.mesh.position.z + pnz * 0.25,
              WORLD_BOUNDS.minZ,
              WORLD_BOUNDS.maxZ
            );
            continue;
          }

          enemy.hp = Math.max(0, enemy.hp - cfg.damage);
          enemy.hitFlash = playerState.comboStep === 3 ? 0.24 : 0.16;
          const totalKnock = cfg.knockback + mountKnockBonus;
          enemy.mesh.position.x = THREE.MathUtils.clamp(
            enemy.mesh.position.x + pnx * totalKnock,
            WORLD_BOUNDS.minX,
            WORLD_BOUNDS.maxX
          );
          enemy.mesh.position.z = THREE.MathUtils.clamp(
            enemy.mesh.position.z + pnz * totalKnock,
            WORLD_BOUNDS.minZ,
            WORLD_BOUNDS.maxZ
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
          playerState.invuln = 0.8; // respiro entre golpes, principalmente em dupla

          const edx = enemy.dirX ?? (enemy.facing || 1);
          const edz = enemy.dirZ ?? 0;
          const eLen = Math.hypot(edx, edz) || 1;
          const enx = edx / eLen;
          const enz = edz / eLen;

          playerMesh.position.x = THREE.MathUtils.clamp(
            playerMesh.position.x + enx * 1.1,
            WORLD_BOUNDS.minX,
            WORLD_BOUNDS.maxX
          );
          playerMesh.position.z = THREE.MathUtils.clamp(
            playerMesh.position.z + enz * 1.1,
            WORLD_BOUNDS.minZ,
            WORLD_BOUNDS.maxZ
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
    resolveBodyCollisions,
    resolveHits
  };
}
