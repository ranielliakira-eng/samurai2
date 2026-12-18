// mount-button.js
export function updateMountButtonProximity({
  buttonEl,
  playerPos,
  horsePos,
  isMounted = false,
  maxDistance = 3.2
}) {
  if (!buttonEl || !playerPos || !horsePos) return false;

  const distance = Math.hypot(
    playerPos.x - horsePos.x,
    playerPos.z - horsePos.z
  );

  // Aparece quando está perto do cavalo ou já montado (para poder desmontar)
  const isNear = isMounted || distance <= maxDistance;

  buttonEl.style.display = isNear ? '' : 'none';
  buttonEl.disabled = !isNear;
  buttonEl.dataset.canMount = isNear ? 'true' : 'false';

  return isNear;
}
