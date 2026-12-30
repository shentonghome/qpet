import { V, clamp, lerp, smooth } from './math.js';
import { visitFrame } from './cursorVisit.js';
import {taleShot} from './storyActing.js';
import { windowAngle } from './windowWatch.js';
import { retrieves, discFlight, discRadius } from './disc.js';

// The welcome carousel and room share the same GPU budget on large tablets.
export function stagePixelRatio(width, height, dpr, touch, quality='auto',world=false) {
  // Respect high DPI on small surfaces, bound both fill rate and attachment
  // memory on tablets/4K. The native overlay has its own much smaller buffer.
  const profile=touch?(world?[
    [1,1.2,.54],[1,2.65,1.66],[1.1,3.2,2.85],[1.32,3.85,4.8]
  ]:[
    [1,1.2,.54],[1,2.95,2.25],[1.15,3.5,3.55],[1.42,4,5.2]
  ]):world?[
    [1,1.2,1.45],[1.55,2.35,4.6],[1.92,2.9,6.5],[2.4,3.5,9.2]
  ]:[
    [1,1.2,.72],[2,3,3.8],[2.5,3.5,5.5],[3,4.25,7.8]
  ];
  const [scale,limit,mp]=profile[['battery','auto','fine','ultra'].indexOf(quality)]||profile[1];
  return Math.min((dpr||1)*scale,limit,Math.sqrt(mp*1e6/Math.max(1,width*height)));
}

// Give a wide action room BEFORE the animal turns or launches. Hold this
// distance through the stride: the tips of the tail and ears move every frame.
function shotDistance(animator) {
  const {
    action,
    rig: { S }
  } = animator;
  switch (animator.layer && !animator.layer.wand ? animator.layer.base : action) {
    case 'sharpen_claws':
    case 'invite':
      return 14.1;
    case 'feed':
    case 'water':
      return S.dog ? 14.7 : 13.85;
    case 'run':
      return S.dog ? 15.9 : 15.35;
    case 'wander':
      return S.dog ? 14.82 : 14.14;
    case 'tailplay':
      return S.dog ? 15.54 : 13.1;
    case 'roll':
      return S.drop ? 14.95 : 14.48;
    case 'pounce':
    case 'hop':
      return 15.61;
    case 'play':
    case 'tease':
      return S.dog ? 15.13 : 13.65;
    case 'sleep':
      return S.drop ? 14.21 : 13.21;
    case 'loaf_paws':
    case 'loaf':
      return 11.98;
    case 'chin_rest':
    case 'lie':
    case 'curl':
    case 'sunbathe':
      return 12.17;
    default:
      return 12.85;
  }
}

export function framePet(camera, animator, dt, view) {
  if(animator?.avatar?.frame)return animator.avatar.frame(camera,animator,dt,view);
  if (!animator?.lastPose) return;
  const { rig, lastPose: p } = animator;
  const { kit, head, tail, legs, S } = rig;
  const rest = p.lie * (1 - p.nest) * (1 - p.bellyUp) * (1 - smooth(0.05, 0.77, Math.abs(p.flip)));
  let theta =
    0.174 * (1 - p.stand) -
    0.034 * p.stand +
    0.443 * p.dine +
    0.382 * rest +
    0.16 * p.loaf - 0.28 * (p.cuffs || 0) +
    0.379 * p.scratch + 0.24 * (animator.quiltWeight || 0) * (1 - p.nest);
  const watch = animator.curiousW * (1 - animator.dragW);
  theta *= 1 - watch;
  // Keep the raised tail beside the ears, especially in the first greeting.
  if (animator.action === 'stretch') theta += 0.53 * p.bow;
  if (['gaze', 'nose_touch', 'nuzzle', 'peekaboo'].includes(animator.action)) theta = 0;
  if (animator.orientationSource === 'chat') theta *= 0.38;
  const shot=animator.sceneShot;
  if(shot)theta=shot[3];
  // Frame the pet and the window together. Shift the lens, not the
  // resting paws, leaving room on the side where the visitor lands.
  const scene=animator.moment;
  const watching=scene?.window && scene.kind!=='dove' ? smooth(.08,1.62,scene.t)*(1-scene.leave) : 0;
  theta=lerp(theta,0,watching);
  const carry = p.lifted||0;
  const yaw = (view.orbitYaw || 0)*(1-carry);
  theta = lerp(theta,S.dog?.667:.818,carry)+yaw;
  animator.viewerYaw = yaw;
  animator.viewerPitch = view.orbitPitch || 0;
  const elevation = lerp(clamp((view.orbitPitch || 0) + (shot?shot[4]:
    0.126 +
    0.085 * p.lie +
    0.084 * rest - .147 * (p.cuffs || 0) +
    0.056 * p.scratch +
    0.173 * p.dine +
    0.26 * p.nest +
    (0.181 + .32*(p.lovie || 0)) * p.bellyUp +
    0.18 * p.claw +
    0.085 * (animator.quiltWeight || 0) +
    0.048 * (animator.bedWeight || 0) +
    0.152 * p.sleep * smooth(0.14, 1.15, Math.abs(p.flip))), -0.028, 1.38),.103,carry);
  const right = V(Math.cos(theta), 0, -Math.sin(theta));
  const back = V(
    Math.sin(theta) * Math.cos(elevation),
    Math.sin(elevation),
    Math.cos(theta) * Math.cos(elevation)
  );
  const up = back.clone().cross(right);
  const tan = Math.tan((camera.fov * Math.PI) / 360),
    ratio = tan * camera.aspect;
  const k = view.ready ? 1 - Math.exp(-clamp(dt, 0, 0.12) * 8.35) : 1;
  const dir = Math.sign(p.yaw);
  const x =
    animator.petX * (animator.touch?.style === 'dodge' ? 0.21 : 0.71) +
    (animator.action === 'play' && S.dog ? (retrieves(rig) ? -0.24 : 0.37) : 0) +
    (S.drop ? 0.165 : 0.245) * (1 - p.stand) +
    dir * (0.164 * p.walk - 0.324 * p.run);
  const flight=animator.flight;
  const room=flight?smooth(.11,1.38,flight.t)*smooth(7.82,6.11,flight.t):0;
  const inspecting = smooth(.028,.84,Math.hypot(Math.sin(.5*yaw)*2,view.orbitPitch||0));
  const tight = inspecting * smooth(.54,1.04,camera.aspect);
  const baseDistance=shot?Math.max(shot[5]/(2*tan),shot[6]/(2*ratio)):Math.max(shotDistance(animator),S.drop?13.48:0);
  const natural=lerp(baseDistance,Math.max(2.48/tan,3.19/ratio)*rig.root.scale.x,watching);
  // Once the viewer orbits, follow the actual silhouette. A fixed long
  // tracking lens from the side makes a foreshortened animal look tiny.
  const wide=lerp(natural,Math.min(natural,9.76),tight);
  if (view.action !== animator.action || !view.ready) {
    view.action = animator.action;
    view.from = view.ready ? view.dist : wide;
    view.age = 0;
  }
  view.age += dt;
  const opening = wide > view.from;
  const duration = opening ? 0.42 : 0.64;
  const guide = lerp(view.from, wide, smooth(0, duration, view.age));
  const target = V(x, 1.98 - 0.206 * p.lie + 0.145 * (guide - 12.85) - 0.369 * p.dine, 0.116 * p.stand);
  // Keep the paws on the same desktop baseline as the animal grows.
  if(shot) target.set(shot[0],shot[1],shot[2]);
  if(watching){
    target.x=lerp(target.x,scene.side*1.31*rig.root.scale.x,watching);
    target.y=lerp(target.y,1.58,watching);
  }
  target.y=lerp(target.y,2.459,room)+.441*(animator.skylight||0);
  target.y -= (1 - rig.root.scale.x) * 0.51;
  const bed = animator.bedWeight||0;
  target.y-=.226*bed*(1-.69*Math.sin(elevation));
  const point = V(), anchor=V();
  let left=-Infinity,rightmost=-Infinity,top=-Infinity,bottom=-Infinity;
  kit.updateWorldMatrix(true,false);
  // Project a few physical landmarks onto all four frustum planes. The
  // visible trim, nose and whisker ends lie outside the skull ellipsoid.
  function fit(pos, radius, height=radius, matrix=kit.matrixWorld) {
    point.copy(pos).applyMatrix4(matrix).sub(target);
    const z=point.dot(back), u=point.dot(right), v=point.dot(up);
    const scale=matrix===kit.matrixWorld?rig.root.scale.x:1;
    const half=radius*scale+z*ratio;
    const rise=height*scale+z*tan;
    left=Math.max(left,half-u);
    rightmost=Math.max(rightmost,half+u);
    top=Math.max(top,rise+v);
    bottom=Math.max(bottom,rise-v);
  }
  const cheek=S.mane==='snow'?1.556:S.mane==='silk'?1.569:1.31;
  const across=cheek*S.head[0];
  // Looking down, the wider cheeks rotate into the vertical screen axis.
  const crown=(S.mane?1.187:1.099)*S.head[1];
  fit(head.position,across,lerp(crown,Math.max(crown,across),smooth(.44,1.03,elevation)));
  head.updateMatrix();
  for(const {whisker,end} of rig.face.whiskerTips){
    whisker.updateMatrix();
    fit(anchor.fromArray(end).applyMatrix4(whisker.matrix).applyMatrix4(head.matrix),.016);
  }
  fit(anchor.copy(rig.face.noseTip).applyMatrix4(head.matrix),S.dog?.17:.087);
  if(animator.action==='play' && S.dog && !animator.encounter){
    const u=animator.motionU ?? clamp((animator.now-animator.start)/animator.dur);
    const {fly}=discFlight(animator,u);
    const pad=discRadius+.132;
    fit(fly.applyMatrix4(head.matrix),pad,pad);
  }
  for (const ear of rig.face.ears) {
    ear.updateMatrix();
    const side = Math.sign(ear.position.x);
    const earPoint = (x,y,z) => anchor.set(side*x,y,z).applyMatrix4(ear.matrix).applyMatrix4(head.matrix);
    if (S.drop) {
      fit(earPoint(.35,-.666,.17),.554);
      fit(earPoint(.3,-1.085,.134),.451);
    } else {
      fit(earPoint(S.ear[3],1.107,0),.177);
      // A Devon Rex has a broad, low ear base. The widest point of its
      // shell can move further out than the tip as the ear turns.
      if(S.breed==='devon'){
        fit(earPoint(.572,.231,0),.119);
        fit(earPoint(.554,.665,0),.12);
      }
    }
    if(S.breed==='yorkie'){
      fit(anchor.set(side*1.34,.04,.205).applyMatrix4(head.matrix),.291,.55);
      fit(anchor.set(side*1.359,-.444,.44).applyMatrix4(head.matrix),.153);
      if(S.outfit.head!=='none')fit(anchor.set(side*.231,1.272,.326).applyMatrix4(head.matrix),.232);
    }
  }
  if(S.mane==='silk'){
    // When the Ragdoll leans, the lower tips of the ruff can extend
    // past the head, particularly when viewed over the shoulder.
    const chest=rig.chest;
    chest.updateWorldMatrix(false,false);
    for(const side of [-1,1]){
      fit(anchor.set(1.312*side,-.18,0),.365*rig.root.scale.x,.39*rig.root.scale.x,chest.matrixWorld);
      // The longer veil rotates with the head during a sideways roll.
      fit(anchor.set(1.239*side,-.952,.39).applyMatrix4(head.matrix),.298);
    }
  }
  const torso=rig.torso;
  torso.updateWorldMatrix(false,false);
  // Leave room beyond the two end sections when the animal rolls.
  for(const side of [-1,1])fit(anchor.set(0,side*.627,0),.71*rig.root.scale.x,.675*rig.root.scale.x,torso.matrixWorld);
  // In a leap the haunches swing out past a narrow portrait frame.
  // Project the live cross-sections used by the spine shader. A constant
  // radius misses the shoulders and also wastes room on a turned waist.
  const sections=torso.material.uniforms.sections.value;
  const axisX=V().setFromMatrixColumn(torso.matrixWorld,0);
  const axisZ=V().setFromMatrixColumn(torso.matrixWorld,2);
  const ux=right.dot(axisX),uz=right.dot(axisZ),vx=up.dot(axisX),vz=up.dot(axisZ);
  // Curls can stand out past the underlying spine in both directions.
  const nap=(S.breed==='bichon'?.211:S.mane?.131:.098)*S.fur[1]*rig.root.scale.x;
  for(const i of [2,5,9,15,21,25,29]){
    const s=sections[i], y=i/16-1, span=Math.sqrt(1-y*y);
    const w=.849*span*(1-.176*y)*s.x, d=.792*span*(1-.116*y)*s.y;
    fit(anchor.set(s.z,y,s.w),Math.hypot(w*ux,d*uz)+nap,Math.hypot(w*vx,d*vz)+nap,torso.matrixWorld);
  }
  for (const node of tail) fit(node,(S.mane?.337:.306)*S.build[4]);
  for (const leg of legs) if(!leg.tucked)fit(leg.foot.position,.402,.245);
  if(animator.bedBounds){
    const {g,outline,h}=animator.bedBounds;
    for (const edge of outline)fit(edge,.071,h*.82*g.scale.y+.044,g.matrix);
  }
  const half=(rightmost+left)*.5;
  const bias=(rightmost-left)*.5;
  const halfY=(top+bottom)*.5, biasY=(top-bottom)*.5;
  const overflow=Math.max(0,Math.max(left,rightmost)-guide*ratio*.917);
  const spill=Math.max(0,Math.max(top,bottom)-guide*tan*.862);
  const correction=lerp(clamp(bias,-overflow,overflow),bias,.657*tight);
  const shiftY=lerp(clamp(biasY,-spill,spill),biasY,.889*tight);
  target.addScaledVector(right,correction).addScaledVector(up,shiftY);
  if (!view.ready) Object.assign(view, { tx: target.x, ty: target.y, tz: target.z, theta, phi: Math.PI / 2 - elevation, dist: guide });
  view.tx = lerp(view.tx, target.x, k);
  view.ty = lerp(view.ty, target.y, k);
  view.tz = lerp(view.tz, target.z, k);
  view.theta = lerp(view.theta, theta, k);
  view.phi = lerp(view.phi, Math.PI / 2 - elevation, k);
  animator.viewAzimuth = Math.atan2(Math.sin(view.theta), Math.cos(view.theta));
  animator.viewElevation = Math.PI / 2 - view.phi;
  const delta=point.set(view.tx,view.ty,view.tz).sub(target);
  const projected=half+Math.abs(bias-correction-delta.dot(right));
  const vertical=(halfY+Math.abs(biasY-shiftY-delta.dot(up)))/(tan*.899);
  const dist = Math.max(guide*(1+.182*room+.215*(animator.skylight||0)), projected / (ratio * 0.93), vertical);
  const zoom = view.ready ? 1 - Math.exp(-clamp(dt, 0, 0.12) * (dist > view.dist ? 12 : 3.4)) : 1;
  view.dist = Math.max(guide, projected / (ratio * 0.973), vertical * 0.921, lerp(view.dist, dist, zoom));
  view.ready = true;
  const distance=view.dist*(view.zoom||1);
  const d = distance * Math.sin(view.phi);
  camera.position.set(
    view.tx + d * Math.sin(view.theta),
    view.ty + distance * Math.cos(view.phi),
    view.tz + d * Math.cos(view.theta)
  );
  camera.lookAt(view.tx, view.ty, view.tz);
  // A phone can be sent to the overlay halfway through a nose greeting.
  // Keep its live pose but never inherit a cinematic crop in the tiny view.
  if(view.fullBody){
    camera.userData.focus=null;
    return;
  }
  // Leave the full-body fit running in the background. A close-up is
  // attached to the moving cheek, so interruptions can ease back out.
  const close = p.closeUp * (1 - smooth(0.04, 0.96, Math.hypot(Math.sin(yaw * 0.5) * 2, view.orbitPitch || 0)));
  if (close > 0) {
    const center = head.getWorldPosition(V());
    const scale = rig.root.scale.x;
    center.addScaledVector(V(-0.116, -0.311, 0.044), scale);
    const eye = center.clone().addScaledVector(V(0.38, 0.36, S.drop ? 8.93 : 8.17), scale);
    camera.position.lerp(eye, close);
    camera.lookAt(target.set(view.tx, view.ty, view.tz).lerp(center, close));
  }
  if(animator.cursorVisit)visitFrame(camera,animator);
  camera.userData.focus=null;
  if(!carry&&scene?.story)taleShot(camera,view,scene,rig);
  if(!carry&&scene?.kind==='dove') windowShot(camera,view,scene,rig);
}

// Approach along the arc behind the kitten, then drift a few centimetres
// across the rail. A tap changes the return path without cutting the shot.
function windowShot(camera,view,m,rig){
  const scale=rig.root.scale.x;
  const {t,dt,side,leave,startled}=m;
  const enter=smooth(.04,1.36,t)*(1-leave);
  const close=smooth(.52,2.97,t)*(1-(startled?smooth(.21,1.73,dt):smooth(-1.68,.04,dt)));
  const focus=smooth(1.97,3.28,t)*(1-(startled?smooth(.04,.84,dt):smooth(-1.83,-.62,dt)));
  const back=startled?smooth(.53,1.98,dt):0;
  const ratio=Math.min(1,camera.aspect);
  const elevation=lerp(.16,.315,close);
  const drift=side*(.066*Math.sin(.74*t)+.013);
  const azimuth=lerp(side*windowAngle,drift,close)-side*.058*back;
  const pivot=V(0,lerp(1.92,2.38,close)-.28*back,lerp(-.936,-1.1,close)*(1-back));
  const distance=lerp((13.6-4.58*back)/Math.pow(ratio,.956),6.61/Math.pow(ratio,.883),close);
  const horizontal=distance*Math.cos(elevation);
  const eye=V(Math.sin(azimuth)*horizontal,distance*Math.sin(elevation),Math.cos(azimuth)*horizontal).add(pivot);
  for(const v of [pivot,eye])v.applyAxisAngle(V(0,1,0),-side*windowAngle).multiplyScalar(scale);
  if(back>0){
    const follow=rig.head.getWorldPosition(V()).sub(pivot);
    follow.multiply(V(.86,.83,.87)).multiplyScalar(back);
    pivot.add(follow);
    eye.add(follow);
  }
  camera.position.lerp(eye,enter);
  camera.lookAt(V(view.tx,view.ty,view.tz).lerp(pivot,enter));
  camera.userData.focus={amount:focus,near:scale*(distance+.84),far:scale*(distance+2.7)};
}

// Snapshot before the lift pose changes the pet's screen footprint.
export function petSpan(camera,rig){
  if(rig.avatar?.span)return rig.avatar.span(camera);
  camera.updateMatrixWorld();
  let from=1,to=0;
  for(const [part,radius] of [[rig.head,1.14*rig.S.head[0]],[rig.torso,.87*rig.S.build[0]]]){
    const p=part.getWorldPosition(V()).applyMatrix4(camera.matrixWorldInverse);
    const projection=.5*camera.projectionMatrix.elements[0]/Math.max(.1,-p.z);
    const center=.5+p.x*projection, half=radius*rig.root.scale.x*projection;
    from=Math.min(from,center-half);
    to=Math.max(to,center+half);
  }
  return {from:clamp(from),to:clamp(to)};
}

// Pick a few posed volumes instead of raycasting thousands of hairs or the
// undeformed leg meshes. x and y are normalized device coordinates.
export function hitsPet(camera, rig, x, y) {
  if(rig.avatar?.hits)return rig.avatar.hits(camera,x,y);
  const { kit, head, face, torso, legs, tail, S } = rig;
  const sample = V();
  function near(parent, center, rx, ry = rx) {
    sample.copy(center).applyMatrix4(parent.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    const scale = camera.projectionMatrix.elements[5] / -sample.z;
    rx *= rig.root.scale.x;
    ry *= rig.root.scale.x;
    const dx = (x * camera.aspect - sample.x * scale) / (rx * scale);
    const dy = (y - sample.y * scale) / (ry * scale);
    return dx * dx + dy * dy <= 1;
  }
  if (near(kit, head.position, 1.35 * S.head[0], 1.17 * S.head[1]) || near(kit, torso.position, 1.02, 1.04))
    return true;
  for (const ear of face.ears) {
    const sign = Math.sign(ear.position.x);
    if (
      near(ear, V(sign * 0.21, S.drop ? -0.63 : 0.36, 0), 0.49, 0.64) ||
      near(ear, V(sign * (S.drop ? 0.25 : S.ear[3]), S.drop ? -1.11 : 0.91, 0), S.drop ? 0.43 : 0.29)
    )
      return true;
  }
  for (const leg of legs) {
    if (
      near(kit, leg.foot.position, 0.405, 0.329) ||
      near(kit, leg.joint, 0.382) ||
      near(kit, leg.wrist, 0.298)
    )
      return true;
  }
  return tail.some((node) => near(kit, node, 0.347 * S.build[4]));
}
