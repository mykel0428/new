import motionJs from '../../public/finn/motion.js?raw';
import { expect, it } from 'vitest';
import { voiceShape } from './voiceShape';

// Finn's face page is plain script, outside the bundle
const mod = { exports: {} as Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
new Function('module', motionJs)(mod);
const { create, mouthFor } = mod.exports;

const run = (face: any, seconds: number, each?: (t: number) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  for (let t = 0; t < seconds; t += 1 / 60) {
    each?.(t);
    face.step(1 / 60);
  }
};

it('keeps his lips shut in silence and opens them more for a louder voice', () => {
  expect(mouthFor(0, [0, 0, 0]).open).toBe(0);
  const soft = mouthFor(0.2, [0.6, 0.4, 0.1]).open;
  expect(mouthFor(0.8, [0.6, 0.4, 0.1]).open).toBeGreaterThan(soft);
});

it('nearly closes his teeth on an "s", rounds for "oo" and widens for "ee"', () => {
  expect(mouthFor(0.5, [0.1, 0.2, 0.8]).open).toBeLessThan(mouthFor(0.5, [0.6, 0.4, 0.1]).open);
  expect(mouthFor(0.5, [0.9, 0.1, 0.05]).wide).toBeLessThan(0);
  expect(mouthFor(0.5, [0.4, 0.8, 0.2]).wide).toBeGreaterThan(0.3);
});

it('stops moving his lips when he stops talking', () => {
  const face = create(() => 0.5);
  run(face, 4);
  face.setState('speaking');
  run(face, 0.5, () => face.setVoice(0.8, [0.6, 0.4, 0.1]));
  expect(face.pose.open).toBeGreaterThan(0.6);
  face.setState('thinking');
  run(face, 0.5);
  expect(face.pose.open).toBeLessThan(0.05);
});

it('shows the feeling of what he said, then goes back to content', () => {
  const face = create(() => 0.5);
  face.setMood('playful');
  run(face, 2);
  expect(face.pose.lidR).toBeGreaterThan(0.9); // a wink
  expect(face.pose.lidL).toBeLessThan(0.4);
  run(face, 5);
  expect(face.pose.lidR).toBeLessThan(0.2);
  face.setMood('constructor'); // not a feeling
  expect(face.mood).toBe('playful');
});

it('keeps his eyes on you and frees his lips while he talks, even when laughing', () => {
  const face = create(() => 0.5);
  face.setState('speaking');
  face.setMood('laughing');
  run(face, 2, () => face.setVoice(0, [0, 0, 0]));
  expect(face.pose.lidL).toBeLessThan(0.5);
  expect(face.pose.open).toBeLessThan(0.05);
});

it('never moves a feature so far that his face changes', () => {
  for (const m of Object.values(mod.exports.MOODS) as Record<string, number>[]) {
    expect(m.open).toBeLessThanOrEqual(1.15);
    expect(m.smile).toBeLessThanOrEqual(1.05);
    expect(m.smile).toBeGreaterThanOrEqual(-0.3);
    expect(Math.max(...['inL', 'inR', 'outL', 'outR'].map((k) => Math.abs(m[k])))).toBeLessThanOrEqual(9);
  }
});

it('moves without jumps from one feeling to the next', () => {
  const face = create();
  const names = Object.keys(mod.exports.MOODS);
  let last = { ...face.pose }, worst = ['', 0] as [string, number];
  run(face, 90, (t) => {
    face.setMood(names[Math.floor(t / 3) % names.length]);
    for (const [k, range] of Object.entries({ smile: 1, cheek: 1, roll: 0.1, yaw: 30, pitch: 20, inL: 16, outR: 16, earL: 32, earR: 32, rise: 60 })) {
      const jump = Math.abs(face.pose[k] - last[k]) / range;
      if (jump > worst[1]) worst = [k, jump];
    }
    last = { ...face.pose };
  });
  expect(worst[1], worst[0]).toBeLessThan(0.12); // of each movement's range, in one frame
});

it('laughs in the order of the owner sample: smile, teeth and lifted head, then eyes', () => {
  const face = create(() => 0.5);
  run(face, 1.2);
  face.setMood('laughing');
  const first: Record<string, number> = {};
  let low = 0;
  run(face, 4, (t) => {
    if (face.pose.smile > 0.8) first.smile ??= t;
    if (face.pose.open > 0.6) first.teeth ??= t;
    if (face.pose.lidL > 0.7) first.eyes ??= t;
    low = Math.min(low, face.pose.rise);
  });
  expect(first.smile).toBeLessThan(first.teeth);
  expect(first.teeth).toBeLessThan(first.eyes);
  expect(low).toBeLessThan(-28);
  expect(face.pose.open).toBeLessThan(0.05); // and ends in a closed smile with open eyes
  expect(face.pose.lidL).toBeLessThan(0.15);
});

it('blinks, and never stays shut', () => {
  const face = create(() => 0.5);
  let shut = 0;
  run(face, 20, () => (shut += face.pose.blink > 0.9 ? 1 : 0));
  expect(shut).toBeGreaterThan(8);
  expect(shut).toBeLessThan(110);
});

it('stays within a natural range for a long time', () => {
  const face = create();
  run(face, 300, (t) => face.setState(['idle', 'listening', 'thinking', 'speaking'][Math.floor(t / 3) % 4]));
  for (const v of Object.values(face.pose)) expect(Number.isFinite(v)).toBe(true);
  expect(Math.abs(face.pose.roll)).toBeLessThan(0.12);
  expect(Math.abs(face.pose.earL)).toBeLessThanOrEqual(16);
});

it('reads loudness and tone from the sound playing', () => {
  const fake = (amp: number, hot: number) => ({
    fftSize: 1024, frequencyBinCount: 512, context: { sampleRate: 48000 },
    getByteTimeDomainData: (a: Uint8Array) => a.forEach((_, i) => (a[i] = 128 + amp * Math.sin(i))),
    getByteFrequencyData: (a: Uint8Array) => a.forEach((_, i) => (a[i] = Math.abs(i * 46.9 - hot) < 400 ? 255 : 0)),
  });
  expect(voiceShape(fake(0, 400)).level).toBe(0);
  const low = voiceShape(fake(40, 400));
  expect(low.level).toBeGreaterThan(0.5);
  expect(low.bands[0]).toBeGreaterThan(low.bands[2]);
  const hiss = voiceShape(fake(40, 6000));
  expect(hiss.bands[2]).toBeGreaterThan(hiss.bands[0]);
});
