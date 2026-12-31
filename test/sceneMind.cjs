'use strict';
const assert=require('node:assert/strict');
const core=require('../shared/petCore');
const H=require('../shared/habitat');
const Homes=require('../shared/homes');
const Scene=require('../shared/sceneMind');
const {requestBody}=require('../shared/modelLink');
const {LocalSession}=require('../shared/localSession');
const {DesktopWorld}=require('../main/world');
const {estimate}=require('../main/context');
const now=new Date(2026,11,28,12,40).getTime();
const outside={condition:'雪',tempC:-5,windSpeed:27,latitude:12.74896,longitude:42.1378,city:'PRIVATE'};
let turns=0;
{
  const state=core.createState('siamese'),data=Homes.load(null,'siamese',now);
  const layout=data.habitat,fish=layout.items.find(f=>f.type==='aquarium');
  const far={...fish,id:layout.nextId++,x:6.18,z:18.62};
  layout.items.push(far);
  const original=H.sense(layout,state.pet,{x:0,z:.4},{now,weather:outside});
  original.items=original.items.filter(f=>f.id!==far.id);
  const raw={focused:[far.id,'PRIVATE']};
  const first=Scene.observe(data,state,original,raw,outside,now);
  assert.equal(first.items[0].id,far.id);
  assert.equal(first.items[0].room,'garden');
  assert(first.items.some(f=>f.id===fish.id));
  assert(!first.sites.includes(10000003));
  const req=requestBody('chat',state,now,{contextSize:8192},'去看看那边的鱼','','',{home:first});
  const body=JSON.parse(req.messages[1].content.split('\n')[0]);
  assert.deepEqual(body.居家感知.镜头中心,[far.id]);
  assert.equal(body.居家感知.鱼缸里有几只,0);
  assert(Scene.changed(first,{...first,scene:{...first.scene,tankStock:1}},fish.id));
  assert(Scene.changed(first,{...first,items:first.items.filter(f=>f.id!==fish.id)},fish.id));
  assert.doesNotMatch(JSON.stringify(req.messages),/PRIVATE|6\.18|18\.62/);
  far.x+=.35;
  assert(Scene.changed(first,Scene.observe(data,state,original,raw,outside,now),far.id));
  assert(!Scene.changed(first,Scene.observe(data,state,original,raw,outside,now),fish.id));
}
for(const p of core.BREEDS){
  const other=p.id==='shiba'?'siamese':'shiba', state=core.createState(p.id), data=Homes.load(null,p.id,now);
  const layout=data.habitat,life=data.household[layout.kind];
  life.residents=[other];life.windowOpen=true;
  const home=H.sense(layout,state.pet,{x:0,z:.4},{now,weather:outside});
  const id=home.items[0].id;
  const live={guests:[{breed:other,pose:'sniff',near:true,nickname:'PRIVATE',items:['PRIVATE']},
    {breed:'__proto__',pose:'PRIVATE'}],occupied:[id,'PRIVATE',0],
    action:{kind:'arrive',item:id},game:{id:'bird',phase:'back',round:2,point:'PRIVATE'},
    visitor:{id:'squirrel',state:'eating',near:true,familiar:true}};
  const sensed=Scene.observe(data,state,home,live,{...outside,ground:{snow:5}},now);
  const view=Scene.describe(sensed.scene);
  assert.equal(view.家,p.species==='dog'?'狗狗家':'猫咪家');
  assert.equal(view.同伴.length,1);
  assert(view.同伴[0].includes('同住'));
  assert(view.院子.includes('有积雪'));
  assert(view.室内.includes('壁炉点着'));
  const cold={...data,habitat:{...layout,items:layout.items.filter(f=>f.type!=='hearth'),
    positions:{[p.id]:{x:0,z:-5}}}};
  assert(!Scene.describe(Scene.observe(cold,state,home,live,outside,now).scene).室内.join('').includes('壁炉'));
  assert.equal(Homes.climate(cold,p.id,true,-5).fire,false);
  cold.habitat.items=layout.items;
  assert.equal(Homes.climate(cold,p.id,true,-5).fire,true);
  assert.equal(Homes.climate(cold,p.id,false,-5).fire,false);
  cold.habitat.positions[p.id].z=2;
  assert.equal(Homes.climate(cold,p.id,true,-5).fire,false);
  assert(view.小访客.includes('松鼠'));
  assert(view.捡回游戏.includes('正叼回来'));
  assert(view.最近的事.includes('已到达'));
  assert(!sensed.items.some(item=>item.id===id));
  assert(view.碗和剩余份数.length>=2);
  assert(!Scene.changed(sensed,sensed));
  for(const what of [{guests:[]},{game:null},{visitor:null},{visitor:{...live.visitor,state:'leaving'}}])
    assert(Scene.changed(sensed,Scene.observe(data,state,home,{...live,...what},outside,now)));
  const desktop=new DesktopWorld({current:()=>({state}),weather:()=>outside,connected:()=>true});
  desktop.load(data,p.id);desktop.set(true);desktop.report({x:0,z:.4,scene:live});
  const local=new LocalSession({now:()=>now});
  local.state=state;Object.assign(local.config,data);
  local.home={available:()=>true,enabled:true,inRoom:true,sense:()=>home,liveScene:()=>live};
  local.config.weather.enabled=true;local.weather=outside;local.fetchedAt=now;
  for(const sight of [sensed,desktop.sense(),local.surroundings()]){
    for(const contextSize of [2048,4096,8192])for(const kind of ['chat','awake']){
      const req=requestBody(kind,state,now,{contextSize,language:'en-US'},'hello!','','',{home:sight});
      const raw=JSON.stringify(req.messages);
      assert.doesNotMatch(raw,/PRIVATE|12\.74896|42\.1378|__proto__/);
      assert(estimate({messages:req.messages})+req.limit<=contextSize,p.id+' '+contextSize);
      if(contextSize>=8192){
        assert.match(raw,/同住/);assert.match(raw,/正叼回来/);assert.match(raw,/小访客/);
        assert.match(raw,/开着/);assert.match(raw,/-5℃/);assert.match(raw,/碗和剩余份数/);
      }
      turns++;
    }
  }
  local.home.inRoom=false;
  assert(!local.surroundings());
  desktop.set(false);assert(!desktop.sense());
}
console.log('Scene awareness: '+turns+' requests, 15 breeds, occupancy, departed guests, return phases and weather privacy passed.');
