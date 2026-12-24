import * as T from './three.js';
import {V,smooth,lerp} from './math.js';
const {PI,cos,sin,max,atan2,hypot}=Math;
const Z=V(0,0,1),still=new T.Quaternion();
const mix=(a,b,k)=>a.clone().lerp(b,k);
const unit=(a,b)=>b.clone().sub(a).normalize();


// A foot is bound along +Z (toes) and -Y (pads). Use the carpal/metatarsal
// axis, then remove the component of the pad normal along the toes.
function pawFrame(toe,pad){
  const z=toe.clone().normalize();
  const x=V().crossVectors(z,pad).normalize();
  const y=V().crossVectors(z,x);
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
function seatOnDesk(l,pose,amount){
  const v=V(0,1,0).applyQuaternion(pose.q.clone().invert());
  const y=hypot((l.front?.311:.289)*l.foot.scale.x*v.x,.174*v.y,
    (l.front?.36:.379)*l.foot.scale.z*v.z);
  pose.f.y=lerp(pose.f.y,y,amount);
}
// Shadows sit on the tabletop and fade at its leading edge.
function contact(l,j,w) {
  if(!l.contactShades){
    l.contactShades=[.22,.803].map(()=>{
      const patch=l.shade.clone();
      patch.material=l.shade.material.clone();
      patch.scale.set(.968,1.042,1);
      l.shade.parent.add(patch);
      return patch;
    });
  }
  const parent=l.shade.parent;
  const yaw=parent.rotation.y;
  for(let i=0;i<2;i++){
    const p=mix(j,w,i?.803:.22);
    const z=parent.position.z+p.z*cos(yaw)-p.x*sin(yaw);
    const patch=l.contactShades[i];
    patch.position.set(p.x,-.01,p.z);
    patch.material.uniforms.alpha.value=.397*smooth(.674,.211,p.y)*smooth(2.082,1.763,z);
    patch.visible=patch.material.uniforms.alpha.value>.002;
  }
}
function skin(l,b,j,w,pose,roll=0){
  const {foot,pads,thigh,shade,hipShade,front}=l;
  const {f,q}=pose;
  const k=l.restWeight??1;
  b.lerp(l.base,1-k);
  j.lerp(l.joint,1-k);
  w.lerp(l.wrist,1-k);
  q.slerp(foot.quaternion,1-k);
  f.lerp(foot.position,1-k);
  const normal=V(0,1,0).applyQuaternion(q.clone().invert());
  const radius=hypot((front?.306:.289)*foot.scale.x*normal.x,.174*normal.y,(front?.36:.38)*foot.scale.z*normal.z);
  f.y=max(radius,f.y);
  w.y=max(.22,w.y);
  j.y=max(.296,j.y);
  if(!front){
    // The supporting hindleg has the thickest coat. Compress and lift the
    // lower side just enough to keep the shin and hock on the floor.
    const settle=smooth(.65,.3,b.y);
    b.y+=.065*settle;
    j.y+=.046*settle;
    w.y+=.018*settle;
  }
  l.base.copy(b);l.joint.copy(j);l.wrist.copy(w);
  foot.position.copy(f);foot.quaternion.copy(q);
  pads.position.y=0;pads.visible=true;
  // Smooth only the corners of the bone chain, never draw a spline straight
  // from the hip to the toes. Finish inside the heel, clear of the pads.
  const top=b.clone().addScaledVector(unit(j,b),.183);
  const last=f.clone().addScaledVector(V(0,0,-1).applyQuaternion(q),front?.069:.053);
  const elbow=mix(j,mix(b,w,.5),front?.125:.18+.152*roll);
  const ankle=mix(w,mix(j,last,.5),front?.106:.18-.079*roll);
  // A tightly flexed thigh needs a round turn at the knee. Keep more
  // samples along the outside of the bend so the inner coat does not fold.
  const path=front?[top,b,mix(b,j,.58),elbow,mix(j,w,.446),mix(j,w,.79),ankle,last]:
    [top,b,mix(b,j,.59-.19*roll),elbow,mix(j,w,.39-.012*roll),mix(j,w,.744),ankle,mix(w,last,.55),last];
  if(!front && roll>0){
    // Folded thigh and shin form a single long wedge from the waist
    // to the hock. The femur returns inside it to the hip socket.
    const blend=smooth(.04,.92,roll);
    const inward=V(-j.x,.74-j.y,0).normalize();
    const knee=mix(j,b,.312);
    const origin=knee.clone().addScaledVector(inward,.475);
    origin.z+=.959;
    const flank=mix(origin,knee,.584).addScaledVector(inward,-.057);
    path[0].lerp(origin,blend);
    path[1].lerp(mix(origin,flank,.55),blend);
    path[2].lerp(flank,blend);
    path[3].lerp(knee,blend);
    path[4].lerp(mix(knee,w,.405).addScaledVector(inward,-.012),blend);
    path[5].lerp(mix(knee,w,.72).addScaledVector(inward,-.03),blend);
  }
  l.bend(path,front?.966:1.091-.105*roll,front?.975:1.082-.078*roll,front?0:roll);
  if(thigh){
    const initial=k<1?thigh.clone(false):null;
    // The broad proximal end is buried in the flank. Aim the tapered end
    // along the femur rather than rotating a flat haunch around the knee.
    thigh.position.copy(mix(b,j,.292-.159*roll));
    thigh.position.y-=.11*roll+.157*sin(PI*roll);
    thigh.position.y=max(.448,thigh.position.y+.034*(1-roll));
    thigh.scale.set(1.008-.15*roll,1.144-.199*roll,lerp(l.s>0?.943:.811,.73,roll));
    const y=unit(j,b),x=V().crossVectors(y,Z).normalize();
    thigh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y)));
    if(initial) {
      thigh.position.lerp(initial.position,1-k);
      thigh.scale.lerp(initial.scale,1-k);
      thigh.quaternion.slerp(initial.quaternion,1-k);
    }
    hipShade.position.set(thigh.position.x,-.012,thigh.position.z);
    hipShade.material.uniforms.alpha.value=.44*smooth(1.21,.427,thigh.position.y);
  }
  contact(l,j,w);
  shade.position.set(f.x,-.009,f.z);
  shade.material.uniforms.alpha.value=.62*smooth(.67,.168,f.y)*smooth(-.04,.164,f.y);
}
export function reset(rig){
  for(const l of rig.legs){
    l.foot.scale.set(rig.S.build[3],1,rig.S.build[3]);
    l.pads.scale.setScalar(1);
    if(l.contactShades)for(const patch of l.contactShades)patch.visible=false;
    if(l.thigh)l.thigh.quaternion.identity();
    l.restWeight=0;
  }
  rig.face.ears.forEach((e,i)=>e.rotation.y=(i?1:-1)*.233);
}
export function floorHead(rig,strength,lift){
  const {head,face}=rig;
  const ear=face.ears[0];
  ear.rotation.z=lerp(ear.rotation.z,-.369,strength);
  ear.rotation.x-=.22*strength;
  ear.scale.y*=1-.077*strength;
  head.position.y=lerp(head.position.y,head.position.y+face.supportHeight(still)+.003+lift,strength);
}

// Polar interpolation keeps a limb on the outside of the rib cage as the
// spine rolls. The lower limbs can rest on the desk while the far pair arcs
// over the chest. +Z is cranial, +X faces the desk edge, +Y is world up.
function wind(a,b,k,lift=0,over=false){
  const ax=a.x,ay=a.y-.74,bx=b.x,by=b.y-.74;
  const end=atan2(by,bx);
  // The far heel passes over the belly even if it ends below the spine.
  const t=lerp(atan2(ay,ax),over && end<0?end+2*PI:end,k);
  const r=lerp(hypot(ax,ay),hypot(bx,by),k)+lift*sin(PI*k);
  return V(cos(t)*r,.74+sin(t)*r,lerp(a.z,b.z,k));
}
// Solve the two long segments in the plane picked by the flexion pole.
// Allow the scapula to glide along the chest at the end of a reach.
function elbow(b,j,w,reach){
  const a=unit(b,w),d=w.distanceTo(b);
  const upper=.571+.099*reach,lower=.653+.136*reach;
  const c=Math.min(d,upper+lower-.028);
  b.addScaledVector(a,d-c);
  const along=(upper*upper-lower*lower+c*c)/(2*c);
  const pole=j.clone().sub(b);
  pole.addScaledVector(a,-pole.dot(a)).normalize();
  const ideal=b.clone().addScaledVector(a,along)
    .addScaledVector(pole,Math.sqrt(max(0,upper*upper-along*along)));
  j.lerp(ideal,.87);
  j.y=max(j.y,.257);
}
// Side sleep. Start with the lower paw already rolled palm-up, so it
// never has to swivel through the desk. The second paw relaxes onto it.
// The pair is supported by the desk and the forearms, independently of the eyes.
function sleepingFore(l,bone,cover,time){
  const top=l.s>0;
  const tuck=top?smooth(.16,.939,cover):smooth(0,.579,cover);
  const sink=smooth(.58,1,cover);
  const arm=sin(PI*tuck);
  const breath=.006*sin(1.856*time-.6)*sink;
  const b=bone(.423*l.s,.146,.427);
  b.lerp(top?V(.371,1.095,.47):V(.334,.323,.512),tuck);
  const j=top?V(.63,1.023,.064):V(.619,.313,.288);
  j.lerp(top?V(.924,.776,.328):V(.94,.302,.415),tuck);
  // In the resting pair both long axes are parallel to the tabletop.
  // Local +Z points towards the muzzle. The pads face one another.
  const f=top?V(1.112,.842,.522):V(1.188,.246,.938);
  f.lerp(top?V(1.404,.702,1.192):V(1.353,.216,1.26),tuck);
  f.x+=(top?.124:.048)*arm;
  if(top) f.y+=.128*arm-.064*sink+breath;
  const start=top?pawFrame(V(.48,-.476,.78),V(-.678,-.84,-.054)):
    pawFrame(V(.346,.036,.946),V(-.49,.84,.19));
  const end=pawFrame(V(top?.103:.069,0,1),V(0,top?-1:1,0));
  const q=start.slerp(end,tuck);
  const w=f.clone().addScaledVector(V(0,0,1).applyQuaternion(q),-.298);
  j.x+=.073*arm;
  elbow(b,j,w,.57*tuck);
  j.y=max(j.y,.288);
  skin(l,b,j,w,{q,f});
}
function fore(l,bone,back,r,drop,time,breath,release){
  const s=l.s,top=s>0;
  const d=drop*(1-r);
  const flex=.5+.5*sin(time*1.76+1.6*s);
  const heave=1.87*breath;
  const fold=smooth(.04,.98,release);
  const b=bone(.428*s,.137,.426-.149*r);
  const j=wind(top?V(.65,1.016,-.063):V(.631,.278,.288),
    top?V(-.762,1.33,-.253):back(-.715,.322,-.041),r,.028);
  const w=wind(top?V(1.064,.852,.06):V(1.036,.225,.804),
    top?V(-.511+.041*fold,1.842-.095*fold+heave,.247):
      V(.752-.061*fold,1.478+.021*fold+heave,.376-.057*fold),r,.038);
  // A sleeping cat flexes the carpus. The toes curl back toward the ribs
  // while the pads turn inward. A small asymmetry keeps both paws readable.
  const resting=top?pawFrame(V(.123,-.61,.764),V(-.87,-.57,-.34)):
    pawFrame(V(.324,-.127,.94),V(0,-1,0));
  const curled=top?pawFrame(V(.797,-.29+.112*fold-.063*flex,-.537),V(-.164,-.878,-.065)):
    pawFrame(V(-.865,.269-.064*flex,-.31),V(-.084,-.955,-.255));
  const folded=top?pawFrame(V(-.372,-.58,-.73),V(-1,-.13,.27)):
    pawFrame(V(1,-.18,.245),V(-.13,-.62,-.84));
  // A single shortest arc is ambiguous for an almost 180-degree fold.
  // Blend two short arcs through a fixed flexed wrist.
  const frame=resting.slerp(folded,r).slerp(folded.clone().slerp(curled,r),r);
  const pose={q:frame,f:w.clone().addScaledVector(V(0,0,1).applyQuaternion(frame),.278)};
  if(top&&d>0){
    // Bring the shoulder toward the edge, set the wrist on the lip,
    // then let gravity turn the paw downward beyond the tabletop.
    b.lerp(V(.439,1.011,.371),d);
    j.lerp(V(1.012,.726,.085),d);
    w.lerp(V(1.493,.328,.314),d);
    w.x+=.112*sin(PI*d);w.y+=.053*sin(PI*d);
    const down=pawFrame(V(.28,-.27,.92),V(-1,-.25,.055));
    pose.q.slerp(down,d);
    pose.f.copy(w).addScaledVector(V(0,0,1).applyQuaternion(pose.q),.325);
  }
  if(!top){
    const original=pose.f.y;
    seatOnDesk(l,pose,1);
    const clear=max(0,pose.f.y-original)+.013*smooth(.38,0,r);
    pose.f.y=original+clear;w.y+=clear;
  }
  elbow(b,j,w,d);
  skin(l,b,j,w,pose);
}
function hind(l,bone,r,time,release){
  const top=l.s>0;
  // The spine rolls onto the table. The near paw stays low while the far
  // leg clears the tummy. Both heels settle just outside the tail base.
  const b=bone((.408-.086*r)*l.s,.032-.136*r,-1.216-.771*r);
  const rest=release*r;
  const j=wind(top?V(.632,1.026,-.703):V(.443,.384,-.91),
    top?V(-.818,1.085-.245*rest,-1.591):V(.842,.805,-1.651),r,.039);
  const w=wind(top?V(1.084,.529,-1.147):V(.792,.237,-1.607),
    top?V(-.683,.682-.413*rest,-2.248):V(.698,.269,-2.279),r,top?-.102:0,top);
  const start=top?pawFrame(V(cos(-.975),sin(-.975),1.14),V(.107*cos(-.975),-.837+.107*sin(-.975),-1)):
    pawFrame(V(cos(-.084),sin(-.084),.399),V(0,-1,-.281));
  const toe=top?V(-.794,-.479+.419*rest,-.597):V(.805,-.061,-.564);
  const end=pawFrame(toe,top?V(.565,-.565,-.709):V(-.534,-.623,-.64));
  // Flex over the abdomen during the turn, then uncurl. A direct slerp
  // would point the toes away from the body halfway through the roll.
  const peak=pawFrame(V(.148,.721,.765),V(.172,.661,-.757));
  // Both short arcs share a tangent at the peak. Blending directly
  // from a moving intermediate frame to the end can flip through 180°.
  const q=top?start.slerp(peak,r).slerp(peak.slerp(end,r),r):start.slerp(end,r);
  const pose={q,f:w.clone().addScaledVector(V(0,0,1).applyQuaternion(q),(top?.458:.455)+.097*r)};
  const y=pose.f.y;
  seatOnDesk(l,pose,1);
  const clear=max(0,pose.f.y+.016+.013*r-.009*rest-y);
  pose.f.y=y+clear;w.y+=clear;
  // Keep the heel behind the stifle and orient the thigh along the femur.
  const axis=unit(b,w),distance=b.distanceTo(w);
  const pole=j.clone().sub(b);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const femur=.69+.024*r;
  const along=(femur**2-.742**2+distance*distance)/(2*distance);
  const knee=b.clone().addScaledVector(axis,along)
    .addScaledVector(pole,Math.sqrt(max(0,femur**2-along**2)));
  j.lerp(knee,.72);
  j.y=max(.346,j.y);
  skin(l,b,j,w,pose,r);
}
export function reclining(rig,p,belly,cover,drop,time,sideSleep,hips,release,amount=1){
  const {torso,chest,ribbon,head,legs}=rig;
  const under = amount<1 ? [torso,chest,ribbon].map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()]) : [];
  const b=p.breath,h=lerp(1.549,3.058+.022*sin(time*1.19),belly);
  const q=new T.Quaternion().setFromAxisAngle(Z,h);
  const backQ=new T.Quaternion().setFromAxisAngle(Z,3.058+.022*sin(time*1.19));
  const back=(lateral,ventral,forward,direction=false)=>{
    const point=V(lateral,-ventral,forward).applyQuaternion(backQ);
    if(!direction)point.y+=.748+.72*b;
    return point;
  };
  const bone=(lateral,ventral,forward,direction=false)=>{
    const point=V(lateral,-ventral,forward).applyQuaternion(q);
    if(!direction)point.y+=.748+.72*b;
    return point;
  };
  const pelvisQ=new T.Quaternion().setFromAxisAngle(Z,lerp(1.549,PI-.026+.012*sin(time*1.19),hips));
  const hip=(x,v,z)=>V(x,-v,z).applyQuaternion(pelvisQ).add(V(0,.748+.36*b,0));
  torso.position.set(-.075-.061*cover+.051*belly,.724+b-.011*belly,-.464-.084*hips);
  torso.scale.set(.873+b+.021*cover+.154*belly,1.691+b-.043*cover+.016*hips,.849+b+.061*cover+.063*belly);
  torso.rotation.set(PI/2-.052,0,0);
  torso.quaternion.premultiply(q.clone().slerp(pelvisQ,.54));
  if(hips>0){
    // Tuck the rump towards the tail root. The haunches continue the
    // silhouette beyond the belly. poseRig refreshes these sections.
    const sections=torso.material.uniforms.sections.value;
    for(let i=0;i<16;i++){
      const taper=smooth(11,0,i)*hips*amount;
      const hipWidth=smooth(0,5,i)*smooth(12,5,i)*hips*amount;
      sections[i].x*=1+.087*hipWidth-.186*taper;
      sections[i].y*=1-.25*taper;
      sections[i].w-=.19*taper;
    }
  }
  chest.position.set(.012+.094*cover,.832+1.14*b+.039*(1-belly),.415);
  chest.rotation.set(0,.024,h);
  chest.scale.set(.955+.06*belly,1.074+b,1.057);
  ribbon.position.copy(chest.position).lerp(head.position,.36);
  ribbon.rotation.set(.48,.02,h*.77);
  ribbon.scale.setScalar(.88);
  for(const [o,pos,rot,scale] of under) {
    o.position.lerp(pos,1-amount);
    o.quaternion.slerp(rot,1-amount);
    o.scale.lerp(scale,1-amount);
  }
  ribbon.getWorldPosition(rig.throat.value);
  rig.bell.getWorldPosition(rig.gleam.value);
  for(const l of legs){
    l.restWeight=amount;
    l.foot.scale.lerp(V(l.front?.894:.91-.073*hips,.996,l.front?.877:.946-.028*hips),amount);
    if(l.front&&sideSleep)sleepingFore(l,bone,cover,time);
    else if(l.front)fore(l,bone,back,belly,drop,time,b,release);
    else hind(l,hips?hip:bone,hips,time,release);
  }
}
export function tailPose(rig,t,amplitude,compact,rest,belly=false,amount=1){
  const {tail,back,tailBend,tailShade}=rig;
  const tip=amplitude*(.28*sin(1.523*t)+.075*sin(3.02*t));
  const root=back.tailSocket(V());
  const a=belly?[[0,.46,-1.61],[-.049,.295,-1.942],[-.195,.21,-2.217],[-.198,.224,-2.479],[.018,.246,-2.65+.023*tip],[.211+.05*tip,.254,-2.588+.035*tip],[.248+.081*tip,.311,-2.371+.043*tip]]:
    rest?[[.012,.503,-1.478],[-.107,.29,-1.878],[-.15,.223,-2.257],[-.238,.211,-2.651],[-.452,.211,-2.933+tip*.12],[-.751,.21,-3.018+tip*.27],[-1.04+tip*.315,.214,-2.913+tip*.386]]:compact?[[.024,.48,-1.27],[.53,.248,-1.433],[1.027,.205,-1.136],[1.213,.201,-.619],[1.281,.202,.01],[1.235+tip*.25,.216,.553],[.967+tip*.423,.24,.897+tip*.406]]:
    [[-.081,.433,-1.674],[-.289,.259,-2.082],[-.736,.218,-2.416],[-1.253,.209,-2.549],[-1.71,.205,-2.513+tip*.2],[-2.035,.214,-2.293+tip*.485],[-2.223+tip*.611,.238,-1.922+tip]];
  tail[0].copy(root);
  for(let i=1;i<8;i++) {
    const next=V(...a[i-1]);
    if(i===1) next.lerp(root,.325);
    next.y=max(next.y,.264*rig.S.build[4]);
    tail[i].lerp(next,amount);
  }
  if(tail[1].distanceTo(root)>.783)
    tail[1].sub(root).setLength(.783).add(root);
  tailBend(tail,.976,.976);
  tailShade.position.set(tail[4].x,-.013,tail[4].z);
  tailShade.material.uniforms.alpha.value=.316;
}
