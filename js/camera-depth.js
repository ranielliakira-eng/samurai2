// camera-depth.js
export function updateCameraDepthFollow({
  camera,
  playerPos,
  depthOffset = 9.5, // distância em Z atrás/à frente do jogador
  heightOffset = 6.5, // altura da câmera em Y
  lookAheadZ = -2.0,  // ponto de foco em profundidade relativo ao jogador
  smoothness = 8,
  dt = 0.016,
  minZ = null,
  maxZ = null
}) {
  if (!camera || !playerPos) return;

  const alpha = 1 - Math.exp(-smoothness * Math.max(0, dt));

  let desiredZ = playerPos.z + depthOffset;
  if (typeof minZ === 'number') desiredZ = Math.max(minZ, desiredZ);
  if (typeof maxZ === 'number') desiredZ = Math.min(maxZ, desiredZ);

  // Mantém X fixo (ou controlado por outro sistema) e acompanha apenas profundidade (Z) e altura (Y)
  camera.position.y += ((playerPos.y + heightOffset) - camera.position.y) * alpha;
  camera.position.z += (desiredZ - camera.position.z) * alpha;

  camera.lookAt(
    camera.position.x,
    playerPos.y + 1.1,
    playerPos.z + lookAheadZ
  );
}
