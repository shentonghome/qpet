// Only compact, furniture-relative memories are saved. No Three.js objects,
// animation clocks, footprints or free-form coordinates cross the bridge.
(function(root,make){
  if(typeof module==='object'&&module.exports)module.exports=make(require('./catalog'));
  else root.QPetTraces=make(root.QPetCatalog);
})(globalThis,function(catalog){
'use strict';
const soft=new Set(['sofa','bed','nest','cushion','bench','tree','rug','mat','round','tent','box']);
const ledges=new Set([...soft,'desk','table','books','lamp','hearth']);
const catOnly=new Set(['tree','desk','table','books']);
const corners={
  siamese:['table','rug'],british:['sofa','rug'],orange:['mat','nest'],american:['box','books'],
  calico:['cushion','sofa'],tuxedo:['box','round'],ragdoll:['bed','nest'],devon:['tree','desk'],
  husky:['bench','mat'],golden:['rug','nest'],bichon:['nest','sofa'],collie:['round','rug'],
  samoyed:['tent','cushion'],shiba:['nest','bench'],yorkie:['sofa','bed']
};
function clean(data,layout){
  if(!data||typeof data!=='object')return;
  const items=new Map(layout.items.map(item=>[item.id,item]));
  const traces={};
  // Iterate known IDs, never untrusted keys. A stored item must still be
  // there and have the same type, even when the editor reuses its ID.
  for(const {id:breed,species} of catalog.breeds){
    if(!Object.hasOwn(data,breed))continue;
    const row=data[breed];
    if(!row||typeof row!=='object')continue;
    const out={};
    for(const kind of ['fur','scratch','toy']){
      const source=row[kind];
      if(!Array.isArray(source)||kind==='scratch'&&species!=='cat')continue;
      const list=[];
      for(const mark of source.slice(0,8)){
        const f=items.get(mark?.id);
        if(!f||f.type!==mark.type||!Number.isInteger(mark.n)||mark.n<1||
          species!=='cat'&&catOnly.has(f.type))continue;
        if(kind==='scratch'?f.type!=='tree':!(kind==='fur'?soft:ledges).has(f.type))continue;
        if(list.some(m=>m.id===f.id))continue;
        list.push({id:f.id,type:f.type,n:Math.min(4,mark.n)});
        if(list.length===(kind==='fur'?3:1))break;
      }
      if(list.length)out[kind]=list;
    }
    if(Object.keys(out).length)traces[breed]=out;
  }
  if(Object.keys(traces).length)return traces;
}
function note(layout,breed,item,action){
  if(!item||!Object.hasOwn(catalog.byId,breed)||!layout.items.some(f=>f.id===item.id&&f.type===item.type))return;
  const cat=catalog.byId[breed].species==='cat';
  const add=(kind,site)=>{
    const row=((layout.traces||={})[breed]||={});
    const list=row[kind]||[];
    const n=list.find(m=>m.id===site.id&&m.type===site.type)?.n||0;
    row[kind]=[{id:site.id,type:site.type,n:Math.min(4,n+1)},...list.filter(m=>m.id!==site.id)].slice(0,kind==='fur'?3:1);
  };
  if(item.type==='tree'&&cat)add('scratch',item);
  if(soft.has(item.type)&&(cat||item.type!=='tree'))add('fur',item);
  // A personal lovie always belongs to the pet. Its resting spot follows
  // its own preferences. Never relocate or consume the owner's furniture.
  const liked=layout.likes?.[breed]||{},preferred=corners[breed]||[];
  const home=layout.traces?.[breed],returning=home?.fur?.find(f=>f.id===item.id)?.n>=2;
  if(['ball','wool','pomBall','basket'].includes(item.type)||action==='lovie'||(!home?.toy&&returning&&preferred.includes(item.type))){
    let best=-Infinity,spot;
    for(const f of layout.items){
      if(!ledges.has(f.type)||!cat&&catOnly.has(f.type))continue;
      const rank=preferred.indexOf(f.type);
      const visits=layout.memories?.[breed]?.places?.find(p=>p.id===f.id)?.n??liked[f.type]??0;
      const score=(rank<0?0:6-2*rank)+Math.min(9,visits)+
        (action==='lovie'&&f.id===item.id?20:0)-Math.hypot(f.x-item.x,f.z-item.z)*.08;
      if(score>best){best=score;spot=f;}
    }
    if(spot)add('toy',spot);
  }
}
function tidy(layout,breed){
  if(!layout.traces||!Object.hasOwn(layout.traces,breed))return false;
  delete layout.traces[breed];
  if(!Object.keys(layout.traces).length)delete layout.traces;
  return true;
}
return {clean,note,tidy};
});
