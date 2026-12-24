import { gate, wave, scratch } from './moves/gestures.js';
import { clamp } from './math.js';

// Separate clock for involuntary movements: a planner reissuing "sit" or a
// cursor notice must not restart a blink, a breath, or a partially lifted paw.
export class Habits {
  constructor(profile) {
    this.profile = profile;
    this.next = 3.5 + Math.random() * 3;
    this.previous = '';
    this.current = null;
  }
  sample(anim, t, attention) {
    const quiet = ['idle', 'sit', 'stand', 'lie', 'loaf','loaf_paws', 'daze', 'sunbathe', 'curl'].includes(anim);
    if (!quiet) {
      this.current = null;
      this.next = Math.max(this.next, t + 2.25);
      return null;
    }
    if (this.current?.kind === 'scratch' && anim !== 'sit' && anim !== 'idle') {
      this.current = null;
    }
    const { min, max, choices } = this.profile;
    if (t >= this.next && !this.current && attention < 0.35) {
      const eligible = choices.filter(
        (k) =>
          k !== this.previous &&
          (!['lie', 'loaf','loaf_paws', 'curl', 'sunbathe'].includes(anim) || !['blep', 'pant', 'stretchPaw'].includes(k)) &&
          (k !== 'scratch' || anim === 'sit' || anim === 'idle') &&
          (k !== 'shake' || anim === 'stand' || anim === 'idle')
      );
      const kind = eligible[Math.floor(Math.random() * eligible.length)];
      const span =
        kind === 'scratch'
          ? 2.562
          : kind === 'pant'
            ? 2.323
            : kind === 'blink'
              ? 1.17
              : 1.34 + Math.random() * 0.8;
      this.current = { kind, span, start: t, dir: Math.random() < 0.5 ? -1 : 1 };
      this.previous = kind;
      const resting = ['lie', 'loaf','loaf_paws', 'curl', 'sunbathe'].includes(anim);
      this.next = t + span + (resting ? 3.45 : 1.58) * (min + Math.random() * (max - min));
    }
    if (!this.current) return null;
    const { kind, span, start, dir } = this.current;
    const u = clamp((t - start) / span);
    if (u >= 1) {
      this.current = null;
      return null;
    }
    const k = gate(u, 0, 1, 0.31);
    switch (kind) {
      case 'blink':
        return { close: 0.947 * k, nod: 0.083 * k };
      case 'peek':
        return {
          gazeX: dir * 0.128 * k,
          gazeY: 0.064 * k,
          look: 0.21 * dir * gate(u, 0.07, 1, 0.28),
          earR: 0.073 * k
        };
      case 'stretchPaw':
        return { pawL: dir < 0 ? 0.136 * k : 0, pawR: dir > 0 ? 0.136 * k : 0, tilt: -0.064 * k * dir };
      case 'sniff':
        return { nod: (0.115 + 0.044 * wave(u, 3)) * k, headZ: 0.117 * k, gazeY: -0.097 * k };
      case 'blep':
        return { tongue: 0.754 * k, headY: -0.037 * k, tilt: 0.064 * k };
      case 'wink':
        return { wink: k, tilt: 0.088 * k, smile: 1.268 * k };
      case 'listen':
        return { earL: -0.084 * k, earR: 0.197 * k, tilt: 0.128 * k * dir, look: -0.171 * k * dir };
      case 'pant':
        return { tongue: k * (0.579 + 0.104 * wave(u, 4)), jaw: 0.316 * k, nod: -0.073 * k };
      case 'scratch':
        return scratch(u, 6, 0.81);
      case 'shake':
        return { look: wave(u, 3) * k * 0.254, tilt: wave(u, 3) * k * 0.121, earR: k * 0.149, close: 0.918 * k };
    }
  }
}
