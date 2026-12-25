import {clamp,lerp,smooth,V} from './math.js';
const {sin,cos}=Math;
const peak=(t,at,width)=>Math.exp(-(((t-at)/width)**2));

// Attention moves first. Only a free paw reaches out, the weight is
// transferred by the existing swat IK. A sleeping or held pet never moves.
export function actInTale(actor,p,m){
  const {side,t,dt,owner,joy,watch,game,guest}=m;
  const dog=actor.rig.S.dog, fly=game==='fly', hide=game==='hide';
  const w=smooth(.061,1.31,t)*(1-m.leave);
  const aim=side*m.follow, reach=(1-owner)*w;
  const shift=(k,v,a=w)=>{p[k]=lerp(p[k],v,a);};
  const sit=fly?0:hide?.47:.23;
  for(const k of ['loaf','curl','cuffs','nest','arch','bow','headX','headY','headZ','pawL','pawR'])shift(k,0);
  shift('stand',sit);
  shift('lie',0);
  shift('yaw',aim*(fly?.073:hide?.117:.267)*(1-.78*owner));
  shift('look',aim*(fly?.41:hide?.46:.382)*(1-owner)-side*owner*(game==='box'?.21:.036));
  shift('nod',lerp(m.lookY,-.163,owner));
  shift('gazeX',.092*aim*(1-owner));
  shift('gazeY',lerp(-.29*m.lookY,.069,owner));
  shift('tilt',aim*(.067+.029*sin(2.14*t))+side*owner*.094);
  shift('earBack',.143*watch-.042);
  p.pupil+=.233*reach+.146*watch;
  p[aim>0?'earR':'earL']-=.191*peak(t,1.51,.148)+.094*watch;
  p[aim>0?'earL':'earR']+=.168*peak(t,1.95,.119);
  p.smile+=.398*joy;
  if(m.pose){
    const k=m.pose;
    shift('stand',k.sit??.12);
    if(k.lie)shift('lie',k.lie);
    for(const key of ['ears','headY','bow','shift','wag','jaw','smile','brow','lick'])
      if(k[key])p[key]+=w*k[key];
    p.tilt=clamp(lerp(p.tilt,k.tilt??p.tilt,w),-.217,.217);
    p.yaw+=w*(k.yaw||0);
    p.nod+=w*((k.nod||0)-.29*(k.lookUp||0));
    p.eyes*=lerp(1,k.eyes??1,w);
    p.earL+=w*.21*(k.listen||0);
    p.earR-=w*.16*(k.listen||0);
    if(k.paw){
      p[aim<0?'swatL':'swatR']=.71*w*k.paw;
      p.ballAim=.913;
    }
    if(k.prance){
      p.pawL+=.196*w*k.prance*Math.max(0,sin(9*t));
      p.pawR+=.196*w*k.prance*Math.max(0,-sin(9*t));
    }
    if(dog)p.wag+=joy*.34*sin(t*8.67);
    else p.tailLift+=.223*joy;
    return;
  }
  if(fly){
    const tickle=m.perched;
    p.eyes*=1-.31*tickle-.53*peak(t,4.71,.153)-.872*m.sneeze;
    p.headZ+=.087*tickle;
    p.nod+=.228*m.sneeze;
    p.earL+=.118*tickle*sin(t*6.22);
    if(guest==='moth')p.eyes*=1-.88*peak(t,5.467,.542);
    if(guest==='bee')p.headX+=.061*tickle*sin(t*5.4);
    if(guest==='butterfly')p.tilt+=side*.114*tickle;
    if(guest==='glowfly')p.pupil+=.128*tickle;
  }else{
    const sniff=peak(t,2.03,.19)+peak(t,2.54,.17)+.761*peak(dt,1.794,.167);
    p.headZ+=reach*(.101*sniff+.086*watch);
    p.nod+=.074*sniff;
    p.headY-=reach*(.076+.096*watch);
    if(hide){
      p.shift+=.104*aim*reach;
      p.bow+=reach*watch*(dog?.227:.162);
      if(guest==='lamb')p.headY-=watch*.097;
      if(guest==='hog')p.earR+=.188*peak(dt,.284,.126);
      if(guest==='squirrel')p.nod+=.09*watch*sin(4*t);
      if(guest==='fox')p.eyes*=1-.67*peak(dt,.576,.18);
    }else{
      if(guest==='mouse')p.pawL+=.115*peak(t,2.97,.15);
      if(guest==='chick')p.lick+=.31*peak(dt,2.46,.17);
      if(guest==='dino')p.headX+=side*watch*.107*sin(4.11*t);
      if(guest==='frog')p.nod-=.172*peak(dt,.426,.19);
      if(guest==='penguin')p.brow+=.171*watch;
    }
    if(m.tap>0){
      const paw=aim<0?'swatL':'swatR';
      p[paw]=.72*m.tap;
      p.ballAim=.943;
      p.nod+=.086*m.tap;
    }
  }
  if(dog){
    p.wag+=joy*.47*sin(t*9.48)+.158*watch*sin(5.42*t);
    p.jaw+=.143*joy;
    p.tongue+=.15*joy;
  }else{
    p.wag+=.207*watch*sin(t*4.75)+.132*joy*sin(t*6.43);
    p.tailLift+=.252*joy;
  }
}

// Start at the guest's eye level for the reveal, then use the actual head
// transform as a moving focus point. Keep the normal camera hot underneath.
export function taleShot(camera,view,m,rig){
  const {side,t,focus,close,leave,game}=m;
  const scale=rig.root.scale.x;
  const entry=smooth(.06,1.185,t)*(1-leave);
  const fly=game==='fly',hide=game==='hide',box=game==='box';
  const ratio=Math.min(1,camera.aspect);
  if(m.rail){
    const {angle,pitch,length,pivot}=m.rail;
    const d=length/Math.pow(ratio,.971);
    const anchor=pivot.clone().multiplyScalar(scale);
    const eye=V(sin(angle)*cos(pitch),sin(pitch),cos(angle)*cos(pitch)).multiplyScalar(d*scale).add(anchor);
    camera.position.lerp(eye,entry);
    camera.lookAt(V(view.tx,view.ty,view.tz).lerp(anchor,entry));
    if(focus>.01)camera.userData.focus={amount:focus*entry,near:scale*(d-1.61),far:scale*(d+.8)};
    return;
  }
  const angle=side*((box?-.197:hide?.062:.071)+.091*sin(.637*t)-.157*close);
  const pitch=lerp(hide?.238:.139,fly?.093:.069,focus)+.04*close;
  const brace=box&&m.outcome==='surprise'?smooth(-.529,.196,m.dt)*(1-smooth(1.197,2.48,m.dt)):0;
  const focusY=box?1.581:hide?1.312:2.267;
  const pivot=V(box?(.319-.553*brace)*side:0,lerp(fly?2.047:1.65,focusY,focus),fly?.414:.846);
  if(fly)pivot.x+=.19*m.target.x;
  const face=rig.head.getWorldPosition(V()).divideScalar(scale);
  // During the acknowledgement keep the guest just inside the lower
  // corner, so its path doesn't end in an accidental half crop.
  face.y-=fly?.01:hide?.472:.429;
  if(box)face.x+=side*.52;
  if(hide)face.x*=.21;
  if(fly)face.x+=side*.078;
  pivot.lerp(face,close*.934);
  const span=box?14.54+1.292*brace:hide?13.96:12.948;
  const length=lerp(lerp(span,fly?10.841:hide?12.98:12.06,focus),fly?8.63:hide?12.19:11.69,close)/Math.pow(ratio,.964);
  const arm=length*cos(pitch);
  const eye=V(sin(angle)*arm,sin(pitch)*length,cos(angle)*arm).add(pivot);
  camera.position.lerp(eye.multiplyScalar(scale),entry);
  camera.lookAt(V(view.tx,view.ty,view.tz).lerp(pivot.multiplyScalar(scale),entry));
  if(focus>.003&&!fly)camera.userData.focus={amount:.18*focus*entry,near:scale*(length-2.46),far:scale*(length+1.18)};
}
