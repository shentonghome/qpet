const H=globalThis.QPetHabitat;
const {cellWidth:dx,cellDepth:dz}=H;
const round=n=>Math.round(n*100)/100;
const keyOf=p=>round(p.x)+','+round(p.z);
const translate=(c,tx,tz)=>({...c,x:round(c.x+tx),z:round(c.z+tz)});

// Each cell carries an index into the live plant list. A missing source
// means bare soil and a negative source identifies a previously lifted root.
export class FieldPlan {
  constructor(layout,info){
    this.layout=layout;
    this.cells=H.fields(layout).cells.map((c,source)=>({...c,source}));
    this.plants=info.plots;
    this.stored=info.roots||[];
    this.undo=[];
  }
  get dirty(){return this.undo.length>0;}
  get roots(){
    const used=new Set(this.cells.map(c=>c.source));
    const saved=[];
    for(const [i,p] of this.stored.entries())if(!used.has(-i-1))saved.push({...p,source:-i-1});
    for(const [i,p] of this.plants.entries())if(p.id&&!used.has(i))saved.push({...p,source:i});
    return saved;
  }
  get fields(){return H.fields({field:this.cells});}
  plant(source){return source<0?this.stored[-source-1]:this.plants[source];}
  change(cells){
    if(cells===this.cells)return;
    // Each entry represents an entire stroke, so one undo reverses a sweep.
    this.undo.push(this.cells);
    if(this.undo.length>40)this.undo.shift();
    this.cells=cells;
  }
  revert(){if(this.undo.length)this.cells=this.undo.pop();}
  near(p,cells=this.cells){
    let best,dist=1.9;
    for(const c of cells){
      const d=Math.max(Math.abs(c.x-p.x)/dx,Math.abs(c.z-p.z)/dz);
      if(d<dist){best=c;dist=d;}
    }
    // Independently created beds must line up when joined later. Keep
    // the three old grids only where there is already a bed to snap to.
    return best||{x:3.42,z:5.89};
  }
  cell(p,a){return {x:round(a.x+Math.round((p.x-a.x)/dx)*dx),z:round(a.z+Math.round((p.z-a.z)/dz)*dz)};}
  begin(p,mode,group,root){
    const a=this.near(p),origin=this.cell(p,a),clicked=this.cells.findIndex(c=>keyOf(c)===keyOf(origin));
    const bed=mode==='move'&&this.fields.gardenBeds.find(b=>b.slots.includes(clicked));
    this.stroke={mode,group,root,origin,base:this.cells,target:new Map(),bed,last:origin};
    return this.extend(p);
  }
  extend(p){
    const {mode,group,root,origin,base,target,bed,last}=this.stroke;
    let q=this.cell(p,origin);
    if(mode==='move'&&bed){
      const rest=base.filter((_,i)=>!bed.slots.includes(i));
      const anchor=this.near(p,rest);
      if(rest.includes(anchor))q=this.cell(p,anchor);
    }
    if(this.preview&&q.x===last.x&&q.z===last.z)return this.preview;
    const invalid=[],check=(c,cells)=>{
      const reason=cells.length>=H.fieldLimit?'limit':H.fieldReason(this.layout,c,cells);
      if(reason)invalid.push({...c,reason});
      return !reason;
    };
    const marked=new Set();
    let cells=base;
    if(mode==='move'){
      if(!bed)return this.preview={cells,invalid:[{...q,reason:'pick'}],marked};
      const shift=bed.slots.map(i=>translate(base[i],q.x-origin.x,q.z-origin.z));
      const rest=base.filter((_,i)=>!bed.slots.includes(i));
      for(const c of shift){check(c,rest);marked.add(keyOf(c));}
      if(!invalid.length&&(q.x!==origin.x||q.z!==origin.z)){
        cells=base.slice();
        bed.slots.forEach((i,j)=>cells[i]=shift[j]);
      }
    }else{
      if(mode==='box'){
        target.clear();
        const cols=Math.round(Math.abs(q.x-origin.x)/dx),rows=Math.round(Math.abs(q.z-origin.z)/dz);
        for(let i=0;i<=Math.min(48,cols);i++)for(let j=0;j<=Math.min(34,rows);j++){
          const c=translate(origin,Math.sign(q.x-origin.x)*i*dx,Math.sign(q.z-origin.z)*j*dz);
          target.set(keyOf(c),c);
        }
      }else if(mode==='root'){
        target.clear();target.set(keyOf(q),q);
      }else{
        const n=Math.min(160,Math.max(1,Math.ceil(Math.max(Math.abs(q.x-last.x)/dx,Math.abs(q.z-last.z)/dz))));
        for(let i=0;i<=n;i++){
          const c=this.cell({x:last.x+(q.x-last.x)*i/n,z:last.z+(q.z-last.z)*i/n},origin);
          target.set(keyOf(c),c);
        }
      }
      if(mode==='erase'){
        const kept=base.filter(c=>!target.has(keyOf(this.cell(c,origin))));
        if(kept.length!==base.length)cells=kept;
      }else{
        const active=new Map(base.map((c,i)=>[keyOf(c),i]));
        for(const [key,p] of target){
          const i=active.get(key),source=mode==='root'?root.source:undefined;
          const c=source==null?{...p,group}:{...p,group:root.group,source};
          if(i!=null){
            if(base[i].group===c.group&&mode!=='root')continue;
            if(this.plant(base[i].source)?.id){invalid.push({...p,reason:'planted'});continue;}
            if(cells===base)cells=base.slice();
            cells[i]=c;
          }else if(check(c,cells)){
            if(cells===base)cells=base.slice();
            cells.push(c);
          }else continue;
          marked.add(key);
        }
      }
    }
    this.stroke.last=q;
    return this.preview={cells,marked,invalid};
  }
  finish(){
    if(this.preview)this.change(this.preview.cells);
    this.cancel();
  }
  cancel(){this.stroke=null;this.preview=null;}
}
export {keyOf};
