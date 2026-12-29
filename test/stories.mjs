import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import core from '../shared/petCore.js';
import platform from '../shared/platform.js';
import agency from '../main/agency.js';
import {UsageLedger,reading} from '../main/usage.js';
import weather from '../main/weather.js';
import {locate,coarse} from '../main/locate.js';
import {scrollInterest} from '../main/scroll.js';
import {splitResponse} from '../main/caret.js';
import H from '../shared/habitat.js';
import {RollingBall} from '../mobile/rolling.js';
import {stroke, brushShake, settleStroke} from '../renderer/strokes.js';
import {Vector3,Vector4,Group} from '../renderer/three.js';
import {shake} from '../renderer/moves/gestures.js';

const day=86400000, now=Date.now();
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'qpet-counts-'));
try {
  const file=path.join(folder,'usage.jsonl');
  const ledger=new UsageLedger(file,now-8*day);
  function call(at,kind,model,usage) {
    const row=ledger.start({at,kind,model,limit:5000});
    ledger.finish(row,usage);
    ledger.finish(row,usage);
  }
  call(now-7*day,'chat','a',{total_tokens:19});
  call(now-6*day,'chat','a',{total_tokens:29});
  call(now-day,'compact','b',{prompt_tokens:1000,completion_tokens:100,prompt_cache_hit_tokens:80});
  call(now-1000,'awake','a',{input_tokens:400,output_tokens:10,input_tokens_details:{cached_tokens:140},text:'private'});
  const pending=ledger.start({at:now,kind:'sleep',model:'b'});
  const stats=ledger.report('a',now);
  assert.deepEqual(stats.windows.map(x=>[x.requests,x.total,x.cached,x.base]),
    [[2,410,140,400],[3,1510,220,1400],[4,1539,220,1400]]);
  assert.deepEqual([stats.latest.input,stats.latest.limit],[400,5000]);
  assert.equal(stats.windows[1].groups.length,3);
  assert.equal(stats.windows[0].known.total,1);
  assert.equal(reading({prompt_tokens:40,prompt_cache_hit_tokens:48}).cached,null);
  assert.equal(reading({total_tokens:-1}).total,null);
  ledger.finish(pending,null);
  assert.ok(!fs.readFileSync(file,'utf8').includes('private'));
  fs.appendFileSync(file,'{"broken":');
  const saved=new UsageLedger(file,now);
  assert.deepEqual(saved.report('a',now),stats);
  assert.equal(saved.report('a',now+8*day).windows[2].requests,0);
  const locked=path.join(folder,'blocked');
  fs.writeFileSync(locked,'busy');
  const retry=new UsageLedger(path.join(locked,'usage.jsonl'),now-day);
  retry.finish(retry.start({at:now,model:'test',kind:'awake'}),{total_tokens:17});
  assert.equal(retry.report('test',now).unsaved,true);
  fs.unlinkSync(locked);
  retry.finish(retry.start({at:now,model:'test',kind:'chat'}),{total_tokens:23});
  assert.equal(retry.report('test',now).unsaved,false);
  assert.equal(new UsageLedger(retry.file,now).report('test',now).windows[0].total,40);
} finally {
  fs.rmSync(folder,{force:true,recursive:true});
}

// Simulated helpers only. No location provider or geocoder is contacted.
for(const platform of ['darwin','win32','linux']){
  const fake=(exe,args,opts,finish)=>{
    assert.ok(path.isAbsolute(exe) || exe==='/usr/bin/python3');
    assert.equal(args[0],platform==='linux'?'-I':'--locate');
    assert.ok(opts.windowsHide && opts.timeout>0 && opts.timeout<25000);
    finish(null,'32.126123 -116.86991\n');
  };
  assert.deepEqual(await locate({},platform,fake),{lat:32.1,lon:-116.9});
  assert.equal(await locate({},platform,(_e,_a,_o,finish)=>finish(Error('denied'))),null);
}
for(const bad of ['90.2 72','32 191','NaN 4','-23 0 more','12 34\n56 78','0x9 33'])assert.equal(coarse(bad),null);
assert.equal(await locate({},'unknown',()=>assert.fail('no helper expected')),null);

const fetchBefore=globalThis.fetch;
try{
  let finish,queries=0;
  globalThis.fetch=async()=>{queries++;return new Promise(resolve=>{finish=resolve;});};
  const cfg={enabled:true,mode:'open-meteo',openMeteo:{city:'模拟城市'}};
  const pending=weather.fetchWeather(cfg,true);
  weather.reset();
  finish({ok:true,text:async()=>JSON.stringify({results:[{latitude:33,longitude:123}]})});
  await pending;
  assert.equal(queries,1);
  assert.equal(weather.getStatus().hasData,false);
  globalThis.fetch=async url=>{queries++;assert.match(url,/geocoding-api/);throw Error('offline');};
  await weather.fetchWeather(cfg,false);
  assert.equal(queries,2);
  assert.equal(weather.getStatus().error,'offline');
}finally{
  weather.reset();
  globalThis.fetch=fetchBefore;
}

const s=core.createState('siamese');
const prompt={name:'plan_actions',args:{intent:'watch',goal:'邀请主人一起玩',watch:'found',score:'windpath',
  steps:[{action:'bad',emotion:'proud'},{action:'look_up',attention:'owner',emotion:'hopeful'},
    {action:'hide_box',emotion:'happy'}]}};
const plan={planKind:'awake',steps:[{action:'look_up'},{action:'hide_box'},{action:'sit',autoQuiet:true}]};
agency.arrange(plan,[prompt]);
assert.equal(plan.steps[0].tone.emotion,'hopeful');
assert.equal(plan.steps[0].score,'windpath');
assert.equal(plan.steps[1].tone.emotion,'happy');
assert.equal(plan.steps[2].tone,undefined);
assert.equal(agency.summary(s,now),'');
const tl={windowEnd:now+30000,attempt:plan.attempt};
agency.performed(s,tl,plan.steps[0],now);
assert.doesNotMatch(agency.summary(s,now),/hide_box/);
agency.performed(s,tl,plan.steps[1],now+4000);
agency.interacted(s,'hide_box','found',{ok:false},now+4100);
assert.match(agency.summary(s,now+4100),/尚无反馈/);
agency.interacted(s,'hide_box','found',{ok:true},now+4200);
assert.match(agency.summary(s,now+4300),/实际回应 found/);
assert.equal(agency.summary(core.createState('siamese'),now+4300),'');
assert.ok(!JSON.stringify(s).includes('邀请主人一起玩'));
agency.performed(s,{...tl,observation:null},plan.steps[0],now+5000);
assert.match(agency.summary(s,now+35000),/未观察到回应/);
assert.equal(agency.summary(s,now+31*60000),'');
const invalid={steps:[{action:'look_up'}]};
agency.arrange(invalid,[{name:'plan_actions',args:{...prompt.args,score:'../x',watch:'send',goal:3}}]);
assert.equal(invalid.attempt,undefined);
assert.equal(invalid.steps[0].score,undefined);

const tap=platform.unlockClicks();
assert.deepEqual([1,2,3,4,2400,2402,2405,2410,2411].map(tap),[false,false,false,false,false,false,false,false,true]);
assert.deepEqual(splitResponse('42 -96 250 -1'),['42 -96',250,-1]);
assert.deepEqual(splitResponse('- 840 1'),['-',840,1]);
assert.deepEqual(splitResponse('NaN 4 2 1'),['-',0,0]);
const watch=scrollInterest(()=>0);
s.stats.energy=95;
watch.add(1000,210,1);
assert.equal(watch.take(1100,s),undefined);
watch.add(1190,390,1);
assert.deepEqual(watch.take(1510,s),{mode:'high',direction:1});
watch.add(1560,480,1);
assert.equal(watch.take(1900,s),undefined);
watch.add(49000,1200,-1);
assert.equal(watch.take(49400,s)?.mode,'look');
watch.add(201000,1200,-1);
assert.equal(watch.take(201400,s,true),undefined);
assert.equal(watch.take(201450,s),undefined);
const dog=core.createState('golden');
dog.stats.energy=89;
watch.add(290000,1200,1);
assert.equal(watch.take(290400,dog)?.mode,'look');
assert.equal(core.getBreedPlanToolActions('golden').includes('loaf_paws'),false);

assert.equal(core.speciesCommand('golden','paws_sleep'),'sleep');
const sleepingDog=core.createState('golden');
assert.ok(core.applyAction(sleepingDog,'sleep',now,{sleepStyle:'paws_sleep'}).ok);
assert.equal(sleepingDog.sleepStyle,null);

// A tilt can roll only the furniture, never the animal. The same pass
// works with a rotated camera and with toys placed next to a wall.
const room=H.fresh();
Object.assign(room.items.find(f=>f.id===6),{type:'wool',q:0,x:.9,z:.95});
Object.assign(room.items.find(f=>f.id===30),{type:'ball',q:0});
const beforePlay=JSON.stringify(room);
for(const item of room.items.filter(f=>H.catalog[f.type].use==='ball')){
  const track=H.toyTrack(room,item);
  for(const radius of [.236,.29,.36]){
    const floor=new H.Floor(room,radius);
    for(const from of [{x:0,z:0},{x:-2,z:6},{x:2,z:4}]){
      const path=floor.approach(floor.anchor(from),item);
      assert.ok(path);
      const at=Object.freeze({...path.at(-1)});
      const ball=new RollingBall(track,item,at,.174);
      assert.ok(H.gap(item,ball.point())<1e-8);
      assert.equal(ball.point().y,0);
      const [dx,dz]=ball.input(1,0,ball.yaw+Math.PI/2);
      assert.ok(Math.abs(dx)<1e-7&&Math.abs(dz+1)<1e-7);
      ball.pass();
      for(let i=0;i<48;i++)ball.advance(.025,radius/.3);
      assert.equal(ball.hits,1);
      for(let i=0;i<285;i++){
        ball.tilt(Math.cos(i/21),Math.sin(i/32));
        ball.advance(i%5===0?.144:.027,radius/.3);
        assert.ok(track.clear(item,ball.point()));
        assert.ok(Math.abs(ball.x)<=2.16&&ball.z<=Math.max(ball.start,5.48));
        assert.ok(H.gap(at,ball.point())>.28);
      }
    }
  }
}
assert.equal(JSON.stringify(room),beforePlay);
{
  // The true centre cannot roll through a second ball or a flower pot.
  const item={id:1,type:'wool',q:0,x:0,z:.7};
  for(const type of ['ball','flower']){
    const wall={id:2,type,q:0,x:.38+H.catalog[type].w/2,z:.7};
    const track=H.toyTrack({items:[item,wall]},item);
    const ball=new RollingBall(track,item,{x:0,z:0},.174);
    ball.flick(9,0);
    for(let i=0;i<90;i++){
      ball.advance(.011);
      assert.ok(track.clear(item,ball.point()));
      assert.ok(ball.point().x<=wall.x-track.radius-H.catalog[type].w/2);
    }
  }
}

const torso=new Group(), ears=[new Group(),new Group()];
const a={action:'pet',ambientTime:1,mods:{},vitals:{},motionU:0,
  rig:{S:{},torso,face:{ears},brush:{press:{value:new Vector4()},ruffle:{value:new Vector4()}}},
  moves:{actions:{shake:({u})=>shake(u,5,1)}}};
const tick=()=>{a.ambientTime+=.025;settleStroke(a,.025);};
stroke(a,{parent:ears[0],part:'ear',local:new Vector3()},100,110);
for(let i=0;i<8;i++)tick();
assert.ok(a.stroke.pressure>.8 && a.stroke.ear[0]>.65 && !a.stroke.ear[1]);
let rebound=false;
for(let i=0;i<24;i++){tick();if(a.stroke.ear[0]<-.01)rebound=true;}
assert.ok(rebound);
for(let i=0;i<6;i++){
  stroke(a,{parent:torso,part:'body',local:new Vector3(0,0.1*i,0)},100,100-7*i);
  tick();
}
assert.ok(a.stroke.rough>.5);
a.action='loaf_paws';
let peak=0,reset=false;
for(let i=0;i<300;i++){
  const p={loaf:1,lie:1,look:0,tilt:0};
  brushShake(a,p,{});
  tick();
  if(a.stroke?.shaking && a.stroke.rough===0)reset=true;
  peak=Math.max(peak,Math.abs(p.look));
}
assert.ok(reset && peak>.17 && a.stroke===null);
assert.equal(a.action,'loaf_paws');
console.log('Behavior: observable attempts, isolated feedback, measured rolling usage, wheel bursts, in-room ball contacts, touch and fur recovery passed.');
