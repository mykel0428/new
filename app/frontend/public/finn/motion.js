/* What Finn's face does: blinking, breathing, looking about, and lips that follow his voice.
 * No drawing here, so it can be tested without a screen. */
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /** Move `from` toward `to`; `tau` is the time in seconds to cover about two thirds of the way. */
  const ease = (from, to, dt, tau) => from + (to - from) * (1 - Math.exp(-dt / tau));
  const wave = (t, a, b, c) => (Math.sin(t * a) + Math.sin(t * b + 1.7) + Math.sin(t * c + 4.1)) / 3;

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
    const pose = { open: 0, wide: 0, blink: 0, gazeX: 0, gazeY: 0, yaw: 0, pitch: 0, roll: 0, brow: 0, breath: 0, earL: 0, earR: 0, glow: 0, lean: 0 };
    let state = 'idle', since = 0, t = 0, voice = null, voiceAt = -9;
    let blinkAt = 1.5, blinkT = -1, double = false;
    let lookAt = 1, look = [0, 0], smile = 0, smileUntil = 2.5;
    const ear = [{ x: 0, v: 0 }, { x: 0, v: 0 }];
    let lastRoll = 0, lastYaw = 0, beat = 0;
    return {
      pose,
      get state() { return state; },
      setState(next) {
        if (next === state) return;
        if (state === 'speaking' && next !== 'thinking') smileUntil = t + 2.2; // a smile after he has said it
        state = next; since = t;
      },
      setVoice(level, bands) { voice = { level, bands }; voiceAt = t; },
      step(dt) {
        dt = clamp(dt, 0, 0.1); t += dt;
        const speaking = state === 'speaking', listening = state === 'listening', thinking = state === 'thinking';

        // lips
        const sound = speaking ? (t - voiceAt < 0.25 ? voice : cadence(t)) : { level: 0, bands: [1, 1, 0] };
        const m = mouthFor(sound.level, sound.bands);
        smile = ease(smile, !speaking && !thinking && t < smileUntil ? 0.9 : 0, dt, 0.28);
        const open = speaking ? m.open : smile;
        pose.open = ease(pose.open, open, dt, open > pose.open ? 0.03 : 0.04);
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
        pose.pitch = ease(pose.pitch, wave(t, 0.67, 1.13, 0.41) * 7 * lively + beat * 9 + nod - (thinking ? 5 : 0), dt, 0.14);
        pose.roll = ease(pose.roll, wave(t, 0.37, 0.77, 0.23) * 0.032 * lively + (listening ? 0.03 : thinking ? -0.025 : 0), dt, 0.35);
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
  const api = { create, mouthFor, cadence };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FinnMotion = api;
})(typeof window !== 'undefined' ? window : globalThis);
