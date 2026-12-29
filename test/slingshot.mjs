// The dotted guide, the running simulation and a replay must all agree,
// including when the launch is on a different floor from another animal.
import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import Homes from '../shared/homes.js';
import locale from '../shared/locale.js';
globalThis.QPetHabitat=H;
globalThis.QPetLocale=locale;
const {atTime,flight,pullAim,toySpace}=await import('../mobile/toss.js');
const {rollStep}=await import('../mobile/rolling.js');
const {rememberAngle,Sling}=await import('../mobile/slingshot.js');
for(const label of ['向后拉，松手弹出 · 轻点传球','向后拉，松手弹出 · 轻点抛出','拖动调节仰角',
  '拖到这里取消','松手取消','收回玩具','玩具卡住啦','藏一下再还你','球又弹回来了']){
  for(const lang of Object.keys(locale.names).slice(1))assert.notEqual(locale.translate(label,lang),label);
}
const {PI,hypot,cos,sin}=Math;
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} / ${b}`);
let paths=0,frames=0;

for(const yaw of [0,PI/2,PI,-PI/2,1.77]){
  for(const [dx,dy] of [[-30,88],[100,50],[-45,-96],[0,60],[88,0]]){
    const aim=pullAim(dx,dy,yaw,390,844,29);
    near(aim.x*cos(yaw)-aim.z*sin(yaw),-dx/hypot(dx,dy));
    near(aim.x*sin(yaw)+aim.z*cos(yaw),-dy/hypot(dx,dy));
    near(hypot(aim.x,aim.z),1);
    assert.deepEqual(aim,pullAim(dx,dy,yaw,844,390,29));
    assert.equal(aim.pitch,29);
  }
}
assert(pullAim(1,3,0,390,844,4).tap);
let strength=0;
for(const length of [11,22,53,79,133,196]){
  const a=pullAim(0,length,0,390,844,-12);
  assert(a.strength>=strength&&a.strength<=1);
  assert.equal(a.pitch,0);strength=a.strength;
}
assert.equal(strength,1);
const prefs=new Map();
const store={getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,String(v))};
assert.equal(rememberAngle(store),29);
for(const v of [0,13,55,66]){
  assert.equal(rememberAngle(store,v),v);assert.equal(rememberAngle(store),v);
}
assert.equal(rememberAngle(store,222),66);
assert.equal(rememberAngle({getItem(){throw Error('blocked');}}),29);
assert.equal(rememberAngle({getItem:()=>'wrong'}),29);

const empty={...H.fresh('cat'),plan:H.blueprint.preset('cat',true),items:[]};
const open=toySpace(empty,.064);
const physics=(p,dt)=>{
  const body={x:7,z:0,vx:6,vz:1.1};
  let bumps=0;
  for(let i=0;i<p;i++){
    const {distance,bumps:hits}=rollStep(open,body,dt);
    assert(distance>0&&open.free(body));bumps+=hits;
  }
  assert(bumps&&body.vx<0);
  return body;
};
const slow=physics(10,.1),fast=physics(50,.02);
for(const key of ['x','z','vx','vz'])near(slow[key],fast[key]);
const invalid={x:1,z:2,vx:0,vz:0};
assert.deepEqual(rollStep(open,invalid,NaN),{distance:0,bumps:0});

const check=(track,from,id,aim,weather={})=>{
  const path=flight(id,from,aim,track,weather);
  assert.deepEqual(path,flight(id,from,aim,track,weather));
  assert(path.duration>0&&path.duration<=3.29&&path.final.ground);
  for(const t of [0,.9,1,1.8]){
    const point=atTime(path,path.duration*t);
    assert(point.y>=0&&Number.isFinite(point.x+point.z));
    if(t>=1){near(point.x,path.final.x);near(point.z,path.final.z);}
  }
  for(let i=1;i<path.frames.length;i++){
    const a=path.frames[i-1],b=path.frames[i];
    assert(track.clear(a,b)||track.under?.clear(a,b));
    assert.equal(H.deckOf(b),track.deck);
    assert(b.y>=0&&b.z<=H.bounds.f&&b.z>=H.bounds.b);
    frames++;
  }
  paths++;
  return path;
};
for(const kind of ['cat','dog']){
  const layout=H.fresh(kind);
  for(const id of ['bird','ball','disc','wool']){
    const track=toySpace(layout,id==='wool'?.16:.07);
    const spot={x:0,z:9.2,y:.12};
    assert(track.free(spot));
    for(const pitch of [0,15,29,46,66])for(let n=0;n<12;n++){
      const aim=pullAim(175*sin(n*1.23),175*cos(n*1.23),2.74,390,844,pitch);
      check(track,spot,id,aim,{windSpeed:36,windDirection:n*30,snowRate:n%3===0?1:0});
    }
  }
}

const from={x:0,z:1.22,y:0},roll={strength:.8,x:0,z:-1,pitch:0};
const floor=type=>toySpace({...empty,items:[{type,x:0,z:0,q:0,id:13}]},.07);
const desk=floor('desk');
assert(check(desk,from,'ball',roll).final.z<-.65);
for(const [point,pitch] of [[from,39],[{...from,x:.746},0]]){
  const plan=check(desk,point,'ball',{...roll,pitch});
  assert(plan.frames.every(f=>f.z>.42)&&plan.events.some(e=>e.kind==='wall'));
}
assert(check(floor('table'),from,'ball',roll).final.z>0);
const rug=floor('rug');
for(const id of ['wool','ball']){
  assert(check(rug,from,id,roll).distance<check(open,from,id,roll).distance);
}
const meadow={x:0,z:12,y:.19},high={...roll,pitch:40};
const windy={windSpeed:49,windDirection:90};
assert(Math.abs(check(open,meadow,'disc',high,windy).final.x)>
  Math.abs(check(open,meadow,'ball',high,windy).final.x));
assert.deepEqual(check(open,from,'bird',high),check(open,from,'bird',high,windy));
const river=check(open,{x:0,z:H.bounds.f-.63},'ball',{...roll,z:1});
assert(river.events.some(e=>e.kind==='wall')&&river.final.z<H.bounds.f-.63);
const blocked=flight('ball',from,roll,open,{},false,{x:0,z:.67,radius:.29,height:.41});
assert(blocked.events.some(e=>e.kind==='paw')&&blocked.final.z>1);

const upstairs=H.blueprint.preset('cat',true);
H.blueprint.staircase(upstairs,{x:0,z:-2},{x:0,z:-2},0);
assert(H.blueprint.hasUpper(upstairs));
const two={...empty,plan:upstairs},peer={x:4,z:1,w:.75,d:.75};
const upper=toySpace(two,.062,[peer],{deck:1});
assert(upper.free(peer));
assert(!toySpace(two,.062,[{...peer,deck:1}],{deck:1}).free(peer));
for(const pitch of [0,49]){
  const path=check(upper,{x:4,z:0,deck:1},'ball',{...roll,pitch,z:1});
  assert(path.frames.every(f=>f.z<=3.6&&f.deck===1));
  assert.equal(atTime(path,.13).deck,1);
}
const toy={id:'bird',item:154,x:2,z:1,deck:1};
assert.deepEqual(Homes.household({cat:{toy}}).cat.toy,toy);
assert.equal(Homes.household({cat:{toy:{...toy,z:11}}}).cat.toy,null);

// Pointer capture can end without an up (Android interruption), and a
// returned drag is a cancellation even though the final delta is tiny.
let taps=0,launches=0,captures=0,simulations=0,holding=false;
const classes={add(){},remove(){},toggle(){}};
const el={style:{},setAttribute(){}};
globalThis.document={body:{classList:classes}};
globalThis.innerWidth=390;globalThis.innerHeight=844;
const sling=Object.assign(Object.create(Sling.prototype),{
  root:{classList:classes},pad:{setPointerCapture(){captures++;},hasPointerCapture(){return !!captures;},
    releasePointerCapture(){captures--;}},
  cancelEl:{getBoundingClientRect:()=>({left:120,right:270,top:750,bottom:820})},
  powerEl:el,pocketEl:el,stringEl:el,degrees:29,
  ctrl:{ready:()=>true,yaw:()=>0,world:()=>null,hold:v=>{holding=v;},tap(){taps++;},
    preview:a=>({a,n:++simulations}),launch:p=>{assert.equal(p.n,1);launches++;}}
});
const e=(x,y,id=3)=>({pointerId:id,clientX:x,clientY:y,button:0,preventDefault(){},stopPropagation(){}});
const down=e(110,375),pull=e(74,481);
sling.start(down);sling.end(e(110,377));assert.equal(taps,1);
for(const end of [down,e(200,790),null]){
  sling.start(down);sling.move(pull);assert(holding);
  if(end)sling.end(end);else sling.cancel();
  sling.end(pull);
  assert(!sling.pointer&&!holding&&!captures&&!launches);
}
sling.start(down);sling.move(pull);sling.predict();sling.end(e(77,430,4));
assert(sling.pulling);
sling.end(pull);sling.end(pull);
assert.deepEqual([simulations,launches,taps,captures],[1,1,1,0]);
console.log('Slingshot passed:',paths,'deterministic plans,',frames,'swept steps, both floors, wind, rugs, desk, release and cancellation');
