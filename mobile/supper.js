import {Craft,release} from './craft.js';
import {potted,bouquet} from './growing.js';
import {floorLift} from './floorContact.js';
import {turnTo} from './companyWalk.js';

const H=globalThis.QPetHabitat;
const dishes=['water','waterBowl','dish'];
const vessel=item=>!!item&&dishes.includes(item.type);
const siteOf=({x,z,q,deck})=>({x,z,q,...(deck?{deck}: {})});
const sameFloor=(a,b)=>H.deckOf(a)===H.deckOf(b);
const sameSite=(a,b)=>!!a&&!a.on&&sameFloor(a,b)&&a.x===b.x&&a.z===b.z&&a.q===b.q;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const surface=b=>b.type==='water'?.134+.054*b.qty/b.capacity:.086+.061*b.qty/b.capacity;
const t=label=>window.qpetI18n.t(label);
const colors={
  pumpkinMeal:'#e99937',gardenMeal:'#eba25d',riceMeal:'#fff2cd',beefMeal:'#bd633b',
  cornMeal:'#f8c64d',picnicMeal:'#f1bd80',brothMeal:'#f6d58f',stewMeal:'#f59351',
  goldenMeal:'#ffd060',tunaMeal:'#f59c88',chickenMeal:'#df9a52',chewMeal:'#c88251',
  jerkyMeal:'#95472c',starMeal:'#f1aa55',pawsMeal:'#eea4b7',moonMeal:'#ffcf82',iceMeal:'#f2b9c3'
};

function foodModel(mats,b){
  const p=new Craft(mats,'glaze');
  const y=surface(b),tint=colors[b.id]||'#ae5932';
  const xs=b.type==='dish'?[-.202,.202]:[0];
  for(const x of xs){
    if(b.drink){
      const fountain=b.type==='water';
      const base=b.id==='spring'?'#5db2c8':tint;
      p.c(x,y-.005,0,fountain?.43:.255,.008,fountain?.43:.255,base,1,30);
      for(let i=0;i<3;i++){
        const a=i*.66+.31;
        const radius=fountain?.163:.08;
        p.e(x+radius*Math.cos(a),y+.001,radius*Math.sin(a),.011,.003,.046-.011*i,'#e3f9ff',0,-a);
      }
      if(fountain){
        p.ring(0,y+.001,0,.296,.296,.002,'#a8e8ef');
        p.e(0,.202,0,.122,.099,.122,'#9fdcee');
      }
    }else{
      // A shallow dome supports a scattering of individually glazed morsels.
      p.e(x,y-.019,0,.247,.047,.247,tint);
      for(let i=0;i<16;i++){
        const angle=2.4*i,r=.026*Math.sqrt(i);
        p.e(x+Math.cos(angle)*r,y+.01-.06*r,r*Math.sin(angle),
          .043,.038,.041,i%4?tint:i%8?'#ffdb94':'#f3ac62',.29,angle);
      }
    }
  }
  return p.group();
}

function nearestFace(item,at){
  if(item.type!=='dish')return item;
  const angle=item.q*Math.PI/2;
  const points=[-.202,.202].map(x=>({x:item.x+x*Math.cos(angle),z:item.z-x*Math.sin(angle)}));
  return distance(points[0],at)<distance(points[1],at)?points[0]:points[1];
}

// Independent from hand feeding. The renderer starts a reach only after
// walking, and the host commits a portion only on actual mouth contact.
// A revision and the previous care stamp make every contact idempotent.
export class Supper {
  constructor(home){
    this.home=home;
    this.contents=new Map();
    this.nextCheck=0;
    this.lastEmpty=-600;
    this.waiters=[];
  }
  get busy(){return !!this.meal;}
  get swallowing(){return !!this.meal&&(!!this.meal.pending||this.home.age<this.meal.swallowUntil);}
  // The walk outlives the rendered dinner (for example during an overlay
  // switch). Keep a read-only order on the trip, not just on the meshes.
  order(item,info){
    if(!vessel(item)||item.on)return;
    info ||= this.home.gardenInfo();
    const b=info.bowls.find(row=>row.item===item.id);
    if(b)return {item:item.id,revision:b.revision,token:b.token,kind:info.kind,breed:info.breed,site:siteOf(item)};
  }
  changed(order,info=this.home.gardenInfo()){
    const b=info.bowls.find(row=>row.item===order.item);
    if(b&&order.revision===b.revision&&order.token===b.token&&
      order.breed===info.breed&&order.kind===info.kind&&
      (!order.site||sameSite(this.home.layout.items.find(f=>f.id===order.item),order.site)))return false;
    this.nextCheck=Math.max(this.nextCheck,this.home.age+35);
    return true;
  }
  tap(item){
    if(!vessel(item)&&!['flowerpot','starVase','vase','shareBasket'].includes(item?.type))return false;
    const h=this.home;
    if(!this.swallowing){
      h.calls.cancel();
      this.stop();
      if(item.type==='shareBasket')h.book.showBasket();
      else h.book.showItem(item.id);
    }
    return true;
  }
  seek(){
    const h=this.home;
    if(this.meal||h.age<this.nextCheck||h.walk.moving||!h.inRoom)return false;
    this.nextCheck=h.age+7;
    const {state:s}=h.ui.snapshot();
    if(!s||s.sleeping||s.sick||s.waking||s.doze)return false;
    const {fullness,hydration}=s.stats;
    if(fullness>=48&&hydration>=48)return false;
    const info=h.gardenInfo();
    const favorite=info.recipes.find(r=>r.favorite)?.id;
    const options=info.bowls.map(b=>({
      b,item:h.layout.items.find(f=>f.id===b.item),
      need:b.drink?hydration:fullness
    })).filter(o=>o.need<48&&o.item&&o.b.suitable&&!o.item.on);
    const from=h.walk.ground||h.walk.at;
    // Prefer a favourite if it is only a few steps farther away. A nearby
    // water source still wins over a long trip to a bowl of soup.
    const urgency=o=>o.need+.42*distance(o.item,from)-(o.b.id===favorite ? .78 : 0);
    options.sort((a,b)=>urgency(a)-urgency(b));
    for(const {b,item} of options){
      if(!b.qty||!h.walk.space.approach(from,item))continue;
      const order=this.order(item,info);
      if(h.move(item,null,null,false,{supper:true,order})){
        this.plan=order;
        return true;
      }
    }
    if(options.length&&!options.some(o=>o.b.qty)&&h.age-this.lastEmpty>600){
      this.lastEmpty=h.age;
      h.ui.toast(t(options[0].b.drink?'水碗空了，添一点清水吧':'饭碗空了，添一点粮吧'));
    }
    return false;
  }
  arrive(item,manual=false){
    if(!vessel(item)||item.on)return false;
    const h=this.home,info=h.gardenInfo(),s=h.ui.snapshot().state;
    const b=info.bowls.find(b=>b.item===item.id),plan=this.plan;
    this.plan=null;
    if(!b||!b.qty||!b.suitable||!h.inRoom||s.sleeping||s.sick)return false;
    if(!sameFloor(item,h.walk.at)||!manual&&plan?.item===item.id&&this.changed(plan,info))return false;
    const stat=b.drink?s.stats.hydration:s.stats.fullness;
    if(stat>=(manual?(b.drink?87:84):62))return false;
    const target=nearestFace(item,h.walk.at),gap=distance(target,h.walk.at);
    if(gap<.3||gap>.68)return false;
    const duration=b.drink?3.75:4.35;
    h.api.visitPlace(item.id,'stand',duration+.35);
    h.readMemory();
    h.walk.heading=Math.atan2(target.x-h.walk.at.x,target.z-h.walk.at.z);
    const special=b.id!=='kibble'&&b.id!=='spring',recent=b.tastedAt&&Date.now()-b.tastedAt<120000;
    const taste=special&&!recent?(b.favorite?'favorite':!b.tastedAt?'new':null):null;
    this.meal={item,b,taste,site:siteOf(item),breed:info.breed,kind:info.kind,start:h.age,duration,level:surface(b),
      gap,bitten:0,last:-10,swallowUntil:0,ending:false};
    h.effect={use:'supper',item,start:h.age,duration:duration+.55};
    // Guests gather around the actual dining position. On a long walk,
    // signalling at departure would gather them in the previous room.
    h.company?.signal?.('meal',{...item,guestDrink:b.drink});
    return true;
  }
  async swallow(meal){
    const {item,b,breed,kind}=meal,h=this.home;
    meal.pending=true;
    meal.last=h.age;
    let result;
    try{
      result=await h.api.gardenAct({op:'bite',kind,breed,item:item.id,
        id:b.id,revision:b.revision,token:b.token,site:meal.site});
    }catch{result=null;}
    if(result?.ok&&b.id!=='kibble'&&b.id!=='spring')h.ui.guide?.mark?.('meal');
    meal.pending=false;
    if(this.meal!==meal)return;
    if(!result?.ok){
      this.stop();
      return;
    }
    b.qty=result.qty;b.revision=result.revision;b.token=result.token;
    meal.levelStart=meal.level;
    h.nextPlants=0;this.dirty=true;
    meal.swallowUntil=h.age+.18;
    h.ui.foley?.(b.drink?'lap':'bite',{dog:meal.kind==='dog',beat:meal.bitten});
    meal.bitten++;
    const {stats}=h.ui.snapshot().state;
    if(!b.qty||meal.bitten>=3||(b.drink?stats.hydration>=87:stats.fullness>=84)){
      // The last mouthful ends with a short lick and release. Avoid a
      // second empty-bowl dip while waiting for the next state event.
      meal.ending=true;
      meal.start=Math.min(meal.start,h.age-.79*meal.duration);
    }
  }
  stop(dispose=false){
    const h=this.home;
    if(h.effect?.use==='supper')h.effect=null;
    if(this.meal)this.nextCheck=h.age+14;
    this.plan=this.meal=null;
    if(dispose){
      this.farewell();
      for(const {model} of this.contents.values())release(model);
      this.contents.clear();
      this.lastInfo=null;
      this.dirty=true;
    }
  }
  invitePicnic(){
    // The book can remain open for as long as the player wants. Gather
    // visitors only when the world resumes and a portion is still packed.
    this.nextPicnic=0;
  }
  picnic(){
    const h=this.home;
    if(!h.company?.others?.length||h.book.open||h.tools.open||h.game.active||this.table||
       this.waiters.length||h.walk.moving||h.age<(this.nextPicnic||0))return;
    this.nextPicnic=h.age+8;
    const info=h.gardenInfo(),meal=info.picnic&&info.recipes.find(r=>r.id===info.picnic.id);
    if(!meal)return;
    const guest=h.company.others.find(m=>!m.resident&&!m.leaving&&!m.fetch&&!m.inMeeting&&
      m.breed!==info.breed&&(meal.species==='both'||meal.species===(m.dog?'dog':'cat'))&&
      h.age>=(m.guestFedAt??-600)+180&&sameFloor(m.at,h.walk.at));
    if(!guest)return;
    const wares={type:'dish',picnic:true,guestDrink:meal.group==='soup',...h.walk.at};
    if(distance(guest.at,h.walk.at)<=2.24&&!guest.walk.moving&&!guest.wish){
      this.welcome(guest,wares);
    }else h.company.signal?.('meal',wares);
  }
  async takePicnic(d){
    const h=this.home;
    d.pending=true;
    let result;
    try{result=await h.api.gardenAct(d.picnic);}catch{}
    if(this.table!==d)return;
    d.pending=false;
    if(!result?.ok){
      d.m.guestFedAt=undefined;
      this.farewell(d.m);return;
    }
    d.served=true;
    h.nextPlants=0;
    window.dispatchEvent(new Event('qpet-letter'));
  }
  // Visitors wait their turn for a separate, complimentary saucer. Never
  // spend the owner's portions, change the guest's save, or award care XP.
  welcome(m,item){
    const h=this.home;
    if(!item||!vessel(item)||item.on||!sameFloor(item,m.at)||m.leaving||h.age<(m.guestFedAt??-600)+180||
       this.waiters.some(q=>q.m===m)||this.table?.m===m)return;
    const info=h.gardenInfo();
    if(item.picnic){
      const meal=info.picnic&&info.recipes.find(r=>r.id===info.picnic.id);
      if(!meal||m.resident||!m.breed||m.breed===info.breed||
        meal.species!=='both'&&meal.species!==(m.dog?'dog':'cat'))return;
      this.waiters.push({m,drink:meal.group==='soup',until:h.age+13,picnic:{
        op:'guestBite',id:meal.id,to:m.breed,breed:info.breed,kind:info.kind,farmRevision:info.farmRevision}});
      return;
    }
    const b=info.bowls.find(b=>b.item===item.id);
    if(!b)return;
    // The last bite can empty the dish before a friend arrives, especially
    // with a single serving of soup. Their own saucer remains available.
    const invited=typeof item.guestDrink==='boolean'&&m.lookUntil>=h.age;
    if(invited||b.qty||this.meal?.item.id===item.id)
      this.waiters.push({m,drink:invited?item.guestDrink:b.drink,until:h.age+13});
  }
  farewell(m){
    this.waiters=this.waiters.filter(q=>m&&q.m!==m);
    const d=this.table;
    if(!d||m&&m!==d.m)return;
    release(d.plate);
    if(d.m.actor.habitatGesture?.guest)d.m.actor.habitatGesture=null;
    d.m.facing=null;
    this.table=null;
  }
  guest(m,dt){
    const h=this.home,w=m.walk,a=m.actor;
    let d=this.table;
    if(!d&&!this.waiters.length)return false;
    if(!h.inRoom||h.book.open||h.tools.open||h.retrieve?.active||h.company?.menu?.visible||
       h.game.active||h.ui.snapshot().state.sleeping){
      this.farewell();return false;
    }
    // A free saucer belongs to its guest. Calling the resident away must
    // not clear someone else's meal halfway through a bite.
    if(m.leaving||m.wish||w.moving||w.perch||d?.m===m&&!sameFloor(w.at,d.site)){
      this.farewell(m);return false;
    }
    if(d&&d.m!==m)return this.waiters.some(q=>q.m===m&&q.until>=h.age);
    if(!d){
      if(h.calls.pending||h.walk.moving||!sameFloor(w.at,h.walk.at)||
         distance(w.at,h.walk.at)<.78||distance(w.at,h.walk.at)>2.24){this.farewell(m);return false;}
      while(this.waiters.length&&this.waiters[0].until<h.age)this.waiters.shift();
      if(this.waiters[0]?.m!==m)return false;
      const {drink,picnic}=this.waiters.shift();
      if(picnic){
        const info=h.gardenInfo();
        if(info.picnic?.id!==picnic.id)return false;
        picnic.farmRevision=info.farmRevision;
      }
      const deck=H.deckOf(w.at);
      const track=H.toyTrack(h.layout,{type:'ball',deck});
      track.radius=.182;
      let site;
      for(const turn of [0,.58,-.58,1.14,-1.14,1.74,-1.74]){
        const yaw=w.heading+turn;
        const p={x:w.at.x+.438*Math.sin(yaw),z:w.at.z+.438*Math.cos(yaw),deck};
        if(!track.clear(w.at,p)||distance(p,h.walk.at)<.627||
          h.company.others.some(g=>g!==m&&sameFloor(p,g.at)&&distance(p,g.at)<.57))continue;
        site=p;break;
      }
      if(!site)return false;
      const p=new Craft(h.world.mats,'glaze');
      p.c(0,.028,0,.266,.047,.266,'#cf653d',1.19);
      p.c(0,.061,0,.324,.053,.324,'#ffe8b1',1.027);
      p.ring(0,.086,0,.294,.294,.017,drink?'#67b2d1':'#d78851');
      const plate=p.group();
      const base=H.baseY(site);
      plate.position.set(site.x,base+floorLift(h.layout,{...site,y:base})+.002,site.z);
      const fill={type:'waterBowl',id:picnic?.id||(drink?'spring':'kibble'),qty:2,capacity:5,drink};
      const content=foodModel(h.world.mats,fill);
      plate.add(content);plate.scale.setScalar(.001);
      h.world.group.add(plate);
      // Let a waiting friend finish the second serving before this guest
      // starts a chase or a shared nap across the dining space.
      m.facing=site;m.lookUntil=h.age+4.8;m.due=h.age+11.6;
      m.socialAt=Math.max(m.socialAt||0,m.due+6);
      if(!picnic)m.guestFedAt=h.age;
      m.play('stand',5.4);
      d=this.table={m,site,drink,plate,content,fill,picnic,elapsed:0};
    }
    d.plate.visible=!d.site.deck||!!h.world.deck||!!h.world.exterior;
    if(h.company.others.some(g=>g!==m&&sameFloor(d.site,g.at)&&distance(d.site,g.at)<.51)){
      this.farewell(m);return false;
    }
    const elapsed=d.elapsed+=d.pending?0:dt;
    const second=d.drink?3.48:3.85;
    const intro=.71;
    d.plate.scale.setScalar(Math.max(.001,Math.min(1,(elapsed-.15)*3.7,(intro+second+.42-elapsed)*3.8)));
    turnTo(w,d.site,dt);
    if(elapsed>=intro&&elapsed<intro+second){
      const step=a.avatar.dimensions().step;
      const u=(elapsed-intro)/second;
      a.habitatGesture={id:'supper',use:'home',guest:true,elapsed:elapsed-intro,duration:second,
        drink:d.drink,reach:.376/step,surface:(d.drink?.107:.128)/step};
      if((u>.29&&d.fill.qty===2)||(u>.69&&d.fill.qty===1)){
        if(d.picnic&&!d.served){
          if(!d.pending){m.guestFedAt=h.age;this.takePicnic(d);}
          return true;
        }
        d.fill.qty--;
        release(d.content);
        if(d.fill.qty){
          d.content=foodModel(h.world.mats,d.fill);
          d.plate.add(d.content);
        }
        h.ui.foley?.(d.drink?'lap':'bite',{dog:m.dog,beat:2-d.fill.qty});
      }
    }else if(a.habitatGesture?.guest)a.habitatGesture=null;
    if(elapsed>=intro+second+.42){
      if(d.served&&!m.resident)m.leavesAt=Math.min(m.leavesAt||Infinity,h.age+2.2);
      this.farewell(m);
    }
    return true;
  }
  dress(info){
    const {world}=this.home;
    if(!world?.furniture||!info?.bowls)return;
    const keep=new Set();
    const put=(id,signature,draw)=>{
      const node=world.furniture.get(id);
      if(!node)return;
      keep.add(id);
      const old=this.contents.get(id);
      if(old?.signature===signature&&old.model.parent===node)return;
      if(old)release(old.model);
      const model=draw();
      node.add(model);
      this.contents.set(id,{signature,model});
    };
    for(const b of info.bowls)if(b.qty){
      put(b.item,b.id+':'+b.qty+':'+b.type,()=>foodModel(world.mats,b));
    }
    for(const p of info.pots)if(p.id){
      put(p.item,p.id+':'+p.phase+':'+p.dry,()=>potted(world.mats,p));
    }
    for(const v of info.vases||[])if(v.stems.length){
      put(v.item,JSON.stringify(v.stems),()=>bouquet(world.mats,v.stems));
    }
    for(const b of info.feeders||[])if(b.full){
      put(b.item,'corn',()=>{
        const p=new Craft(world.mats,'matte');
        for(let i=0;i<18;i++){
          const rad=.037*Math.sqrt(i),a=2.4*i;
          p.e(rad*Math.sin(a),.531+.015*Math.cos(a*3),rad*Math.cos(a),.049,.044,.061,i%2?'#eda634':'#ffe180',0,a);
        }
        return p.group();
      });
    }
    for(const [id,{model}] of this.contents)if(!keep.has(id)){
      release(model);this.contents.delete(id);
    }
    this.lastInfo=info;
  }
  update(actor){
    const h=this.home;
    if(!h.inRoom||h.ui.snapshot().config.floating){
      if(this.meal||this.contents.size||this.table||this.waiters.length)this.stop(true);
      return;
    }
    const info=h.world.crops?.info;
    if(info?.picnic)this.picnic();
    if(this.dirty||this.layout!==h.layout||info&&this.lastInfo!==info){
      this.dress(this.dirty||!info?h.gardenInfo():info);
      this.layout=h.layout;this.dirty=false;
    }
    const m=this.meal;
    if(!m)return;
    const s=h.ui.snapshot().state;
    const elapsed=h.age-m.start,u=elapsed/m.duration;
    if(h.walk.moving||s.sleeping||s.sick||s.pet.breed!==m.breed||
       h.effect?.use!=='supper'||!h.layout.items.includes(m.item)||!sameSite(m.item,m.site)||u>=1){
      this.stop();return;
    }
    const step=actor.avatar.dimensions().step;
    // Approach the next height between bites. On the final swallow the
    // food mesh vanishes but the muzzle must not follow it into the ceramic.
    if(m.b.qty&&m.levelStart)m.level=m.levelStart+(surface(m.b)-m.levelStart)*Math.min(1,Math.max(0,h.age-m.last)*2.3);
    actor.habitatGesture={use:'home',id:'supper',elapsed,duration:m.duration,taste:m.taste,bitten:m.bitten,
      drink:m.b.drink,reach:(m.gap-(m.b.type==='water'?.135:.064))/step,
      surface:(m.level+(m.b.drink?0:.023))/step};
    const first=.22+.215*m.bitten;
    if(!m.pending&&!m.ending&&u>=first&&u<.81&&h.age-m.last>.6&&
      (actor.lastPose?.bite>.27||u>first+.072))this.swallow(m);
  }
}
