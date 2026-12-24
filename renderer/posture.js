import { clamp, lerp, smooth } from './math.js';
import { gate } from './moves/gestures.js';

// The contact clip contributes only the parts it owns. The underlying spine,
// planted feet and breathing continue to be sampled, not frozen in a snapshot.
const still = new Set(['company','idle', 'sit', 'daze', 'stand', 'lie', 'chin_rest', 'curl', 'loaf','loaf_paws', 'sunbathe']);
const gentle = new Set(['pet', 'pat', 'gaze', 'wink', 'listen', 'slow_blink', 'head_tilt', 'heal', 'rub','look_up','look_back']);
const moving = new Set(['come', 'run', 'hop', 'pounce', 'wander', 'roll', 'dance', 'play', 'tease', 'stalk','pom','duck','glass_high','glass_pair','glass_single','reach_out']);

export function startLayer(actor, action, opts) {
  const prior = actor.layer?.base || actor.action;
  if(action==='look_back' && !['loaf','loaf_paws','lie','sunbathe','company'].includes(prior))return null;
  const hand = action === 'pet' || action === 'pat';
  const wand = !actor.rig.S.dog && (action === 'tease' || action === 'play');
  actor.arrival = hand && moving.has(prior) ? 0.43 : 0;
  if (opts.shot || actor.mods.sleeping || !still.has(prior)) return null;
  if (!(gentle.has(action) || (wand && ['lie', 'sunbathe'].includes(prior)))) return null;
  // Do not turn the back to the owner when the current pose was tracking typing.
  const facing = actor.layer?.facing ?? clamp(actor.lastPose?.yaw || 0, -0.5, 0.5);
  return { base: prior, start: actor.layer?.start ?? actor.start, facing, wand };
}

export function sampleLayer(actor, ctx) {
  const { actions } = actor.moves;
  const clip = actions[ctx.action](ctx);
  if (!actor.layer) return clip;
  const { base, start, facing, wand } = actor.layer;
  const body = actions[base]({ ...ctx, action: base, u: 1, elapsed: actor.now - start, touch: null });
  const pose = { ...body, ...clip, yaw: facing };
  if (wand) {
    // The feather can be batted from a sprawl. A flying disc requires a launch.
    return {
      ...body, look: 0.67 * (clip.look || 0), nod: -0.085 + 0.36 * (clip.nod || 0),
      swatL: 0.54 * (clip.swatL || 0), swatR: 0.54 * (clip.swatR || 0),
      pupil: 0.23, headY: 0.115, tailFan: 0.165 * Math.sin(17 * ctx.u)
    };
  }
  const meet = ctx.action === 'gaze' ? gate(ctx.u, 0, 1, 0.17) : 0;
  pose.headY = (body.headY || 0) + (clip.headY || 0) * (body.lie ? 0.57 : 1) + 0.105 * meet;
  pose.headX = (body.headX || 0) * (1 - 0.57 * meet) + (clip.headX || 0);
  pose.headZ = (body.headZ || 0) + (clip.headZ || 0);
  pose.look = lerp(body.look || 0, -facing, meet) + (clip.look || 0);
  if (ctx.action === 'gaze') {
    pose.nod = lerp(body.nod || 0, (clip.nod || 0) - 0.104 * (body.lie || 0), meet);
    pose.tilt = lerp(body.tilt || 0, clip.tilt || 0, meet);
  }
  return pose;
}

// A quiet, spontaneous glance can run *inside* a long pose without taking
// over the action timeline or waking the pet. Deliberate inputs take priority.
export function glance(actor, p, ctx, age) {
  if (actor.layer || !still.has(ctx.action) || actor.shot || actor.touch || actor.encounter ||
      actor.vitals.quiet || actor.mods.sick || actor.mods.sleeping || actor.mods.energy < 25) return;
  const familiarity = actor.familiarity || 0;
  const since = age % (47 - 12 * familiarity);
  const amount = gate(since, 5.4, 10.1 + familiarity, 1.2) * (1 - clamp(ctx.attention * 2));
  if (amount <= 0) return;
  const face = actor.moves.actions.gaze({ ...ctx, u: (since - 5.4) / (4.7 + familiarity) });
  const yaw = clamp((actor.viewerYaw || 0) - p.yaw, -0.61, 0.61);
  p.look = lerp(p.look, yaw + (face.look || 0), amount);
  p.nod = lerp(p.nod, (face.nod || 0) - 0.14 * p.lie, amount);
  p.tilt = lerp(p.tilt, face.tilt || 0, amount);
  p.headY += 0.077 * p.lie * amount;
  p.pupil += (0.16 + 0.13 * familiarity) * amount;
  p.close = Math.max(p.close || 0, (face.close || 0) * amount);
  p.smile = Math.max(p.smile, amount * (0.46 + 0.48 * familiarity));
  p.gazeX *= 1 - amount;
  p.gazeY *= 1 - amount;
  p.earL += (face.earL || 0) * amount;
  p.wag += (face.wag || 0) * amount;
  if (amount > 0.5) actor.expression = 'content';
}

export function easeArrival(actor, u, age) {
  const wait = Math.min(actor.arrival || 0, actor.dur * 0.33);
  if (!wait) return u;
  return clamp((age - wait) / (actor.dur - wait)) * smooth(0, wait, age);
}

// A visitor crosses the view, while the animal can be facing away from it.
// Let the eyes lead, then lift the chin without unfolding any planted paw.
export function watchVisitor(actor, p, dt, allowed) {
  const {notice, noticeW} = actor;
  const weight = allowed && notice.visitor ? noticeW : 0;
  if (!weight) {
    actor.watching = null;
    return;
  }
  const {tx, ty} = notice;
  const head = actor.watching ||= { x:tx, y:ty };
  const catchUp = 1 - Math.exp(-dt * 5.8);
  head.x = lerp(head.x, tx, catchUp);
  head.y = lerp(head.y, ty, catchUp);
  const azimuth = (actor.viewAzimuth || 0) - p.yaw;
  const yaw = 0.88 * Math.sin(azimuth) + 0.62 * head.x * Math.cos(azimuth);
  const pitch = -(actor.viewElevation || 0) * 0.86 + head.y * 0.51;
  p.look = lerp(p.look, clamp(yaw, -0.77, 0.77), weight);
  p.nod = lerp(p.nod, clamp(pitch, -0.66, 0.41), weight);
  p.gazeX = lerp(p.gazeX, tx * 0.138, weight);
  p.gazeY = lerp(p.gazeY, -ty * 0.14, weight);
  p.headY += weight * (p.lie * 0.109 + 0.078 * Math.max(0,-head.y));
  p.eyes = lerp(p.eyes, 0.98, weight * 0.83);
  p.earL -= weight * 0.08 * (1 - tx);
  p.earR -= weight * 0.08 * (1 + tx);
}
