import * as T from '../renderer/three.js';
import {V,clamp,smooth} from '../renderer/math.js';
import {saucer} from '../renderer/visitors.js';
import {group,star,glow} from '../renderer/miniatures.js';
import {flightAt} from '../renderer/flight.js';

const {sin,cos,PI}=Math;
const H=globalThis.QPetHabitat;
export function yardSaucer(root){
  const ship=group(root),animate=saucer(group(ship));
  const glowSpot=glow(root,0x8dffed,0,.014,0,1.82,1.67,.79);
  glowSpot.rotation.x=-PI/2;
  const ring=new T.Mesh(new T.RingGeometry(.419,.44,60),
    new T.MeshBasicMaterial({color:0x9dffe5,transparent:true,depthWrite:false,side:T.DoubleSide}));
  ring.rotation.x=-PI/2;ring.position.y=.018;root.add(ring);
  const beam=new T.Mesh(new T.CylinderGeometry(.197,.54,1,36,1,true),new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{intensity:{value:0},time:{value:0}},
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;uniform float intensity,time;void main(){float ripple=.12+.053*cos(50.265*st.x-time*1.4)+.026*cos(st.y*41.-time*7.3);gl_FragColor=vec4(.221,.89,.782,intensity*ripple*(1.-.61*st.y));}'
  }));
  root.add(beam);
  const stars=Array.from({length:11},(_,i)=>star(root,0,0,.02,i%3?0x92f9d4:0xffd775));
  return {
    duration:8.2,
    update(t){
      const f=flightAt(t);
      if(!f)return;
      const appear=smooth(0,.72,t),leave=smooth(5.84,7.63,t),on=appear*(1-leave);
      const seek=1-smooth(.15,1.59,t);
      const x=.91*seek*cos(2.6*t),z=.77*seek*sin(2.3*t);
      const y=1.975+.064*sin(3.61*t)+.48*seek+leave*.63;
      ship.position.set(x,y,z);ship.rotation.y=.31*sin(2.24*t)+leave*PI;
      ship.scale.setScalar(.42*on);animate(t);
      const focus=on*(1-smooth(5.56,6.61,t));
      const gain=smooth(1.11,1.78,t)*smooth(6.28,5.03,t);
      glowSpot.position.set(x,.014,z);glowSpot.material.uniforms.alpha.value=.81*focus;
      glowSpot.scale.setScalar(.51+.31*gain+.05*cos(12*t));
      ring.position.set(x,.018,z);ring.material.opacity=.38*focus;
      ring.scale.setScalar(.76+.17*sin(5*t)+.23*gain);
      beam.position.set(x,y*.49,z);beam.scale.y=y*.98;
      beam.material.uniforms.intensity.value=gain;beam.material.uniforms.time.value=t;
      for(const [i,point] of stars.entries()){
        const k=(i*.748+t*.57)%1,r=.48-.29*k,a=i*2.399+t*2.2;
        point.position.set(x+r*cos(a),.037+y*k,z+r*sin(a));
        point.scale.setScalar(.035*sin(PI*k)*gain);
      }
      // A tap signals an early, gentle return to exactly the same ground.
      if(this.returnAt!=null){
        const k=clamp((t-this.returnAt)/.81);
        f.air=this.height*(1-k*k);f.returning=true;f.fall=k;
      }
      this.flight=f;this.target=V(x,y,z);this.spot=V(x,.013,z);
    },
    tap(t){
      if(!this.flight||this.flight.air<.06||this.returnAt!=null)return false;
      this.returnAt=t;this.height=this.flight.air;return true;
    }
  };
}
// The ground and the save position never move. The rig rises in metres,
// independent of camera projection, then returns even on a cancelled draw.
export function drawLift(h,f,draw){
  if(!f||f.air<.0001)return draw();
  const rig=h.actor.rig,{kit}=rig;
  const pos=kit.position.clone(),rot=kit.quaternion.clone();
  const shade=h.world.shade,shown=shade?.visible;
  const shadows=[rig.bodyShade,rig.tailShade,rig.softShade,...(rig.legs||[]).flatMap(l=>[l.shade,l.hipShade])]
    .map(o=>o?.material?.uniforms?.alpha).filter(Boolean);
  const levels=shadows.map(u=>u.value);
  try{
    const meter=h.world.scale*kit.parent.getWorldScale(V()).y;
    kit.position.y+=f.air*1.02/meter;
    kit.rotateZ(.133*f.air*sin(4.71*f.t));
    kit.rotateY(.19*f.air*sin(3.27*f.t));
    if(shade&&f.air>.15)shade.visible=false;
    shadows.forEach(u=>u.value*=1-smooth(0,.32,f.air));
    kit.updateWorldMatrix(true,true);
    return draw();
  }finally{
    kit.position.copy(pos);kit.quaternion.copy(rot);kit.updateWorldMatrix(true,true);
    shadows.forEach((u,i)=>u.value=levels[i]);
    if(shade)shade.visible=shown;
  }
}
export function followBeam(h,e){
  const target=e.obj.spot.clone().applyAxisAngle(V(0,1,0),e.heading).add(e.root.position);
  for(const m of h.company?.others||[]){
    if(m.leaving||m.fetch||m.inMeeting||m.walk.perch||m.walk.moving||m.wish||m.at.deck||
       m.record.sleeping||m.record.sick||m.record.stats?.energy<40||H.gap(m.at,target)>4.15)continue;
    m.facing=target;m.lookUntil=h.age+.48;m.due=h.age+2;
    if(e.t<1.49&&!e.pursuer){
      const a=Math.atan2(m.at.x-h.walk.at.x,m.at.z-h.walk.at.z);
      const p={x:h.walk.at.x+sin(a)*1.45,z:h.walk.at.z+cos(a)*1.45};
      if(H.gap(m.at,p)>.31&&m.walk.space.clear(m.at,p)&&!h.company.occupied(m,p)&&
         h.company.to(m,p,{swift:true,face:target,route:[p]})){
        e.pursuer=m;m.play('stand',3);
      }
    }else if(!e.watched.has(m)){
      e.watched.add(m);m.play('look_up',5.1);
    }
  }
}
