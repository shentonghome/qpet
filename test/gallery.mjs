import assert from 'node:assert/strict';
import {captureGeometry,fromGeometry} from '../renderer/gallery.js';
import {buildPet,disposePet,PET_MODELS} from '../renderer/petModel.js';
import {PetAnimator} from '../renderer/animator.js';
import {miniDetail} from '../renderer/miniDetail.js';

// Compare the actual moving vertices including eyelids, tongues and nose
// pigment. A non-empty screen alone doesn't catch an eye that shrank.
const data=p=>{
  const out=[];
  p.group.traverse(o=>{
    if(!o.geometry)return;
    for(const [key,attr] of Object.entries(o.geometry.attributes))out.push([key,attr.array]);
  });
  return out;
};
// A trimmed attribute is a view of the original buffer. Byte equality alone
// misses a worker that restores the whole coat but loses its draw plan.
function miniCoats(p){
  miniDetail(p,true,'auto',88);
  const coats=[];
  p.group.traverse(o=>{
    if(!o.userData.fur)return;
    const {attributes,index,userData}=o.geometry;
    coats.push({plan:userData.coat,vertices:attributes.position.count,indices:index?.count});
  });
  return coats;
}
for(const breed of Object.keys(PET_MODELS)) {
  const outfit={head:'bow',neck:'star',color:'#ac4572'};
  const t=performance.now();
  const density=.034;
  const {parts,buffers}=captureGeometry(breed,density,outfit);
  const work=performance.now()-t;
  const transferred=structuredClone(parts,{transfer:buffers});
  assert.equal(buffers[0].byteLength,0);
  const start=performance.now();
  const ready=fromGeometry(breed,density,outfit,transferred);
  const mount=performance.now()-start;
  const direct=buildPet(breed,density,outfit);
  let at=0;
  const actors=[ready,direct].map(p=>{
    const a=new PetAnimator(p.rig,p,()=>at);
    a.nextLight=a.nextBlink=Infinity;
    a.hour=17;a.nextEar=[Infinity,Infinity];
    a.play('sit',6000,'',{mode:'hold'});
    return a;
  });
  for(let i=0;i<8;i++){at+=.05;for(const a of actors)a.update(.05);}
  const a=data(ready),b=data(direct);
  assert.equal(a.length,b.length);
  for(const [i,[key,array]] of a.entries()){
    const other=b[i][1];
    assert.equal(key,b[i][0]);
    assert.ok(Buffer.from(array.buffer).equals(Buffer.from(other.buffer)),breed+' '+i+' '+key+' differs');
  }
  const expected=miniCoats(direct);
  assert.ok(expected.some(c=>c.plan&&c.vertices<c.plan.size*c.plan.ends[16]),breed+' coat did not shrink');
  assert.deepEqual(miniCoats(ready),expected,breed+' worker mini coat differs');
  console.log(breed,'generate',Math.round(work),'ms, mount',Math.round(mount),'ms');
  disposePet(ready);disposePet(direct);
}
