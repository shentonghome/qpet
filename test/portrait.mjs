import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import platform from '../shared/platform.js';
import {FrameBudget,SurfaceFrames,styleFor,foregroundRate,overlayRatio,overlayCadence,reflexInMotion} from '../renderer/frameBudget.js';
import {stagePixelRatio} from '../renderer/framing.js';
import {daylight,outsideLight} from '../renderer/daylight.js';
import {WeatherRoom} from '../renderer/weatherRoom.js';
import {PortraitLens,portraitSamples} from '../renderer/portraitLens.js';
import {firstQuality,preferredQuality} from '../renderer/deviceQuality.js';
import {firmament,lighting} from '../mobile/daySky.js';
import * as T from '../renderer/three.js';

{
  const previous={},group=new T.Group(),camera=new T.PerspectiveCamera(),scene=new T.Scene();
  let current=previous,compiled=0,disposed=0,available=false,fail=false;
  const lens=Object.assign(Object.create(PortraitLens.prototype),{renderer:{
    getRenderTarget:()=>current,setRenderTarget:value=>current=value,
    extensions:{has:name=>available&&name==='KHR_parallel_shader_compile'},
    compile(g,c,s){
      assert.equal(g,group);assert.equal(c,camera);assert.equal(s,scene);
      assert.equal(current.width,1);
      current.addEventListener('dispose',()=>disposed++);
      compiled++;
      if(fail)throw Error('driver stopped');
    }
  }});
  assert.equal(lens.compileBatch(scene,camera,group,true),false);
  assert.equal(compiled,0);
  available=true;
  assert.equal(lens.compileBatch(scene,camera,group,true),true);
  assert.equal(current,previous);
  fail=true;
  assert.throws(()=>lens.compileBatch(scene,camera,group,true),/driver stopped/);
  assert.equal(current,previous);assert.equal(disposed,2);
}

const upgrade=platform.preferences({quality:'fine'});
assert(!upgrade.qualityPending);
assert(!platform.preferences({worldQuality:'ultra'}).qualityPending);
const fresh=platform.preferences();
assert(fresh.qualityPending&&platform.preferences(fresh,{language:'zh-CN'}).qualityPending);
assert(!platform.preferences(fresh,{worldQuality:'battery'}).qualityPending);
for(const [mobile,gpu,threads,memory,target] of [
  [true,'ANGLE (Qualcomm, Adreno (TM) 840, OpenGL ES 3.2)',8,8,'ultra'],
  [true,'Adreno (TM) 750',8,0,'ultra'],[true,'Immortalis-G925',8,8,'ultra'],
  [true,'Adreno (TM) 619',8,4,'fine'],[true,'Mali-G52',8,4,'auto'],
  [false,'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11)',16,8,'ultra'],
  [false,'Apple M2 Pro',8,8,'ultra'],[false,'AMD Radeon RX 7800 XT',16,8,'ultra'],
  [false,'NVIDIA GeForce RTX 4090',4,8,'auto'],[false,'Intel UHD Graphics 605',8,8,'auto'],
  [false,'Google SwiftShader',16,8,'battery'],[true,'',0,0,'fine']
]){
  const choice=preferredQuality({mobile,gpu,threads,memory});
  assert.equal(choice.worldQuality,target,gpu);
  assert.equal(choice.quality,target);
  assert.notEqual(choice.floatingQuality,'ultra');
  assert(!choice.qualityPending);
  const saved=platform.preferences(fresh,choice);
  assert(!platform.preferences(saved).qualityPending);
  assert.equal(platform.preferences(saved,{worldQuality:'fine'}).worldQuality,'fine');
}
const privateContext={getContext(){throw Error('unavailable')},capabilities:{isWebGL2:true}};
assert.equal(firstQuality(privateContext,true,{}).quality,'fine');
for(const condition of ['无雨','无雪','no rain','no snow'])assert.equal(daylight(condition,12).wet,false);
assert(daylight('sleet',12).snow&&daylight('showers',12).rain);
assert.equal(daylight({condition:'rain',rainRate:0},12).wet,false);
assert(daylight({condition:'clear',snowRate:1},12).snow);
{
  // Android may skip onPause when reparenting the live surface. Never
  // allocate a full window for a forecast that arrives in overlay mode.
  let t=0,disposed=0,notices=0;
  const windowLight=new WeatherRoom({},()=>t);
  const pet={action:'sit',triggerNotice:()=>notices++};
  const forecast=condition=>({floating:true,weather:{enabled:true},
    weatherStatus:{hasData:true,fetchedAt:Date.now(),data:{condition}}});
  windowLight.configure({floating:false});
  windowLight.pin('rain');
  windowLight.current={kind:'rain',brief:false,dispose:()=>disposed++};
  windowLight.weight=1;
  for(const [condition,kind] of [['小雪','snow'],['阵雨','rain'],['大雪','snow']]){
    t+=3;
    windowLight.configure(forecast(condition));
    assert.deepEqual(windowLight.advance(pet,.1),{weather:kind,weatherBrief:false,immersive:false});
    assert.equal(windowLight.current,null);
    assert.equal(pet.skylight,0);
  }
  assert.equal(disposed,1);
  assert.equal(notices,0);
  windowLight.configure({...forecast('小雪'),floating:false});
  windowLight.current={kind:'snow',brief:true,dispose:()=>disposed++};
  assert(windowLight.advance(pet,.1).weatherBrief);
  assert.equal(notices,1);
  windowLight.clear();
  assert.equal(disposed,2);
}
assert.equal(upgrade.worldQuality,'fine');
assert.equal(upgrade.floatingQuality,'fine');
const prefs=platform.preferences(upgrade,{quality:'battery',worldQuality:'ultra',floatingQuality:'auto'});
assert.equal(styleFor(prefs,{},false),'battery');
assert.equal(styleFor(prefs,{worldActive:true},false),'ultra');
assert.equal(styleFor(prefs,{floating:true},true),'auto');
assert.equal(styleFor(prefs,{},true),'ultra');
assert.equal(platform.preferences(prefs,{worldQuality:'never'}).worldQuality,'ultra');
assert(stagePixelRatio(1400,850,1.5,false,'fine',true)>1.55);
for(const [w,h] of [[88,112],[148,192],[255,342],[1200,2600]]){
  for(const dpr of [1,2,2.625,4]){
    const values=['battery','auto','fine','ultra'].map(q=>overlayRatio(w,h,dpr,q));
    assert.deepEqual(values,values.slice().sort((a,b)=>a-b));
    assert(values.every(k=>k>0&&k<=dpr));
    assert(w*h*values[1]**2<=116000.1);
    assert(w*h*values[3]**2<=254000.1);
    assert.equal(overlayRatio(w,h,dpr,'ultra',true),values[0]);
  }
}
assert(overlayCadence('auto','sleep')<overlayCadence('auto','sit'));
assert(overlayCadence('auto','sit')<overlayCadence('auto','walk'));
assert(overlayCadence('auto','sit',false,true)>overlayCadence('auto','sit'));
assert.equal(overlayCadence('auto','sleep',true),60);
assert.equal(overlayCadence('auto','run'),30);
assert(reflexInMotion({now:11,nextBlink:11.04}));
assert(reflexInMotion({now:11,earStart:[10.91,-1]}));
assert(!reflexInMotion({now:11,nextBlink:13,earStart:[-1,-1]}));
for(const dpr of [1,1.25,1.5,2,3,4])for(const room of [false,true]){
  for(const [w,h,mobile] of [[385,854,true],[940,430,true],[1100,1600,true],[1440,874,false],[380,400,false]]){
    const levels=['battery','auto','fine','ultra'].map(q=>stagePixelRatio(w,h,dpr,mobile,q,room));
    assert.deepEqual(levels,[...levels].sort((a,b)=>a-b));
    assert(levels[3]**2*w*h<=9200001);
  }
}
assert(stagePixelRatio(390,844,3,true)>2.5);
assert(stagePixelRatio(380,392,1,false)>=2);
assert(overlayCadence('ultra','run',false,true,true)<overlayCadence('ultra','run'));
const budget=new FrameBudget();
budget.begin('pet','auto');
for(let i=0;i<240;i++)budget.sample(.084,false);
assert.equal(budget.scale,.68);
for(let i=0;i<480;i++)budget.sample(.02,true);
assert.equal(budget.scale,.68);
for(let i=0;i<4400;i++)budget.sample(1/60,false);
assert.equal(budget.scale,1);
assert(budget.begin('float','auto'));
assert(!budget.begin('float','auto'));
for(const quality of ['battery','auto','fine','ultra']){
  for(const hz of [60,90,120]){
    const rate=foregroundRate(quality,hz);
    assert.equal(rate,quality==='ultra'&&hz>60?90:60);
    assert.equal(foregroundRate(quality,hz,2),60);
    const b=new FrameBudget();
    b.begin('world',quality);
    for(let i=0;i<840;i++)b.sample(1/60,false,rate);
    assert(!b.simple&&b.scale===1);
    for(let i=0;i<90;i++)b.sample(1/33,false,rate);
    assert(b.simple&&b.scale===1);
    for(let i=0;i<500;i++)b.sample(1/60,false,60,2);
    assert(b.scale<=.88&&b.scale>=.68);
    for(let i=0;i<12000;i++)b.sample(1/rate,false,rate);
    assert(!b.simple&&b.scale===1);
  }
}

// Simulate a long session including 120 Hz refresh, repeated lock/unlock,
// notifications and a stream of drag events. No queued timers after pause.
const jobs=new Map();
let id=0,now=0,draws=0;
const after=(fn,delay)=>{jobs.set(++id,{fn,at:now+delay});return id;};
const cancel=key=>jobs.delete(key);
const host={setTimeout:after,clearTimeout:cancel,requestAnimationFrame:fn=>after(fn,1000/120),
  cancelAnimationFrame:cancel,performance:{now:()=>now}};
const frames=new SurfaceFrames(t=>{draws++;frames.next(10,t);},host);
for(let i=0;i<330000&&draws<60000;i++){
  if(i%913===0){
    frames.cancel();
    assert.equal(jobs.size,0);
    assert(!frames.pending);
    frames.soon();
  }
  if(i%67===0)for(let n=0;n<200;n++)frames.soon();
  assert.equal(jobs.size,1);
  const [key,job]=jobs.entries().next().value;
  jobs.delete(key);
  now=job.at;
  job.fn(now);
}
frames.cancel();
assert.equal(jobs.size,0);
assert.equal(draws,60000);
assert(now>5400000&&now<=6000000);
// Use a vsync grid instead of a setTimeout approximation. Timers can
// be late by up to 4ms; this must not turn 30Hz into 20Hz.
for(const refresh of [60,90,120]){
  const tick=1000/refresh;
  host.requestAnimationFrame=fn=>after(fn,(Math.floor(now/tick+.0001)+1)*tick-now);
  host.setTimeout=(fn,d)=>after(fn,d+3.9);
  for(const target of [6,12,15,30,60]){
    now=0;
    const seen=[];
    const loop=new SurfaceFrames(t=>{seen.push(t);loop.next(target,t);},host);
    loop.soon();
    while(seen.length<target*120+1){
      assert.equal(jobs.size,1);
      const [k,j]=jobs.entries().next().value;
      jobs.delete(k);now=j.at;j.fn(now);
    }
    loop.cancel();
    assert(Math.abs(seen.at(-1)-seen[0]-120000)<tick+.1);
    for(let i=1;i<seen.length;i++){
      const diff=seen[i]-seen[i-1];
      assert(diff>0&&Math.abs(diff-1000/target)<tick+.01);
      if(target===30)assert(Math.abs(diff-1000/30)<.1);
    }
  }
}
assert(daylight('rain',14).wet);
assert(daylight('雪',13).snow);
assert(daylight('',17).dusk);
assert(daylight('',2).night);
assert(!daylight({isDay:true},2).night);
const config={weather:{enabled:true},weatherStatus:{hasData:true,fetchedAt:1000,data:{isDay:false}}};
assert(daylight(outsideLight(config,'',1005),12).night);
assert(!daylight(outsideLight(config,'',11000000),12).night);
assert.equal(portraitSamples([4,2],440,640,false,false),4);
assert.equal(portraitSamples([2],440,640,false,false),2);
assert.equal(portraitSamples([],440,640,false,false),0);
assert.equal(portraitSamples([4,2],900,1100,true,false),2);
assert.equal(portraitSamples([4,2],900,1100,true,true),2);
assert.equal(portraitSamples([4,2],2560,1600,false,false),0);

// Resolve in the existing colour sample. Even on a single-sample floating
// point attachment, a one-pixel highlight must retain a majority of its light.
{
  const gl={getInternalformatParameter:()=>[4,2]};
  const lens=new PortraitLens({capabilities:{isWebGL2:true},extensions:{has:()=>true},getContext:()=>gl});
  for(const [w,h,rich,mobile,samples] of [
    [744,828,true,false,4], [1302,1449,true,false,2], [1280,2771,true,true,0],
    [1550,3354,true,true,0], [1550,3354,false,true,0], [744,828,true,false,4]
  ]){
    lens.resize(w,h,rich,mobile,false);
    assert.equal(lens.frame.samples,samples);
    assert.equal(lens.frame.texture.magFilter,T.LinearFilter);
    const phase=lens.out.material.uniforms.resolveOffset.value;
    const x=phase.x*w,y=phase.y*h;
    assert(Math.abs(x-y)<1e-6);
    if(!rich||samples===4)assert.equal(x,0);
    else {
      assert(x>.12&&(1-x)*(1-y)>.5);
      if(!samples)assert(255*(1-x)<212);
    }
  }
  lens.dispose();
}

// The optical centre must be projected from the moving key light even
// after a view change. A previous sunny frame cannot leak into rain, night,
// the back of the camera, an ordinary portrait, or an Android overlay.
{
  const gl={getInternalformatParameter:()=>[4,2]};
  const size=new T.Vector2();
  const renderer={capabilities:{isWebGL2:true},extensions:{has:()=>true},getContext:()=>gl,
    getRenderTarget:()=>null,getDrawingBufferSize:v=>v.copy(size),setRenderTarget(){},render(){}};
  const lens=new PortraitLens(renderer);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.05,120);
  const house={sunlight:{capture(){}},glass:[],dome:{visible:true},scale:1,range:3};
  const face=(day,away=false)=>{
    camera.lookAt(new T.Vector3(day.key,day.height,-1.08).multiplyScalar(away?-1:1));
    camera.updateMatrixWorld();
  };
  const draw=(day,room=house,quality='fine')=>{
    house.day=day;
    lens.draw(scene,camera,{room,mobile:true,quality});
    return lens.out.material.uniforms.solar.value;
  };
  for(const [w,h] of [[390,844],[844,390],[1348,944]]){
    size.set(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();
    for(const hour of [6.3,10,12,14.75,18.25]){
      const clear=lighting(null,{condition:'晴',cloud:8},hour,.016);
      face(clear);
      const p=draw(clear,house,'auto');
      assert(Math.abs(p.x-.5)+Math.abs(p.y-.5)<1e-6&&p.z>.99&&p.w>2);
      face(clear,true);assert.equal(draw(clear).z,0);
      face(clear);assert(draw(clear).z>.99);
      assert.equal(draw(clear,null).z,0);
      for(const weather of [{cloud:98},{rainRate:3},{snowRate:.3},{isDay:false}]){
        const cloudy=lighting(null,weather,hour,.016);
        face(cloudy);assert.equal(draw(cloudy).z,0);
      }
    }
  }
  lens.draw(scene,camera,{room:house,quality:'battery'});assert.equal(lens.frame,null);
  lens.draw(scene,camera,{quality:'ultra',mobile:true,floating:true});assert.equal(lens.frame,null);
  lens.dispose();
  const dome=firmament({}),wash=dome.material.uniforms.clouds.value;
  assert(wash.image.data.byteLength<=128*1024);
  let released=0;
  wash.addEventListener('dispose',()=>released++);
  dome.geometry.dispose();
  assert.equal(released,1);
}

globalThis.QPetHabitat=H;
const {floorLift}=await import('../mobile/floorContact.js');
const {HomeView}=await import('../mobile/homeView.js');
const layout=H.fresh(),scene=new T.Scene();
for(const item of layout.items){
  const at={x:item.x,y:H.catalog[item.type].h,z:item.z};
  assert(Math.abs(floorLift(layout,at,item))<.03);
  assert.equal(floorLift(layout,{...at,y:at.y+.4},item),0);
}
assert(floorLift(layout,{...H.stones[0],y:0})>.009);
const room=new HomeView(scene,layout,{});
const count=room.group.children.length;
for(let i=0;i<3;i++){
  room.setLayout(layout);
  assert.equal(room.furniture.size,layout.items.length);
  const geos=new Set();
  room.room.base.traverse(o=>{if(o.geometry)geos.add(o.geometry);});
  for(const g of geos)g.addEventListener('dispose',()=>geos.delete(g));
  assert(geos.size>10);
  room.group.visible=true;
  room.unload();
  assert(room.room);
  room.hide();
  room.unload();
  assert(!room.room&&!room.crops&&!room.sunlight.target&&!room.silvering.rt);
  assert.equal(geos.size,0);
  assert.equal(room.group.children.length,count);
  assert.equal(room.furniture.size,0);
}
room.dispose();
assert.equal(scene.children.length,0);
console.log('Independent quality, weather, pet contact, scene disposal and %d scheduled frames passed.',draws);

const {miniDetail,coatPlan}=await import('../renderer/miniDetail.js');
for(const count of [256,259,1023,11611,44555]){
  const {slots,ends}=coatPlan(count,7);
  const seen=new Uint8Array(count);
  for(let i=0;i<count;i++){
    const destination=slots[i&15]+Math.floor(i/16);
    assert(destination<count);seen[destination]++;
    if(!(i%16))assert(destination<ends[1]);
    if(!(i%4))assert(destination<ends[4]);
  }
  assert.equal(ends[16],count);
  assert(seen.every(v=>v===1));
}
const {buildPet,disposePet}=await import('../renderer/petModel.js');
for(const breed of ['siamese','samoyed','devon','ragdoll','tuxedo']){
  const pet=buildPet(breed,.135);
  const snapshots=new Map(),locks=new Map();
  pet.group.traverse(n=>{
    if(n.geometry?.userData.lattice)snapshots.set(n.geometry,n.geometry.index.array.slice());
    if(n.geometry?.userData.coat)locks.set(n.geometry,[n.geometry.attributes,n.geometry.index]);
  });
  const count=()=>{
    let sum=0;
    pet.group.traverseVisible(n=>{
      const g=n.geometry;
      if(!g)return;
      const N=g.index?.count||g.attributes.position.count;
      sum+=Math.min(N,g.drawRange.count);
    });
    return sum;
  };
  const full=count();
  for(let pass=0;pass<3;pass++){
    miniDetail(pet,true,'auto',88);
    assert(count()<full*.43&&locks.size>=3);
    for(const [g,[attributes]] of locks){
      const {size,ends}=g.userData.coat;
      assert.equal(g.attributes.position.count,size*ends[4]);
      for(const name in attributes){
        assert.equal(g.attributes[name].array.buffer,attributes[name].array.buffer);
        assert(g.attributes[name].array.byteLength<attributes[name].array.byteLength*.26);
      }
      if(g.index){
        const step=(size-2)*3;
        assert.equal(g.index.count,ends[4]*step);
        assert(g.index.array.every(i=>i<g.attributes.position.count));
        for(let k=0;k<g.index.count;k+=step){
          const root=g.index.array[k];
          assert.equal(root,size*k/step);
          assert.equal(g.index.array[k+step-1],root+size-1);
        }
      }
    }
    for(const [g] of snapshots)assert(g.index.array.subarray(0,g.drawRange.count).every(v=>v<g.attributes.position.count));
    miniDetail(pet,true,'battery',88);
    for(const [g] of locks)assert.equal(g.attributes.position.count,g.userData.coat.size*g.userData.coat.ends[3]);
    miniDetail(pet,false,'battery',390);
    const low=count();
    miniDetail(pet,false,'auto',390);
    const mid=count();
    miniDetail(pet,false,'fine',390);
    assert(low<mid&&mid<count()&&count()<full);
    miniDetail(pet,false,'ultra',390);
    for(const [g,[attrs,index]] of locks){
      assert.equal(g.attributes,attrs);assert.equal(g.index,index);
    }
    assert.equal(count(),full);
    for(const [g,original] of snapshots)assert.deepEqual(g.index.array,original);
  }
  disposePet(pet);
}
console.log('Miniature meshes retain whole curls, full coat distribution and original room geometry.');
