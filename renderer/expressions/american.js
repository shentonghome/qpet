import { feeling, readFace } from './moods.js';
// Observant gaze and a very mobile brow; the right ear pricks first.
const faces = {
  neutral: [0.966, 0.27, 0.05, 0, 0, 0.013, 0.05, 0.08],
  happy: [0.89, 1.07, 0.23, 0, 0, 0.055, 0.1, 0.35],
  excited: [1, 0.86, 0.91, 0.14, 0, -0.054, 0.29, 0.31],
  sleepy: [0.313, 0.134, -0.32, 0, 0, 0.177, 0.16, -0.074],
  sleep: [0, 0.06, 0, 0, 0, 0.185, 0, 0],
  focused: [0.93, 0, 1, 0, 0, -0.082, -0.32, -0.113],
  sad: [0.72, 0, 0.46, 0, 0, 0.237, 0.63, -0.414],
  pleading: [1, 0.236, 1.02, 0.012, 0, 0.107, 0.609, -0.12],
  annoyed: [0.67, 0, -0.73, 0, 0, 0.272, -0.8, -0.38],
  angry: [0.78, 0, -0.8, 0.193, 0, 0.392, -1, -0.61],
  blank: [0.673, 0.018, -0.17, 0, 0, 0.046, 0.027, -0.12],
  bliss: [0.702, 1.19, 0.13, 0, 0, 0.166, 0.1, 0.314],
  laugh: [0.798, 1.42, 0.34, 0.27, 0, 0.129, 0.07, 0.327],
  impish: [0.909, 1.27, 0.61, 0.016, 0, 0.072, -0.21, 0.33],
  content: [0.87, 0.648, 0.12, 0, 0, 0.058, 0.02, 0.22],
  relief: [0.741, 1.11, 0.082, 0, 0, 0.11, 0.2, 0.142],
  curious: [0.996, 0.23, 0.861, 0.017, 0, -0.09, 0.376, 0.07],
  calling: [0.93, 0.427, 0.247, 0, 0, 0.027, 0.19, 0.075],
  startled: [1, 0.01, 1, 0.117, 0, 0.08, 0.62, -0.19]
};
export default function expression(ctx) {
  const f = readFace(feeling(ctx), faces);
  if (f.name === 'curious') f.brow += 0.105 * Math.sin(4 * ctx.t);
  if (f.name === 'focused') f.ears -= 0.052 * Math.cos(6 * ctx.t);
  if (ctx.action === 'wink') f.smile = 1.46;
  if (ctx.action === 'idle') f.pupil += 0.098 * Math.cos(1.6 * ctx.t);
  return f;
}
