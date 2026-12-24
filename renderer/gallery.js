// Only the heavy numeric buffers travel between threads. Materials, skeletons
// and event handlers stay in their own renderer and retain no Worker handles.
import {BufferAttribute, BufferGeometry} from './three.js';
import {buildPet, disposePet} from './petModel.js';

export function captureGeometry(id,density,outfit) {
  const parts=[], buffers=new Set();
  const pet=buildPet(id,density,outfit,{
    record(kind,m,n,geo,seed) {
      const attrs=Object.entries(geo.attributes).map(([key,attr])=>{
        // The eye builder replaces UV and position in-place after creating
        // the grid. Preserve the original surface before expressions deform it.
        const array=kind==='grid'?attr.array.slice():attr.array;
        buffers.add(array.buffer);
        return [key,array,attr.itemSize,attr.normalized];
      });
      const index=geo.index?.array;
      if(index)buffers.add(index.buffer);
      parts.push({kind,m,n,attrs,index,seed});
    }
  });
  disposePet(pet);
  return {parts,buffers:[...buffers]};
}
export function fromGeometry(id,density,outfit,parts) {
  let cursor=0;
  const pet=buildPet(id,density,outfit,{
    read(kind,m,n) {
      const part=parts[cursor++];
      if(!part || part.kind!==kind || part.m!==m || Math.abs(part.n-n)>1e-8)
        throw new Error('Pet geometry does not match model');
      const geo=new BufferGeometry();
      for(const [key,array,size,norm] of part.attrs)geo.setAttribute(key,new BufferAttribute(array,size,norm));
      if(part.index)geo.setIndex(new BufferAttribute(part.index,1));
      return {geo,seed:part.seed};
    }
  });
  if(cursor!==parts.length){ disposePet(pet);throw Error('Unclaimed companion geometry'); }
  return pet;
}

// One job in flight. A change of selection supersedes any queued prefetch.
export class PetGallery {
  constructor(density,limit=3) {
    this.density=density;
    this.limit=limit;
    this.cache=new Map();
    this.wanted=[];
    this.closed=false;
    this.active=null;
    this.startWorker();
  }
  startWorker(){
    try {
      const worker=this.worker=new Worker(new URL('./weaver.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{
        if(this.worker!==worker||this.closed)return;
        if(data.error || !this.pending || data.id!==this.pending.id)return this.fallback();
        try {
          if(this.wanted.some(b=>b.id===data.id)){
            const {id,outfit}=this.pending;
            this.commit(fromGeometry(id,this.density,outfit,data.parts));
          } else {clearTimeout(this.timeout);this.pending=null;}
        } catch { return this.fallback(); }
        this.pump();
      };
      worker.onerror=e=>{e.preventDefault();if(this.worker===worker)this.fallback();};
      worker.onmessageerror=()=>{if(this.worker===worker)this.fallback();};
    } catch {this.worker=null;}
  }
  fallback() {
    this.worker?.terminate();
    this.worker=null;
    clearTimeout(this.timeout);
    this.pending=null;
    this.pump();
  }
  select(choices,show) {
    this.wanted=choices.slice(0,this.limit);
    this.show=show;
    this.pump();
    // Don't put a new selection behind an unrelated prefetch. A short
    // grace period lets repeated arrow presses and reversals coalesce.
    clearTimeout(this.priority);
    const target=this.wanted[0], running=this.pending;
    if(this.worker&&running&&running!==target&&!this.cache.has(target.id)&&running.id!==target.id) {
      this.priority=setTimeout(()=>{
        if(this.closed||!this.worker||running!==this.pending||this.cache.has(target.id))return;
        clearTimeout(this.timeout);
        this.worker.terminate();
        this.pending=null;
        this.startWorker();
        this.pump();
      },74);
    }
  }
  trim(reserve) {
    while(this.cache.size+reserve>this.limit){
      const ids=[...this.cache.keys()].filter(id=>id!==this.active);
      const found=ids.find(id=>!this.wanted.some(b=>b.id===id))??ids[0];
      if(!found)break;
      disposePet(this.cache.get(found));
      this.cache.delete(found);
    }
  }
  commit(pet){
    clearTimeout(this.timeout);
    this.pending=null;
    this.cache.set(pet.breed,pet);
    this.trim(0);
  }
  pump(){
    if(this.closed||!this.wanted.length)return;
    const id=this.wanted[0].id;
    if(this.cache.has(id)&&this.active!==id) {
      const pet=this.cache.get(id);
      this.cache.delete(id);
      this.cache.set(id,pet);
      this.active=id;
      this.show(pet);
    }
    if(this.pending)return;
    clearTimeout(this.timeout);
    // Without worker support build only the current selection, after painting
    // the controls and never during an automatic background prefetch.
    const queue=this.worker?this.wanted:this.wanted.slice(0,1);
    const job=queue.find(b=>!this.cache.has(b.id));
    if(!job)return;
    this.trim(1);
    this.pending=job;
    if(this.worker){
      this.timeout=setTimeout(()=>this.fallback(),12000);
      this.worker.postMessage({id:job.id,density:this.density,outfit:job.outfit});
    } else {
      this.timeout=setTimeout(()=>{
        if(this.closed)return;
        if(job.id===this.wanted[0]?.id)this.commit(buildPet(job.id,this.density,job.outfit));
        else this.pending=null;
        this.pump();
      },32);
    }
  }
  close(){
    this.closed=true;
    clearTimeout(this.priority);
    clearTimeout(this.timeout);
    this.worker?.terminate();
    this.worker=this.pending=this.show=null;
    for(const pet of this.cache.values())disposePet(pet);
    this.cache.clear();
  }
}
