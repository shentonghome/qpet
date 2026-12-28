import assert from 'node:assert/strict';
import C from '../shared/petCore.js';
import H from '../shared/habitat.js';
import locale from '../shared/locale.js';

Object.assign(globalThis,{window:globalThis,document:{hidden:false},QPetCore:C,QPetHabitat:H,
  QPetLocale:locale,QPetPlatform:{night:()=>false}});
const {House}=await import('../mobile/house.js');
const {Company}=await import('../mobile/company.js');
const {greetDistance}=await import('../mobile/companyPlay.js');
const {Journey}=await import('../mobile/journey.js');
const {Calls}=await import('../mobile/invitation.js');
const {PetAnimator}=await import('../renderer/animator.js');
const {Group}=await import('../renderer/three.js');
const breeds=C.BREEDS.map(b=>b.id);
let frames=0,visits=0,calls=0,min=10;
const point=p=>[p.x,p.y||0,p.z].map(v=>+v.toFixed(3));
const pretty=m=>[m.breed,point(m.walk.at),m.wish,m.walk.sequence[0]?.mode,m.walk.sequence[0]?.to&&point(m.walk.sequence[0].to)];
let seed=414337;
const old=Math.random;
Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function testHouse(id,view=0,size=.89){
  const state=C.createState(id),config={experience:{quality:'fine'},capabilities:{touch:true}};
  const layout=H.fresh(C.getBreed(id).species),group=new Group(),social=[];
  const actorFor=breed=>{
    const dog=C.getBreed(breed).species==='dog';
    const actor=new PetAnimator({S:{dog},avatar:{dimensions:()=>({meter:.174,step:.174*size,radius:(dog?.31:.285)*size})}},
      {breed},()=>0);
    actor.action='stand';actor.update=()=>{};
    return actor;
  };
  const a=actorFor(id),w=new Journey(layout,a.avatar.dimensions().radius);
  const home=Object.assign(Object.create(House.prototype),{
    roomBreed:id,layout,enabled:true,actor:a,age:0,walk:w,calls:new Calls(),
    ui:{stage:()=>true,ready:()=>true,free:()=>true,snapshot:()=>({state,config,llm:{busy:true}})},
    game:{},book:{},tools:{tell(){},closeTray(){}},delay:999,feet:{emit(){}},
    world:{group,yaw:view,offset:{set(){}}},
    life:{stop(){home.effect=null;},choose(){},listen(){},start(){return false;}},
    api:{homeIntent(){},homeMind:()=>true,homeLayout:()=>layout,homeMotion(id){a.action=id;return true;},
      social:v=>social.push(v),visitPlace:()=>true,household:()=>({residents:[],dropIns:false})}
  });
  const c=home.company=Object.assign(Object.create(Company.prototype),{
    home,menu:{close(){},render(){},dismiss(){}},cards:[],memory:new Map(),
    running:true,others:[],loaders:new Map(),doorAt:Infinity
  });
  function join(breed){
    const actor=actorFor(breed);
    const m=c.make(C.createState(breed),actor);
    Object.assign(m,{node:new Group(),joined:home.age,due:0,feet:{sample(){},emit(){}},gallery:{close(){}},
      play:id=>actor.action=id,dog:actor.rig.S.dog,wish:'greet',leavesAt:Infinity});
    const here=c.gate(m);assert.ok(here);
    m.walk.restore({...here,heading:Math.PI},m.dog?'dog':'cat');
    c.others.push(m);visits++;return m;
  }
  const detail=()=>JSON.stringify([point(w.at),home.age,w.sequence[0],c.others.map(pretty),c.pair?.kind,id]);
  function frame(){
    const members=[home,...c.others];
    const before=members.map(m=>({...m.walk.at,move:m.walk.sequence[0]?.mode}));
    const delta=[.016,.033,.05,.063,.083,.09][frames++%6];
    home.before(a,delta);
    for(const [i,m] of members.entries()){
      const p=m.walk.at,q=before[i];
      assert.ok(Number.isFinite(p.x+p.y+p.z));
      if(p.y===0&&!m.walk.space.free(p))assert.fail('off floor '+detail());
      if(q.move==='walk'&&Math.hypot(p.x-q.x,p.z-q.z)>.003){
        const forward=(p.x-q.x)*Math.sin(m.walk.heading)+(p.z-q.z)*Math.cos(m.walk.heading);
        if(forward<-.001)assert.fail('backwards '+detail());
      }
      for(const n of members.slice(i+1)){
        const d=Math.hypot(H.gap(p,n.walk.at),p.y-n.walk.at.y);
        min=Math.min(d,min);
        if(d<.55*size)assert.fail('crowded '+detail());
      }
    }
  }
  function until(test,seconds=54){
    const end=home.age+seconds;
    while(!test()&&home.age<end)frame();
    if(!test())assert.fail('timeout '+detail());
  }
  function call(p){
    calls++;
    assert.ok(home.invite(null,p));until(()=>!w.moving&&!home.calls.pending,64);
    if(H.gap(w.at,p)>.13)assert.fail('missed call '+detail());
  }
  return {h:home,c,a,w,join,frame,until,call,detail,social};
}
try{
  const greeting=visits=>greetDistance({record:{visits,pet:{personality:'clingy'}}});
  assert.ok(greeting(0)>greeting(3)&&greeting(3)>greeting(6)&&greeting(6)===greeting(100));
  for(const [i,id] of breeds.entries()){
    for(const other of breeds){
      if(id===other)continue;
      const {join,c,h,call,until,w,detail,social}=testHouse(id,0,i%2===0?1:.79);
      const m=join(other);
      m.invited=true;
      until(()=>c.pair?.kind==='greet',34);
      until(()=>social.length>0);
      assert.equal(social[0].game,'greet');
      assert.ok(social[0].invited&&!m.invited);
      assert.ok(H.gap(w.at,m.at)>.72&&H.gap(w.at,m.at)<1.19,detail());
      const neighbor={x:m.at.x,z:m.at.z};call(neighbor);
      assert.ok(H.gap(m.at,w.at)>.54,detail());
      assert.equal(h.calls.pending,null);
      if(i%5===0){
        assert.ok(c.relay(m));
        until(()=>c.pair?.kind==='ball',28);
        until(()=>social.some(e=>e.game==='ball'),14);
        assert.ok(c.pair.ball.visible);
        call({x:.1,z:2.6});
        assert.equal(m.actor.yarn,null);assert.equal(h.actor.yarn,null);
      }
    }
    const {join,h,c,call,until,w,detail}=testHouse(id,.2*(i%3),1);
    const guests=[join(breeds[(i+1)%15]),join(breeds[(i+7)%15])];
    assert.ok(c.gather());
    until(()=>!w.moving&&!h.calls.pending&&guests.every(m=>!m.walk.moving&&!m.wish),40);
    assert.ok(guests.every(m=>H.gap(m.at,w.at)<2.3),detail());
    c.signal('visitor',{x:0,z:2.16,y:1.36});
    until(()=>guests.some(m=>m.actor.action==='look_up'),15);
    c.signal('ball',{x:.42,z:5.11});
    until(()=>guests.some(m=>H.gap(m.at,{x:.42,z:5.11})<1.66),22);
    c.signal('celebrate',w.at);
    call({x:0,z:5.2});
    call({x:0,z:-1.4});
    for(const m of guests)c.goodbye(m);
    until(()=>!c.others.length,62);
    // An occupied sofa only has one landing. The guest must be on the
    // floor before the primary pet jumps onto the same cushion.
    const visitor=join(breeds[(i+6)%15]);
    const seat=h.layout.items.find(f=>f.type==='sofa');
    visitor.wish=null;visitor.due=Infinity;
    assert.ok(c.to(visitor,null,{item:seat,use:'rest',swift:true}),detail());
    until(()=>!visitor.walk.moving);
    assert.equal(visitor.walk.perch?.id,seat.id,detail());
    assert.ok(h.invite(seat));
    until(()=>!w.moving&&!h.calls.pending);
    assert.equal(w.perch?.id,seat.id,detail());
    assert.notEqual(visitor.walk.perch?.id,seat.id,detail());
  }
}finally{Math.random=old;}
console.log('Company: '+visits+' guests, '+calls+' calls, '+frames+' frames, nearest roots '+min.toFixed(3)+' m.');
