import assert from 'node:assert/strict';
import C from '../shared/petCore.js';
import H from '../shared/habitat.js';
import locale from '../shared/locale.js';

Object.assign(globalThis,{window:globalThis,document:{hidden:false},QPetCore:C,QPetHabitat:H,
  QPetLocale:locale,QPetPlatform:{night:()=>false}});
const {House}=await import('../mobile/house.js');
const {Company}=await import('../mobile/company.js');
const {greetDistance}=await import('../mobile/companyPlay.js');
const {invitePeers,homePlay,interests,socialScene,endMeeting}=await import('../mobile/companyLife.js');
const {inviteTag,playStats}=await import('../mobile/companyTag.js');
const {Journey}=await import('../mobile/journey.js');
const {accepts}=await import('../mobile/sharedOuting.js');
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
    ui:{stage:()=>true,ready:()=>true,free:()=>true,toast(){},snapshot:()=>({state,config,llm:{busy:true}})},
    game:{},book:{},tools:{tell(){},closeTray(){}},delay:999,feet:{emit(){}},
    world:{group,yaw:view,offset:{set(){}}},
    life:{stop(){home.effect=null;},finish(){this.stop();},choose(){},listen(){},start(){return false;}},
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
  function call(p,shared=false){
    calls++;
    // A moving friend may already have reserved the requested landing.
    // Only then is a nearby stop acceptable. The idle greeting test below
    // still requires an exact arrival and a real step aside by the visitor.
    const reserved=shared&&c.others.some(m=>m.walk.moving&&m.target&&H.gap(m.target,p)<.85);
    assert.ok(home.invite(null,p));until(()=>!w.moving&&!home.calls.pending,64);
    if(H.gap(w.at,p)>(reserved?1.34:.13))assert.fail('missed call '+detail());
  }
  return {h:home,c,a,w,join,frame,until,call,detail,social};
}
try{
  // Both roles use real routes, including a swap after the first catch.
  for(const mode of ['swap','tired','thirsty','called','stairs','door']){
    const {h,c,join,w,frame,until,detail}=testHouse('siamese',0,1);
    const a=join('husky'),b=join('golden');
    const plan=H.blueprint.preset('cat',true);
    H.blueprint.staircase(plan,{x:0,z:-2},{x:0,z:-2});
    h.layout={...h.layout,items:[],plan};
    for(const j of [w,a.walk,b.walk])j.setFloor(h.layout,.31);
    w.at={x:3,z:7,y:0};
    a.walk.at={x:.61,z:8,y:0};b.walk.at={x:-.58,z:8,y:0};
    if(mode==='door'){a.walk.at={x:0,z:3.6,y:0};b.walk.at={x:0,z:4.7,y:0};}
    if(mode==='stairs')a.walk.at={x:0,z:-2,y:1.7,stair:true};
    const tired=mode==='tired',blocked=['door','stairs'].includes(mode);
    for(const m of [a,b]){
      m.wish=null;m.due=Infinity;
      Object.assign(m.record.stats,{energy:86,fullness:79,mood:88,hydration:75});
    }
    if(tired)b.record.stats.energy=23;
    assert.equal(inviteTag(c,a,b,.9,()=>.04),!blocked,mode);
    if(blocked)continue;
    if(tired){
      until(()=>!c.meeting,4);
      assert.equal(playStats(c).golden.refusal,1);
      assert.equal(b.walk.traveled,0);
      continue;
    }
    until(()=>c.meeting?.phase==='run',8);
    if(mode==='thirsty')b.record.stats.hydration=12;
    if(mode==='called')c.event('call',{});
    const seen=new Set(),phases=[];
    while(c.meeting&&h.age<38){
      if(phases.at(-1)?.phase!==c.meeting.phase)phases.push({phase:c.meeting.phase,age:h.age,loc:[point(a.at),point(b.at)]});
      seen.add(c.meeting.runner.breed);frame();
    }
    assert(!c.meeting&&!a.walk.moving&&!b.walk.moving,mode+' '+detail());
    const stats=playStats(c);
    assert.deepEqual(stats,c.tagStats);
    assert.equal(stats.husky.initiation,1);
    assert.equal(stats.golden.response,1);
    assert.equal(stats.golden.completion,mode==='swap'?1:0,JSON.stringify(phases)+detail());
    if(mode==='swap')assert.equal(seen.size,2);
  }
  for(const drop of [false,true]){
    const {h,join,until,w}=testHouse('siamese');
    const guest=join('golden');
    guest.wish=null;guest.due=Infinity;guest.socialAt=Infinity;
    guest.play('sit');
    const start={...guest.at};
    let greeted=false,aborted=false;
    assert.ok(h.visitFriend('golden',()=>{greeted=true;},()=>{aborted=true;}));
    if(drop)guest.leaving=true;
    until(()=>!w.moving);
    assert.equal(greeted,!drop,JSON.stringify({drop,aborted,start,position:w.at,target:guest.at,pose:guest.actor.action,move:guest.walk.moving}));
    assert.equal(aborted,drop);
    if(greeted)assert(H.gap(w.at,guest.at)<1.65);
  }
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
    call({x:0,z:5.2},true);
    call({x:0,z:-1.4},true);
    for(const m of guests)c.goodbye(m);
    until(()=>!c.others.length,62);
    // Keep the first seat and the visitor's exit clear. A second pet
    // should settle alongside it on the other cushion.
    const visitor=join(breeds[(i+6)%15]);
    const seat=h.layout.items.find(f=>f.type==='sofa');
    visitor.wish=null;visitor.due=Infinity;
    assert.ok(c.to(visitor,null,{item:seat,use:'rest',swift:true}),detail());
    until(()=>!visitor.walk.moving);
    assert.equal(visitor.walk.perch?.id,seat.id,detail());
    const visitorSeat={...visitor.walk.at};
    assert.ok(h.invite(seat));
    until(()=>!w.moving&&!h.calls.pending);
    assert.equal(w.perch?.id,seat.id,detail());
    assert.deepEqual(visitor.walk.at,visitorSeat);
    assert.ok(H.gap(w.at,visitor.walk.at)>.795&&H.gap(w.ground,visitor.walk.ground)>.795,detail());
    assert.equal(visitor.walk.perch?.id,seat.id,detail());
    c.goodbye(visitor);
    until(()=>!c.others.length,62);
    assert.ok(h.invite(seat));
    until(()=>!w.moving&&!h.calls.pending);
    assert.equal(w.perch?.id,seat.id,detail());
    assert.notEqual(visitor.walk.perch?.id,seat.id,detail());
  }
  // A visit is still a visit when the host is looking elsewhere. The two
  // friends may start their own encounter without moving the host, using
  // the player's toy cache or awarding any keeper XP.
  for(const [left,right,kind] of [
    ['american','devon','hide'],['husky','golden','ball'],
    ['american','shiba','nose'],['british','yorkie','rest']
  ])for(const owner of [false,true]){
    if(owner&&kind==='rest')continue;
    const {c,h,join,until,frame,detail,w,social}=testHouse(owner?left:'siamese',.2,1);
    const a=owner?null:join(left),b=join(right);
    const plan=H.blueprint.preset('cat',true);
    H.blueprint.staircase(plan,{x:2,z:-2},{x:2,z:-2});
    const deck=owner?0:1,height=H.blueprint.height*deck;
    h.layout={...h.layout,items:[{id:2,type:'table',x:-2,z:-2,q:0,deck}],plan};
    for(const j of [w,a?.walk,b.walk])if(j)j.setFloor(h.layout,.3);
    for(const m of c.others){m.wish=null;m.due=Infinity;}
    if(a)w.at={x:5,z:1,y:0};
    (a?.walk||w).at={x:-5,z:-2,y:height,deck};
    b.walk.at={x:-.2,z:-2,y:height,deck};
    const start={...w.at};
    if(owner){
      const saved=Math.random;
      Math.random=()=>.02;
      try{assert(homePlay(c,b));}finally{Math.random=saved;}
    }else{
      if(kind==='rest')b.record.stats.energy=32;
      assert.equal(socialScene(a,b,.41,null),kind);
      assert(invitePeers(c,a,b,kind));
    }
    assert.equal(c.meeting.kind,kind);
    const turns=new Set();
    let ball=null;
    while(c.meeting&&h.age<49){
      frame();
      if(c.meeting?.run)turns.add(c.meeting.run.index);
      if(c.meeting?.ball?.visible){
        ball=c.meeting.ball;
        assert(ball.position.y>height&&ball.position.y<height+.13);
        assert(H.gap(ball.position,b.at)>.24);
        assert(H.gap(ball.position,(a?.walk||w).at)>.24);
      }
    }
    assert(!c.meeting,detail());
    assert.equal(c.friendships?.size,1,detail());
    if(!owner)assert.deepEqual(w.at,start);
    if(kind==='ball'){
      assert.deepEqual([...turns],[1,0]);
      assert(!ball.parent&&!b.actor.yarn&&!(a?.actor||h.actor).yarn);
    }
    if(kind==='hide'){
      assert.equal((a?.walk||w).at.z,b.at.z);
      assert((a?.walk||w).at.z> -1.45);
    }
    assert.equal(social.length,0);
  }
  {
    const {c,h,join,w,until,detail}=testHouse('british',0,1),m=join('ragdoll');
    m.wish=null;m.due=Infinity;
    const plan=H.blueprint.preset('cat',true);
    H.blueprint.staircase(plan,{x:0,z:-2},{x:0,z:-2});
    h.layout={...h.layout,items:[],plan};
    for(const j of [w,m.walk])j.setFloor(h.layout,.3);
    w.at={x:0,z:.6,y:0};m.walk.at={x:0,z:-4.6,deck:1,y:3};
    assert(!c.occupied(m,{x:0,z:.6,deck:1}));
    assert(w.follow({x:1,z:-6,deck:1}));
    assert(c.to(m,{x:1,z:1.5}));
    until(()=>!w.moving,45);
    assert.equal(w.at.deck,1,detail());
    assert(c.to(m,{x:1,z:1.5}));
    until(()=>!m.walk.moving,45);
    assert(!m.at.deck&&m.at.y===0,detail());
    assert(!c.occupied(m,{x:w.at.x,z:w.at.z}));
    assert(!c.together);
    const snapshot=h.ui.snapshot;
    h.ui.snapshot=()=>({...snapshot(),weather:{tempC:-6,snowRate:.67,ground:{snow:.5}}});
    h.layout.items.push({id:1,type:'bench',x:3,z:5,q:0},{id:2,type:'bed',x:-5,z:-2,q:0});
    assert.deepEqual(interests(c,m).map(v=>v.item.id),[2]);
    const b=join('american');
    for(const j of [b,m]){j.wish=null;j.due=Infinity;}
    b.walk.at={x:-3,z:-2,y:0};
    assert(invitePeers(c,b,m,'nose'));
    endMeeting(c);
    assert(!b.inMeeting&&!m.inMeeting&&!c.meeting);
  }
  for(const [species,breed] of [['cat','american'],['dog','husky']]){
    const {join,c,h,w,until,detail}=testHouse(breed,0,1);
    const mates=[join('siamese'),join('calico')];
    const table={id:86,type:'longtable',q:0,x:0,z:8};
    h.layout={...h.layout,items:[table]};
    for(const [i,j] of [w,...mates.map(m=>m.walk)].entries()){
      j.setFloor(h.layout,.3);j.at={x:i===0?0:i===1?-1.6:1.6,y:0,z:10.6};
    }
    for(const m of mates){m.wish=null;m.due=Infinity;}
    if(species==='cat')assert.ok(h.move(table));
    for(const m of mates)assert.ok(c.to(m,null,{item:table,use:'perch'}),detail());
    until(()=>!w.moving&&mates.every(m=>!m.walk.moving));
    const positions=mates.map(m=>m.walk);
    if(species==='cat')positions.push(w);
    else assert.equal(H.affordance(table,h.ui.snapshot().state.pet,h.layout),'sniff');
    assert.equal(new Set(positions.map(w=>w.at.x)).size,positions.length,detail());
    for(const j of positions){
      assert.equal(j.perch?.id,table.id,detail());
      const restored=new Journey(h.layout,.3);
      restored.restore(j.contact(),'cat');
      assert.deepEqual(restored.at,j.at);
      assert.deepEqual(restored.ground,j.ground);
    }
    if(species==='cat'){
      assert.ok(h.move(null,{x:0,z:12}));
      until(()=>!w.moving);
      assert(!w.perch);assert.ok(mates.every(m=>m.walk.perch?.id===table.id));
    }
  }
  for(const type of ['tv','aquarium','shore']){
    const {join,h,w,a,until,detail,frame}=testHouse('siamese',0,1);
    const m=join('british');
    m.wish=null;m.due=Infinity;
    m.record.sleeping=true;
    assert(!accepts(m,true,()=>0));
    m.record.sleeping=false;
    assert(accepts(m,true,()=>0));
    const site={id:88,type,x:0,z:6,q:0,...(type==='tv'?{y:1.33}:{})};
    h.layout={...h.layout,items:type==='shore'?[]:[site]};
    for(const j of [w,m.walk])j.setFloor(h.layout,.29);
    const z=type==='shore'?19:9;
    w.at={x:type==='shore'?3.6:0,y:0,z};
    m.walk.at={x:type==='shore'?2.29:1.29,z,y:0};
    h.world.t=1.2;
    let reached=0;
    const roll=Math.random;
    Math.random=()=>0;
    try{assert(h.visit(type==='shore'?10000003:site.id,()=>{reached++;return true;},m.breed),type+detail());}
    finally{Math.random=roll;}
    assert(m.outing,detail());
    assert.equal(reached,0);
    until(()=>!w.moving&&!m.walk.moving);
    assert.equal(reached,1);
    frame();
    assert(a.habitatGesture?.watching&&m.actor.habitatGesture?.watching,detail());
    assert(h.effect.outing===m.outing.group);
    assert(H.gap(w.at,m.at)>.8&&H.gap(w.at,m.at)<1.95);
    h.interrupt();frame();
    assert(!m.outing&&!m.actor.habitatGesture?.watching);
  }
  {
    const {h,w,frame,until,detail}=testHouse('devon',0,1);
    const plan=H.blueprint.preset('cat',true);
    H.blueprint.staircase(plan,{x:2,z:-2},{x:2,z:-2});
    h.layout={...h.layout,items:[],plan};w.setFloor(h.layout,.285);
    w.at={x:0,z:1,y:0};
    const start={...w.at};
    let arrived=0;
    assert(h.visit(10000002,()=>{arrived++;return true;},null,true));
    let stairs=false;
    while(w.moving&&h.age<40){frame();if(w.at.stair)stairs=true;}
    assert(stairs&&w.at.deck===1&&arrived===1,detail());
    assert(H.windows.some(f=>H.gap(w.at,f)<1.7));
    until(()=>!h.effect&&!w.moving);
    assert(!w.at.deck&&H.gap(w.at,start)<.09,detail());
    assert(!H.siteRoute(w.space,start,10000003,{snowRate:.21}));
    assert(!H.siteRoute(w.space,start,10000003,{tempC:8}));
  }
  {
    const {h,w,join,c,until,detail}=testHouse('siamese',0,1);
    const a=join('tuxedo'),b=join('devon');
    h.layout={...h.layout,items:[]};
    for(const j of [w,a.walk,b.walk])j.setFloor(h.layout,.29);
    for(const m of [a,b]){m.wish=null;m.due=Infinity;m.socialAt=Infinity;}
    w.at={x:0,z:4,y:0};
    a.walk.at={x:0,z:7,y:0};b.walk.at={x:1.36,z:7,y:0};
    assert(invitePeers(c,a,b,'circle'));
    until(()=>!c.meeting);
    assert.equal(c.friendships?.get('devon/tuxedo')?.last,'circle',detail());
  }
}finally{Math.random=old;}
console.log('Company: '+visits+' guests, '+calls+' calls, '+frames+' frames, nearest roots '+min.toFixed(3)+' m.');
