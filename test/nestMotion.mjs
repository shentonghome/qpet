import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from '../renderer/three.js';
import {NestMotion} from '../mobile/nestMotion.js';
import {NookWalk} from '../mobile/nookWalk.js';

const pose={ready:true,dist:11,zoom:1.1};
const cat={breed:'siamese',personality:'clingy'};
for(const fps of [25,30,60,90,120]){
  let sample,smells=0;
  const tracking=[];
  const api={trackParallax:v=>tracking.push(v),onParallax:f=>sample=f};
  const m=new NestMotion(api,()=>0);
  m.pane={style:{}};
  const advance=(n,manual=false,awake=true)=>{
    for(let i=0;i<n;i++){
      if(m.step(1/fps,true,manual,awake,cat))smells++;
      assert.ok(Math.abs(m.x)<=1&&Math.abs(m.y)<=1&&Math.abs(m.sway)<=1.2);
    }
  };
  sample({x:-.9,y:-.8});
  advance(fps);
  assert.equal(m.x,0);
  sample({x:.02,y:.02});
  advance(fps);
  assert.equal(m.x,0);
  sample({x:.2,y:-.2});
  assert.ok(m.tx>.3&&m.tx<.33&&m.ty===-m.tx);
  sample({x:1,y:1});
  advance(1);
  assert.ok(m.eyeX<m.headX&&m.headX<0);
  advance(Math.ceil(fps*.3));
  assert.ok(m.x>.95&&m.y>.95);
  assert.match(m.pane.style.transform,/translate3d\(-4\.[0-9]+%,-[23]\./);
  const pivot=new Vector3(1.4,2.1,-.8),cam=new PerspectiveCamera(26,390/844,.1,100);
  cam.position.copy(pivot).add(new Vector3(4,2,8).setLength(pose.dist*pose.zoom));
  cam.lookAt(pivot);
  const saved={...pose};
  m.frame(cam,pose);
  const center=pivot.clone().project(cam);
  assert.ok(Math.hypot(center.x,center.y)<1e-10);
  const margin=cam.position.distanceTo(pivot)/(pose.dist*pose.zoom);
  assert.ok(margin>1.065&&margin<=1.07);
  assert.deepEqual(pose,saved);
  advance(fps,true);
  assert.equal(m.x,0);
  sample({x:-1,y:0});
  advance(fps,false,false);
  assert.equal(m.x,-1);
  assert.equal(m.eyeX,0);
  sample({reset:true,x:-1,y:1});
  assert.equal(m.pane.style.transform,'');
  assert.equal(m.sway,0);
  for(let s=0;s<9;s++){sample({x:s%2?1:-1,y:0});advance(Math.ceil(fps*.45));}
  assert.equal(smells,1);
  m.step(0,false);
  assert.equal(m.pane.style.transform,'');
  assert.deepEqual(tracking,[true,false]);
  sample({x:NaN,y:Infinity});
  assert.equal(m.x,0);
}

globalThis.document={hidden:false};
globalThis.window={QPetPlatform:{night:()=>false}};
const events=[];
const h={book:{},photo:{},api:{trackParallax:b=>events.push(b),onParallax(){}}};
const state={pet:cat,stats:{energy:50}};
const config={experience:{nestParallax:true},capabilities:{tilt:true}};
const ui={snapshot:()=>({state,config}),view:{},free:()=>true,stage:()=>true,manualView:()=>false};
const walk=new NookWalk(h,ui);
const actor={mods:{},action:'idle'};
for (const [obj,key,value] of [[config,'floating',true],[h,'enabled',true],[config,'docked',true],
  [h.photo,'active',true],[config,'paused',true],[h,'reducePeek',true],[document,'hidden',true],
  [config,'conserve',true],[config,'thermal',3],[config.experience,'quality','battery'],
  [config,'settingsOpen',true],[config.experience,'nestParallax',false]]){
  walk.before(actor,.02);
  assert.equal(events.at(-1),true);
  const prev=obj[key];
  obj[key]=value;
  walk.before(actor,.02);
  assert.equal(events.at(-1),false,key);
  assert.equal(actor.nestMotion,null);
  obj[key]=prev;
}
console.log('Nest tilt, bounded inertia, camera pivot, manual priority, curiosity and 12 pause paths passed.');
