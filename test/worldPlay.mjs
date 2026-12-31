import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import {PerspectiveCamera,Vector3} from '../renderer/three.js';
import {ThrowStation} from '../mobile/throwStation.js';
import {workAt,sweep,startHarvest} from '../mobile/gardenBrush.js';
globalThis.QPetHabitat=H;
const {discoveries}=await import('../mobile/gardenFinds.js');
const {pullAim,flight}=await import('../mobile/toss.js');
// A lifted ripe marker can be nearer the preceding crop than its own soil.
for(const pitch of [32,53,120]){
  const lift=Math.min(34,pitch*.46);
  const points=Array.from({length:6},(_,slot)=>{
    const groundY=80+Math.floor(slot/3)*pitch;
    return [slot,{cx:40+60*(slot%3),groundY,cy:groundY-lift,ready:true}];
  });
  for(const [i,b] of points){
    assert.equal(startHarvest(points,b.cx,b.groundY),undefined);
    const start=startHarvest(points,b.cx,b.cy-2);
    assert.equal(start.slot,i);
    assert.equal(b.cy-2+start.lift,b.groundY);
    b.ready=false;
    assert.equal(startHarvest(points,b.cx,b.cy),undefined);
  }
}
let launches=0;
for(const [width,height] of [[390,844],[844,390],[760,520]])for(const deck of [0,1]){
  const camera=new PerspectiveCamera(26,width/height,.1,500);
  const track={deck,free:()=>true,clear:()=>true};
  const post=new ThrowStation({x:0,z:0},-.43,track,camera),view={};
  for(let i=0;i<16;i++){
    view.orbitYaw=i*Math.PI/8;
    post.update(view);
    const point=post.releasePoint(track,.05);
    const distance=post.distance*Math.cos(post.pitch);
    const eye=new Vector3(distance*Math.sin(post.yaw),Math.sin(post.pitch)*post.distance,distance*Math.cos(post.yaw)).add(post.target);
    assert(eye.distanceTo(post.eye)<1e-6);
    camera.position.copy(eye);camera.lookAt(post.target);camera.updateMatrixWorld();
    const ball=new Vector3(point.x,point.y+3*deck+.05,point.z).project(camera);
    assert(Math.abs(ball.x)<1e-6&&ball.y<0&&ball.y>-.6);
    const yaw=post.yaw;
    post.update({...view,orbitYaw:2,orbitPitch:-.9},true);
    assert.equal(yaw,post.yaw);
    for(const dx of [0,-45])for(const deg of [0,27,62]){
      const aim=pullAim(dx,110,yaw,width,height,deg);
      const side=aim.x*Math.cos(yaw)-aim.z*Math.sin(yaw);
      assert(dx?side>.2:Math.abs(side)<1e-6);
      assert(-aim.x*Math.sin(yaw)-aim.z*Math.cos(yaw)>.89);
      const args=['ball',point,aim,track,{windSpeed:17,windDirection:230}];
      const plan=flight(...args);
      assert.deepEqual(plan,flight(...args));
      assert.equal(plan.final.deck||0,deck);
      launches++;
    }
  }
  post.close();assert.equal(camera.fov,26);assert.equal(camera.near,.1);
}
const plants=[{id:'carrot',start:23,ready:true},{id:'pumpkin',ready:true},{id:'carrot',canWater:true},{},{}].map(p=>({group:'crop',...p}));
plants.push({group:'flower',id:'daisy',ready:true});
for(const [op,group,expected] of [['water','crop',[2]],['plant','crop',[3,4]],['harvest','crop',[0,1]],['prune','flower',[5]]]){
  const brush={op,group,seen:new Set(),id:'pumpkin'};
  const jobs=[],a={x:-50,y:0},b={x:750,y:0};
  const check=x=>{const job=workAt(brush,plants,Math.floor(x/100));if(job)jobs.push(job);};
  sweep(a,b,check);sweep(b,a,check);
  assert.deepEqual(jobs.map(j=>j.slot),expected);
  if(op==='harvest')assert.deepEqual(jobs.map(j=>j.id),['carrot','pumpkin']);
}
const info={plots:plants,pots:[{id:'daisy',item:51,canWater:true,dry:true}],recipes:[],kind:'cat'};
const layout={items:[{id:51,x:4,z:5}]};
const check=()=>discoveries(info,layout,{x:4,z:6},{stats:{fullness:60}});
assert.equal(check().length,4);
info.pots[0].dry=false;
assert.equal(check().length,3);
plants[0].id=null;plants[5].faded=true;
assert.equal(check().length,1);
console.log(launches,'directed releases, fixed eye and locked bearing, two floors, four garden tools, stale reminders passed');
