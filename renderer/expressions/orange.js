import { feeling, readFace } from './moods.js';
const { sin, cos } = Math;
// Lid opening, smile arc, dilation, jaw, tongue, ear spread, brows, lip corners.
const faces = {
  neutral: [1, 0.19, 0.23, 0, 0, 0.037, 0, 0.15],
  happy: [0.919, 1.23, 0.8, 0.121, 0, 0.084, 0, 0.45],
  excited: [1, 0.953, 1.12, 0.317, 0, -0.057, 0.197, 0.46],
  sleepy: [0.446, 0.35, -0.32, 0, 0, 0.192, 0, 0.126],
  sleep: [0, 0.095, 0, 0, 0, 0.165, 0, 0],
  focused: [1, 0.07, 1.062, 0, 0, -0.071, -0.09, 0],
  sad: [0.753, 0, 0.716, 0, 0, 0.244, 0.666, -0.623],
  pleading: [1, 0.287, 1.35, 0.074, 0, 0.09, 0.715, -0.162],
  annoyed: [0.715, 0, -0.677, 0.031, 0, 0.27, -0.687, -0.563],
  angry: [0.816, 0, -0.953, 0.204, 0, 0.376, -0.784, -0.716],
  blank: [0.819, 0.102, 0.24, 0.04, 0, 0.097, 0.005, 0],
  bliss: [0.906, 1.511, 0.124, 0.077, 0, 0.13, 0, 0.414],
  laugh: [0.778, 1.58, 0.617, 0.456, 0, 0.121, 0, 0.516],
  impish: [0.989, 1.294, 0.788, 0.093, 0, 0.026, 0.137, 0.451],
  content: [0.937, 0.784, 0.417, 0.043, 0, 0.06, 0, 0.273],
  relief: [0.843, 1.23, 0.091, 0.153, 0, 0.153, 0, 0.238],
  curious: [1, 0.415, 1.24, 0.057, 0, -0.056, 0.18, 0.146],
  calling: [0.993, 0.783, 0.736, 0.02, 0, 0.078, 0.2, 0.113],
  startled: [1, 0.19, 1.216, 0.212, 0, 0.063, 0.428, 0.01]
};
export default function expression(ctx) {
  const { action, t } = ctx,
    name = feeling(ctx),
    f = readFace(name, faces);
  if (action === 'sniff' || action === 'feed') {
    f.pupil = 1.292;
    f.brow = 0.235;
  }
  if (action === 'idle') f.ears += 0.036 * sin(1.77 * t);
  if (action === 'wink') f.smile = 1.445;
  if (name === 'pleading') f.jaw += 0.041 * cos(5 * t);
  return f;
}
