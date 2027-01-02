import motionJs from '../../public/finn/motion.js?raw';
import { expect, it } from 'vitest';
import { soundSide } from './soundSide';
import { voiceLevel } from './voiceLevel';

// Finn's face page is plain script, outside the bundle
const mod = { exports: {} as Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
new Function('module', motionJs)(mod);
const { create } = mod.exports;

const run = (face: any, seconds: number, each?: (t: number) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  for (let t = 0; t < seconds; t += 1 / 60) {
    each?.(t);
    face.step(1 / 60);
  }
};

it('never opens his mouth, and smiles while he talks, whatever he feels', () => {
  for (const mood of Object.keys(mod.exports.MOODS)) {
    const face = create(() => 0.5);
    face.setState('speaking');
    face.setMood(mood);
    run(face, 3, (t) => {
      face.setVoice(0.9);
      expect(face.pose.open).toBe(0);
      if (t > 1) expect(face.pose.smile, mood).toBeGreaterThan(0.5);
    });
  }
});

it('raises both ears to listen and lowers them when he stops', () => {
  const face = create(() => 0.5);
  run(face, 1);
  expect(Math.max(face.pose.liftL, face.pose.liftR)).toBeLessThan(0.05);
  face.setState('listening');
  run(face, 1.5);
  expect(Math.min(face.pose.liftL, face.pose.liftR)).toBeGreaterThan(0.85);
  face.setState('speaking');
  run(face, 2);
  expect(Math.max(face.pose.liftL, face.pose.liftR)).toBeLessThan(0.05);
});

it('raises the ear on the side a sound comes from, and both when it comes from both', () => {
  const face = create(() => 0.5);
  face.setState('listening');
  const hear = (side: string) => run(face, 1.5, () => face.hear(side));
  hear('right');
  expect(face.pose.liftR).toBeGreaterThan(0.85);
  expect(face.pose.liftL).toBeLessThan(0.15);
  hear('left');
  expect(face.pose.liftL).toBeGreaterThan(0.85);
  expect(face.pose.liftR).toBeLessThan(0.15);
  hear('both');
  expect(Math.min(face.pose.liftL, face.pose.liftR)).toBeGreaterThan(0.85);
  hear('left');
  run(face, 4); // quiet again: back to listening with both
  expect(face.pose.liftR).toBeGreaterThan(0.85);
});

it('tells where a sound comes from: the nearer microphone hears it sooner or louder', () => {
  const noise = Array.from({ length: 2100 }, (_, i) => Math.sin(i * i * 0.37) * 0.2);
  const mic = (late: number, gain = 1) => Float32Array.from({ length: 2048 }, (_, i) => noise[i + 30 - late] * gain);
  expect(soundSide(mic(0), mic(6))).toBe('left');
  expect(soundSide(mic(6), mic(0))).toBe('right');
  expect(soundSide(mic(0), mic(0))).toBe('both');
  expect(soundSide(mic(0), mic(0, 0.4))).toBe('left');
  expect(soundSide(mic(0, 0.4), mic(0))).toBe('right');
  expect(soundSide(mic(0, 0.001), mic(0, 0.001))).toBe(null); // silence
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

it('keeps his eyes on you while he talks, even when laughing', () => {
  const face = create(() => 0.5);
  face.setState('speaking');
  face.setMood('laughing');
  run(face, 2);
  expect(face.pose.lidL).toBeLessThan(0.5);
});

it('never moves a feature so far that his face changes', () => {
  for (const m of Object.values(mod.exports.MOODS) as Record<string, number>[]) {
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
    face.setState(['idle', 'listening', 'speaking'][Math.floor(t / 2) % 3]);
    for (const [k, range] of Object.entries({ smile: 1, cheek: 1, roll: 0.1, yaw: 30, pitch: 20, inL: 16, outR: 16, earL: 32, earR: 32, rise: 60, liftL: 1, liftR: 1 })) {
      const jump = Math.abs(face.pose[k] - last[k]) / range;
      if (jump > worst[1]) worst = [k, jump];
    }
    last = { ...face.pose };
  });
  expect(worst[1], worst[0]).toBeLessThan(0.12); // of each movement's range, in one frame
});

it('laughs in the order of the owner sample: smile, then lifted head, then eyes', () => {
  const face = create(() => 0.5);
  run(face, 1.2);
  face.setMood('laughing');
  const first: Record<string, number> = {};
  let low = 0;
  run(face, 4, (t) => {
    if (face.pose.smile > 0.8) first.smile ??= t;
    if (face.pose.rise < -8) first.head ??= t;
    if (face.pose.lidL > 0.7) first.eyes ??= t;
    low = Math.min(low, face.pose.rise);
  });
  expect(first.smile).toBeLessThan(first.head);
  expect(first.head).toBeLessThan(first.eyes);
  expect(low).toBeLessThan(-28);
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

it('reads loudness from the sound playing', () => {
  const fake = (amp: number) => ({ fftSize: 1024, getByteTimeDomainData: (a: Uint8Array) => a.forEach((_, i) => (a[i] = 128 + amp * Math.sin(i))) });
  expect(voiceLevel(fake(0))).toBe(0);
  expect(voiceLevel(fake(40))).toBeGreaterThan(0.5);
});
