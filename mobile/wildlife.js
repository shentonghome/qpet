import * as T from '../renderer/three.js';
import {V,smooth,clamp,lerp} from '../renderer/math.js';
import {Craft,release} from './craft.js';
import {neighbor} from './neighbors.js';
import {groundAt} from './traceMarks.js';

const H=globalThis.QPetHabitat;
const {sin,cos,PI}=Math;
const skies=new Set(['pigeon','parrot','butterfly','firefly','dragonfly']);
const birds=new Set(['pigeon','parrot']);
const times={pigeon:24,parrot:26,squirrel:26,snail:37,cricket:22,butterfly:20,firefly:34,ladybug:19,dragonfly:23};

// The climate, season, planting and the last encounter all change who
// stops by. At most one family owns the garden. No catch-up queue.
export function chooseNeighbor({day,sky,flowers,bath,history={},month,now,food},random=Math.random){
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
    pool.push({id,w});
  };
  if(day){
    add('pigeon',food?12:wet||bath?3:1.7);
    if(!wet&&sky.tempC>9)add('parrot',food?4:.76);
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

function freeBed(h){
  const plots=h.gardenInfo()?.plots||[];
  for(const [i,p] of plots.entries())if(p.ready&&!p.faded&&p.group==='flower'&&H.plots[i])return H.plots[i];
  return h.layout.items.find(v=>v.type==='flower'&&v.z>4.35);
}
function siteFor(h,id,random){
  const bed=freeBed(h);
  if(bed&&['butterfly','ladybug'].includes(id))return {x:bed.x,y:bed.type?.49:.59,z:bed.z+.11};
  const bath=h.layout.items.find(v=>v.type==='bath'&&v.z>=4.1);
  if(bath&&id==='dragonfly')return {x:bath.x,y:H.catalog.bath.h+.16,z:bath.z};
  if(id==='parrot'){
    const bench=h.layout.items.find(v=>v.type==='bench'&&v.z>4.1);
    if(bench){const at=H.local(bench,.18,.12);return {x:at.x,y:H.catalog.bench.h,z:at.z};}
  }
  const space=h.walk.space;
  const base=h.walk.at.z>4.25?h.walk.at:{x:0,z:5.14};
  for(let i=0;i<48;i++){
    const a=i*2.403+random(),r=1.45+i*.083;
    const p={x:clamp(base.x+sin(a)*r,-6.6,6.6),z:clamp(base.z+cos(a)*r,4.52,9.45)};
    if(!space.free(p)||H.gap(p,h.walk.at)<1.04)continue;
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
    if(item?.type!=='birdBowl'||!h.layout.items.includes(item)||item.z<3.74||
       H.gapToBox(H.box(item),h.walk.at.x,h.walk.at.z)>1.72**2)return false;
    if(!h.inRoom||!h.api.household()?.dropIns||this.current||this.food||h.life.story||
       h.age<this.last||h.retrieve?.active)return false;
    const {weather:w}=this.ui.snapshot();
    if(w.rainRate>=4||w.snowRate>1.5||w.windSpeed>=29)return false;
    this.food=item;this.wait=.44;
    return true;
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
      if(this.h.inRoom&&Number.isFinite(started)&&(detail.shoo||this.h.age-started>=2.14))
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
    const center=e.one.root.getWorldPosition(V()).project(eye);
    if(!hit&&(center.z>1||center.z< -1||
      Math.hypot((1+center.x)*innerWidth*.5-x,(1-center.y)*innerHeight*.5-y)>19))return false;
    this.depart('flew',true);
    return true;
  }
  depart(result,player=false){
    const e=this.current,h=this.h;
    if(!e||e.leave)return;
    e.leave=e.t;e.result=result;
    if(birds.has(e.id))this.sound('wings');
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
    release(this.current.root);this.current=null;
    if(this.h.focus?.id==='visitor')this.h.recenter();
  }
  enter(id,food=false,bowl=null){
    const h=this.h;
    const at=bowl?{x:bowl.x-.048,y:.53,z:bowl.z-.23}:siteFor(h,id,this.random);
    if(!at)return false;
    const mats=h.world.mats,root=new T.Group();
    const one=neighbor(mats,id);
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
    if(range>6.3||from.z<3.7&&!e.food)return;
    if(!e.food&&this.random()>(s.pet.breed==='shiba'&&e.id==='squirrel'?.94:.65))return;
    const gap=birds.has(e.id)?1.44:1.1;
    const yaw=Math.atan2(e.at.x-from.x,e.at.z-from.z);
    const point={x:e.at.x-sin(yaw)*gap,z:Math.max(3.98,e.at.z-cos(yaw)*gap),face:e.at};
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
      if(!this.food&&!natural||h.life.story||h.game.active||!this.ui.free())return;
      this.wait-=dt;
      if(this.wait>0)return;
      const bowl=this.food,food=!!bowl;
      this.food=0;this.wait=55+this.random()*95;
      if(bowl&&!h.layout.items.includes(bowl))return;
      const now=Date.now(),date=new Date(now),day=w.isDay??(date.getHours()>=6&&date.getHours()<19);
      const id=chooseNeighbor({day:day||food,sky:w,flowers:!!freeBed(h),bath:h.layout.items.some(f=>f.type==='bath'),
        history:h.api.household().wildlife,month:w.month||date.getMonth()+1,now,food},this.random);
      if(!id||!this.enter(bowl&&id==='squirrel'?'pigeon':id,food,bowl||null))return;
      this.last=h.age+48;
    }
    const e=this.current,{at,id}=e;
    const t=e.t+=dt;
    const flyer=skies.has(id),large=birds.has(id),tree=id==='squirrel';
    const near=Math.min(H.gap(at,h.walk.at),...(h.company?.others||[]).map(o=>o.at?H.gap(at,o.at):Infinity));
    if(!e.greeted&&t>1.84){
      e.greeted=true;
      if(large||tree||id==='cricket')this.sound(id);
      if(!w.preview)h.emit('visitor',{id,at});
      h.company?.signal('visitor',at);
    }
    if(!e.saw&&t>2.61){e.saw=true;if(!w.preview)this.respond(e,s);}
    if(!e.echo&&t>9.2){
      e.echo=true;
      if(id==='parrot'||id==='cricket'&&near>1.8)this.sound(id);
    }
    if(t>times[id]||t>1.87&&near<(e.bowl?.36:large?.91:tree?.85:.43)||w.rainRate>=5||w.windSpeed>32)
      this.depart(near<1?'flew':e.result);
    if(e.leave&&t>e.leave+2.62){
      if(e.t>3&&!w.preview)this.note(e.id,e.result);
      if(h.focus?.id==='visitor')h.recenter();
      this.clear();return;
    }
    for(let i=0;i<e.actors.length;i++){
      const n=e.actors[i],a=t-i*.52;
      const arriving=1-smooth(0,1.85,a),leaving=e.leave?smooth(.02,1.82,a-e.leave):0;
      const flight=arriving+leaving,scale=smooth(0,.65,a)*(1-smooth(.26,.93,leaving));
      const side=i?-1:1;
      let x=at.x+i*.41,z=at.z+i*.231,y=at.y,pose=0,speed=0;
      if(large){
        // A short forward approach followed by a pause to peck. Reversing
        // this curve made a standing bird slide away from its food backwards.
        const step=smooth(2,4.1,a);
        speed=clamp(Math.abs(step*(1-step))*4);
        z+=flight*1.94+.12*step;
        x+=side*(arriving*.87-leaving*1.39)+.046*step;
        y+=2.08*flight+sin(PI*flight)*.42;
        pose=lerp(side*-2.72,.36,smooth(1.15,2.2,a))+sin(a*.62)*.16;
        if(e.leave)pose=lerp(pose,-side*.65,smooth(-.06,.44,a-e.leave));
      }else if(tree){
        const leap=arriving+leaving;
        speed=clamp(leap*6);
        z+=.12*leap;x+=.34*side*(arriving-leaving);pose=-1.61+sin(.63*a)*.81*(1-speed);
      }else if(flyer){
        const land=id==='butterfly'?smooth(3.82,5.6,a)*smooth(12.1,10.13,a):0;
        const hgt=id==='dragonfly'?.26:id==='firefly'?.48:.36;
        y+=hgt*(1-land)+.12*sin(a*1.81)*(1-land)+flight*.71;
        x+=.57*sin(a*.77)*(1-land);z+=.46*sin(a*1.54)*(1-land);
        pose=Math.atan2(.77*.57*cos(.77*a),.46*1.54*cos(1.54*a));
      }else{
        x+=.23*(smooth(0,times[id],a)-.5);pose=PI*.5;
        if(id==='cricket')y+=Math.max(0,sin(a*2.31))**16*.103;
      }
      const shown=scale*(flyer?1:smooth(0,.7,1-flight));
      n.root.visible=shown>.001;
      n.root.position.set(x,y,z);
      n.root.scale.setScalar(shown*(large?1.1:flyer?1.35:1.15));
      n.root.rotation.y=pose;
      n.update(a,flyer?(large?clamp(flight*4):1):0,speed,near<1.5?1:0);
      if(!i){
        e.mark.position.x=x;e.mark.position.z=z;
        e.mark.scale.setScalar((large||tree?1:.36)*shown*(1-clamp(y-at.y)));
      }
    }
    if(e.corn)e.corn.scale.setScalar((1-.61*smooth(4,16,t))*(1-smooth(0,1.35,e.leave?t-e.leave:0)));
  }
}
