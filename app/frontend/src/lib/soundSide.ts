/** Which side of the laptop a sound comes from, from its two microphones.
 * The nearer one hears it a few samples sooner and a little louder. null: too quiet to say. */
export type Side = 'left' | 'right' | 'both';

const FAR = 24; // samples: 0.5 ms at 48 kHz, more than any laptop's microphones are apart

export function soundSide(left: Float32Array, right: Float32Array, floor = 0.006): Side | null {
  const n = Math.min(left.length, right.length);
  const power = (x: Float32Array) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / n);
  const l = power(left), r = power(right);
  if (Math.max(l, r) < floor) return null;
  const louder = 20 * Math.log10((l + 1e-6) / (r + 1e-6));
  if (Math.abs(louder) > 4) return louder > 0 ? 'left' : 'right';
  // Differences of neighbours: sharp sounds tell the delay better than deep ones.
  let best = -Infinity, late = 0;
  for (let k = -FAR; k <= FAR; k++) {
    let sum = 0;
    for (let i = FAR + 1; i < n - FAR; i++) sum += (left[i] - left[i - 1]) * (right[i + k] - right[i + k - 1]);
    if (sum > best) { best = sum; late = k; }
  }
  return late >= 2 ? 'left' : late <= -2 ? 'right' : 'both';
}

/** Listens beside the speech recorder, which hears in mono. Calls `heard` while there is sound. */
export async function watchSides(ctx: AudioContext, heard: (side: Side) => void): Promise<() => void> {
  // Echo and noise filters mix the two microphones into one, so this copy goes without them.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: { ideal: 2 }, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const stop = () => stream.getTracks().forEach((t) => t.stop());
  if ((stream.getAudioTracks()[0]?.getSettings().channelCount ?? 1) < 2) {
    stop(); // one microphone: he raises both ears
    return () => undefined;
  }
  const src = ctx.createMediaStreamSource(stream);
  const split = ctx.createChannelSplitter(2);
  src.connect(split);
  const mics = [0, 1].map((i) => {
    const a = ctx.createAnalyser();
    a.fftSize = 2048;
    split.connect(a, i);
    return { a, x: new Float32Array(2048) };
  });
  let before: Side | null = null;
  const timer = setInterval(() => {
    for (const m of mics) m.a.getFloatTimeDomainData(m.x);
    const side = soundSide(mics[0].x, mics[1].x);
    if (side && side === before) heard(side); // twice in a row, so a click doesn't swing his ears
    before = side;
  }, 100);
  return () => { clearInterval(timer); src.disconnect(); stop(); };
}
