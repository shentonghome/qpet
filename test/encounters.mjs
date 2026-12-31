import assert from 'node:assert/strict';
import {scene,dry,H,ticks} from './manorSimulation.mjs';
import {observe} from './manorWatch.mjs';
const {encounter}=await import('../mobile/companyLife.js');

function crowd(left='siamese',right='devon',guestOnly=false){
  const q=scene(guestOnly?'shiba':left,dry,true,false);
  const {h,w,c}=q;
  q.state.stats.energy=79;
  h.age=4;
  const origin={x:-.74,z:11,y:0},other={x:.74,z:11,y:0};
  w.at=guestOnly?{x:-.25,z:6.4,y:0}:origin;
  const a=guestOnly?q.join(left,origin):{walk:w,actor:q.actor,record:q.state};
  const b=q.join(right,other);
  for(const m of c.others)m.play('stand');
  return {...q,a,b};
}
const offer=(c,reply=0)=>{
  const draws=[.12,.02,.98,.01,reply];
  return encounter(c,()=>draws.shift()??reply);
};
for(const visitors of [false,true]){
  for(const block of [
    ({b})=>b.record.sleeping=true,({a})=>a.record.doze={},({a})=>a.actor.action='eat',
    ({a})=>a.actor.action='loaf',({b})=>b.actor.action='groom',({b})=>b.actor.action='drink',
    ({b})=>b.record.sick=true,({a})=>a.record.stats.energy=9,({b})=>b.record.stats.mood=11,
    ({a})=>a.record.stats.fullness=11,({b})=>b.at.deck=1,
    ({a,b})=>{a.walk.at={x:-4.1,z:-1.09,y:0};b.walk.at={x:-4.1,z:.31,y:0};},
    ({b})=>b.at.z=16,({h})=>h.tools.open=true,({h})=>h.game.active=true,
    ({h})=>h.lenses={immersive:true},({h})=>h.retrieve={active:true}
  ]){
    const q=crowd('siamese','devon',visitors);
    block(q);
    assert.equal(offer(q.c),false,block.toString());
    assert.ok(!q.c.meeting);
  }
  for(const [left,right,kind] of [['siamese','devon','tap'],['husky','golden','ball'],['tuxedo','collie','nose']]){
    for(const accept of [true,false]){
      const {a,b,w,c,h,frame}=crowd(left,right,visitors);
      const home={...w.at};
      assert.ok(offer(c,accept?.04:.999));
      assert.equal(c.meeting.phase,'notice');
      if(!visitors)assert.equal(c.together.members.length,2);
      const phases=new Set(),gestures=new Set();
      while(c.meeting&&h.age<45){
        phases.add(c.meeting.phase);
        frame();
        gestures.add(a.actor.action);
        gestures.add(b.actor.action);
        assert.ok(H.gap(a.walk.at,b.at)>.6);
      }
      assert.ok(!c.meeting);
      assert.ok(!b.inMeeting&&!a.inMeeting);
      assert.ok(!offer(c),'cooldown');
      if(visitors)assert.deepEqual(w.at,home);
      if(accept){
        assert.deepEqual([...phases],['notice','ask','answer','play']);
        assert.equal(c.friendships?.get([left,right].sort().join('/'))?.last,kind);
        assert.ok(gestures.has(kind==='tap'?'flex_paw':kind==='ball'?'sit':'sniff'));
      }else{
        assert.deepEqual([...phases],['notice','ask','decline']);
        assert.equal(c.responses.declined,1);
        assert.equal(c.friendships?.size||0,0);
      }
    }
  }
}
{
  const {c,b,h,step}=crowd();
  assert.ok(offer(c));
  step(.67);
  c.goodbye(b);step(.17);
  assert.ok(!c.meeting&&!b.inMeeting&&b.leaving);
  assert.ok(!c.friendships?.size);
  assert.ok(!h.walk.moving);
}
{
  const {c,join,step}=crowd();
  const observer=join('golden',{x:0,z:12.67});
  observer.play('stand');
  observer.socialAt=99;
  assert.ok(offer(c));
  step(.47);
  assert.ok(observer.facing&&!observer.inMeeting);
  assert.equal(c.together.members.length,3);
  assert.ok(!observer.walk.moving);
}
for(const type of ['sofa','bed','longtable']){
  const sim=scene('siamese',dry,true,false);
  const {h,c,w,frame}=sim;
  const item={id:322,type,x:0,z:8,q:0},table=type==='longtable';
  sim.layout.items.push(item);
  w.setFloor(h.layout,.285);
  w.at={x:table?0:-.61,z:10.76,y:0};
  const a=sim.join('devon',{x:1.07,z:10.71}),b=sim.join('american',{x:-2.14,z:11.17});
  const use=table?'perch':'rest';
  const by=(ready)=>{
    const until=h.age+29;
    while(!ready()&&h.age<until)frame();
    assert.ok(ready(),type+JSON.stringify([w.at,a.at,b.at]));
  };
  assert.ok(h.move(item));
  assert.ok(c.to(a,null,{item,use}));
  assert.equal(c.to(b,null,{item,use}),table);
  by(()=>!w.moving&&!a.walk.moving&&!b.walk.moving);
  assert.equal(w.perch?.id,item.id);
  assert.equal(a.walk.perch?.id,item.id);
  assert.equal(!!h.actor.seatBack,type==='sofa');
  assert.equal(!!a.actor.seatBack,type==='sofa');
  assert.equal(b.walk.perch?.id,table?item.id:undefined);
  assert.ok(H.gap(w.at,a.at)>.79);
  if(table)assert.ok(H.gap(w.at,b.at)>.79&&H.gap(b.at,a.at)>.79);
  const place={...a.at};
  assert.ok(h.move(null,{x:0,z:13.45}));
  const start={...w.at};
  let readiness=0,riseFrames=0;
  while(w.sequence[0]?.mode==='rise'){
    frame();
    const nav=h.actor.stroll;
    assert.ok(nav.rising&&nav.ready>readiness&&nav.ready<=1);
    assert.equal(nav.walk,0);
    assert.deepEqual(w.at,start);
    assert.equal(w.perch?.id,item.id);
    readiness=nav.ready;riseFrames++;
    assert.ok(riseFrames<30);
  }
  assert.ok(riseFrames>=4&&readiness===1);
  by(()=>!w.moving);
  assert.ok(!h.actor.seatBack);
  assert.equal(!!a.actor.seatBack,type==='sofa');
  if(!table){
    assert.ok(c.to(b,null,{item,use}));
    by(()=>!b.walk.moving);
    assert.equal(b.walk.perch?.id,item.id);
  }
  assert.deepEqual(a.at,place);
  assert.ok(H.gap(a.at,b.at)>.79);
}
const results=observe();
for(const entry of results){
  assert.ok(entry.minGap>.54,JSON.stringify(entry));
  assert.ok(entry.shortestBreak===null||entry.shortestBreak>6.8,JSON.stringify(entry));
}
const kinds=new Set(results.flatMap(entry=>Object.keys(entry.types)));
assert.ok(kinds.size>=4,JSON.stringify(results));
assert.ok(results.filter(x=>x.offered>0).length>=4,JSON.stringify(results));
console.log('Encounters: invitations, response, refusal, cooldown, line of sight, guest-only pairs and onlookers. '+
  ticks+' simulated frames. '+JSON.stringify(results));
