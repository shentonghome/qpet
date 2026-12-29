import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import {RollingBall} from '../mobile/rolling.js';
globalThis.QPetHabitat=H;
const {rollEnd,YarnGame}=await import('../mobile/yarn.js');
let count=0,moved=0;
function priorHome(kind){
  const layout=H.fresh(kind);
  const item=layout.items.find(f=>f.id===6);
  if(item)Object.assign(item,{type:'wool',q:0,x:.9,z:.95});
  else layout.items.push({type:'ball',q:0,x:.6,z:-2.9,id:6,color:1});
  Object.assign(layout.items.find(f=>f.id===30),{type:'ball',q:0});
  return layout;
}
for(const kind of ['cat','dog']){
  const layout=priorHome(kind);
  const space=new H.Floor(layout,.31);
  for(const item of layout.items.filter(f=>H.catalog[f.type].use==='ball')){
    const at=space.approach(space.anchor({x:0,z:0}),item).at(-1);
    const actor={at,space};
    for(let i=0;i<18;i++){
      const ball=new RollingBall(H.toyTrack(layout,item),item,at,.174);
      ball.flick(Math.sin(i*2)*4,Math.cos(i*2)*7);
      for(let tick=0;tick<45;tick++)ball.advance(.016);
      const pos=rollEnd(layout,ball,[actor]);
      count++;
      if(!pos)continue;
      moved++;
      assert.equal(item.id,pos.id);
      assert.equal(item.type,pos.type);
      assert.ok(H.valid(layout,pos));
      assert.ok(ball.track.clear(item,pos));
      const crowded=rollEnd(layout,ball,[actor,{at:{...pos,y:0},space}]);
      assert.ok(!crowded||H.gap(crowded,pos)>.44);
      const saved=structuredClone(layout);
      Object.assign(saved.items.find(f=>f.id===item.id),pos);
      const live=H.clean(saved,kind);
      assert.equal(layout.items.length,live.items.length);
      assert.ok(H.gap(live.items.find(f=>f.id===pos.id),pos)<.001);
      assert.equal(rollEnd(live,ball,[actor]),null,'moved furniture has authority');
      const gone={...layout,items:layout.items.filter(f=>f.id!==item.id)};
      assert.equal(rollEnd(gone,ball,[actor]),null);
    }
  }
}
assert.equal(count,72);
assert.ok(moved>count*.68);
const layout=priorHome('cat'),space=new H.Floor(layout,.29),item=layout.items.find(f=>f.type==='wool');
const at=space.approach(space.anchor({x:0,z:0}),item).at(-1),original={...item};
const ball=new RollingBall(H.toyTrack(layout,item),item,at,.174);
ball.flick(3,1);ball.advance(.11);
const ui={home:{layout,walk:{at,space}}};
const api={homeLayout:()=>structuredClone(layout),saveLayout:()=>false};
const settle=()=>YarnGame.prototype.settle.call({ball,api,ui});
settle();assert.deepEqual(item,original);
api.saveLayout=()=>true;settle();assert.ok(H.gap(item,original)>.01);
console.log('Room toys:',moved,'safe new positions from',count,'passes, storage, conflicts and save refusal checked.');
