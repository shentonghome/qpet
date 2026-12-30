import assert from 'node:assert/strict';
import * as T from '../renderer/three.js';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';
import Homes from '../shared/homes.js';
Object.assign(globalThis,{QPetCore:core,QPetHabitat:H});
const {Lenses,fold}=await import('../mobile/lenses.js');
const {Airspace,Glider,wrap}=await import('../mobile/flight.js');
const {WingWake}=await import('../mobile/wingWake.js');
const seasons=['spring','summer','autumn','winter'];
const now=Date.now();
for(const key of ['classic',...seasons]){
  const plane=fold(key),geo=plane.geometry;
  assert.ok(geo.attributes.position.array.every(Number.isFinite));
  assert.equal(geo.attributes.position.count,geo.attributes.color.count);
  geo.computeBoundingBox();
  assert.ok(geo.boundingBox.max.z<.29&&geo.boundingBox.min.z>-.22);
  plane.geometry.dispose();plane.material.dispose();
}
const clearRoom=H.fresh();clearRoom.items=[];
const openSpace=new Airspace(clearRoom);
const vector=()=>new T.Vector3();
const point=(a,i)=>vector().fromBufferAttribute(a,i);
// The flight starts over the bridge end of the path, regardless of
// which pet, floor, chair or heading the user is currently watching.
for(const kind of ['cat','dog'])for(const blocked of [false,true]){
  const layout=H.fresh(kind),trees=blocked?[{x:0,z:H.bounds.f-.4,h:1.9,w:1.5,d:.87}]:[];
  const space=new Airspace(layout,trees),glider=new Glider(space),plane=fold();
  const h={world:{scale:1},walk:{at:{x:6,y:3.58,z:-3,deck:1},heading:1.38},ui:{foley(){}}};
  const l=Object.assign(Object.create(Lenses.prototype),{h,mode:'plane',space,glider,plane,
    eye:vector(),aim:vector(),bearing:vector(),action:{},resetInput(){}});
  const initial=structuredClone(h.walk);
  l.launch();
  const first={...glider.p};
  assert.equal(first.z,H.bounds.f);
  assert.equal(first.x,0);
  assert.equal(first.y>2,blocked,'clear a tall item without changing the ground position');
  assert(!glider.hit(first));
  assert.equal(l.origin.y,0);
  assert.equal(l.origin.deck,0);
  assert.deepEqual(h.walk,initial);
  for(const aspect of [.46,1.5,2.17]){
    const cam=new T.PerspectiveCamera(26,aspect),eye=vector();
    glider.stopped=true;glider.bumps=4;glider.age=7;glider.pitch=.4;glider.bank=1;glider.turn=1;
    h.walk.at={x:-3,y:0,z:8};h.walk.heading=-2.49;
    l.assist();
    assert.equal(glider.age+glider.bumps+glider.pitch+glider.bank+glider.turn,0);
    assert(!glider.stopped&&glider.p.z===first.z&&Math.cos(glider.yaw)<-.999);
    const aim=l.compose(cam,eye,vector(),1/60);
    cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld();
    assert(!space.hit(eye,.067)&&eye.z>first.z&&eye.y>first.y);
    const entrance=new T.Vector3(0,1.2,3.6).project(cam);
    assert(Math.abs(entrance.x)<.01&&Math.abs(entrance.y)<.45&&entrance.z<1);
    for(let frame=0;frame<60;frame++)assert(!glider.advance(1/60,0,0));
    assert(glider.p.z<first.z-1.08&&glider.p.z>first.z-1.3);
  }
  plane.geometry.dispose();plane.material.dispose();
}
let peakCamError=0,tipError=0;
for(const aspect of [.46,2]){
  let reference;
  for(const fps of [120,15,24,30,60,90,144,240]){
    const group=new T.Group(),plane=fold(),wake=new WingWake(group),g=new Glider(openSpace);
    const cam=new T.PerspectiveCamera(26,aspect),eye=vector(),origin=vector();
    const h={age:0,walk:{},world:{scale:1}};
    const l=Object.assign(Object.create(Lenses.prototype),{h,mode:'plane',fresh:true,space:openSpace,
      plane,glider:g,contactY:0,press:0,eye:vector(),aim:vector(),bearing:vector(),wake});
    const verts=plane.geometry.attributes.position;
    const tips=[-1,1].map(sign=>{
      let best=vector();
      for(let i=0;i<verts.count;i++)if(sign*verts.getX(i)>sign*best.x)best=point(verts,i);
      return best;
    });
    const dt=1/fps,frame=()=>{
      h.age+=dt;
      const aim=l.compose(cam,eye,origin,dt);
      cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld();plane.updateMatrixWorld();
      assert(!openSpace.hit(eye,.066),'camera in wall');
      assert(cam.up.y>.996,'avoid a rolling horizon');
      if(!wake.mesh.visible)return;
      for(let k=0;k<2;k++){
        const tip=tips[k].clone().applyMatrix4(plane.matrixWorld);
        const centre=point(wake.positions,2*k).add(point(wake.positions,2*k+1)).multiplyScalar(.5);
        tipError=Math.max(tipError,tip.distanceTo(centre));
        const ndc=tip.project(cam);
        assert(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&ndc.z<1,'folded wing in frame');
      }
    };
    g.reset({x:0,y:1.8,z:10},0);frame();
    for(let i=0;i<fps;i++){
      g.advance(dt,1,0);frame();
    }
    assert(wake.mesh.visible&&wake.colors.itemSize===4);
    const lag=wrap(l.chaseYaw-g.yaw);
    assert(lag>.089&&lag<.134&&l.cameraBank>.06);
    const rows=wake.mesh.geometry.drawRange.count/12+1;
    const arcs=[0,1].map(k=>{
      let length=0;
      for(let j=1;j<rows;j++){
        const off=1+j*7+k*3;
        length+=vector().fromArray(wake.samples,off).distanceTo(vector().fromArray(wake.samples,off-7));
        const index=j*4+k*2;
        assert(wake.colors.getW(index)<=wake.colors.getW(index-4));
      }
      return length;
    });
    const alpha=wake.colors.getW(0),tail=(rows-1)*4;
    const width=i=>point(wake.positions,i).distanceTo(point(wake.positions,i+1));
    assert(arcs[1]-arcs[0]>.096&&alpha>.45&&wake.colors.getW(tail)===0&&width(tail)>width(0)*1.5);
    if(!reference)reference={eye:eye.clone(),arcs};
    peakCamError=Math.max(peakCamError,eye.distanceTo(reference.eye));
    assert(arcs.every((length,i)=>Math.abs(length-reference.arcs[i])<.003));
    for(let i=0;i<fps;i++){
      g.advance(dt,0,0);frame();
    }
    const cruise=wake.colors.getW(0);
    assert(Math.abs(l.cameraBank)<.002&&cruise<alpha*.56&&wake.mesh.geometry.drawRange.count/12+1<rows);
    for(const direction of [-1,1]){
      g.reset({x:0,y:3.8,z:10},0);l.fresh=true;wake.clear();frame();
      for(let i=0;i<Math.ceil(fps*.46);i++){
        g.advance(dt,0,direction);frame();
      }
      assert(wake.colors.getW(0)>cruise+.1,'pitch should make the wake brighter');
    }
    // Reset even if the glider is teleported externally without a launch.
    g.p.x+=3;frame();
    assert(!wake.mesh.visible&&wake.n===1);
    g.advance(dt,0,0);frame();assert(wake.mesh.visible);
    for(const flag of ['rebound','stopped']){
      g[flag]=1;frame();
      assert(!wake.mesh.visible&&!wake.n&&!wake.mesh.geometry.drawRange.count);
      g[flag]=0;
      for(let i=0;i<3;i++){g.advance(dt,0,0);frame();}
    }
    wake.draw(plane,g,eye,.25);
    assert(!wake.mesh.visible&&!wake.n);
    wake.dispose();assert.equal(group.children.length,0);
    plane.geometry.dispose();plane.material.dispose();
  }
}
assert(tipError<.00001&&peakCamError<.001);
console.log('Two wings 15–240 Hz, frame-rate camera drift (m):',peakCamError.toFixed(6),'tip error (m):',tipError.toFixed(7));
const s=core.createState('siamese'),data=Homes.load(null,'siamese');
const change=(op,id,breed='siamese')=>Homes.change(data,{kind:'cat',op,id,breed},null,now,s);
assert.ok(!change('fold','spring')&&!change('imprint','not a season')&&!change('imprint','winter','ragdoll'));
for(const id of seasons){
  assert.ok(change('imprint',id));assert.ok(change('imprint',id));
  assert.equal(change('fold',id).paper,id);
}
assert.equal(s.daybook.flatMap(p=>p.entries).filter(e=>e.kind==='glider').length,1);
assert.equal(change('fold','classic').paper,undefined);
change('fold','summer');
assert.deepEqual(Homes.load(JSON.parse(JSON.stringify(data)),'siamese').household.cat.papers,seasons);
assert.equal(Homes.household(data.household).cat.paper,'summer');
assert.ok(!data.household.dog.papers);
assert.ok(!Homes.household({cat:{papers:{includes:1}}}).cat.papers);
let n=0;
for(const {id,species} of core.BREEDS){
  const state=core.createState(id),room=H.fresh(species);
  state.pet.personality='mischievous';state.sleeping=false;state.sick=false;
  room.items=[];const space=new Airspace(room);
  const w={at:{x:0,y:0,z:0},heading:0,moving:false};
  const actor={mods:{},avatar:{dimensions:()=>({height:.67}),anchor:()=>new T.Vector3(0,.2,.21)},rig:{S:{dog:species==='dog'}}};
  const h={age:2,actor,walk:w,calls:{},company:{others:[]},layout:room,world:{scale:1},
    ui:{snapshot:()=>({state,weather:{}}),foley(){}},api:{homeMotion(){}},delay:1};
  const l=Object.assign(Object.create(Lenses.prototype),{h,mode:'plane',origin:{...w.at},hint(){},
    fresh:true,space,notice:new Map(),plane:fold(),glider:new Glider(space),contactY:0,press:0,
    eye:new T.Vector3(),aim:new T.Vector3(),bearing:new T.Vector3()});
  const p={x:0,y:.31,z:.55},cam=new T.PerspectiveCamera(26,.58),eye=new T.Vector3();
  l.glider.reset({...p},Math.PI);l.glider.age=1;
  const old=Math.random,real=l.space.sweep.bind(space);
  try{
    Math.random=()=>.02;
    l.space.sweep=()=>({block:'wall'});l.flyby();
    assert.ok(!l.capture&&!l.notice.size);
    l.space.sweep=real;actor.mods.sleeping=true;l.flyby();assert.ok(!l.capture);
    actor.mods.sleeping=false;l.flyby();
    assert.ok(!l.capture&&actor.interestCue,'slow flyby attracts attention without snatching the plane');
    l.notice.clear();l.nextPass=0;l.glider.speed=2.5;l.flyby();
    assert.ok(l.capture&&l.glider.stopped&&actor.paperCatch);
    for(let i=0;i<160;i++){
      h.age+=1/40;
      if(l.capture)l.settleCatch();
      l.compose(cam,eye,new T.Vector3(),1/40,actor);n++;
      assert.ok(eye.toArray().every(Number.isFinite));
    }
    assert.ok(!l.capture&&!actor.paperCatch);
    assert.ok(l.plane.position.y<.034&&l.plane.position.y>0&&l.plane.scale.y<.15);
    l.glider.reset({...p},Math.PI);l.glider.age=1;l.flyby();
    assert.ok(!l.capture,'do not repeat the surprise on every lap');
  }finally{Math.random=old;l.plane.geometry.dispose();l.plane.material.dispose();}
}
console.log('Paper planes: four saved paw stamps, each house independent, wall occlusion, sleep, contact, release and cooldown. Frames:',n);
