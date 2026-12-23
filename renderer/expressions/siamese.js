import { feeling, readFace } from './moods.js';
const { sin } = Math;
// Lid opening, smile arc, dilation, jaw, tongue, ear spread, brows, lip corners.
const faces = {
  neutral: [1, 0, 0, 0, 0, 0, 0, 0],
  happy: [0.96, 1.12, 0.42, 0.04, 0, 0.064, 0, 0.37],
  excited: [1, 0.8, 1.21, 0.18, 0, -0.05, 0.07, 0.39],
  sleepy: [0.378, 0.13, -0.21, 0, 0, 0.142, 0.07, 0],
  sleep: [0, 0.011, 0, 0, 0, 0.185, 0, 0],
  focused: [0.96, 0.05, 1.15, 0, 0, -0.078, -0.13, -0.113],
  sad: [0.697, 0.01, 0.464, 0, 0, 0.235, 0.73, -0.576],
  pleading: [1, 0.31, 1.216, 0, 0, 0.065, 0.665, -0.205],
  annoyed: [0.657, 0.0, -0.84, 0, 0, 0.311, -0.741, -0.57],
  angry: [0.804, 0, -1.15, 0.208, 0, 0.424, -0.928, -0.808],
  blank: [0.773, 0.01, 0.01, 0, 0, 0.074, 0, 0],
  bliss: [0.863, 1.446, 0.12, 0, 0, 0.148, 0, 0.37],
  laugh: [0.782, 1.534, 0.568, 0.351, 0, 0.127, 0, 0.432],
  impish: [1, 1.12, 0.694, 0.045, 0, 0.036, 0, 0.268],
  content: [0.896, 0.687, 0.321, 0, 0, 0.029, 0, 0.196],
  relief: [0.817, 1.18, 0.214, 0.059, 0, 0.109, 0, 0.165],
  curious: [1, 0.31, 1.105, 0.038, 0, -0.054, 0.164, 0.115],
  calling: [0.951, 0.566, 0.441, 0.011, 0, -0.048, 0.106, 0.083],
  startled: [1, 0.21, 1.196, 0.156, 0, 0.077, 0.49, -0.019]
};
export default function expression(ctx) {
  const { action, t } = ctx,
    name = feeling(ctx),
    f = readFace(name, faces);
  if (action === 'wave' || action === 'wink') {
    f.smile = 1.52;
    f.eyes = 1;
  }
  if (action === 'groom') f.eyes = 1;
  if (name === 'pleading') f.brow += 0.089 * sin(t * 2.13);
  if (action === 'idle') f.pupil += 0.125 * sin(t * 0.91);
  return f;
}
