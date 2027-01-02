/** How loud the sound playing now is, 0..1: Finn nods and lifts his brows with it. */
export function voiceLevel(out: Pick<AnalyserNode, 'fftSize' | 'getByteTimeDomainData'>): number {
  const wave = new Uint8Array(out.fftSize);
  out.getByteTimeDomainData(wave);
  let sum = 0;
  for (const v of wave) sum += ((v - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(sum / wave.length) * 3.6);
}
