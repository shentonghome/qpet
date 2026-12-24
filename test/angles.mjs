// Offline framing audit. Use --report to keep a sortable, local shot list.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import core from '../shared/petCore.js';
import {Matrix4, PerspectiveCamera, Vector3, Scene} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {Bed} from '../renderer/bedding.js';
import {PetAnimator} from '../renderer/animator.js';
import {lowestVertex} from '../renderer/rigBounds.js';
import {framePet,hitsPet} from '../renderer/framing.js';

const portrait=240/350;
const views=[
  ['desk',portrait,0,0], ['phone',390/825,0,0],
  ['right',portrait,Math.PI/2,0], ['back',portrait,Math.PI,.061],
  ['left',portrait,-Math.PI/2,.219], ['above',1.23,-.73,1.03],
  ['low',1,.72,-.39]
];
const report=process.argv.includes('--report');
// Slow verification pass with every strand at the desktop's actual density.
const full=process.argv.includes('--full');
const selected=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const out=[], faults=[];
let poses=0, actions=0;
const around=new Vector3();
const fixed=x=>Math.round(x*1000)/1000;
function lens([name,aspect,orbitYaw,orbitPitch]) {
  const cam=new PerspectiveCamera(26,aspect,.1,80),matrix=new Matrix4();
  return {name,cam,matrix,view:{orbitYaw,orbitPitch}};
}
function surface(observers,rig) {
  for (const l of observers) {
    l.cam.updateMatrixWorld(true);
    l.m=l.matrix.multiplyMatrices(l.cam.projectionMatrix,l.cam.matrixWorldInverse).elements;
    l.x1=l.y1=Infinity;
    l.x2=l.y2=-Infinity;
  }
  lowestVertex(rig,null,(x,y,z)=>{
    for(let i=0;i<observers.length;i++){
      const l=observers[i],m=l.m;
      const w=1/(x*m[3]+y*m[7]+z*m[11]+m[15]);
      const px=(x*m[0]+y*m[4]+z*m[8]+m[12])*w;
      const py=(x*m[1]+y*m[5]+z*m[9]+m[13])*w;
      if(px<l.x1)l.x1=px;
      if(px>l.x2)l.x2=px;
      if(py<l.y1)l.y1=py;
      if(py>l.y2)l.y2=py;
    }
  },full?1:7);
}
let seed=1436;
Math.random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
for (const {id} of core.BREEDS){
  if(selected.length&&!selected.includes(id))continue;
  const pet=buildPet(id,full?.245:.027),{rig}=pet;
  const scene=new Scene();
  scene.add(pet.group);
  const clock={t:0}, actor=()=>new PetAnimator(rig,pet,()=>clock.t);
  const list=Object.keys(actor().moves.actions);
  const base=out.length;
  const bed=new Bed(scene);
  for(const action of list){
    actions++;
    clock.t=0;
    const a=actor(), def=core.ACTIONS[action];
    const ms=Math.min(def?.dur||3200,14500);
    const observers=views.map(lens);
    bed.level=bed.quiet=0;
    a.play(action,ms,'',{mode:def?.kind||'once'});
    a.wanderDir=1;
    a.nextBlink=a.nextEar[0]=a.nextEar[1]=a.habits.next=1e6;
    const samples=['roll','hop','pounce','run','dance','belly_sun','glass_high','fortune','carried','keyboard'].includes(action)?
      [.135,.245,.36,.498,.627,.748,.886]:[.232,.518,.815];
    for(const u of samples){
      const stop=u*ms/1000;
      while(clock.t<stop-.00001){
        const dt=Math.min(.071,stop-clock.t);
        clock.t+=dt;
        a.update(dt);
        bed.update(a,dt,'auto');
        // The default view drives attention for this pass. Other orbits
        // measure the exact same pose, making differences comparable.
        for(let j=observers.length-1;j>=0;j--){
          const l=observers[j];
          framePet(l.cam,a,dt,l.view);
        }
      }
      assert.equal(a.action,action);
      poses++;
      surface(observers,rig);
      for(const l of observers){
        const {name,cam,view,x1,x2,y1,y2}=l;
        const head=rig.head.getWorldPosition(around).project(cam);
        const label=[id,action,u,name].join('/');
        assert.ok([x1,x2,y1,y2,head.x,head.y].every(Number.isFinite),label);
        assert.ok(hitsPet(cam,rig,head.x,head.y),label+' lost hit area');
        const width=(x2-x1)*.5,height=(y2-y1)*.5;
        const outer=Math.max(-x1,x2,-y1,y2);
        const attention=Math.max(Math.abs(head.x),Math.abs(head.y));
        let feet=0;
        for(const f of rig.legs)if(!f.tucked){
          const point=f.foot.getWorldPosition(new Vector3()).project(cam);
          feet=Math.max(feet,Math.abs(point.x),Math.abs(point.y));
        }
        const close=!!(a.lastPose.closeUp>.02 && (name==='desk'||name==='phone'||name==='low'));
        const size=Math.max(width*cam.aspect,height)/Math.min(1,cam.aspect);
        const item={id,action,u,view:name,outer:fixed(outer),size:fixed(size),head:fixed(attention),feet:fixed(feet),close,
          x:[fixed(x1),fixed(x2)],y:[fixed(y1),fixed(y2)],dist:fixed(view.dist)};
        out.push(item);
        if(attention>.886||(!close&&(feet>.977||outer>1.005||size<.51)))faults.push(item);
      }
    }
  }
  const rows=out.slice(base).filter(x=>!x.close);
  const high=rows.reduce((a,b)=>a.outer>b.outer?a:b);
  const low=rows.reduce((a,b)=>a.size<b.size?a:b);
  console.log(id,list.length,rows.length,'full views, outer',high.outer,high.action,high.view,'smallest',low.size,low.action,low.view);
  disposePet(pet);
}
assert.ok(out.length);
console.log({actions,poses,lenses:views.length,frames:out.length,flagged:faults.length});
if(report){
  fs.mkdirSync('dist',{recursive:true});
  fs.writeFileSync('dist/angle-report.json',JSON.stringify({out,faults}));
}else assert.equal(faults.length,0,JSON.stringify(faults.slice(0,4)));
