import assert from 'node:assert/strict';
import H from '../shared/habitat.js';
import * as T from '../renderer/three.js';
globalThis.QPetHabitat=H;
const {ToyContacts,pawHit}=await import('../mobile/toyContacts.js');
const {Journey}=await import('../mobile/journey.js');
const point=(x,z,y=0)=>({x,z,y,...(y===3?{deck:1}:{})});
const gap=(a,b)=>H.gap(a,b);
const gait={walkHz:1.8,stride:1.46,runHz:2.61,sprint:2.13};
const actor={moves:{gait},avatar:{dimensions:()=>({step:.22,height:.65})}};
const at=(x,z)=>point(x,z);
assert(Math.abs(pawHit(at(-2,0),at(2,0),at(2,0),at(-2,0),.4)-.45)<1e-6);
assert.equal(pawHit(at(-2,0),at(2,0),point(0,0,3),point(0,0,3),.4),null);
assert.equal(pawHit(point(0,-1,1),point(0,1,1),at(0,0),at(0,0),.4),null);
assert.equal(pawHit(at(.1,0),at(.2,0),at(0,0),at(0,0),.4),null);
assert(pawHit(point(0,0,1.3),at(0,0),at(0,0),at(0,0),.4)>.5);

function fixture(type='ball',r=.29,deck=0,at=point(0,0),more=[]){
  const plan=H.blueprint.preset('cat',true);
  if(deck){
    plan.stairs={x:-5,z:-3,q:0};
    plan.decks[1].tiles=plan.decks[0].tiles;
  }
  const layout={...H.fresh('cat'),plan,items:[]};
  const item={id:1,type,x:at.x,z:at.z,q:0,color:1,...(deck?{deck:1}:{})};
  layout.items.push(item,...more);
  const saved=structuredClone(layout);
  const walk=new Journey(layout,r),home={layout,walk,age:0,tools:{},company:{others:[]}};
  const group=new T.Group(),spindle=new T.Group();
  spindle.name='rolling';group.add(spindle);
  const furniture=new Map([[item.id,group]]);
  home.world={furniture,position(f){furniture.get(f.id)?.position.set(f.x,H.baseY(f),f.z);}};
  home.world.position(item);
  home.api={
    homeLayout:()=>structuredClone(saved),
    saveLayout:draft=>{
      assert(draft.items.every(f=>H.valid(draft,f)),JSON.stringify(draft.items));
      home.writes=(home.writes||0)+1;
      Object.assign(saved,draft);return true;
    }
  };
  walk.at=point(at.x,at.z-1.09,deck*3);
  const c=new ToyContacts(home);
  function other(p){
    const w=new Journey(layout,.27);
    w.at=p;home.company.others.push({walk:w});
    return w;
  }
  function frame(dt=1/60,advance=true){
    home.age+=dt;c.tick(dt);
    if(advance)for(const w of c.walkers)w.advance(actor,dt);
  }
  function run(seconds=5,dt=1/60,check){
    for(let t=0;t<seconds;t+=dt){
      frame(dt);check?.();
    }
  }
  return {home,c,walk,item,layout,saved,group,spindle,other,frame,run};
}
let routes=0;
for(const type of ['ball','wool','pomBall','fetchBall']){
  for(const [r,dt,deck] of [[.19,1/90,0],[.36,.089,0],[.27,1/51,1]]){
    const f=fixture(type,r,deck),{walk,item,c,home,saved,group,spindle}=f;
    const end=point(0,1.2,deck*3),begin={...item};
    let arrived=false,closest=1;
    assert(walk.follow(end,null,null,'cat',()=>arrived=true,{swift:true}));
    f.run(6,dt,()=>{
      const b=c.active.get(1)||item;
      closest=Math.min(closest,gap(walk.at,b));
      assert(closest>=r+H.catalog[type].w*.5-.001,JSON.stringify({closest,r,type,dt}));
      assert(Math.abs(group.position.y-3*deck)<.028);
    });
    assert(arrived,JSON.stringify({type,dt,deck,w:walk.at,to:end,b:group.position,s:walk.sequence}));
    assert(gap(end,walk.at)<.001&&gap(item,begin)>.19);
    assert(home.writes>0&&home.writes<5,'commit at rest, never each tick');
    assert(!c.active.size&&gap(saved.items[0],item)<1e-6);
    assert(Math.abs(spindle.quaternion.x)>.001||Math.abs(spindle.quaternion.z)>.001);
    assert.equal(H.deckOf(saved.items[0]),deck);
    routes++;
  }
}
// A visitor moves the same physical toy. A second pet behind the ball
// receives no overlap from an impulse, even at a low update rate.
{
  const f=fixture('pomBall'),w=f.other(point(0,-.534));
  f.walk.at=point(0,.95);
  f.frame();
  assert(w.contacts===f.c&&f.walk.contacts===f.c);
  assert(w.contacts.cross(w,point(0,-.411),.082));
  f.run(3,.078,()=>{
    assert(gap(f.group.position,f.walk.at)>=.29+.16-.001);
    assert(gap(f.group.position,w.at)>=.27+.16-.001);
  });
  assert(f.item.z>.1);
}
// A ball on the floor must not push a walker, or a ball, upstairs.
{
  const f=fixture('ball',.29,1);
  f.frame();f.walk.at=point(0,-.491);
  assert(f.c.cross(f.walk,point(0,.4),.09));assert(!f.c.active.size);
  f.item.y=.87;f.item.on=12;
  f.frame();f.walk.at=point(0,-.491,3);
  assert(f.c.cross(f.walk,point(0,.4,3),.09));assert(!f.c.active.size);
}
// A suspended game moves the toy to the saved spot. A mouth-held prop
// and the invisible furniture at its former anchor are not obstacles.
{
  const f=fixture('fetchBall');
  f.home.retrieve={idle:{x:1,z:0,id:'ball',size:{radius:.12,bottom:.12},item:f.item}};
  f.frame();
  f.walk.at=point(0,-.45);assert(f.c.cross(f.walk,point(0,.48),.09));
  f.walk.at=point(1,-.45);assert(!f.c.cross(f.walk,point(1,.48),.09));
  f.home.retrieve={active:true,world:true,item:f.item,held:1,point:point(1,0)};
  f.frame();assert(f.c.cross(f.walk,point(1,.48),.09));
  assert(!f.c.active.size&&!f.home.writes);
}
// A high crossing keeps its momentum. A low hop over a ball becomes
// a safe approach and a nudge, rather than landing a paw inside it.
{
  const f=fixture('ball');
  f.frame();
  const step={mode:'leap',skip:true};
  assert(f.c.launch(f.walk,step,.016,[point(0,-.71,.84),point(0,.71,.84),point(0,1.01)]));
  assert(!f.c.launch(f.walk,step,.016,[point(0,-.12,.09),point(0,.14,.08)]));
  assert.equal(step.mode,'walk');
}
// The wall steals the forward roll. Turn the ball aside or wait, but
// never put feet or toys across the front wall of the house.
{
  const f=fixture('ball',.32,0,point(4,3.31));
  const target=point(4,3.16);
  assert(f.walk.follow(target));
  f.run(5,.071,()=>{
    assert(f.group.position.z<3.36);assert(f.walk.at.z<3.3);
    assert(gap(f.group.position,f.walk.at)>.499);
  });
  assert(!f.walk.moving);
}
for(const kind of ['fetchBird','fetchDisc']){
  const f=fixture(kind),goal=point(0,1.1),start=point(0,-1.07);
  assert(f.walk.space.clear(start,goal),'a loose prop has no phantom static obstacle');
  f.walk.at={...start};let followed=false;
  assert(f.walk.follow(goal,null,null,'dog',()=>followed=true));
  let width=0;
  f.run(6,1/60,()=>{
    width=Math.max(width,Math.abs(f.walk.at.x));
    assert(gap(f.walk.at,f.item)>.29+H.catalog[kind].w*.5);
  });
  assert(followed&&width>.43,'walk around a grounded toy');
  f.home.retrieve={active:true,world:true,item:f.item,held:1,point:point(.4,.4)};
  assert(f.walk.follow(start));
  f.run(5,1/60,()=>assert(Math.abs(f.walk.at.x)<.002,'a carried toy must leave no invisible footprint'));
  assert(gap(f.walk.at,start)<.001);
}
{
  const f=fixture('wool');
  f.home.game={group:f.group,active:true,ball:{item:f.item}};
  f.frame();assert.equal(f.c.toys.length,0);
  f.home.game={};f.frame();assert.equal(f.c.toys.length,1);
  const guest=f.other(point(.69,0));
  f.frame();
  assert(!f.c.scripted(f.item,{x:.37,z:0}),'do not bat the ball into a visitor');
  guest.at=point(.69,0,3);assert(f.c.scripted(f.item,{x:.27,z:0}));
}
{
  const f=fixture('ball');
  f.frame();f.walk.at=point(0,-.512);
  assert(f.c.cross(f.walk,point(0,-.46),.062));
  f.c.flush();
  assert.equal(f.c.active.size,0);assert.equal(f.home.writes,1);
  assert.equal(f.item.z,f.saved.items[0].z);
  assert(f.item.z>.01,'leaving during a nudge saves its safe landing once');
  f.c.flush();assert.equal(f.home.writes,1);
}
// A temporarily unavailable save destination must never cause one write
// per animation frame when a toy is reserved or the build menu opens.
{
  const f=fixture('ball');
  f.frame();f.walk.at=point(0,-.512);
  assert(f.c.cross(f.walk,point(0,-.46),.062));
  let attempts=0;
  f.home.api.saveLayout=()=>{attempts++;return false;};
  f.home.trip={item:f.item.id};
  f.run(10,1/60);
  assert.equal(attempts,3);
  f.home.tools.open=true;f.run(3,1/60);
  assert.equal(attempts,4,'flush only once on opening the build menu');
}
{
  const f=fixture('ball');
  f.walk.at=point(0,-.51);f.frame();
  f.home.trip={item:1};
  f.frame();
  assert.equal(f.c.cross(f.walk,point(0,-.46),.055),false);
  assert.equal(f.c.active.size,0);
  f.home.trip=null;f.frame();
  assert(f.c.cross(f.walk,point(0,-.46),.055));
  const before={...f.item};
  f.home.api.saveLayout=()=>false;f.c.flush();
  assert.deepEqual(f.item,before);
  let done;
  f.home.api.saveLayout=()=>new Promise(resolve=>done=resolve);
  f.c.flush();assert.equal(typeof done,'function');
  f.home.layout=H.fresh('dog');done(true);
  await f.c.saving;
  assert.deepEqual(f.item,before,'a reply for the old home cannot edit a new layout');
}
console.log('Toy contacts:',routes,'continuous walks plus visitor, two levels, wall, leap, game handoff and save races passed.');
