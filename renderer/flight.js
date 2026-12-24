import { V, clamp, smooth, lerp } from './math.js';

const {sin,cos,PI}=Math;

// All three clocks (the visitor, the skeleton and the projection) use the
// same time. A slow frame or a pause must never leave a pet off the ground.
export const touchdown = 5.86;
export function flightAt(t) {
  if (t<0 || t>=8.2) return null;
  const pull=smooth(1.82,3.6,t), fall=clamp((t-4.94)/(touchdown-4.94));
  const returning=t>=4.94;
  const air=returning ? 1-fall*fall : pull;
  const rebound=sin(PI*clamp((t-touchdown-.14)/.255));
  return {
    t, air, returning, fall, rebound,
    scale:returning ? .36+.64*smooth(.06,.91,fall) : 1-smooth(1.89,3.56,t),
    pose:smooth(1.04,2.33,t)*smooth(7.25,6.26,t),
    beam:smooth(1.01,1.68,t)*smooth(3.98,3.59,t),
    hidden:t>3.55 && !returning
  };
}

export function startledPose(p,f) {
  if(!f) return;
  const {t,air,pose:w,returning,fall}=f;
  const reach=smooth(1.82,2.46,t)*smooth(.83,.46,fall);
  const shiver=smooth(6.27,6.54,t)*smooth(7.41,6.74,t);
  const look=smooth(.61,1.88,t)*smooth(3.22,2.45,t)+.48*smooth(6.5,7.28,t)*smooth(8.1,7.47,t);
  const compress=smooth(touchdown-.03,touchdown+.097,t)*smooth(touchdown+.27,touchdown+.118,t);
  p.stand=lerp(p.stand,1,w);
  for(const k of ['lie','loaf','cuffs','bow','sleep','curl','nest','walk','run','reach']) p[k]*=1-w;
  p.tuck+=.74*reach;
  p.land+=.193*compress+.081*smooth(1.49,1.76,t)*smooth(2.01,1.78,t);
  p.eyes=lerp(p.eyes,1,Math.max(w,look))*(1-.88*compress-.61*shiver);
  p.pupil+=.44*look+.42*air;
  p.nod=lerp(p.nod,returning?.189:-.35,Math.max(w,look))+.164*compress-.232*look;
  p.headY=lerp(p.headY,-.068,w)+.056*look-.14*compress;
  p.headX*=1-w;
  p.headZ*=1-w;
  p.pitch+=.109*air*(returning?1:-1);
  p.gazeY+=.091*look;
  p.tilt+=.128*look+.162*air*sin(t*5)+.125*shiver*cos(t*26);
  p.look+=.27*shiver*sin(t*26);
  p.sway+=.041*shiver*sin(t*26-1.03)+.037*reach*sin(t*6);
  p.earBack+=.29*reach+.39*compress;
  p.earL+=.139*shiver*sin(25*t);
  p.earR+=.16*shiver*sin(25*t-.76);
  p.wag+=.28*reach;
}

// Lift the real articulated rig, keeping the contact shadows on the desk.
// The camera has already been fitted to the untransformed pet. Resolve the
// destination on its depth plane, then undo everything even on cancellation.
export function renderFlight(rig,camera,f,draw) {
  if (!rig?.kit || !f || (f.air<1e-8 && f.rebound<.001)) return draw();
  const {kit,root}=rig;
  const {air,returning,rebound}=f;
  const pos=kit.position.clone(),size=kit.scale.clone(),rot=kit.quaternion.clone(),visible=kit.visible;
  const shadows=[rig.bodyShade,rig.tailShade,rig.softShade,
    ...rig.legs.flatMap(l=>[l.shade,l.hipShade])].filter(Boolean).map(o=>o.material.uniforms.alpha);
  const levels=shadows.map(u=>u.value);
  try {
    camera.updateMatrixWorld();
    const pivot=V(0,1.57,0);
    const ndc=kit.localToWorld(pivot.clone()).project(camera);
    const unit=Math.min(camera.aspect,1);
    const dx=returning ? -.124 : f.x*unit/camera.aspect;
    const dy=returning ? 1.39 : (f.y-.093)*unit;
    ndc.x=lerp(ndc.x,dx,air);
    ndc.y=lerp(ndc.y,dy,air)+.041*rebound;
    const center=root.worldToLocal(ndc.unproject(camera));
    kit.visible=visible && !f.hidden && f.scale>.005;
    kit.scale.multiplyScalar(Math.max(.001,f.scale));
    kit.rotateZ(air*.227*sin(5.2*f.t));
    kit.rotateY(air*.34*sin(f.t*3.6));
    kit.position.copy(center).sub(pivot.multiply(kit.scale).applyQuaternion(kit.quaternion));
    shadows.forEach((u,i)=>u.value*=Math.max(0,1-air*(i===2?1.52:i===0?2.8:8.43)-.6*rebound));
    return draw();
  } finally {
    kit.visible=visible;
    kit.position.copy(pos);
    kit.scale.copy(size);
    kit.quaternion.copy(rot);
    kit.updateWorldMatrix(true,true);
    shadows.forEach((u,i)=>u.value=levels[i]);
  }
}
