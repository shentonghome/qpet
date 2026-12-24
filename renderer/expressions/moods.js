// Semantic expression requested by the current activity. Each breed interprets
// it independently and can override it for its own habits or a specific action.
const feelings = {
  chin_rest: 'content',
  dance: 'happy',
  stalk: 'focused',
  nuzzle: 'bliss',
  welcome_wag: 'excited',
  sleep: 'sleep',
  wake: 'sleepy',
  yawn: 'sleepy',
  sunbathe: 'bliss',
  slow_blink: 'bliss',
  gaze: 'content',
  nose_touch: 'bliss',
  peekaboo: 'impish',
  pat: 'happy',
  loaf: 'content',
  pet: 'bliss',
  rub: 'bliss',
  knead: 'happy',
  invite: 'pleading',
  giggle: 'laugh',
  play: 'excited',
  pounce: 'focused',
  tease: 'focused',
  hop: 'excited',
  roll: 'laugh',
  tailplay: 'impish',
  run: 'excited',
  play_bow: 'excited',
  come: 'happy',
  wave: 'happy',
  dig: 'focused',
  groom: 'content',
  water: 'focused',
  feed: 'content',
  sniff: 'curious',
  scratch: 'relief',
  sharpen_claws: 'focused',
  blep: 'impish',
  wink: 'impish',
  listen: 'curious',
  look: 'curious',
  head_tilt: 'curious',
  flex_paw: 'pleading',
  meow: 'calling',
  bark: 'calling',
  howl: 'calling',
  daze: 'blank',
  pant: 'happy',
  refuse: 'annoyed',
  hiss: 'angry',
  growl: 'angry',
  sneeze: 'startled',
  shake: 'startled',
  bathe: 'annoyed',
  heal: 'sad',
  curl: 'sleepy'
};
export function feeling({ action, mods, attention, touch, forcedFace }) {
  if (forcedFace && !mods.sleeping && action!=='sleep') return forcedFace;
  if (mods.sleeping && (action === 'pat' || action === 'pet')) return 'sleep';
  if (touch?.style === 'dodge') return 'startled';
  if (touch?.style === 'shy') return 'content';
  if (touch?.style === 'delighted') return touch.delight > 0.52 ? 'excited' : 'happy';
  if (touch?.personality === 'mischievous' && touch?.style === 'pleased') return 'impish';
  if (feelings[action]) return feelings[action];
  if (mods.sick) return 'sad';
  if (mods.energy < 26) return 'sleepy';
  if (mods.hunger || mods.thirst) return 'pleading';
  if (attention > 0.29) return 'curious';
  if (mods.mood < 34) return 'sad';
  if (mods.mood > 86) return 'content';
  return 'neutral';
}
export function readFace(name, table) {
  const [eyes, smile, pupil, jaw, tongue, ears, brow, corners] = table[name] || table.neutral;
  return { name, eyes, smile, pupil, jaw, tongue, ears, brow, corners };
}
