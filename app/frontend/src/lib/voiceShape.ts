/** What Finn's lips need to know about the sound playing now: how loud, and its low, middle and hissing parts. */
export type VoiceShape = { level: number; bands: [number, number, number] };

export function voiceShape(out: Pick<AnalyserNode, 'fftSize' | 'frequencyBinCount' | 'getByteTimeDomainData' | 'getByteFrequencyData'> & { context: { sampleRate: number } }): VoiceShape {
  const wave = new Uint8Array(out.fftSize);
  const tones = new Uint8Array(out.frequencyBinCount);
  out.getByteTimeDomainData(wave);
  out.getByteFrequencyData(tones);
  let sum = 0;
  for (const v of wave) sum += ((v - 128) / 128) ** 2;
  const hz = out.context.sampleRate / out.fftSize;
  const band = (from: number, to: number) => {
    const a = Math.max(0, Math.floor(from / hz));
    const b = Math.min(tones.length, Math.ceil(to / hz));
    let s = 0;
    for (let i = a; i < b; i++) s += tones[i];
    return b > a ? s / (b - a) / 255 : 0;
  };
  return { level: Math.min(1, Math.sqrt(sum / wave.length) * 3.6), bands: [band(120, 700), band(900, 2800), band(4200, 9000)] };
}
