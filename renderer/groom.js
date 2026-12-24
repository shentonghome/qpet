import * as T from './three.js';
import {V, lerp, smooth} from './math.js';
const {sin,cos,PI,max}=Math;
const hold=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t);
const puff=(t,a,d)=>Math.exp(-(((t-a)/d)**2));
const mix=(a,b,k)=>a.clone().lerp(b,k);

// Open one leg over the floor, leaving the other haunch and both forepaws planted.
function settle(rig,k,width){
  const l=rig.legs.find(leg=>!leg.front&&leg.s===1);
  const {foot,pads,thigh,shade,hipShade,base:b,joint:j,wrist:w}=l;
  const spread=.68*width+.292;
  const arc=.149*sin(PI*k);
  const q=new T.Quaternion().setFromEuler(new T.Euler(-.122,1.033,-.543,'YXZ'));
  foot.quaternion.slerp(q,k);
  // Rest on the outer edge of the foot. Its height depends on the roll of
  // the toes and on the breed's paw width.
  const v=V(0,1,0).applyQuaternion(foot.quaternion.clone().invert());
  const h=Math.hypot(v.x*.289*foot.scale.x,v.y*.174,v.z*.379*foot.scale.z);
  foot.position.lerp(V(spread+.806,h+.005,.316),k);
  foot.position.y+=arc;
  pads.visible=foot.position.y>.205;pads.position.y=.039*(1-smooth(.194,.265,foot.position.y));
  b.x+=.059*k;
  j.lerp(V(spread+.121,.725,.138),k);j.y+=.39*arc;
  w.lerp(V(spread+.427,.274,.074),k);w.y+=arc;
  const end=mix(foot.position,w,.157);
  const root=b.clone().add(V(0,.177,0));
  l.bend([root,b,mix(b,j,.53),mix(j,mix(b,w,.5),.16*k),mix(j,w,.5),w,end],.945+.059*k,.959+.035*k);
  thigh.position.lerp(V(spread-.094,.594,-.173),k);
  thigh.scale.set(1+.053*k,1+.018*k,1+.035*k);
  thigh.rotation.z=-.133*k;
  hipShade.position.set(thigh.position.x,-.014,thigh.position.z);
  shade.position.set(foot.position.x,-.009,foot.position.z);
  shade.material.uniforms.alpha.value=.641-1.67*arc;
  return thigh;
}
// Project the prospective tongue tip onto the same tapered thigh used by
// the model. Match each coat independently, leaving a hair's breadth of pile.
function touchCoat(rig,thigh,amount){
  if(!amount)return;
  const {head,face}=rig;
  const local=V(0,-.658,face.lip.z+.161).multiply(head.scale).applyQuaternion(head.quaternion);
  const tip=head.position.clone().add(local);
  thigh.updateMatrix();
  const p=tip.clone().applyMatrix4(thigh.matrix.clone().invert());
  const shift=y=>.106*smooth(.018,.484,y);
  const unit=V((p.x+shift(p.y))/(.43*(1+.271*p.y)),p.y/.543,
    (p.z+.212*p.y)/(.578*(1+.433*p.y))).setLength(1.026);
  const y=unit.y*.543;
  const contact=V(unit.x*.43*(1+.271*y)-shift(y),y,unit.z*.578*(1+.433*y)-.212*y);
  const correction=contact.applyMatrix4(thigh.matrix).sub(tip).clampLength(0,.118);
  head.position.addScaledVector(correction,amount);
}
export function groom(rig,t,clock,pose){
  const round=rig.S.breed==='british';
  const width=rig.S.build[0],m=round?1:0;
  const open=hold(t,.48,1.54,11.6,12.65);
  const turn=hold(t,.745,2.603,10.603,12.278);
  const down=hold(t,1.36,2.942,10.324,11.78);
  const pause=hold(t,5.205,5.978,6.784,7.35);
  const lean=down*(1-.31*pause);
  let lick=0,drop=0,drag=0;
  const strokes=round?[3.313,4.061,4.869,7.69,8.588,9.525]:[3.313,4.03,4.828,7.69,8.426,9.143,9.977];
  for(const a of strokes){
    const cycle=(t-a)*(round?.919:1.06);
    lick+=hold(cycle,-.187,-.035,.075,.241);
    drop+=hold(cycle,-.306,-.074,.043,.352);
    drag+=puff(cycle,.146,.124);
  }
  const lift=hold(t,11.343,11.996,12.136,12.694);
  const breath=.014*sin(1.78*clock)+.005*sin(3.26*clock);
  const closing=max(hold(t,.62,.78,.83,1.006),hold(t,2.32,2.937,5.217,5.914),
    hold(t,6.725,7.421,10.315,10.944),hold(t,12.25,12.625,12.843,13.331));
  const p={breath,yaw:-.949,sway:-.041*open,shift:-.118*open,arch:.061*open,
    look:lerp(0.828,2.061,turn)-.06*drop+.027*sin(1.94*clock),
    tilt:lerp(-.084,.103,turn)-.134*pause+.15*lift,
    nod:-.067+.572*lean+.061*drop-.081*pause+.052*drag-.144*lift,
    headX:.126+.477*turn+.171*m*turn+.044*drop,
    headY:-.003+.232*turn+.027*m*turn-.136*lean-.093*drop+.052*drag+.036*pause+.115*lift,
    headZ:.037+.196*turn-.036*down-.036*drop,
    eyes:(.954-.183*lean)*(1-closing),pupil:.237+.181*pause+.085*lift,
    aperture:.905+.073*pause,gazeX:.121*hold(t,.45,1.24,1.808,2.45)-.123*lift,
    gazeY:-.137*hold(t,.52,1.527,10.544,11.45)+.073*lift,
    smile:.096+.706*closing,ears:.057+.155*lean,earBack:-.121-.126*down,
    earL:.213*puff(t,5.7,.144),earR:.128*puff(t,5.89,.106)+.113*puff(t,11.77,.102),
    snuffle:puff(t,6.585,.111)+puff(t,12.194,.138),jaw:.443*lick,
    tongue:lick,lick,corners:.103+.219*lift};
  Object.assign(pose,p);
  return (weight)=>{
  if(weight<=0)return;
  rig.face.express({...pose,wash:1});
  const thigh=settle(rig,weight*open,width);
  touchCoat(rig,thigh,drop*weight);
  const {tail,tailBend,tailShade}=rig;
  const tip=.164*sin(1.72*clock)+.147*pause+.047*sin(3.3*clock);
  const path=[[.037,.385,-.749],[.146,.274,-1.083],[.433,.236,-1.351],[.828,.225,-1.483],
    [1.251,.229,-1.454],[1.583+.286*tip,.225,-1.266+.386*tip],[1.779+.406*tip,.226,-.933+tip]];
  for(let i=1;i<8;i++){
    const next=V(...path[i-1]);
    next.y=max(next.y,.264*rig.S.build[4]);
    tail[i].lerp(next,weight);
  }
  tailBend(tail,.993,.993);
  tailShade.position.set(tail[4].x,-.013,tail[4].z);
  };
}
