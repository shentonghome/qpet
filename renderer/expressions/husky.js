import { feeling, readFace } from './moods.js';
const { cos } = Math;
// Lid opening, smile arc, dilation, jaw, tongue, ear spread, brows, lip corners.
const faces = {
  neutral: [0.98, 0, 0.18, 0.014, 0, -0.042, 0, 0.12],
  happy: [1, 1.034, 0.51, 0.43, 0.588, 0.093, 0, 0.31],
  excited: [1, 0.946, 0.656, 0.53, 0.711, -0.038, 0.101, 0.28],
  sleepy: [0.512, 0.18, -0.3, 0, 0, 0.186, 0.17, 0.02],
  sleep: [0, 0.098, 0, 0, 0, 0.215, 0, 0],
  focused: [0.913, 0.05, 0.79, 0.019, 0, -0.091, -0.32, -0.081],
  sad: [0.796, 0, 0.529, 0.03, 0, 0.293, 0.835, -0.662],
  pleading: [1, 0.09, 0.92, 0.084, 0.048, 0.057, 0.859, -0.244],
  annoyed: [0.744, 0, -0.728, 0.081, 0, 0.33, -0.833, -0.617],
  angry: [0.776, 0, -0.925, 0.275, 0, 0.375, -0.991, -0.923],
  blank: [0.953, 0.32, 0.02, 0.27, 0.356, 0.087, 0.271, -0.05],
  bliss: [0.861, 1.439, 0.202, 0.289, 0.229, 0.116, 0, 0.361],
  laugh: [0.936, 1.51, 0.636, 0.573, 0.751, 0.168, 0, 0.519],
  impish: [1, 1.298, 0.573, 0.285, 0.374, 0.007, 0.266, 0.312],
  content: [0.911, 0.645, 0.232, 0.036, 0, 0.077, 0, 0.19],
  relief: [0.881, 1.264, 0.202, 0.339, 0.431, 0.1, 0, 0.272],
  curious: [1, 0.177, 0.879, 0.112, 0.07, -0.081, 0.459, 0.051],
  calling: [0.981, 0.42, 0.337, 0.063, 0, -0.054, 0.236, 0.113],
  startled: [1, 0.18, 0.94, 0.31, 0.143, 0.16, 0.661, -0.084]
};
export default function expression(ctx) {
  const { action, t } = ctx,
    name = feeling(ctx),
    f = readFace(name, faces);
  if (action === 'howl') {
    f.eyes = 0.86;
    f.brow = 0.612;
    f.ears = 0.22;
  }
  if (action === 'listen' || action === 'head_tilt') {
    f.brow = 0.653;
    f.tongue = 0;
  }
  if (name === 'excited') f.tongue += 0.079 * cos(10.72 * t);
  if (action === 'wink') f.smile = 1.448;
  return f;
}
