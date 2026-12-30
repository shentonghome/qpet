// Parallel visits, not parallel animation clips. Each animal reserves a
// different foothold, walks there itself and can leave at any time.
const H=globalThis.QPetHabitat;
const bound=(x,a,b)=>Math.min(b,Math.max(a,x));
const near=(p,q)=>H.deckOf(p)===H.deckOf(q)&&H.gap(p,q)<.18;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const busy=new Set(['eat','drink','sleep','dream','nap','paws_sleep','belly','doze','dig','nod_off']);
const active=p=>['curious','lively','goofy','mischievous','clingy'].includes(p?.personality);
export const shore=10000003;
export function accepts(m,named,roll=Math.random){
  if(!m?.record||m.record.sick||m.record.sleeping||m.record.doze||m.leaving||m.fetch||
    m.wish||m.inMeeting||m.walk.moving||m.walk.perch||m.outing||busy.has(m.actor.action))return false;
  const {pet,stats,visits=0}=m.record;
  if(stats.energy<31||stats.mood<18||stats.hydration<20||stats.fullness<19)return false;
  const eager=active(pet)?.21:pet.personality==='lazy'?-.12:0;
  return roll()<Math.min(.97,(named?.69:.31)+eager+Math.min(.21,visits*.04)+.0013*(stats.energy-45));
}
// Keep the glass face nearly perpendicular to the animal's reach. At a
// steep angle a pet can look, but should not brush the corner of the tank.
export function watchRoute(w,item,sharing=false){
  if(!['tv','aquarium','mirror'].includes(item?.type))return;
  const tv=item.type==='tv',r=w.space.radius;
  const depth=tv?1.89:H.catalog[item.type].d/2+Math.max(.38,r+.089);
  const from=w.ground||w.at;
  const tank=item.type==='aquarium';
  for(const d of [depth,depth+.29])for(const x of tank&&sharing?[.414,-.414,0]:[0,-.24,.24]){
    const point=H.local(item,x,d);
    if(!w.space.free(point))continue;
    const route=w.space.route(from,point,.03);
    if(route)return {route,yaw:tank?item.q*Math.PI/2+Math.PI:Math.atan2(item.x-point.x,item.z-point.z)};
  }
}
export function gather(home,item,base,named,roll=Math.random){
  const c=home.company;
  if(!c?.others?.length||c.busy||home.riverside?.active||
     !['tv','aquarium','shore'].includes(item?.type)||!base)return;
  const group={item,base,at:home.age};
  const target=item.type==='shore'?base.face:item;
  const tank=item.type==='aquarium',normal=item.q*Math.PI/2;
  const facing=tank?normal+Math.PI:Math.atan2(target.x-base.x,target.z-base.z);
  const side=tank&&((base.x-item.x)*Math.cos(normal)-(base.z-item.z)*Math.sin(normal));
  const offsets=tank?[.828*(Math.sign(side)||1),-.93*(Math.sign(side)||1),-1.69,1.69]:[-.93,.93,-1.69,1.69];
  let count=0;
  for(const m of c.others){
    if(named&&m.breed!==named||!accepts(m,!!named,roll)||home.supper?.table?.m===m)continue;
    for(const offset of offsets){
      const goal={x:base.x+offset*Math.cos(facing),z:base.z-offset*Math.sin(facing),...(base.deck?{deck:1}:{})};
      if(!m.walk.space.free(goal)||c.occupied(m,goal))continue;
      const visit={group,goal,item,index:count+1};
      if(!c.to(m,goal,{face:target,yaw:tank&&Math.abs(side-offset)<.5?facing:undefined,swift:active(m.record.pet),arrive:()=>{
        if(m.outing!==visit||!near(m.at,goal))return;
        visit.start=home.age;
        m.play(m.dog?'listen':'sit',12);
        m.socialAt=m.due=home.age+11+roll()*3;
      }}))continue;
      m.play('stand',25);
      m.outing=visit;visit.route=m.target;
      m.socialAt=m.due=home.age+36;count++;break;
    }
  }
  if(count)return group;
}
export function leaveOuting(h,m){
  const v=m.outing;
  if(!v)return;
  if(m.actor.habitatGesture?.watching)m.actor.habitatGesture=null;
  if(m.target&&m.target===v.route&&!m.walk.airborne&&m.walk.canRetarget){
    m.walk.interrupt();m.target=null;
  }
  m.outing=null;
  m.due=h.age+.79;m.socialAt=h.age+2.2;
}
export function guestView(h,m){
  const v=m.outing;
  if(!v)return;
  const invalid=v.group&&v.group!==h.trip?.outing&&v.group!==h.effect?.outing;
  if(invalid||m.fetch||m.inMeeting||m.wish||m.leaving||m.record.sick||m.record.sleeping||
    h.riverside?.active||h.tools.open||h.game.active||h.age>=m.due||
    v.item.type!=='shore'&&!h.layout.items.includes(v.item)||
    (v.start!=null?m.walk.moving||!near(v.goal,m.at):!m.walk.moving||m.target!==v.route)){
    leaveOuting(h,m);return;
  }
  if(v.start!=null)watch(h,m.actor,v,h.age-v.start,m.due-h.age,m.walk,m.record.pet);
}
export function watch(h,actor,v,age,left,w=h.walk,pet=h.ui.snapshot().state.pet){
  const item=v.item;
  if(!['tv','aquarium','shore','mirror'].includes(item?.type))return;
  const dog=!!actor.rig.S.dog,index=v.index||0,weight=bound(Math.min(age,left)*2.79,0,1);
  const t=(h.world?.t||0)-.105*index,glass=item.type==='aquarium',bank=item.type==='shore';
  const eager=active(pet);
  if(bank){
    if(h.riverside?.active||!H.shoreOpen(h.ui.snapshot().weather))return;
    const t0=2.1+index*1.07+(eager?0:.46),beat=age-t0;
    const bold=eager||dog||pet.personality!=='lazy'&&pet.personality!=='tsundere';
    if(bold&&beat>=0&&beat<.52&&!v.dipped&&w.at.z>21.11){
      v.dipped=true;
      h.riverside?.scene?.stream?.material.uniforms.splash.value.set(w.at.x,21.55,h.world.t,.81);
      h.ui.foley?.('riverSplash');
    }
    actor.habitatGesture={use:'fish',watching:true,river:true,dog,weight,age,shy:!bold,
      towards:.51*Math.sin(t*.91),attentive:true,paw:bold?(beat+.37)*30:-1,splash:v.dipped?beat:-1};
    return;
  }
  const tv=item.type==='tv';
  const pan=glass?.338*Math.sin(t*.961):tv?.474*Math.sin(t*.822):.042*Math.cos(age*2.6);
  const target=H.local(item,pan,0);
  const yaw=wrap(Math.atan2(target.x-w.at.x,target.z-w.at.z)-w.heading);
  const normal=item.q*Math.PI/2;
  const x=w.at.x-item.x,z=w.at.z-item.z;
  const lateral=x*Math.cos(normal)-z*Math.sin(normal);
  const reach=x*Math.sin(normal)+z*Math.cos(normal)-.32;
  const face=wrap(w.heading-normal-Math.PI);
  const phase=(age-1.75-index*1.31+(eager?.33:0));
  const tap=glass&&!dog&&Math.abs(lateral)<.49&&Math.abs(face)<.42&&reach<.49&&reach>.325&&
    (eager||pet.personality!=='lazy')&&phase>0&&phase<1.63?Math.sin(Math.PI*phase/1.63)**2:0;
  actor.habitatGesture={use:'screen',watching:true,weight,age,yaw:bound(yaw,-.74,.74),
    tap,reach,paw:lateral<0?-1:1,tv,mirror:item.type==='mirror',up:tv?.42+.11*Math.sin(t*2):glass?.24+.064*Math.cos(t*2.09):0};
}
