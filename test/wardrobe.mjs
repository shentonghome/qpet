// Exercise each head attachment on every rig. The same clip can settle on
// opposite cheeks, so test both a rollover and the warm-room sleep blend.
import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import {Matrix4, Scene, Vector3, PerspectiveCamera} from '../renderer/three.js';
import {buildPet,disposePet} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {framePet} from '../renderer/framing.js';
import {Accessories} from '../renderer/accessories.js';

const outfits=[{head:'bow',neck:'off'},{head:'flower',neck:'moon'},{head:'wreath',neck:'plain'},
  {head:'butterfly',neck:'honey'},{head:'tiara',neck:'sapphire'},{head:'tiara',neck:'camellia'}];
const rimPoint=new Vector3(), project=new Matrix4();
let samples=0, discs=0, worst=0;
let seed=375;
Math.random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
for(const {id,species} of core.BREEDS)for(const outfit of outfits) {
  const pet=buildPet(id,.014,outfit),{rig}=pet;
  const scene=new Scene();
  scene.add(pet.group);
  const {ornament,heart}=rig;
  assert.equal(rig.S.outfit.head,outfit.head);
  assert.ok(ornament && ornament.parent===rig.head);
  assert.equal(heart.parent===ornament,['off','plain'].includes(outfit.neck),id+' heart on visible attachment');
  const start=ornament.scale.x;
  let t=0;
  const a=new PetAnimator(rig,pet,()=>t);
  function advance(dt){
    t+=dt;
    a.update(dt);
    ornament.updateWorldMatrix(true,true);
    const label=[id,outfit.head,a.action,t.toFixed(2)].join(' ');
    assert.ok(ornament.scale.x>=start*.55 && ornament.scale.x<=start,label);
    // The extrema of each attachment's rigid mesh, not the fur shader.
    for(const part of ornament.children){
      if(!part.visible)continue;
      const pos=part.geometry.attributes.position;
      const m=part.matrixWorld.elements;
      const y=m[13];
      if(y>.62)continue;
      for(let i=0;i<pos.count;i++){
        const level=y+m[1]*pos.getX(i)+m[5]*pos.getY(i)+m[9]*pos.getZ(i);
        assert.ok(level>=-.002,label+' past floor '+level);
      }
    }
    samples++;
  }
  a.play('roll',4400);
  for(let i=0;i<86;i++)advance(.05);
  a.setModifiers({sleeping:true,sleepSeed:0},{size:1},{awake:0,cold:1});
  a.play('sleep',360000,'',{enterSleep:true});
  for(let i=0;i<45;i++)advance(.12);
  advance(78);
  a.vitals.cold=0;
  a.vitals.hot=1;
  for(let i=0;i<110;i++)advance(.11);
  a.setModifiers({sleeping:false},{size:1},{awake:1});
  a.play('sit',8000);
  for(let i=0;i<40;i++)advance(.09);
  assert.equal(ornament.scale.x,start,id+' hair clip did not recover');
  if(species==='dog'&&outfit.head==='bow'){
    const props=new Accessories(scene,true);
    const lenses=[0,1.3,-1.3,Math.PI,.52,-.34].map((orbitYaw,i)=>({
      view:{orbitYaw,orbitPitch:i===5?.78:0}, camera:new PerspectiveCamera(26,i===4?.475:240/350,.1,80)
    }));
    a.play('play',6500);
    for(let f=0;f<124;f++){
      advance(.05);
      for(const {camera,view} of lenses){
        framePet(camera,a,.05,view);
        props.update(a,camera);
        const {g,rim}=props.current;
        if(g.scale.x<.01)continue;
        rim.updateWorldMatrix(true,false);
        project.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(rim.matrixWorld);
        const pos=rim.geometry.attributes.position;
        for(let j=0;j<pos.count;j+=3){
          rimPoint.fromBufferAttribute(pos,j).applyMatrix4(project);
          const p=Math.max(Math.abs(rimPoint.x),Math.abs(rimPoint.y));
          worst=Math.max(p,worst);
          assert.ok(p<=1.005,id+' disc cropped at '+[f,view.orbitYaw,p].join('/'));
        }
        discs++;
      }
    }
    props.dispose();
  }
  disposePet(pet);
}
console.log('Attachment, floor and disc checks passed.',{samples,discs,worst});
