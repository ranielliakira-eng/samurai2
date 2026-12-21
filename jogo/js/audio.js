// Saida de audio compartilhada do jogo inteiro: volume geral mais
// alto (pedido do Ranielli), com compressor/limitador para os picos
// (gritos, taiko, galope) nao distorcerem nem estourarem.
export function saidaAudio() {
  const AC = window.__ac || (window.__ac = new (window.AudioContext || window.webkitAudioContext)());
  if (AC.state === 'suspended') AC.resume();
  if (!window.__saidaAudio) {
    const mestre = AC.createGain();
    mestre.gain.value = 1.7; // volume geral do jogo
    const limitador = AC.createDynamicsCompressor();
    limitador.threshold.value = -14;
    limitador.knee.value = 18;
    limitador.ratio.value = 12;
    limitador.attack.value = 0.003;
    limitador.release.value = 0.18;
    mestre.connect(limitador);
    limitador.connect(AC.destination);
    window.__saidaAudio = mestre;
  }
  return window.__saidaAudio;
}
