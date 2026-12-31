import assert from 'node:assert/strict';
import local from '../shared/localSession.js';
const {LocalSession}=local;
import G from '../shared/garden.js';
import H from '../shared/habitat.js';
import sync from '../shared/saveSync.js';
import {Scene,MeshBasicMaterial,Box3} from '../renderer/three.js';

globalThis.QPetHabitat=H;
const {bouquet}=await import('../mobile/growing.js');
const {makeFurniture,supportPlanter}=await import('../mobile/furnishings.js');
const {Supper}=await import('../mobile/supper.js');
const {release}=await import('../mobile/craft.js');
const copy=structuredClone;
let now=Date.now()-15*86400000,reject=false,saved;
const boot=data=>new LocalSession({data,now:()=>now,write:(doc,commit)=>{
  if(reject)return false;
  if(commit)saved=copy(doc);
}});
let session=boot();
assert(session.adopt({breed:'siamese'}));
session.saveConfig({littleWorld:true});
const info=()=>session.gardenInfo();
const stock=id=>info().stock[id]||0;
const cmd=(op,args={})=>{
  const {kind,breed,farmRevision,plotRevision}=info();
  return {kind,breed,farmRevision,plotRevision,op,...args};
};
function ok(op,args={}){
  const result=session.gardenAct(cmd(op,args));
  assert(result.ok,JSON.stringify([op,args,result]));
  return result;
}
function no(op,args={}){
  const before=copy(session.config.garden);
  assert.equal(session.gardenAct(cmd(op,args)).ok,false,JSON.stringify([op,args]));
  assert.deepEqual(session.config.garden,before);
}
function reload(){
  const before=copy(session.config.garden);
  session=boot(copy(saved));
  assert.deepEqual(session.config.garden,before);
  if(sync.portable)assert.deepEqual(sync.portable(saved).config.garden,before);
}
function put(type,x,z){
  const layout=copy(session.config.habitat),id=H.nextId(layout);
  const item=H.project(layout,{type,id,x,z,q:0,color:1});
  layout.items.push(item);
  assert(session.furnish(layout),'could not put '+type);
  return id;
}
const pet=()=>session.config.garden.homes.cat;
const pot=put('flowerpot',4.15,10.45);
const table=session.config.habitat.items.find(o=>o.type==='table');
const vase=put('vase',table.x+.4,table.z);
assert.equal(session.config.habitat.items.find(i=>i.id===vase).on,table.id);
const daisy=copy(pet().plots[4]);
const move=cmd('movePot',{slot:4,id:daisy.id,start:daisy.start,destination:pot});
no('movePot',{...move,destination:vase});
no('movePot',{...move,start:daisy.start+1});
reject=true;no('movePot',move);reject=false;
ok('movePot',move);no('movePot',move);
assert(!info().plots[4].id);
assert.deepEqual(pet().pots[pot],daisy);
reload();
now+=9*3600000;
const watered=ok('water',{item:pot,id:'daisy'});
assert.match(watered.message,/修剪/);
assert(!info().pots[0].dry&&info().pots[0].faded);
ok('prune',{item:pot,id:'daisy'});
assert.equal(stock('daisy'),1);
assert.equal(info().pots[0].remaining,324);
assert.match(ok('water',{item:pot,id:'daisy'}).message,/快/);
assert.equal(info().pots[0].remaining,227);
const stem=cmd('insertStem',{item:vase,id:'daisy',height:2,turn:11});
ok('insertStem',stem);no('insertStem',stem);
assert.equal(stock('daisy'),0);
no('adjustStem',{item:vase,id:'daisy',index:0,height:5,turn:1});
ok('adjustStem',{item:vase,id:'daisy',index:0,height:3,turn:0});
ok('dryStem',{item:vase,id:'daisy',index:0});
ok('removeStem',{item:vase,id:'daisy',index:0});
assert.equal(stock('daisy'),0);
assert.equal(info().dried.daisy,1);
ok('insertStem',{item:vase,id:'daisy',height:4,turn:0,dried:true});
ok('harvest',{slot:5,id:'rose'});
for(let i=0;i<3;i++)ok('insertStem',{item:vase,id:'rose',height:i,turn:i});
assert.equal(info().vases[0].stems.length,4);
reload();
const layout=copy(session.config.habitat);
const away=copy(layout);
away.stored.push(...away.items.splice(away.items.findIndex(f=>f.id===vase),1));
assert(session.furnish(away));reload();
assert.equal(info().vases.length,0);
assert.equal(stock('rose'),0);
assert(session.furnish(layout));
assert.equal(info().vases[0].stems.length,4);
const mats={china:new MeshBasicMaterial(),ink:new MeshBasicMaterial()};
for(const sill of H.windows){
  const layout={...H.fresh(),items:[]};
  const item=H.project(layout,{type:'flowerpot',x:sill.x,z:sill.z,q:0,id:3,color:0});
  assert(H.sillPlant(item));
  assert(H.valid(layout,item),H.reason(layout,item));
  assert.equal(item.y,sill.y);
  const landing={x:sill.x+sill.nz*sill.w*.112,z:sill.z-sill.nx*sill.w*.112};
  assert(H.gap(item,landing)>.67);
  layout.items.push(item);
  assert(!H.valid(layout,{...item,id:4}));
  assert.deepEqual(H.clean(layout).items,[item]);
  const model=makeFurniture(mats,item);
  assert(model.getObjectByName('windowBracket'));
  const lowered=H.project(layout,{...item,x:0,z:0});
  supportPlanter(model,mats,lowered);
  assert(!model.getObjectByName('windowBracket'));
  assert(!lowered.y);
  release(model);
}
const body=makeFurniture(mats,{type:'vase',color:1,x:0,z:0,q:0});
body.add(bouquet(mats,info().vases[0].stems));
const bb=new Box3().setFromObject(body);
assert(bb.max.y>.71&&bb.max.y<.86);
assert(bb.min.y>-.005);
release(body);
away.stored=[];
reject=true;assert(!session.furnish(away));reject=false;
assert.equal(info().vases[0].stems.length,4);
assert(session.furnish(away));assert(session.furnish(away));reload();
assert.equal(stock('rose'),3);assert.equal(info().dried.daisy,1);
for(const [slot,id] of [[2,'rice'],[3,'corn'],[9,'flax']])ok('plant',{slot,id});
now+=20*60000;
for(const slot of [0,2,3,8,9])ok('harvest',{slot});
assert.equal(stock('straw'),2);
ok('craft',{id:'strawNest'});assert.equal(stock('straw'),0);
ok('craft',{id:'pumpkinLamp'});no('craft',{id:'pumpkinLamp'});
no('craft',{id:'starVase'});
const rice=stock('rice');
const cast=cmd('riverCast',{spot:'bridge',bait:3,serial:info().river.serial,reach:.5,across:.11});
reject=true;no('riverCast',cast);reject=false;
ok('riverCast',cast);no('riverCast',cast);assert.equal(stock('rice'),rice-1);
ok('riverCancel',{serial:info().river.serial});
const feeder=info().feeders[0].item;
const corn=stock('corn');
ok('offerCorn',{item:feeder});reload();
no('offerCorn',{item:feeder});
ok('takeCorn',{item:feeder});assert.equal(stock('corn'),corn);
ok('offerCorn',{item:feeder});
ok('peckCorn',{item:feeder});no('peckCorn',{item:feeder});
assert.equal(stock('corn'),corn-1);
no('plant',{id:'twinDaisy',slot:4});
session.config.garden.stock.tunaMeal=12;
const share=cmd('shareMeal',{id:'tunaMeal',to:'orange',gift:'cotton',quantity:4});
no('shareMeal',{...share,to:'husky'});no('shareMeal',{...share,quantity:13});
no('shareMeal',{...share,to:'siamese'});no('shareMeal',{...share,gift:'wreath'});
reject=true;no('shareMeal',share);reject=false;
const oldCotton=stock('cotton');
ok('shareMeal',share);no('shareMeal',share);
assert.equal(stock('cotton'),oldCotton);assert.equal(stock('tunaMeal'),8);
const receipt={...info().sharing.letters[0],op:'claim'};
const claim=(req,save=()=>session.persist(true))=>G.editLetter(session.config.garden,req,save);
assert.equal(claim(receipt,()=>false),'failed');
assert.equal(stock('cotton'),oldCotton);
assert.equal(claim(receipt),'ok');reload();
assert.equal(claim(receipt),'claimed');
assert.equal(stock('cotton'),oldCotton+1);
const legacy=copy(session.config.garden);
delete legacy.sharing.letters[0].mailId;
delete legacy.sharing.letters[0].claimed;
assert(G.clean(legacy,now).sharing.letters[0].claimed);
assert.equal(info().sharing.letters.length,1);assert(info().sharing.unlocked);
assert(!info().sharing.stars);
ok('plant',{id:'twinDaisy',slot:4});
ok('packPicnic',{id:'tunaMeal',quantity:5});assert.equal(stock('tunaMeal'),3);
no('guestBite',{to:'husky',id:'tunaMeal'});
reload();
assert(session.adoptSlot({breed:'samoyed',confirmed:true,slot:1}));
assert.equal(info().kind,'dog');assert(!info().picnic);
assert.equal(stock('tunaMeal'),3);
assert(session.updatePet({breed:'siamese'}));
assert.equal(info().picnic.qty,5);
const guest={breed:'orange',dog:false,walk:{at:{x:-1.15,z:-2.5},heading:0},get at(){return this.walk.at;},
  play(){},actor:{avatar:{dimensions:()=>({step:.174})}}};
let requests=0;
const h={layout:session.config.habitat,tools:{},calls:{},walk:{at:{x:0,z:-2.5}},age:132,inRoom:true,book:{},game:{},
  company:{others:[guest]},world:{mats,group:new Scene()},ui:{snapshot:()=>({state:{}})},gardenInfo:info,
  api:{gardenAct:req=>{requests++;return session.gardenAct(req);}}};
globalThis.window={qpetI18n:{t:x=>x}};
const supper=new Supper(h);
supper.picnic();
assert(supper.guest(guest,.05));supper.farewell(guest);
assert.equal(info().picnic.qty,5);assert.equal(requests,0);
h.age+=10;supper.picnic();
for(let i=0;i<140;i++){
  h.age+=.05;
  supper.guest(guest,.05);await Promise.resolve();
}
assert.equal(requests,1);assert.equal(info().picnic.qty,4);
assert.equal(info().sharing.letters.length,2);
assert(info().sharing.stars);
assert(guest.leavesAt<h.age+3);
ok('unpackPicnic',{id:'tunaMeal'});no('unpackPicnic',{id:'tunaMeal'});
assert.equal(stock('tunaMeal'),7);
now+=13*60000;
ok('harvest',{id:'twinDaisy',slot:4});
ok('craft',{id:'starVase'});
assert.equal(stock('starVase'),1);reload();
assert.equal(info().sharing.contacts.orange.n,2);
assert(info().sharing.contacts.orange.liked&&info().sharing.contacts.orange.guest);
// A household sharing without visitors can earn the vase, and trimming
// the mailbox must not reset its permanent collection or duplicate gifts.
session=boot();
assert(session.adopt({breed:'siamese'}));
session.saveConfig({littleWorld:true});
session.config.garden.stock.gardenMeal=28;
const gifts=info().sharing.rewards,initial=gifts.map(stock);
for(let i=0;i<27;i++){
  now+=1000;
  const to=['shiba','orange','american'][Math.min(i,2)];
  const quantity=i===0?2:1,gift=gifts[i%gifts.length];
  ok('shareMeal',{id:'gardenMeal',to,quantity,gift});
  assert.equal(info().sharing.stars,i>=2);
  assert.equal(info().sharing.letters.at(-1).qty,quantity);
  assert.equal(info().sharing.letters.at(-1).gift,gift);
}
reload();
assert.equal(stock('gardenMeal'),0);
assert.equal(info().sharing.letters.length,27);
assert.equal(info().sharing.letters[0].at,now-26000);
assert.equal(info().sharing.contacts.shiba.n,1);
assert.equal(info().sharing.contacts.american.n,25);
assert(info().recipes.some(r=>r.id==='starVase'));
assert.equal(gifts.reduce((sum,k,i)=>sum+stock(k)-initial[i],0),0);
const pending=info().sharing.letters;
const first=pending[0];
const reserve=stock(first.gift);
session.config.garden.stock[first.gift]=999;
assert.equal(claim({...first,op:'claim'}),'full');assert(!info().sharing.letters[0].claimed);
session.config.garden.stock[first.gift]=reserve;
for(const l of pending){
  assert.equal(claim({...l,op:'read'}),'ok');
  assert.equal(claim({...l,op:'claim'}),'ok');
  assert.equal(claim({...l,op:'claim'}),'claimed');
}
reload();
assert.equal(gifts.reduce((sum,k,i)=>sum+stock(k)-initial[i],0),27);
// The last corn slot belongs to the feeder until its visitor eats.
Object.assign(session.config.garden.stock,{corn:999,gardenMeal:1});
ok('offerCorn',{item:info().feeders[0].item});
assert.equal(stock('corn'),998);
assert(info().sharing.fullGifts.includes('corn'));
no('shareMeal',{id:'gardenMeal',to:'orange',quantity:1,gift:'corn'});
ok('takeCorn',{item:info().feeders[0].item});
assert.equal(stock('corn'),999);
console.log('Farm life: whole plants, fresh/dried arrangements, storage, rollback, rice, birds, both homes, sharing and real guest contact passed.');
