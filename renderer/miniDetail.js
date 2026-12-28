import {BufferAttribute} from './three.js';

// The sampled skin is in area order. Pack whole curved locks into sixteen
// interleaved groups at generation, writing each vertex exactly once. Any
// prefix of groups covers the whole animal, from the ears down to the paws.
const grids=new WeakMap();
const coats=new WeakMap();
const order=[0,8,4,12,2,10,6,14,1,9,5,13,3,11,7,15];

export function coatPlan(count,size){
  const slots=new Uint32Array(16),ends=[0];
  let used=0;
  for(const lane of order){
    slots[lane]=used;
    used+=Math.floor((count+15-lane)/16);
    ends.push(used);
  }
  return {slots,ends,size};
}

function view(attribute,count){
  const {array,itemSize,normalized}=attribute;
  return new BufferAttribute(array.subarray(0,count*itemSize),itemSize,normalized);
}

// drawRange alone still uploads the complete fur to the GPU. Release
// previous WebGL buffers before switching to shorter views of the very
// same typed arrays. Keep full contact data, animation and CPU mesh.
function trim(geo,lanes){
  const plan=geo.userData.coat;
  if(!plan)return;
  let saved=coats.get(geo);
  if(!saved){
    if(lanes===16)return;
    saved={lanes:16,index:geo.index,attributes:geo.attributes};
    coats.set(geo,saved);
  }
  if(saved.lanes===lanes)return;
  geo.dispose();
  const count=plan.ends[lanes];
  if(lanes===16){
    geo.attributes=saved.attributes;
    geo.setIndex(saved.index);
  }else{
    const attrs={};
    for(const name in saved.attributes)attrs[name]=view(saved.attributes[name],count*plan.size);
    geo.attributes=attrs;
    if(saved.index)geo.setIndex(view(saved.index,count*3*(plan.size-2)));
  }
  geo.boundingSphere=geo.boundingBox=null;
  saved.lanes=lanes;
}

function lattice(geo){
  const {m,n,reverse}=geo.userData.lattice;
  const index=geo.index.array,width=m+1;
  const count=6*Math.ceil(m/2)*Math.ceil(n/2);
  const coarse=new index.constructor(count);
  let k=0;
  for(let j=0;j<n;j+=2){
    const bottom=Math.min(j+2,n)*width;
    for(let i=0;i<m;i+=2){
      const a=j*width+i,b=bottom+i,span=Math.min(2,m-i);
      coarse[k++]=a;
      coarse[k++]=reverse?b:a+span;
      coarse[k++]=reverse?a+span:b;
      coarse[k++]=a+span;
      coarse[k++]=reverse?b:b+span;
      coarse[k++]=reverse?b+span:b;
    }
  }
  return {original:index.slice(0,count),coarse,active:false};
}

// Both a tiny overlay and a distant animal in a room can use the short
// grid. They share this record so either view can restore the full indices.
export function gridDetail(geo,coarse){
  let saved=grids.get(geo);
  if(!saved&&coarse){saved=lattice(geo);grids.set(geo,saved);}
  if(!saved||coarse===saved.active)return;
  const indices=coarse?saved.coarse:saved.original;
  geo.index.array.set(indices);
  geo.index.needsUpdate=true;
  geo.setDrawRange(0,coarse?indices.length:Infinity);
  saved.active=coarse;
}

export function miniDetail(pet,floating,quality,width,conserve=false){
  if(!pet?.group)return;
  const lanes=!floating?(quality==='battery'?7:quality==='auto'?13:quality==='fine'?15:16):conserve||quality==='battery'?3:
    quality==='ultra'?13:quality==='fine'?9:width>190?7:width>120?6:4;
  const coarse=floating&&(conserve||quality!=='ultra');
  const key=lanes+'-'+Number(coarse);
  pet.group.userData.overlayGrids=coarse;
  if(pet.miniKey===key)return;
  pet.miniKey=key;
  pet.group.traverse(node=>{
    const geo=node.geometry;
    if(!geo)return;
    if(node.userData.fur)trim(geo,lanes);
    else if(geo.userData.lattice)gridDetail(geo,coarse);
  });
}
