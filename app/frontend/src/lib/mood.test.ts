import { expect, it } from 'vitest';
import motionJs from '../../public/finn/motion.js?raw';
import { moodOf, MOODS } from './mood';

it.each([
  ['Hahaha grabe ka talaga!', 'laughing'],
  ['Naku, pasensya na, hindi ko nagawa.', 'worried'],
  ['Nakakalungkot naman iyon. Nandito lang ako.', 'sad'],
  ['Wow, talaga? Hindi ko inasahan iyon!', 'surprised'],
  ['Mahal kita, Mykel.', 'inlove'],
  ['Salamat, nahihiya naman ako.', 'shy'],
  ['Ang galing mo! Congrats!', 'excited'],
  ['Biro lang 😜', 'playful'],
  ['Inaantok ka na ba? Matulog ka na.', 'sleepy'],
  ['Kumusta ang araw mo?', 'curious'],
  ['Masaya akong marinig iyan.', 'happy'],
  ['Nasa Downloads ang file.', 'calm'],
])('%s -> %s', (said, mood) => expect(moodOf(said)).toBe(mood));

it('does not find a feeling inside another word or in a denial', () => {
  expect(moodOf('Binuksan ko ang Sadako folder.')).toBe('calm');
  expect(moodOf('Hindi ako malungkot.')).toBe('calm');
});

it('only names feelings his face can show', () => {
  const mod = { exports: {} as Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
  new Function('module', motionJs)(mod);
  for (const m of MOODS) expect(Object.keys(mod.exports.MOODS)).toContain(m);
});
