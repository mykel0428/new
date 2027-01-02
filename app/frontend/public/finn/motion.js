/* What Finn's face does: blinking, breathing, looking about, and lips that follow his voice.
 * No drawing here, so it can be tested without a screen. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /** Move `from` toward `to`; `tau` is the time in seconds to cover about two thirds of the way. */
  const ease = (from, to, dt, tau) => from + (to - from) * (1 - Math.exp(-dt / tau));
  const wave = (t, a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.7) + Math.sin(t * c + 4.1)) / 3;

  /** How each feeling sits on his face, measured from the owner's expression sheet against the portrait.
   * smile: 0 neutral .. 1 the portrait's; open: mouth; inner/outer: brow ends, pixels up;
   * lidL/lidR: how far each eye is closed; nod: pixels down; tilt: radians. */
  const M = (smile, open, inL, inR, outL, outR, lidL, lidR, widen, nod, tilt, more) =>
    ({ smile, open, inL, inR, outL, outR, lidL, lidR, widen, nod, tilt, blush: 0, furrow: 0, ...more });
  const MOODS = {
    neutral: M(0, 0, 0, 2, 0, 1, 0, 0, .3, 0, 0),
    happy: M(1.1, .9, 1, 0, 2, 1, 0, 0, 0, -1, -.03),
    bigsmile: M(1.3, 1.2, 4, 2, 0, 2, .12, .22, 0, -8, -.1),
    laughing: M(1.1, 1.8, 6, 4, 7, 9, .55, .7, 0, -14, -.14),
    excited: M(1.15, 1.45, -1, -1, 0, 1, 0, 0, .3, -4, -.02),
    surprised: M(-0.3, 1.5, 9, 9, 8, 9, 0, 0, .85, -6, -.02),
    shocked: M(-0.5, 1.75, 17, 20, 14, 18, 0, 0, 1.1, -9, -.02),
    curious: M(.15, 0, 10, 9, 5, 10, 0, 0, .5, -11, -.12),
    thinking: M(-0.2, 0, -5, -2, -5, 0, 0, 0, .3, 2, -.1, { furrow: .5 }),
    confused: M(-0.35, 0, -6, -4, -3, -1, 0, 0, .2, -3, -.06, { furrow: .8 }),
    calm: M(.1, 0, 1, 2, 1, 1, 0, 0, .15, -1, 0),
    content: M(.65, 0, -2, -3, -3, -1, .1, .1, 0, -3, -.05),
    proud: M(.6, 0, 5, 2, 5, 5, .7, .75, 0, -14, -.06),
    confident: M(.1, 0, -1, -2, -2, 0, 0, 0, .1, -1, -.05),
    determined: M(-0.2, 0, -5, -6, -2, 0, 0, 0, .2, 4, -.1, { furrow: .6 }),
    worried: M(-0.35, 0, 7, 7, -2, -2, 0, 0, .3, 0, -.04, { furrow: .5 }),
    anxious: M(-0.3, 0, 5, 5, -3, -2, 0, 0, .3, 0, -.06, { furrow: .6 }),
    sad: M(-0.6, 0, 7, 7, -4, -3, .15, .15, 0, 8, -.07, { furrow: .4 }),
    crying: M(-0.6, .9, 10, 9, -2, -2, .25, .3, 0, -8, 0, { furrow: .6, blush: .35 }),
    hurt: M(-0.5, 0, 4, 4, -6, -4, .12, .12, 0, -4, -.06, { furrow: .7 }),
    angry: M(-0.5, 0, -9, -11, 2, 0, 0, 0, .1, 6, -.04, { furrow: 1 }),
    frustrated: M(-0.15, 0, -5, -6, -2, -3, .12, .1, 0, 1, -.09, { furrow: .7 }),
    embarrassed: M(1, .6, 7, 5, 9, 9, .45, .45, 0, 12, -.11, { blush: 1 }),
    shy: M(.8, .25, 8, 5, 12, 10, .4, .42, 0, 13, -.14, { blush: .7 }),
    teasing: M(.95, .6, -1, 0, 0, 4, 0, .1, 0, 6, -.16),
    playful: M(1.25, 1.65, -3, -5, 0, -4, .3, 1, 0, -5, -.17),
    inlove: M(1.15, .85, 6, 4, 1, 3, .4, .42, 0, -8, -.13, { blush: .8 }),
    sleepy: M(-0.3, 2, 10, 9, 9, 10, .65, .5, 0, -12, -.09),
    tired: M(-0.3, 0, 7, 6, 5, 6, .38, .36, 0, -8, -.11),
    relieved: M(.6, 0, 4, 2, 4, 5, .6, .75, 0, -12, -.07),
  };
  const FELT = Object.keys(MOODS.neutral);

  /** Lip shape for a moment of sound. open: 0 shut .. 1.3; wide: -1 rounded "oo" .. 1 stretched "ee". */
  function mouthFor(level, bands) {
    if (level < 0.05) return { open: 0, wide: 0 };
    const [low, mid, high] = bands;
    const sum = low + mid + high + 1e-6;
    const hiss = high / sum; // s, sh, f: teeth nearly together
    const open = clamp(Math.pow(level - 0.05, 1.15) * 1.05 * (1 - 0.75 * clamp((hiss - 0.35) * 2.5, 0, 1)), 0, 1.15);
    const wide = clamp((mid - low * 0.75) / sum * 2.2 + hiss * 0.6 - 0.35, -1, 0.8); // talking is narrower than smiling
    return { open, wide };
  }

  /** A believable talking rhythm when the sound itself isn't here (the desktop app speaks). */
  function cadence(t) {
    const phrase = clamp(wave(t, 1.3, 2.1, 0.7) * 2 + 0.75, 0, 1);
    const beat = Math.abs(Math.sin(t * 13.2 + Math.sin(t * 3.1) * 1.6));
    const level = phrase * (0.15 + 0.6 * beat * (0.6 + 0.4 * Math.sin(t * 5.3)));
    const v = 0.5 + 0.5 * Math.sin(t * 7.7 + Math.sin(t * 2.3));
    return { level: clamp(level, 0, 1), bands: [1 - v * 0.7, 0.35 + v * 0.6, 0.12] };
  }

  function create(random = Math.random) {
    const pose = { open: 0, wide: 0, blink: 0, gazeX: 0, gazeY: 0, yaw: 0, pitch: 0, roll: 0, brow: 0, breath: 0, earL: 0, earR: 0, glow: 0, lean: 0, smile: .6, lidL: 0, lidR: 0, inL: 0, inR: 0, outL: 0, outR: 0, widen: 0, blush: 0, furrow: 0 };
    let state = 'idle', since = 0, t = 0, voice = null, voiceAt = -9;
    let blinkAt = 1.5, blinkT = -1, double = false;
    let lookAt = 1, look = [0, 0];
    let mood = 'content', moodUntil = 0;
    const felt = { ...MOODS.content };
    const ear = [{ x: 0, v: 0 }, { x: 0, v: 0 }];
    let lastRoll = 0, lastYaw = 0, beat = 0;
    return {
      pose,
      get state() { return state; },
      setState(next) {
        if (next === state) return;
        state = next; since = t;
      },
      get mood() { return mood; },
      /** What he feels about what he is saying; it lasts while he talks and a little after. */
      setMood(next) {
        if (!Object.hasOwn(MOODS, next)) return;
        mood = next; moodUntil = t + 5;
      },
      setVoice(level, bands) { voice = { level, bands }; voiceAt = t; },
      step(dt) {
        dt = clamp(dt, 0, 0.1); t += dt;
        const speaking = state === 'speaking', listening = state === 'listening', thinking = state === 'thinking';

        // lips
        const sound = speaking ? (t - voiceAt < 0.25 ? voice : cadence(t)) : { level: 0, bands: [1, 1, 0] };
        const m = mouthFor(sound.level, sound.bands);
        if (speaking) moodUntil = t + 5;
        const now = thinking ? 'thinking' : t < moodUntil ? mood : listening ? 'calm' : 'content';
        for (const k of FELT) felt[k] = ease(felt[k], MOODS[now][k], dt, 0.22);
        for (const k of ['lidL', 'lidR', 'inL', 'inR', 'outL', 'outR', 'widen', 'blush', 'furrow']) pose[k] = felt[k];
        // words need the lips: a smile stays in the corners while he talks, and eyes stay open enough to meet yours
        pose.smile = ease(pose.smile, MOODS[now].smile * (speaking ? 0.6 : 1), dt, 0.2);
        if (speaking) { pose.lidL = Math.min(pose.lidL, 0.45); pose.lidR = Math.min(pose.lidR, 0.45); }
        const open = speaking ? m.open : MOODS[now].open;
        pose.open = ease(pose.open, open, dt, !speaking ? 0.16 : open > pose.open ? 0.03 : 0.04);
        pose.wide = ease(pose.wide, speaking ? m.wide : 0, dt, 0.07);
        beat = ease(beat, sound.level, dt, 0.16);

        // eyes
        if (blinkT < 0 && t > blinkAt) blinkT = 0;
        if (blinkT >= 0) {
          blinkT += dt;
          pose.blink = blinkT < 0.07 ? blinkT / 0.07 : blinkT < 0.1 ? 1 : Math.max(0, 1 - (blinkT - 0.1) / 0.14);
          if (blinkT > 0.24) {
            pose.blink = 0; blinkT = -1;
            double = !double && random() < 0.15;
            blinkAt = t + (double ? 0.12 : 2 + random() * (listening ? 4.5 : 3.2));
          }
        }
        if (t > lookAt) {
          const far = thinking ? 1 : 0.35;
          look = [(random() * 2 - 1) * 5 * far + (thinking ? 4 : 0), (random() * 2 - 1) * 2 * far - (thinking ? 3.5 : 0)];
          lookAt = t + (thinking ? 0.7 + random() : 0.9 + random() * 2.4);
        }
        pose.gazeX = ease(pose.gazeX, look[0], dt, 0.03);
        pose.gazeY = ease(pose.gazeY, look[1], dt, 0.03);

        // head, shoulders
        const lively = speaking ? 1.6 : listening ? 0.8 : 1;
        const nod = listening ? Math.max(0, Math.sin((t - since) * 1.15 - 1)) ** 12 * 7 : 0;
        pose.yaw = ease(pose.yaw, wave(t, 0.53, 0.91, 0.31) * 15 * lively + (thinking ? 9 : 0), dt, 0.3);
        pose.pitch = ease(pose.pitch, wave(t, 0.67, 1.13, 0.41) * 7 * lively + beat * 9 + nod - (thinking ? 5 : 0) + felt.nod, dt, 0.14);
        pose.roll = ease(pose.roll, wave(t, 0.37, 0.77, 0.23) * 0.032 * lively + (listening ? 0.03 : 0) + felt.tilt, dt, 0.35);
        pose.lean = ease(pose.lean, listening ? 1 : 0, dt, 0.5);
        pose.brow = ease(pose.brow, listening ? 0.55 : thinking ? 0.35 : speaking ? clamp(beat * 1.4 - 0.25, 0, 0.9) : 0, dt, 0.18);
        pose.breath = Math.sin(t * 1.35) * 0.5 + 0.5;

        // ears hang like pendulums from a moving head
        const push = (pose.roll - lastRoll) * 2600 + (pose.yaw - lastYaw) * 5;
        lastRoll = pose.roll; lastYaw = pose.yaw;
        ear.forEach((e, i) => {
          e.v += (-e.x * 42 - e.v * 4.2) * dt - push * 0.5 + wave(t + i * 9, 0.9, 1.7, 2.3) * dt * 16 + beat * dt * (i ? 24 : -24);
          e.x = clamp(e.x + e.v * dt, -16, 16);
        });
        pose.earL = ear[0].x; pose.earR = ear[1].x;
        pose.glow = ease(pose.glow, speaking ? 0.35 + beat : listening ? 0.5 : thinking ? 0.3 : 0.12, dt, 0.2);
        return pose;
      },
    };
  }
  const api = { create, mouthFor, cadence, MOODS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FinnMotion = api;
})(typeof window !== 'undefined' ? window : globalThis);
