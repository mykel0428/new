/** The feeling Finn's face should show for what he says. Plain word matching: no model, instant. */
const FEELINGS: [string, RegExp][] = [
  ['laughing', /\b(?:ha){2,}h?\b|\b(?:he){2,}\b|\bnakakatawa\b|\bhilarious\b|\blol\b|😂|🤣/],
  ['playful', /\b(?:biro|joke) lang\b|\bbinibiro\b|\bjust kidding\b|😜|😝|😉/],
  ['inlove', /\b(?:mahal|love) (?:na mahal )?(?:kita|you)\b|\bmiss na kita\b|❤|💜|🥰|😍/],
  ['shy', /\bnahihiya\b|\bnakakahiya\b|\bkinikilig\b|\bi'?m blushing\b|☺|😳/],
  ['crying', /\bnaiiyak\b|\bumiiyak\b|😭/],
  ['sad', /\bnakakalungkot\b|\bmalungkot\b|\bnalulungkot\b|\bcondolence|\bi'?m sad\b|\bsorry to hear\b|😢|😔|🥺/],
  ['worried', /\bpasensya\b|\bpatawad\b|\bsorry\b|\bnag-?aalala\b|\bhindi ko (?:nagawa|nabuksan|nahanap|kaya)\b|\bmag-?ingat\b|\bbe careful\b|😟|😰/],
  ['surprised', /\bwow\b|\bhala\b|\bomg\b|\bgrabe\b|\bhindi ko inasahan\b|\bwhat a surprise\b|😮|😲|😱/],
  ['excited', /\bcongrat|\bang galing\b|\bnakaka-?excite\b|\bexcited\b|\byehey\b|\bamazing\b|\bawesome\b|🎉|🤩/],
  ['sleepy', /\binaantok\b|\bmatulog ka na\b|\bgood ?night\b|\bmagpahinga ka\b|😴|🥱/],
  ['proud', /\bproud ako\b|\bipinagmamalaki\b|\bproud of you\b/],
  ['happy', /\bmasaya\b|\bnatutuwa\b|\bhappy\b|\bsalamat\b|\bwelcome\b|\bayos lang ako\b|\bthank|😊|😄|😁|🙂/],
  ['confused', /\bhindi ko (?:masyadong )?(?:maintindihan|naintindihan)\b|\bnalilito\b|\bi don'?t understand\b|🤔/],
  ['curious', /\?\s*$/],
];
export const MOODS = ['calm', ...FEELINGS.map(([name]) => name)];
const DENIED = /\b(?:hindi|di|huwag|wag|not|don'?t|never)\s+(?:(?:ako|ka|po|na|ba|be|feel|am|kang|naman)\s+){0,2}$/;

export function moodOf(said: string): string {
  const text = said.toLowerCase();
  for (const [name, words] of FEELINGS) {
    const at = words.exec(text);
    if (at && !DENIED.test(text.slice(0, at.index))) return name;
  }
  return 'calm';
}
