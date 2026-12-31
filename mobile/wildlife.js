import * as T from '../renderer/three.js';
import {V,smooth,clamp,lerp} from '../renderer/math.js';
import {Craft,release} from './craft.js';
import {neighbor} from './neighbors.js';
import {createDove} from '../renderer/dove.js';
import {finish} from './surfaces.js';
import {groundAt} from './traceMarks.js';
import {readyForGuest,sawGuest} from '../renderer/guestPace.js';
import {visibleAt} from './guestSight.js';

const H=globalThis.QPetHabitat;
const {sin,cos,PI}=Math;
const skies=new Set(['pigeon','parrot','dove','butterfly','firefly','dragonfly']);
const birds=new Set(['pigeon','parrot','dove']);
const times={pigeon:24,parrot:26,dove:29,squirrel:26,snail:37,cricket:22,butterfly:20,firefly:34,ladybug:19,dragonfly:23};

// The climate, season, planting and the last encounter all change who
// stops by. At most one family owns the garden. No catch-up queue.
export function chooseNeighbor({day,sky,flowers,bath,history={},month,now,food,offering,breed},random=Math.random){
  if(sky.rainRate>=4||sky.snowRate>1.5||sky.windSpeed>=29)return null;
  const wet=sky.ground?.wet>.14||sky.rainRate>.01;
  const warm=sky.tempC>12&&sky.ground?.snow<.65;
  const season=month>=3&&month<=9;
  const pool=[];
  const add=(id,w)=>{
    const last=history[id],age=last?now-last.at:Infinity;
    if(!food&&age<185000&&age>-86400000)return;
    if(last?.result==='fed'&&age>600000)w*=1.34;
    if(id==='squirrel'&&last?.result==='buried')w*=1.55;
    if(offering?.visitor===id)w*=1.45;
    pool.push({id,w});
  };
  if(day){
    // Tutu knows this visitor from the windowsill. A real ear of corn
    // makes the encounter possible for the other pets as well. Leave
    // the sill's cooldown intact, even if a player keeps refilling.
    if(food&&offering&&!wet&&readyForGuest('dove',true,now)){
      if(breed==='siamese'&&!offering.n)return 'dove';
      add('dove',breed==='siamese'?13:7);
    }
    add('pigeon',food?12:wet||bath?3:1.7);
    if(!wet&&sky.tempC>9)add('parrot',food?(flowers?9:4):.76);
    if(!wet)add('squirrel',food?5:2.1);
    if(!food&&warm){
      if(wet)add('snail',2.35);
      else{
        add('butterfly',flowers&&season?3:1);
        if(bath)add('dragonfly',1.8);
        if(flowers)add('ladybug',1.3);
      }
    }
  }else if(warm){
    if(wet)add('snail',1.8);
    else{add('cricket',1);if(season)add('firefly',1.65);}
  }
  if(!pool.length)return null;
  let n=pool.reduce((s,p)=>s+p.w,0)*random();
  return pool.find(p=>(n-=p.w)<=0)?.id||pool.at(-1).id;
}

// The same articulated spotted dove as the window visit. Its bill
// extends .52 along local -X, so at this scale a full dip reaches corn
// at the centre of the dish while both feet stay on the ceramic rim.
function feedingDove(mats){
  const dove=createDove(),root=new T.Group();
  dove.group.traverse(o=>{
    if(!o.isMesh)return;
    const surface=new Uint8Array(o.geometry.attributes.position.count).fill(finish.matte);
    o.geometry.setAttribute('finish',new T.Uint8BufferAttribute(surface,1));
    o.material=mats.china;
  });
  root.add(dove.group);
  dove.group.scale.setScalar(.46);
  dove.group.rotation.y=PI/2;
  return {root,dispose:dove.dispose,update(t,flight){
    let dip=0;
    for(const at of [4.2,5.43,9.34,17.3,23.4]){
      dip+=smooth(at-.23,at,t)*smooth(at+.33,at+.075,t);
    }
    const preen=smooth(12.1,12.7,t)*smooth(14.5,13.7,t);
    dove.update(t,'watch',clamp(flight*4),dip,preen);
  }};
}

function freeBed(h){
  const plots=h.gardenInfo()?.plots||[];
  const sites=H.fields(h.layout).plots.filter((_,i)=>plots[i]?.ready&&!plots[i].faded&&plots[i].group==='flower');
  sites.push(...h.layout.items.filter(v=>v.type==='flower'&&H.outside(v,4.35)&&!v.deck));
  return sites.sort((a,b)=>H.gap(a,h.walk.at)-H.gap(b,h.walk.at))[0];
}
function siteFor(h,id,random){
  const bed=freeBed(h);
  if(bed&&H.gap(h.walk.at,bed)<5.5&&['butterfly','ladybug'].includes(id))return {x:bed.x,y:bed.type?.49:.59,z:bed.z+.11,flower:true};
  const bath=h.layout.items.find(v=>v.type==='bath'&&H.outside(v,4.1));
  if(bath&&id==='dragonfly')return {x:bath.x,y:H.catalog.bath.h+.16,z:bath.z};
  if(id==='parrot'){
    const bench=h.layout.items.find(v=>v.type==='bench'&&H.outside(v,4.1));
    if(bench){const at=H.local(bench,.18,.12);return {x:at.x,y:H.catalog.bench.h,z:at.z};}
  }
  const space=h.walk.space;
  const base=H.outside(h.walk.at,4.25)?h.walk.at:{x:0,z:5.14};
  for(let i=0;i<48;i++){
    const a=i*2.403+random(),r=1.45+i*.083;
    const p={x:base.x+sin(a)*r,z:base.z+cos(a)*r};
    if(!H.outside(p,4.52)||!space.free(p)||H.gap(p,h.walk.at)<1.04)continue;
    if(!space.clear(p,{x:p.x-.31,z:p.z+.18})||!space.clear(p,{x:p.x+.35,z:p.z-.16}))continue;
    return {...p,y:groundAt(h.layout,p).y+.008};
  }
}
function kernels(mats){
  const obj=new Craft(mats,'glaze');
  for(let i=0;i<17;i++){
    const a=i*2.4,r=.051+.093*Math.abs(sin(i*.62));
    obj.e(r*sin(a),.009,r*cos(a),.016,.015,.024,i%2?'#f3a338':'#ffe678',0,a);
  }
  return obj.group();
}

export class Wildlife{
  constructor(h,ui,random=Math.random){
    this.h=h;this.ui=ui;this.random=random;
    this.wait=29+random()*41;this.last=0;this.food=0;
    this.ray=new T.Raycaster();
  }
  context(){
    const e=this.current;
    return e?{id:e.id,zone:'garden',state:e.leave?'leaving':e.t<2?'arriving':e.food?'eating':'visiting',
      nearby:H.gap(e.at,this.h.walk.at)<2.8,familiar:e.familiar}:null;
  }
  feed(item){
    const h=this.h;
    if(item?.type!=='birdBowl'||!h.layout.items.includes(item)||!H.outside(item,3.74)||
       H.gapToBox(H.box(item),h.walk.at.x,h.walk.at.z)>1.72**2)return false;
    if(!h.inRoom||!h.api.household()?.dropIns||this.current||this.food||h.life.story||
       h.age<this.last||h.retrieve?.active)return false;
    const {weather:w}=this.ui.snapshot();
    if(w.rainRate>=4||w.snowRate>1.5||w.windSpeed>=29)return false;
    this.food=item;this.wait=.44;
    return true;
  }
  offer(item){
    this.offered=item;this.wait=Math.min(this.wait,1.6);
  }
  async peck(e){
    const h=this.h,info=h.gardenInfo();
    const bowl=info.feeders?.find(f=>f.item===e.bowl?.id&&f.full);
    if(!bowl||!h.layout.items.includes(e.bowl))return;
    let result;
    try{
      result=await h.api.gardenAct({op:'peckCorn',item:bowl.item,id:'corn',kind:info.kind,visitor:e.id,
        breed:info.breed,farmRevision:info.farmRevision});
    }catch{return;}
    if(result?.ok){h.nextPlants=0;e.result='fed';}
  }
  event(type,detail){
    if(type==='suspend'){
      this.sillStart=null;
      this.clear();this.wait=30;this.food=0;
    }else if(type==='story'&&detail.story==='sill'){
      this.clear();this.wait=70;
      this.sillStart=this.h.age;
      if(detail.sill)this.h.company?.signal('visitor',detail.sill);
    }else if(type==='storyEnd'&&detail.story==='sill'){
      const started=this.sillStart;
      this.sillStart=null;
      // A call can cancel the approach before the dove ever lands. Only a
      // visible landing or a successful shoo belongs in the visitor history.
      if(this.h.inRoom&&Number.isFinite(started)&&(detail.shoo||(detail.seen??this.h.age-started>=2.14)))
        this.note('dove',detail.shoo?'flew':'watched');
    }else if(type==='call'&&this.current)this.current.interrupted=true;
  }
  note(id,result){
    const h=this.h;
    if(h.enabled&&!this.ui.snapshot().weather?.preview)
      void h.api.homeChange({kind:h.layout.kind,op:'visitor',id,result});
  }
  tap(x,y){
    const e=this.current,h=this.h;
    if(!e||e.leave||e.t<1.38||!h.world.camera||!h.world.group.visible)return false;
    const eye=h.world.camera;
    this.ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},eye);
    const hit=this.ray.intersectObject(e.root,true)[0];
    const point=hit?.point.clone()||e.one.root.getWorldPosition(V());
    const distance=point.distanceTo(eye.position)*(h.world.scale||1);
    const center=point.project(eye);
    if(!hit&&(center.z>1||center.z< -1||
      Math.hypot((1+center.x)*innerWidth*.5-x,(1-center.y)*innerHeight*.5-y)>19))return false;
    if(!visibleAt(h.world,center,distance))return false;
    this.depart('flew',true);
    return true;
  }
  depart(result,player=false){
    const e=this.current,h=this.h;
    if(!e||e.leave)return;
    e.leave=e.t;e.result=result;
    if(birds.has(e.id))this.sound(e.id==='dove'?'dove-wings':'wings');
    if(!e.interrupted&&player&&h.available()&&this.ui.free()&&H.gap(h.walk.at,e.at)<2.8)
      h.api.homeMotion('look_back',2.7);
  }
  sound(id){
    const h=this.h,cam=h.world.camera;
    if(!cam)return;
    const at=this.current.one.root.getWorldPosition(V());
    const distance=at.distanceTo(cam.position)*h.world.scale;
    const pan=clamp(at.project(cam).x,-.88,.88);
    if(distance<13)this.ui.foley(id,{distance,pan,breed:h.roomBreed});
  }
  clear(){
    if(!this.current)return;
    this.current.one?.dispose?.();
    release(this.current.root);this.current=null;
    if(this.h.focus?.id==='visitor')this.h.recenter();
  }
  enter(id,food=false,bowl=null){
    const h=this.h;
    const at=bowl?id==='dove'?{x:bowl.x,y:.52,z:bowl.z-.52*.46}:
      {x:bowl.x-.048,y:.53,z:bowl.z-.23}:siteFor(h,id,this.random);
    if(!at)return false;
    const mats=h.world.mats,root=new T.Group();
    const one=id==='dove'?feedingDove(mats):neighbor(mats,id);
    const pair=!bowl&&id==='pigeon'&&h.walk.space.free({x:at.x+.47,z:at.z+.21})||
      id==='firefly'||id==='butterfly'&&this.random()<.36;
    const actors=pair?[one,neighbor(mats,id)]:[one];
    const shadow=new Craft(mats);shadow.shadow(0,0,.3,.34,.5,.002);
    const mark=shadow.group();mark.position.set(at.x,at.y+.005,at.z);root.add(mark);
    const corn=food&&birds.has(id)?kernels(mats):null;
    if(corn){root.add(corn);corn.position.set(at.x,at.y,at.z+.132);}
    for(const n of actors)root.add(n.root);
    const memory=h.api.household()?.wildlife?.[id];
    this.current={root,one,actors,mark,corn,at,id,food,bowl,t:0,leave:0,familiar:!!memory,
      result:id==='squirrel'?(memory?.result==='buried'?'found':'buried'):food?'fed':'watched'};
    h.world.group.add(root);
    if(food&&!bowl&&!h.observing&&!h.world.free&&!h.photo?.active){
      h.recenter();
      h.focus={id:'visitor',x:at.x,z:at.z,w:1.43,d:2.4};
    }
    return true;
  }
  respond(e,s){
    const h=this.h;
    if(e.interrupted||s.sleeping||s.doze||s.sick||s.pendingOffer||h.busy||h.effect||
       h.retrieve?.active||!this.ui.free()||!h.available())return;
    const from=h.walk.at,range=H.gap(from,e.at);
    if(range>6.3||!H.outside(from,3.7)&&!e.food)return;
    if(!e.invited&&!e.food&&this.random()>(s.pet.breed==='shiba'&&e.id==='squirrel'?.94:.65))return;
    if(e.id==='butterfly'){
      if(from.deck||h.walk.perch||s.stats.energy<34||s.stats.hydration<29||s.stats.fullness<29)return;
      const dog=h.actor.rig.S.dog;
      const stop=()=>{
        if(this.current!==e||e.leave||e.interrupted||H.gap(h.walk.at,e.at)>2.19)return;
        e.joined=e.t;e.nose=this.random()<.42;
        h.api.homeMotion(dog?'sniff':'look',4.72);
      };
      if(range<1.24)return stop();
      const yaw=Math.atan2(from.x-e.at.x,from.z-e.at.z);
      for(const delta of [0,.42,-.42,.85,-.85]){
        const a=yaw+delta,d=dog?1.29:1.15;
        const p={x:e.at.x+sin(a)*d,z:e.at.z+cos(a)*d};
        if(!H.outside(p,4.31)||!h.walk.space.free(p)||!h.walk.space.clear(from,p)||h.company?.others?.some(m=>H.gap(m.at,p)<.95))continue;
        if(h.goTo(p,{yaw:a+PI,stalk:!dog,onArrive:stop,route:[p]}))return;
      }
      return;
    }
    const gap=birds.has(e.id)?1.44:1.1;
    const yaw=Math.atan2(e.at.x-from.x,e.at.z-from.z);
    const point={x:e.at.x-sin(yaw)*gap,z:e.at.z-cos(yaw)*gap,face:e.at};
    if(!H.outside(point,3.98))point.z=3.98;
    const stop=()=>{
      if(this.current===e&&!e.leave&&!e.interrupted)h.api.homeMotion(e.id==='squirrel'?'sniff':'look',3.8);
    };
    if(range<gap+.41)stop();
    else if(h.walk.space.free(point))h.goTo(point,{yaw,stalk:!h.actor.rig.S.dog,onArrive:stop});
  }
  tick(dt){
    const h=this.h;
    if(!h.enabled&&!this.current)return;
    const {state:s,weather:w,config:c}=this.ui.snapshot();
    if(!h.inRoom||!h.world.group.visible||c.floating||!h.api.household()?.dropIns||h.tools.open||h.retrieve?.active){
      this.food=0;this.clear();return;
    }
    if(c.settingsOpen||document.hidden||h.book.open)return;
    dt=clamp(dt,0,.11);
    const natural=c.experience.visitors&&!s.preferences?.quiet&&!window.QPetPlatform.night(c.experience)&&
      !w.preview&&this.ui.present?.()!==false;
    if(!this.current){
      if(!this.food&&!natural&&!this.offered||h.life.story||h.guests?.current||h.guests?.pending||h.game.active||!this.ui.free())return;
      this.wait-=dt;
      if(this.wait>0)return;
      const garden=h.gardenInfo?.();
      const filled=garden?.feeders?.filter(b=>b.full)||[];
      const offered=filled.find(b=>b.item===this.offered)||filled[0];
      const bowl=this.food||offered&&h.layout.items.find(f=>f.id===offered.item&&f.type==='birdBowl'),food=!!bowl;
      this.offered=null;
      if(!natural&&!food)return;
      this.food=0;this.wait=55+this.random()*95;
      if(bowl&&!h.layout.items.includes(bowl))return;
      const now=Date.now(),date=new Date(now),day=w.isDay??(date.getHours()>=6&&date.getHours()<19);
      const offering=bowl&&filled.some(b=>b.item===bowl.id)?garden.stories?.birds:null;
      const id=chooseNeighbor({day:day||food,sky:w,flowers:!!freeBed(h),bath:h.layout.items.some(f=>f.type==='bath'),
        offering,breed:s.pet.breed,
        history:h.api.household().wildlife,month:w.month||date.getMonth()+1,now,food},this.random);
      if(!id||!food&&!readyForGuest(id)||!this.enter(bowl&&id==='squirrel'?'pigeon':id,food,bowl||null))return;
      if(bowl&&filled.some(b=>b.item===bowl.id)){
        this.current.fromGarden=true;
        this.current.familiar||=offering?.visitor===this.current.id;
        this.current.result='watched';
        if(this.current.corn)this.current.corn.visible=false;
      }
      this.last=h.age+48;
    }
    const e=this.current,{at,id}=e;
    const t=e.t+=dt;
    if(e.fromGarden&&!e.leave&&!w.preview&&t>=4.2&&!e.pecked){
      e.pecked=true;this.peck(e);
    }
    const flyer=skies.has(id),large=birds.has(id),tree=id==='squirrel';
    const near=Math.min(H.gap(at,h.walk.at),...(h.company?.others||[]).map(o=>o.at?H.gap(at,o.at):Infinity));
    if(!e.greeted&&t>1.84){
      e.greeted=true;
      if(large||tree||id==='cricket')this.sound(id==='dove'?'dove-coo':id);
      if(!w.preview){sawGuest(id);h.emit('visitor',{id,at});}
      h.company?.signal('visitor',at);
    }
    if(!e.saw&&t>2.61){e.saw=true;if(!w.preview)this.respond(e,s);}
    if(!e.echo&&t>9.2){
      e.echo=true;
      if(id==='parrot'||id==='cricket'&&near>1.8)this.sound(id);
    }
    if(t>times[id]+(e.fromGarden&&e.familiar?5:0)||t>1.87&&near<(e.bowl?.36:large?.91:tree?.85:.43)||w.rainRate>=5||w.windSpeed>32)
      this.depart(near<1?'flew':e.result);
    if(e.leave&&t>e.leave+2.62){
      if(e.t>3&&!w.preview&&e.witnessed)this.note(e.id,e.result);
      if(h.focus?.id==='visitor')h.recenter();
      this.clear();return;
    }
    for(let i=0;i<e.actors.length;i++){
      const n=e.actors[i],a=t-i*.52;
      const arriving=1-smooth(0,1.85,a),leaving=e.leave?smooth(.02,1.82,a-e.leave):0;
      const flight=arriving+leaving,scale=smooth(0,.65,a)*(1-smooth(.26,.93,leaving));
      const side=i?-1:1;
      let x=at.x+i*.41,z=at.z+i*.231,y=at.y,pose=0,speed=0,perched=0;
      if(large){
        // A short forward approach followed by a pause to peck. Reversing
        // this curve made a standing bird slide away from its food backwards.
        const step=id==='dove'?0:smooth(2,4.1,a);
        speed=clamp(Math.abs(step*(1-step))*4);
        z+=flight*1.94+.12*step;
        x+=side*(arriving*.87-leaving*1.39)+.046*step;
        y+=2.08*flight+sin(PI*flight)*.42;
        pose=id==='dove'?lerp(side*-2.72,0,smooth(1.15,2.04,a)):
          lerp(side*-2.72,.36,smooth(1.15,2.2,a))+sin(a*.62)*.16;
        if(e.leave)pose=lerp(pose,-side*.65,smooth(-.06,.44,a-e.leave));
      }else if(tree){
        const leap=arriving+leaving;
        speed=clamp(leap*6);
        z+=.12*leap;x+=.34*side*(arriving-leaving);pose=-1.61+sin(.63*a)*.81*(1-speed);
      }else if(flyer){
        const land=id==='butterfly'?(at.flower?smooth(3.7,1.2,a):smooth(3.82,5.6,a)*smooth(12.1,10.13,a)):0;
        const hgt=id==='dragonfly'?.26:id==='firefly'?.48:.36;
        y+=hgt*(1-land)+.12*sin(a*1.81)*(1-land)+(at.flower?leaving:flight)*.71;
        x+=.57*sin(a*.77)*(1-land);z+=.46*sin(a*1.54)*(1-land);
        pose=Math.atan2(.77*.57*cos(.77*a),.46*1.54*cos(1.54*a));
        if(!i&&e.joined&&!e.interrupted&&!h.walk.moving&&!h.walk.perch&&H.gap(h.walk.at,at)<2.22){
          const elapsed=a-e.joined,r=h.actor.rig;
          const nose=h.world.group.worldToLocal(r.head.localToWorld(r.face.noseTip.clone().add(V(.047,.066,.095))));
          const reach=smooth(0,1.86,elapsed)*smooth(4.91,3.06,elapsed)*(1-leaving);
          const stop=e.nose?0:.22+.059*sin(4.3*a);
          if(e.nose)perched=reach;
          x=lerp(x,nose.x+stop*sin(h.walk.heading),reach);
          z=lerp(z,nose.z+stop*cos(h.walk.heading),reach);
          y=lerp(y,nose.y+.68*stop,reach)+.276*sin(PI*reach);
          pose=lerp(pose,h.walk.heading,reach);
        }
      }else{
        x+=.23*(smooth(0,times[id],a)-.5);pose=PI*.5;
        if(id==='cricket')y+=Math.max(0,sin(a*2.31))**16*.103;
      }
      const shown=scale*(flyer?1:smooth(0,.7,1-flight));
      n.root.visible=shown>.001;
      n.root.position.set(x,y,z);
      n.root.scale.setScalar(shown*(id==='dove'?1:large?1.1:flyer?1.35-.73*perched:1.15));
      n.root.rotation.y=pose;
      n.update(a,flyer?(large?clamp(flight*4):1):0,speed,near<1.5?1:0);
      if(!i){
        if(!e.witnessed&&t>1.78&&!e.leave&&h.world.camera&&t>(e.nextCheck||0)){
          const p=n.root.getWorldPosition(V()),distance=p.distanceTo(h.world.camera.position)*(h.world.scale||1);
          p.project(h.world.camera);
          e.witnessed=Math.abs(p.x)<.99&&Math.abs(p.y)<.99&&Math.abs(p.z)<1&&visibleAt(h.world,p,distance);
          e.nextCheck=t+.23;
        }
        e.mark.position.x=x;e.mark.position.z=z;
        e.mark.scale.setScalar((large||tree?1:.36)*shown*(1-clamp(y-at.y)));
      }
    }
    if(e.corn)e.corn.scale.setScalar((1-.61*smooth(4,16,t))*(1-smooth(0,1.35,e.leave?t-e.leave:0)));
  }
}
