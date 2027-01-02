/* What Finn's face does: blinking, breathing, looking about, and lips that follow his voice.
 * No drawing here, so it can be tested without a screen. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /** Move `from` toward `to`; `tau` is the time in seconds to cover about two thirds of the way. */
  const ease = (from, to, dt, tau) => from + (to - from) * (1 - Math.exp(-dt / tau));
  const wave = (t, a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.7) + Math.sin(t * c + 4.1)) / 3;

  /** How each feeling sits on his face, measured from the owner's expression sheets against the portrait.
   * smile: 0 neutral .. 1 the portrait's; open: mouth; inner/outer: brow ends, pixels up;
   * lidL/lidR: how far each eye is closed; nod: pixels down; tilt: radians;
   * gx/gy: where he looks; turn: of the head. */
  const M = (smile, open, inL, inR, outL, outR, lidL, lidR, widen, nod, tilt, more) =>
    ({ smile, open, inL, inR, outL, outR, lidL, lidR, widen, nod, tilt, blush: 0, furrow: 0, gx: 0, gy: 0, turn: 0, wide: 0, ...more });
  const MOODS = {
    neutral: M(0, 0, 0, 0, 2, 0, 0, 0, .3, 2, 0),
    happy: M(1.15, .95, 0, 1, 1, 0, .05, .1, 0, -1, -.04),
    bigsmile: M(1.3, 1.2, 0, -3, 0, -2, .22, .3, 0, -8, -.05),
    laughing: M(1.25, 1.7, 3, 0, 3, 0, .55, .65, 0, -14, .12),
    excited: M(.75, 1.9, 13, 15, 14, 14, 0, 0, .8, -6, -.11),
    calm: M(.1, 0, 5, 1, 4, 2, .08, .14, 0, -5, .05),
    content: M(.7, 0, 2, 1, 2, 1, .04, .04, .1, -2, .02),
    proud: M(.45, 0, 6, 5, 5, 5, .32, .36, 0, -14, -.03, { gy: 3 }),
    confident: M(.55, 0, -2, -3, 3, 2, 0, 0, .2, 7, -.03),
    determined: M(-.15, 0, -7, -8, 5, 2, .05, .05, .15, 7, -.05, { furrow: .8 }),
    angry: M(-.3, 0, -11, -12, 6, 3, .08, .08, .1, 8, -.06, { furrow: 1 }),
    frustrated: M(.65, 1.1, -10, -9, -4, -3, .35, .35, 0, 4, -.04, { furrow: 1 }),
    embarrassed: M(1, .7, 4, 2, 6, 5, .5, .55, 0, 12, -.16, { blush: 1, gy: 3, gx: -4 }),
    shy: M(1.05, .15, 8, 6, 12, 7, .45, .48, 0, 13, -.13, { blush: .7, gy: 4, gx: -3 }),
    teasing: M(1.15, .15, 6, 2, 5, 2, .3, .1, 0, 5, -.18),
    surprised: M(-.2, 1.3, 13, 11, 14, 15, 0, 0, .9, -3, -.03, { wide: -.5 }),
    shocked: M(-.3, 2.3, 26, 25, 27, 20, 0, 0, 1.3, -7, -.04, { wide: -1 }),
    curious: M(0, .05, 9, 10, 9, 10, 0, 0, .4, -8, -.12, { gx: 11, gy: -4, turn: 16 }),
    thinking: M(-.25, 0, -9, -7, -6, -6, .05, .1, 0, -3, -.16, { furrow: .8, gx: 5, gy: -3, turn: 11 }),
    confused: M(-.4, .22, -4, -5, -2, -4, .32, .4, 0, -5, -.13, { furrow: .8, turn: 9 }),
    worried: M(-.4, .2, 7, 8, -3, -4, 0, .05, .15, -1, -.02, { furrow: .5 }),
    anxious: M(-.5, .3, 2, 3, -5, -3, 0, 0, .15, 4, -.02, { furrow: .6, gx: -2 }),
    sad: M(-.5, 0, 7, 7, -5, -4, .3, .36, 0, 11, -.13, { furrow: .4, gx: -3, gy: 5, blush: .15 }),
    crying: M(-.5, 0, 9, 10, -4, -4, .3, .34, 0, -2, -.16, { furrow: .7, gx: -4, blush: .6 }),
    hurt: M(-.45, 0, 8, 7, -3, -4, .06, .14, 0, -4, -.11, { furrow: .5, gx: -10, gy: -1 }),
    playful: M(1.15, 1.6, 1, -6, -1, -8, .25, 1, 0, -2, -.16),
    inlove: M(1.15, .7, 7, 6, 4, 5, .85, .9, 0, -12, -.11, { blush: .55 }),
    sleepy: M(-.2, 1.8, 11, 11, 8, 8, .85, .88, 0, -2, -.2),
    tired: M(-.2, 0, 7, 6, 2, 3, .36, .36, 0, 11, -.11, { gy: 3 }),
    relieved: M(.75, 0, 8, 7, 8, 7, .8, .9, 0, -14, -.06, { turn: 6 }),
  };
  // The portrait is his identity. Nothing may move so far that his features change their proportions.
  const LIMITS = { smile: [-0.3, 1.05], open: [0, 1.15], inL: [-8, 9], inR: [-8, 9], outL: [-6, 9], outR: [-6, 9], widen: [0, 0.45], nod: [-9, 9], tilt: [-0.09, 0.09], wide: [-0.6, 0.6], blush: [0, 0.5], furrow: [0, 1] };
  for (const mood of Object.values(MOODS)) for (const [k, [a, b]] of Object.entries(LIMITS)) mood[k] = clamp(mood[k], a, b);
  /** How a feeling arrives, read frame by frame from the owner's sample animation: the smile comes
   * before the teeth, the head lifts with the laugh, the eyes close last and open again.
   * Each row: seconds, smile, mouth, eyes closed, head (pixels down), tilt. */
  const GESTURES = {
    happy: [[0, .2, 0, 0, 0, 0], [.14, .45, 0, 0, 1, -.01], [.3, .85, 0, .04, 2, -.02], [.72, 1, .03, .06, 0, -.03], [.9, 1.05, .8, .1, -12, -.03], [1.3, 1.05, .95, .14, -14, -.035], [3, 1, .85, .1, -8, -.03], [3.5, .75, 0, .04, -3, -.02]],
    laughing: [[0, .3, 0, 0, 0, 0], [.14, .6, 0, 0, 1, -.01], [.3, .9, 0, .05, 2, -.02], [.55, 1.05, .8, .12, -14, -.03], [.75, 1.05, 1.05, .25, -24, -.04], [.95, 1.05, 1.27, .5, -34, -.05], [1.1, 1.05, 1.24, .8, -36, -.06], [1.5, 1.05, 1.15, .86, -34, -.07], [1.9, 1.05, 1.05, .62, -24, -.07], [2.25, .9, .45, .55, -6, -.07], [2.5, .7, 0, .5, 4, -.05], [2.75, .7, 0, .06, 2, -.04]],
    shy: [[0, .5, 0, 0, 0, 0], [.3, .9, .5, .2, -4, -.02], [.7, 1.05, .8, .55, 14, -.1], [1.1, 1, .65, .6, 24, -.12], [1.9, .95, .55, .6, 24, -.11], [2.3, .7, 0, .62, 10, -.03], [2.6, .55, 0, .1, 3, -.01]],
  };
  GESTURES.bigsmile = GESTURES.happy; GESTURES.embarrassed = GESTURES.shy;
  function gestureAt(name, s) {
    const rows = GESTURES[name];
    if (!rows) return null;
    let i = 0;
    while (i < rows.length - 1 && s >= rows[i + 1][0]) i++;
    const a = rows[i], b = rows[Math.min(i + 1, rows.length - 1)];
    const x = b === a ? 0 : (s - a[0]) / (b[0] - a[0]), k = x * x * (3 - 2 * x);
    const [, smile, open, lid, rise, tilt] = a.map((v, n) => v + (b[n] - v) * k);
    return { smile, open, lid, rise, tilt };
  }
  const FELT = Object.keys(MOODS.neutral);

  /** Lip shape for a moment of sound. open: 0 shut .. 1.5; wide: -1 rounded "oo" .. 1 stretched "ee". */
  function mouthFor(level, bands) {
    if (level < 0.05) return { open: 0, wide: 0 };
    const [low, mid, high] = bands;
    const sum = low + mid + high + 1e-6;
    const hiss = high / sum; // s, sh, f: teeth nearly together
    const open = clamp(Math.pow(level - 0.05, 1.15) * 1.5 * (1 - 0.75 * clamp((hiss - 0.35) * 2.5, 0, 1)), 0, 1.5);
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
    const pose = { open: 0, wide: 0, blink: 0, gazeX: 0, gazeY: 0, yaw: 0, pitch: 0, roll: 0, brow: 0, breath: 0, earL: 0, earR: 0, glow: 0, lean: 0, smile: .6, lidL: 0, lidR: 0, inL: 0, inR: 0, outL: 0, outR: 0, widen: 0, blush: 0, furrow: 0, cheek: 0, rise: 0 };
    let state = 'idle', since = 0, t = 0, voice = null, voiceAt = -9;
    let blinkAt = 1.5, blinkT = -1, double = false;
    let lookAt = 1, look = [0, 0];
    let mood = 'content', moodUntil = 0, moodAt = 0, lidEase = 0;
    const felt = { ...MOODS.content }, toward = { ...MOODS.content };
    for (const k of FELT) if (k in pose && k !== 'open') pose[k] = felt[k]; // no jump on the first frame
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
        if (next !== mood || t > moodUntil) moodAt = t;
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
        for (const k of FELT) { // eased twice: a feeling starts as gently as it ends
          toward[k] = ease(toward[k], MOODS[now][k], dt, 0.18);
          felt[k] = ease(felt[k], toward[k], dt, 0.18);
        }
        const settle = Math.max(0.05, 0.22 - (t - moodAt) * 0.6); // a new feeling takes over gently
        const g = now === mood ? gestureAt(now, t - moodAt) : null;
        for (const k of ['lidL', 'lidR', 'inL', 'inR', 'outL', 'outR', 'widen', 'blush', 'furrow']) pose[k] = felt[k];
        if (g) pose.lidL = pose.lidR = lidEase = ease(lidEase, g.lid, dt, Math.max(0.035, settle - 0.02));
        else lidEase = Math.min(pose.lidL, pose.lidR);
        pose.rise = ease(pose.rise, g ? g.rise * (speaking ? 0.5 : 1) : 0, dt, g ? Math.max(0.07, settle) : 0.2);
        // words need the lips: a smile stays in the corners while he talks, and eyes stay open enough to meet yours
        pose.smile = ease(pose.smile, (g ? g.smile : felt.smile) * (speaking ? 0.5 : 1), dt, g ? settle : 0.1);
        pose.cheek = ease(pose.cheek, clamp(pose.smile - 0.6, 0, 0.5) * 1.4 + (speaking ? pose.open * 0.2 : 0), dt, 0.09);
        if (speaking) { pose.lidL = Math.min(pose.lidL, 0.45); pose.lidR = Math.min(pose.lidR, 0.45); }
        const open = speaking ? m.open : g ? g.open : felt.open;
        pose.open = ease(pose.open, open, dt, !speaking ? 0.06 : open > pose.open ? 0.03 : 0.04);
        pose.wide = ease(pose.wide, speaking ? m.wide : felt.wide, dt, 0.07);
        beat = ease(beat, sound.level, dt, 0.16);

        // eyes
        if (blinkT < 0 && t > blinkAt) blinkT = 0;
        if (blinkT >= 0) {
          blinkT += dt;
          const s = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
          pose.blink = blinkT < 0.11 ? s(blinkT / 0.09) : 1 - s((blinkT - 0.11) / 0.2);
          if (blinkT > 0.31) {
            pose.blink = 0; blinkT = -1;
            double = !double && random() < 0.15;
            blinkAt = t + (double ? 0.12 : 2 + random() * (listening ? 4.5 : 3.2));
          }
        }
        const shown = speaking ? 0.35 : 1; // while he talks he keeps coming back to you
        if (t > lookAt) {
          const far = thinking ? 1 : 0.35;
          look = [(random() * 2 - 1) * 5 * far, (random() * 2 - 1) * 2 * far];
          lookAt = t + (thinking ? 0.7 + random() : 0.9 + random() * 2.4);
        }
        pose.gazeX = ease(pose.gazeX, look[0] + felt.gx * shown, dt, 0.03);
        pose.gazeY = ease(pose.gazeY, look[1] + felt.gy * shown, dt, 0.03);

        // head, shoulders
        const lively = speaking ? 1.6 : listening ? 0.8 : 1;
        const nod = listening ? Math.max(0, Math.sin((t - since) * 1.15 - 1)) ** 12 * 7 : 0;
        pose.yaw = ease(pose.yaw, wave(t, 0.53, 0.91, 0.31) * 15 * lively + felt.turn * shown, dt, 0.3);
        pose.pitch = ease(pose.pitch, wave(t, 0.67, 1.13, 0.41) * 7 * lively + beat * 9 + nod + felt.nod, dt, 0.14);
        pose.roll = ease(pose.roll, wave(t, 0.37, 0.77, 0.23) * 0.032 * lively + (listening ? 0.03 : 0) + (g ? g.tilt : felt.tilt), dt, g ? 0.16 : 0.35);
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
  const api = { create, mouthFor, cadence, MOODS, gestureAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FinnMotion = api;
})(typeof window !== 'undefined' ? window : globalThis);
