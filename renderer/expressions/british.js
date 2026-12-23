import { feeling, readFace } from './moods.js';
const { sin, cos } = Math;
// Lid opening, smile arc, dilation, jaw, tongue, ear spread, brows, lip corners.
const faces = {
  neutral: [0.87, 0.12, -0.38, 0, 0, 0.072, 0, 0],
  happy: [0.774, 0.985, 0.17, 0, 0, 0.078, 0, 0.26],
  excited: [0.987, 0.637, 0.784, 0.089, 0, 0.025, 0.12, 0.23],
  sleepy: [0.274, 0.085, -0.45, 0, 0, 0.161, 0.12, -0.13],
  sleep: [0, 0.024, 0, 0, 0, 0.19, 0, 0],
  focused: [0.823, 0, 0.68, 0, 0, -0.032, -0.17, -0.184],
  sad: [0.603, 0, 0.325, 0, 0, 0.236, 0.619, -0.421],
  pleading: [0.975, 0.163, 1, 0.015, 0, 0.089, 0.526, -0.185],
  annoyed: [0.561, 0, -0.96, 0, 0, 0.259, -0.884, -0.415],
  angry: [0.651, 0, -1.1, 0.16, 0, 0.356, -1, -0.772],
  blank: [0.578, 0, -0.373, 0, 0, 0.088, 0, -0.21],
  bliss: [0.756, 1.226, 0.02, 0, 0, 0.169, 0, 0.293],
  laugh: [0.729, 1.351, 0.213, 0.236, 0, 0.19, 0, 0.314],
  impish: [0.84, 1.13, 0.419, 0.0, 0, 0.095, 0, 0.201],
  content: [0.836, 0.53, 0.016, 0, 0, 0.073, 0, 0.12],
  relief: [0.714, 1.06, -0.123, 0, 0, 0.117, 0, 0.126],
  curious: [0.972, 0.141, 0.743, 0.012, 0, -0.064, 0.298, 0.032],
  calling: [0.842, 0.311, 0.162, 0.017, 0, 0.065, 0.197, 0.036],
  startled: [0.991, 0.04, 0.911, 0.073, 0, 0.099, 0.357, -0.123]
};
export default function expression(ctx) {
  const { action, t } = ctx,
    name = feeling(ctx),
    f = readFace(name, faces);
  if (action === 'refuse' || action === 'listen') {
    f.eyes -= 0.134;
    f.brow = -0.51;
  }
  if (action === 'groom') f.ears += 0.034 * cos(5 * t);
  if (action === 'wink') {
    f.smile = 1.32;
    f.eyes = 0.91;
  }
  if (name === 'blank') f.eyes += 0.052 * sin(0.97 * t);
  return f;
}
