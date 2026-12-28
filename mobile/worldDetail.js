import {smooth} from '../renderer/math.js';
import {gridDetail} from '../renderer/miniDetail.js';

// The room shares a pet with the nook and the overlay. Limit draws within
// the current buffers only. Never release/re-upload a coat during a pinch.
const cache=new WeakMap();
function details(root){
  let rows=cache.get(root);
  if(rows)return rows;
  rows={coats:[],grids:[]};
  root.traverse(o=>{
    const g=o.geometry;
    if(g?.userData.coat)rows.coats.push({geo:g,plan:g.userData.coat});
    else if(g?.userData.lattice)rows.grids.push(g);
  });
  cache.set(root,rows);
  return rows;
}
export class WorldDetail {
  roots=new Map();
  frame=0;
  begin(){this.frame++;}
  fit(actor,distance,screen,level){
    const root=actor?.avatar?.group||actor?.rig?.root;
    if(!root?.traverse)return;
    // Work in projected pixels at the actual rig height. The outside
    // lanes of the coat are interleaved across ears, back and paws.
    const px=actor.avatar.dimensions().height*screen/Math.max(1,distance);
    const max=[5,8,13,16][level]||16;
    const target=1+Math.round((max-1)*smooth(56,level>1?747:840,px));
    let row=this.roots.get(root);
    if(!row){
      row={rows:details(root),lanes:target};
      this.roots.set(root,row);
    }
    row.frame=this.frame;
    const coarse=px<([305,248,172,141][level]||141)+(row.coarse?36:0);
    if(row.coarse!==coarse){
      for(const geo of row.rows.grids)gridDetail(geo,coarse);
      row.coarse=coarse;
    }
    if(row.lanes<target)row.lanes=Math.min(target,row.lanes+2);
    else if(row.lanes>target)row.lanes=Math.max(target,row.lanes-2);
    for(const {geo,plan} of row.rows.coats){
      const count=plan.ends[row.lanes]*(geo.index?3*(plan.size-2):plan.size);
      const limit=geo.index?.count||geo.attributes.position.count;
      geo.drawRange.count=count>=limit?Infinity:count;
    }
  }
  finish(clear=false){
    for(const [root,row] of this.roots){
      if(!clear&&row.frame===this.frame)continue;
      for(const {geo} of row.rows.coats)geo.drawRange.count=Infinity;
      for(const geo of row.rows.grids)gridDetail(geo,!!root.userData.overlayGrids);
      this.roots.delete(root);
    }
  }
}
