// QPet · 图图扒拉屏幕。单位为场景坐标和秒，+Z 朝向人，+Y 向上。
import * as T from './three.js';
import { V, smooth, clamp, lerp } from './math.js';
const {sin,cos,max,min,abs,sqrt,exp}=Math;
export const pane=1.695;
const gate=(t,a,b,c,d)=>smooth(a,b,t)*smooth(d,c,t);
const restLeg=(s)=>({lift:0,x:s*.38,y:.175,z:.86,pitch:0,roll:0,push:0});
function blend(a,b,u){
  const c={};
  for(const k of Object.keys(a))c[k]=lerp(a[k],b[k],u);
  return c;
}
// Consecutive single-paw strokes match the spacing of the three peaks around
// 3.90, 4.38, 4.78 s in the reference. The other rhythms are proposed variants.
const scores={
 single:[[1.04,1,.714,1.915,.196],[1.518,1,.817,1.974,.175],[1.923,1,.936,2.106,.225]],
 pair:[[.956,1,.721,1.901,.221],[1.281,-1,.683,2.057,.194],[1.552,1,.772,2.092,.217],[1.912,-1,.871,1.991,.224]],
 high:[[1.362,1,.981,2.759,.28],[1.786,-1,1.057,2.917,.25],[2.212,1,1.147,3.068,.342]]
};
export function action(mode,side,point=null,inward=false){
  const high=mode==='high';
  const xOffset=point?clamp(abs(point.x)-.79,-.216,.242):0;
  const yOffset=point?clamp(point.y-(high?3.08:2.04),-.335,.174):0;
  const width=inward?(high?.479:mode==='single'?.683:.744):0;
  const hits=scores[mode].map(([at,sign,x,y,down],i)=>({
    at,s:sign*side,x:sign*side*(x+width+xOffset*(width?.16:.6)),y:y+yOffset*(i? .41:.71),down,
    slide:high?1.066+.115*i:.672+.065*i
  }));
  const last=hits[hits.length-1],drop=last.at+last.down;
  return {mode,side,hits,high,drop,inward,width,span:drop+(inward?2.28:1.86),point};
}
function poseAt(t,seq){
  if(t<=seq[0][0])return seq[0][1];
  for(let i=1;i<seq.length;i++){
    const [at,b]=seq[i],[prev,a]=seq[i-1];
    if(t<=at)return blend(a,b,smooth(prev,at,t));
  }
  return seq[seq.length-1][1];
}
function pawPlan(a,t,s,rise){
  const strokes=a.hits.filter(h=>h.s===s);
  if(!strokes.length)return restLeg(s);
  const first=strokes[0],last=strokes[strokes.length-1];
  const pre=a.high?.43:first.at-.528;
  const end=last.at+last.down;
  const shiftUp=rise*.897;
  const hover={lift:1,x:s*(.582+.076*rise),y:.872+shiftUp+.126*rise,z:1.246,pitch:-.537,roll:-s*.24,push:0};
  const ready={...hover,x:s*(.673+.25*rise),y:1.213+shiftUp+.471*rise,z:1.33,pitch:-1.17,roll:-s*.154};
  if(a.width){
    hover.x+=s*.354;ready.x+=s*.441;
  }
  const seq=[[pre,restLeg(s)],[pre+.248,hover],[first.at-(a.high?.353:.21),ready]];
  for(let i=0;i<strokes.length;i++){
    const h=strokes[i],low=h.at+h.down,next=strokes[i+1];
    const top={lift:1,x:h.x,y:h.y+shiftUp,z:pane-.177,pitch:-1.553,roll:-s*.13,push:1};
    const bottom={...top,y:top.y-h.slide,x:h.x-s*(.068+.025*i),roll:s*.062,pitch:-1.56,push:.846};
    seq.push([h.at-.066,{...top,pitch:-1.346,z:pane-.289,roll:-s*.255,y:top.y-.122,push:0}],
      [h.at,top],[h.at+.037,{...top,y:top.y-.046}],[low,bottom]);
    if(next){
      const gap=next.at-low;
      if(gap>.33)seq.push([low+.135,{...hover,y:1.054+shiftUp+.245*rise}],[next.at-(a.high?.333:.217),ready]);
      else seq.push([low+gap*.335,{...ready,z:1.233,y:bottom.y+.062,pitch:-1.006}]);
    }else if(h!==a.hits[a.hits.length-1]){
      seq.push([low+.143,{...hover,y:1.028+shiftUp}]);
    }else{
      // The last paw hangs on the low edge for a beat.
      seq.push([low+.138,{...bottom,push:.671,y:bottom.y-.036}]);
    }
  }
  const peel=(last===a.hits[a.hits.length-1]?end+.325:end+.229);
  seq.push([peel,hover]);
  if(a.high)seq.push([a.drop+.52,hover]);
  seq.push([a.high?a.drop+.905:peel+.368,restLeg(s)]);
  return poseAt(t,seq);
}
// Follow the wrist, not the toe. Solve the elbow on a continuous outward/downward
// plane, allowing shoulder glide; the opposite planted limb stays on the floor.
function placePaw(leg,cmd,pawWidth){
  const {s,foot,pads,base,joint,wrist,bend}=leg;
  const {lift,x,y,z,pitch,roll,push}=cmd;
  const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,s*lerp(.076,.126,lift)*(1-push),roll,'YXZ'));
  if(lift<.00001){
    foot.scale.y=1;
    pads.scale.set(1,1,1);
    return;
  }
  const still=foot.position.clone();
  foot.position.set(x,y,z).addScaledVector(still.sub(V(s*.38,.175,.86)),1-lift);
  foot.quaternion.copy(q);
  foot.scale.set(pawWidth*(1+.105*push),1-.094*push,pawWidth*(1+.042*push));
  pads.visible=lift>.185;
  pads.scale.set(1+.051*push,1,1+.066*push);
  pads.position.y=.025*(1-lift)-.007*push;
  const target=foot.position.clone().add(V(0,.092,-.178).applyQuaternion(q));
  const reaching=lift*smooth(.721,1.364,z);
  // The planted pose lowers the shoulder to keep that wrist on the floor.
  // Start a reach from the ribs instead and let the scapula rotate with the humerus.
  const origin=base.clone().lerp(leg.socket,lift);
  const up=smooth(-.34,1.46,y-origin.y);
  const overhead=smooth(.58,1.77,y-origin.y);
  const shoulder=origin.clone().add(V(s*(.13*lift+.175*up),.321*up+.044*reaching,.121*reaching+.144*overhead));
  const axis=target.clone().sub(shoulder);
  let len=axis.length();
  axis.divideScalar(max(.001,len));
  const upper=.555,lower=.609;
  const glide=max(0,len-(upper+lower)*.979);
  shoulder.addScaledVector(axis,glide);
  len-=glide;
  const along=(upper*upper-lower*lower+len*len)/(2*len);
  const pole=V(s*(.492+.368*overhead),-axis.z,axis.y);
  // Bias the bend outwards while the wrist curls underneath the chest.
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const elbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(pole,sqrt(max(.002,upper*upper-along*along)));
  elbow.y=max(.288,elbow.y);
  const ease=smooth(0,.83,lift);
  base.lerp(shoulder,ease);
  joint.lerp(elbow,ease);
  wrist.lerp(target,ease);
  const tip=base.clone().add(V(-s*.045*ease,.177-.042*ease,-.032*ease));
  tip.lerp(origin.clone().add(V(s*.032,-.077,-.144)),smooth(.13,.82,up));
  const root=base.clone().lerp(tip,.212*overhead);
  bend([tip,root,base.clone().lerp(joint,.49),joint,joint.clone().lerp(wrist,.5),
    wrist,foot.position.clone().lerp(wrist,.149)],1,1);
  leg.shade.position.set(foot.position.x,-.009,foot.position.z);
  leg.shade.material.uniforms.alpha.value=.648*(1-smooth(.173,.546,foot.position.y));
}
export function aimAt(a,t){
  const h=a.hits[0],last=a.hits[a.hits.length-1];
  const above=a.high?.897:0;
  const x=a.point?.x??a.side*1.74;
  const y=a.point?.y??(a.high?2.563:h.y+.508);
  const start={x:clamp(x,-1.84,1.84),y:clamp(y,1.05,3.57)};
  // When the toy darts up it leads the eyes and the push from the hind legs.
  const keys=[[.0,start],[.496,{x:h.x*(a.width?1.053:1.29),y:h.y+(a.high?.746:.092)}]];
  if(a.high)keys.push([.804,{x:h.x*1.119,y:h.y+1.165}]);
  for(const hit of a.hits){
    keys.push([hit.at-.071,{x:hit.x,y:hit.y+.128+above}],
      [hit.at+.093,{x:hit.x+hit.s*.175,y:hit.y-.236+above}]);
  }
  keys.push([a.drop+.14,{x:last.x+last.s*.22,y:last.y-last.slide+.065+above}],
            [a.drop+.619,{x:last.s*(a.width?2.167:1.677),y:1.503+above*.607}]);
  const spot=poseAt(t,keys);
  spot.alpha=smooth(0,.176,t)*smooth(a.drop+.638,a.drop+.247,t);
  return spot;
}
const blank={x:0,y:2.32,alpha:0};
export function glassPose(rig,clock,a,t,point,p){
  const {S}=rig;
  p.eyes=1;
  const alive=!!a,end=a?.drop||0;
  const rise=a?.high?gate(t,.561,1.248,end+.31,end+.916):0;
  const attention=alive?gate(t,.03,.286,end+.367,end+.978):0;
  const alert=alive?gate(t,.12,.592,end+.409,end+1.213):0;
  const settle=alive?gate(t,end+.643,end+1.03,end+1.492,end+1.849):0;
  const follow=alive?gate(t,.167,.631,end+.535,end+1.154):0;
  const forward=alive?gate(t,.29,.984,end+.219,end+.862):0;
  const blink=alive?gate(t,end+1.052,end+1.277,end+1.376,end+1.678):gate(clock%5.86,4.78,4.9,4.953,5.237);
  const left=alive?pawPlan(a,t,-1,rise):restLeg(-1);
  const right=alive?pawPlan(a,t,1,rise):restLeg(1);
  const focus=alive?aimAt(a,t+.031):blank;
  const track=alive?aimAt(a,t-.104):blank;
  const explore=1-(alive?gate(t,0,.282,end+1.31,end+1.86):0);
  const direction=attention*focus.x+explore*point.x;
  const vertical=attention*(focus.y-2.38-.897*rise)+explore*point.y;
  const pressing=left.push+right.push;
  const stretch=(right.y-left.y)*rise;
  const balance=a?.mode==='single'?-a.side*.107*gate(t,.276,.665,end+.353,end+.787):
    .055*(left.lift-right.lift)+.034*(left.push-right.push)+.072*stretch;
  p.riseOnHinds=rise;
  p.shift=balance;
  p.forward=forward;
  p.gazeX=clamp(direction*.176,-.284,.284);
  p.gazeY=clamp(.024+vertical*.201,-.238,.234);
  p.aperture=.872+.161*alert+.026*sin(clock*.964)+.064*settle;
  p.pupil=.135+.551*alert+.081*settle;
  p.eyes=(.971+.028*alert-.066*settle+.016*sin(1.637*clock))*(1-blink);
  p.smile=.068+.89*blink;
  p.corners=.101+.173*settle;
  p.wag=.173+.262*alert;
  p.tailFan=-(point.rear||0)*(1.214+.162*sin(1.97*clock)+.111*alert*sin(4*clock));
  p.tailLift=-.162*(point.rear||0);
  p.tilt=.054*cos(.838*clock)*(1-alert)+.096*settle-.057*direction-.161*balance+.052*stretch;
  p.look=.024*sin(.839*clock)+.141*follow*track.x+.092*explore*point.x;
  p.nod=-.049+.011*sin(clock*1.525)+.103*follow*(2.349+.897*rise-track.y)-.087*explore*point.y+.048*blink;
  p.headX=.016*sin(clock*.943)-(.036+.043*point.rear)*direction-.116*stretch;
  p.headY=.029+.04*alert-.017*pressing-.027*settle+.049*abs(stretch);
  p.headZ=.026+.069*alert-.029*pressing;
  p.breath=.017*sin(clock*1.726)+.006*sin(clock*3.452-.75);
  p.look+=point.turn||0;
  p.look*=1-.223*point.rear;
  const glance=a?.inward&&!a.skipGlance?gate(t,end+.664,end+1.15,end+1.759,end+2.251)*(point.rear||0):0;
  // Stay oriented toward the page even during recovery.
  const check=a?.side||1;
  p.look+=check*.285*glance;
  p.gazeX+=check*.122*glance;
  p.headX+=check*.057*glance;
  p.nod+=.069*glance;
  p.nod-=.068*(point.interest||0);
  return weight=>{
  if(weight<=0)return;
  // The ear nearest the motion swivels before the other one and before the head.
  // Keep yaw independent from the inclination of the ear and its outward splay.
  const surprise=point.interest||0;
  rig.face.ears.forEach((ear,i)=>{
    const s=i?1:-1,offset=s===(a?.side||Math.sign(point.x))?0:.091;
    const listen=alive?gate(t-offset,.001,.163,end+.248,end+.726):surprise*(i?.64:1);
    const load=alive?gate(t,.26,.484,.595,.88):0;
    const hit=a?.hits.reduce((v,h)=>v+exp(-(((t-h.at-.073)/.076)**2))*(h.s===s?1:.34),0)||0;
    const swivel=clamp(direction+check*.58*glance,-1,1);
    const flick=exp(-(((clock%7.12-(i?6.6:4.2))/.092)**2))*(1-listen);
    const open=.073-.154*listen+.063*load+.066*hit+.11*settle+.118*flick-.068*swivel*s;
    ear.rotation.z=lerp(ear.rotation.z,-s*clamp(open,-.162,.237),weight);
    ear.rotation.x=lerp(ear.rotation.x,clamp(-.015+.186*listen-.137*load-.11*hit-.107*settle-.148*flick,-.23,.241),weight);
    ear.rotation.y=lerp(ear.rotation.y,s*(.233-.132*listen+.143*settle)+.217*swivel+.108*s*flick,weight);
  });

  for(const leg of rig.legs)if(leg.front){
    const goal=leg.s<0?left:right;
    placePaw(leg,weight<1?blend(restLeg(leg.s),goal,weight):goal,S.build[3]);
  }
  const body=rig.bodyShade.material.uniforms.alpha,soft=rig.softShade.material.uniforms.alpha;
  body.value=lerp(body.value,.29-.161*rise,weight);
  soft.value=lerp(soft.value,.12,weight);
  };
}
