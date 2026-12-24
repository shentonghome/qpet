import { family } from './catalog.js';
import { clamp, lerp, V } from './math.js';
import { gate } from './moves/gestures.js';

// The camera and prop sample the same physical path. Changing the orbit
// should never slide the disc sideways out of the dog's mouth.
export const discRadius = .538;
export const retrieves = rig => family(rig.S.breed) === 'golden';

export function discFlight(actor, u) {
  const {rig} = actor;
  const {face, head} = rig;
  const {lip} = face;
  // A Yorkie has upright ears but uses the retriever's turning sequence.
  const retrieve = retrieves(rig);
  const grab = gate(u,retrieve ? .324 : .214, .957, .164);
  const arc = 1 - grab;
  const side = retrieve ? 1 : -1;
  const inertia = actor.vitals?.inertia || 0;
  const bridge=clamp((face.noseTip.z-lip.z-.076)/.042);
  const fly=V(
    side * arc * (1.65 - 3.31 * u) * (1 - .46 * inertia),
    lip.y - .078 - bridge*.016 + arc * lerp(1,arc,bridge) *
      (.495 + .537 * Math.sin(Math.PI*u)) * (1 - .52 * inertia),
    lip.z + discRadius / head.scale.z + .019 + .016*bridge + arc * (.479+.208*bridge)
  );
  return {fly,arc,grab};
}
