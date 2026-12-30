import {Vector3,Quaternion,Euler} from '../renderer/three.js';
import {clamp,lerp,smooth} from '../renderer/math.js';
import {atTime,catchDisc,doorstep,flight,putDown,throwAim,toySize,toySpace} from './toss.js';
import {floorLift} from './floorContact.js';
import {props} from './toyModels.js';
import {turnTo} from './companyWalk.js';
import {ThrowStation} from './throwStation.js';
import {Sling} from './slingshot.js';

const {atan2,sin,cos,hypot,PI}=Math;
const H=globalThis.QPetHabitat;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const yawTo=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const wrap=a=>atan2(sin(a),cos(a));
const grip=['ball','disc','bird'];
const furniture={ball:'fetchBall',disc:'fetchDisc',bird:'fetchBird'};
const t=s=>globalThis.qpetI18n?.t(s)||s;
const create=(tag,cls,text)=>{
  const el=document.createElement(tag);
  el.className='fetch-'+cls;
  if(text)el.textContent=text;
  if(tag==='button')el.type='button';
  return el;
};

globalThis.QPetLocale?.register(`
叼回来|Fetch|持ってきて|가져와|A buscar|Rapporte
抛出去|Throw|投げる|던지기|Lanzar|Lancer
再来一次|Again|もう一回|한 번 더|Otra vez|Encore
盯紧啦|Eyes on the toy!|じーっ…|집중!|¡Atención!|En piste !
找到啦|Got it!|見つけた！|찾았다!|¡Lo encontré!|Trouvé !
给你呀|Here you go!|はい、どうぞ|여기 있어!|¡Para ti!|Pour toi !
来接我吧|Coming back|いま帰るよ|돌아가는 중|Ya vuelvo|Je reviens
结束抛接|Finish fetch|遊びを終える|놀이 끝내기|Terminar el juego|Finir le jeu
先歇一会儿吧|Time for a rest|ちょっと休もう|잠깐 쉬어요|A descansar|Petite pause
换个空旷的地方再玩吧|Try a more open space|広い場所で遊ぼう|넓은 곳에서 놀아요|Busca un lugar más amplio|Cherche un peu plus de place
捡起上次的玩具|Picking up where we left off|前のおもちゃを取りに行くよ|지난번 장난감을 찾으러 가요|Voy por el juguete anterior|Je retrouve mon jouet
`);

export function throwView(origin,plan,camera,preferred){
  const from=origin,frames=plan?.frames;
  const sample=frames?.[Math.min(9,frames.length-1)];
  const yaw=sample&&gap(sample,from)>.025?yawTo(sample,from):preferred||0;
  const pitch=.397,cp=cos(pitch),sp=sin(pitch),s=sin(yaw),c=cos(yaw);
  const half=Math.tan((camera?.fov||26)*PI/360);
  const wide=half*(camera?.aspect||1);
  // Fixed launch position at the bottom third. Fit every bounce, including
  // a sideways deflection, before the camera settles into the shot.
  let d=Math.max(.856/wide,1.042/half);
  const fit=(x,y,z)=>{
    const dx=x-from.x,dz=z-from.z,dy=y-.223;
    const towards=dx*s+dz*c,up=dy*cp-towards*sp,depth=dy*sp+towards*cp;
    d=Math.max(d,(Math.abs(dx*c-dz*s)+.55)/(.85*wide)+depth,
      (up+.57+.79*half*depth)/(1.06*half),(-up+.33+.7*half*depth)/(.43*half));
  };
  if(frames)for(const p of frames)fit(p.x,p.y,p.z);
  const slide=.27*d*half;
  const target=new Vector3(from.x-slide*sp*s,H.baseY(from)+.223+slide*cp,from.z-slide*sp*c);
  const last=frames?.at(-1);
  return {target,distance:d,pitch,yaw,landing:last&&{x:last.x,y:H.baseY(from)+last.y,z:last.z}};
}

// One owner, one mesh, one route. The same piece of felt is in the
// player's hand, on the ground, in the animal's mouth and back again.
export class Retrieve {
  constructor(house,ui){
    this.h=house;this.ui=ui;
    this.phase='off';
    this.epoch=0;
    this.abort=new AbortController();
    const signal=this.abort.signal;
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.finish(true);},{signal});
    window.addEventListener('pagehide',()=>this.finish(true),{signal});
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&this.active){e.preventDefault();this.finish();}
    },{signal});
  }
  get active(){return this.phase!=='off';}
  get held(){return this.carry||0;}
  get player(){return this.guest?.actor||this.actor;}
  get runner(){return this.guest?.walk||this.h.walk;}
  context(){
    if(!this.active)return null;
    return {id:this.id,phase:this.phase,round:this.score,heldBy:this.held>.5?this.player.breed:null,
      toy:{x:this.point.x,z:this.point.z},returnTo:{...this.source}};
  }
  controls(){
    if(this.panel)return;
    if(!document.querySelector('link[data-fetch-style]')){
      const sheet=document.createElement('link');
      sheet.rel='stylesheet';sheet.dataset.fetchStyle='true';
      sheet.href=new URL('./retrieve.css',import.meta.url).href;document.head.append(sheet);
    }
    const panel=this.panel=create('section','game');
    panel.id='fetchGame';panel.hidden=true;
    const top=create('div','banner'),tag=create('div','score');
    tag.innerHTML='<svg viewBox="0 0 30 30" fill="#dc7641" aria-hidden="true"><path d="M6 21c0-4 6-11 9-11s9 7 9 11c0 7-6 4-9 4s-9 3-9-4"/><ellipse cx="5" cy="12" rx="3" ry="4"/><ellipse cx="11" cy="6" rx="3" ry="4"/><ellipse cx="19" cy="6" rx="3" ry="4"/><ellipse cx="25" cy="12" rx="3" ry="4"/></svg>';
    this.caption=create('span','caption');
    this.count=create('strong','count');
    tag.append(this.caption,this.count);
    this.close=create('button','close','×');
    this.close.onclick=()=>this.finish();
    top.append(tag,this.close);
    this.hint=create('span','hint');
    this.hint.setAttribute('role','status');
    this.launch=create('button','quick');
    this.launch.onclick=()=>this.phase==='stranded'?this.recall():this.throw(0,0);
    const base=create('div','footer');
    base.append(this.hint,this.launch);
    const handle=this.handle=create('button','grip');
    this.sling=new Sling({pad:handle,ready:()=>this.readyToThrow(),world:()=>this.world&&this.h.world,
      fixed:()=>this.post,yaw:()=>this.viewYaw(),preview:a=>this.preview(a),tap:()=>this.throw(0,0),
      launch:packet=>this.throw(0,0,0,0,packet)});
    handle.onclick=e=>{if(!e.detail&&this.readyToThrow())this.throw(0,0);};
    panel.append(top,base,handle);
    document.body.append(panel);
  }
  readyToThrow(){return this.phase==='ready'||this.phase==='won';}
  change(phase,notice){
    this.phase=phase;this.elapsed=0;
    this.reminded=false;
    const show=this.readyToThrow();
    this.launch.hidden=!show&&phase!=='stranded';this.handle.hidden=!show;
    this.sling?.show(show);
    this.launch.textContent=t(phase==='stranded'?'收回玩具':this.score?'再来一次':'抛出去');
    this.hint.textContent=t(notice||'向后拉，松手弹出 · 轻点抛出');
    this.count.textContent=this.score;
    this.panel.dataset.phase=phase;
  }
  open(id='ball',item){
    const h=this.h,{state:s,config:c,actor:a}=this.ui.snapshot();
    if(!grip.includes(id)||this.active||!s||!a||c.floating||c.docked||c.paused||c.settingsOpen||
      document.hidden||h.riverside?.active||h.game.active||h.book.open||h.tools.open||!this.ui.stage(true))return false;
    const fromBasket=item?.basket&&h.layout.items.some(f=>f.type==='basket'&&f.id===item.basket&&H.deckOf(f)===H.deckOf(item));
    if(item&&(!h.inRoom||item.type!==furniture[id]||!(fromBasket||h.layout.items.includes(item))))return false;
    if(s.sleeping||s.waking||s.sick||s.doze||s.stats.energy<16||h.inRoom&&
        (h.walk.inTray||h.walk.airborne||h.supper?.swallowing)){
      this.ui.toast(t('先歇一会儿吧'));return false;
    }
    this.controls();
    this.world=!!h.inRoom;
    this.actor=a;
    this.breed=s.pet.breed;this.dog=!!a.rig.S.dog;
    this.kind=h.layout.kind;this.layout=h.layout;
    this.id=id;this.item=item;this.size=toySize(id,this.breed,this.dog);
    this.meter=a.avatar.dimensions().meter;
    this.reach=this.reachFor(a);
    this.time=this.score=this.carry=this.orbit=this.rise=0;
    this.bound=null;this.stranded=false;this.surprise=null;
    this.nookAt={x:(a.nookAt?.x||0)*this.meter,z:(a.nookAt?.z||0)*this.meter};
    this.angle=this.world?h.walk.heading:a.petYaw||0;
    this.point=this.source={...this.at()};
    this.track=toySpace(this.world?h.layout:null,this.size.radius,[],item);
    this.room=this.world?h.walk.space:this.aisle();
    this.skin(this.id,this.size);
    this.close.setAttribute('aria-label',t('结束抛接'));
    this.handle.setAttribute('aria-label',t('抛出去'));
    this.caption.textContent=t('叼回来');
    this.panel.hidden=false;
    document.body.classList.add('retrieving');
    if(this.world){
      h.navigator?.saveGame?.();
      h.tools.closeTray();
      if(h.observing)h.observe(false);
      h.interrupt();
      h.company?.signal('fetch',this.at());
      h.world.offset.set(0,0,0);h.focus=false;
      if(h.world.free)h.world.reset?.();
      if(h.world.floorChoice!=null)h.world.floorChoice=null;
    }
    h.api.homeIntent();
    h.api.homeMotion('stand',18);
    this.ui.playMusic('play');
    this.change('prepare','盯紧啦');
    if(this.world&&h.walk.perch){
      if(!h.walk.ground||!this.walk({point:h.walk.ground,yaw:this.angle},()=>this.prepare()))this.blocked();
    }else this.prepare();
    return this.active;
  }
  hold(){return this.size.radius*(this.id==='disc'?.78:this.id==='bird'?.46:.62);}
  reachFor(actor){return clamp(actor.avatar.dimensions().step*(actor.rig.S.dog?2.27:2.11)+this.hold(),.34,.505);}
  cue(kind){
    const p=this.point,at=this.at(),yaw=this.viewYaw();
    const dx=p.x-at.x,dz=p.z-at.z;
    this.ui.foley?.(kind,{distance:hypot(dx,dz),pan:clamp((dx*cos(yaw)-dz*sin(yaw))*.71,-.91,.91)});
  }
  viewYaw(){
    const camera=this.ui.snapshot().camera;
    if(this.world)return this.post?.yaw??this.h.world.yaw??0;
    if(!camera)return 0;
    const dir=camera.getWorldDirection(new Vector3());
    return atan2(-dir.x,-dir.z);
  }
  at(){return this.world?this.runner.at:this.nookAt;}
  aisle(){
    return {free:p=>hypot(p.x,p.z)<.49,route:(a,b)=>[b]};
  }
  skin(id,size){
    const key=id+':'+size.scale;
    if(this.meshKey===key)return;
    this.layer?.dispose();
    this.layer=props(this.ui.scene,id,size);
    this.meshKey=key;
  }
  prepare(){
    const at=this.at(),source=this.item?
      {x:this.item.x,z:this.item.z,...(this.track.deck?{deck:1}:{})}:
      putDown(this.track,at,this.viewYaw()+.77,this.world?.52:.424);
    if(!source)return this.blocked();
    this.source=source;
    const old=this.world&&this.h.api.household?.()?.toy;
    if(old?.id===this.id&&H.deckOf(old)===H.deckOf(this.item)&&(!old.item||old.item===this.item?.id)&&this.track.free(old)){
      const pick=doorstep(this.room,this.track,at,old,this.reach);
      if(pick){
        this.point={x:old.x,z:old.z,y:0,...(this.track.deck?{deck:1}:{})};
        this.catchAt=pick;this.recovery=true;
        this.change('chase','捡起上次的玩具');
        if(this.walk(pick,()=>this.grab()))return;
        this.recovery=false;
      }
    }
    if(old)this.record(null);
    if(this.item){
      const pick=doorstep(this.room,this.track,at,this.item,this.reach);
      if(!pick)return this.blocked();
      this.source=source;
      this.point={...this.source,y:0};
      this.change('prepare','盯紧啦');
      // Keep the clicked toy in place until the animal has reached it.
      const ready=()=>this.change('ready');
      if(H.deckOf(at)===H.deckOf(pick.point)&&gap(pick.point,at)<.053)ready();
      else if(!this.walk(pick,ready))this.blocked();
      return;
    }
    this.point={...source,y:.214};
    this.change('ready');
  }
  record(p){
    if(!this.world||this.h.layout.kind!==this.kind)return;
    const toy=!this.item?.basket&&p&&Number.isFinite(p.x)&&Number.isFinite(p.z)?{id:this.id,x:p.x,z:p.z}:null;
    if(toy&&this.item)toy.item=this.item.id;
    if(toy&&this.track.deck)toy.deck=1;
    Promise.resolve(this.h.api.homeChange?.({kind:this.kind,op:'toy',toy})).catch(()=>{});
  }
  // Reserve both ends before giving a visitor the toy. A resting pet can
  // stay on the sofa; in a narrow room the original player keeps the turn.
  offerTurn(best){
    const c=this.h.company;
    if(!this.world||this.score%2!==1||!c?.others?.length||!c.floor||this.h.supper?.busy)return;
    const available=c.others.filter(m=>H.deckOf(m.at)===H.deckOf(this.source)&&!m.leaving&&!m.walk.perch&&!m.walk.airborne&&!m.walk.inTray&&
      !m.fetch&&!m.record.sleeping&&!m.record.sick&&m.record.stats.energy>=18&&
      (!m.wish||m.wish==='look')&&gap(m.at,this.source)<5.4);
    for(let i=0;i<available.length;i++){
      const m=available[(i+(this.score>>1))%available.length];
      const peers=c.peers(m),space=c.floor(m.walk,peers);
      const obstacles=peers.filter(w=>gap(w.at,this.source)>.36).map(w=>({...w.at,w:.4,d:.4}));
      const track=toySpace(this.layout,this.size.radius,obstacles,this.item);
      const reach=this.reachFor(m.actor);
      if(!track.free(best.plan.final)||!track.free(this.source))continue;
      const pick=doorstep(space,track,m.at,best.plan.final,reach);
      if(!pick||c.occupied(m,pick.point))continue;
      const drop=doorstep(space,track,pick.point,this.source,reach);
      if(!drop||c.occupied(m,drop.point))continue;
      m.walk.interrupt();m.wish=m.target=m.docked=m.facing=null;
      this.guest=m;m.fetch=this;m.play('stand',40);
      this.reach=reach;this.room=space;this.track=track;
      best.pick=pick;best.jump=null;
      return;
    }
  }
  releaseTurn(){
    const m=this.guest;
    if(!m)return;
    if(m.fetch===this){
      m.fetch=null;m.due=this.h.age+3;
      if(m.actor.habitatGesture?.id==='retrieve')m.actor.habitatGesture=null;
      if(this.owns){m.walk.interrupt();m.target=null;this.owns=false;}
    }
    this.guest=null;this.reach=this.reachFor(this.actor);this.room=this.h.walk.space;
  }
  trackForGuests(){
    const others=this.h.company?.others||[];
    const guests=others.filter(m=>!m.leaving&&m.at&&gap(m.at,this.point)>.5)
      .map(m=>({x:m.at.x,z:m.at.z,w:.43,d:.43,deck:H.deckOf(m.at)}));
    return toySpace(this.layout,this.size.radius,guests,this.item);
  }
  preview(a){
    const {weather}=this.ui.snapshot(),dims=this.actor.avatar.dimensions();
    const guard={...this.at(),radius:dims.radius*.77+this.size.radius,height:dims.height*.785};
    const track=this.world?this.trackForGuests():this.track;
    const plan=flight(this.id,this.point,a,track,weather||{},!this.world,guard);
    return {plan,a,track,bottom:this.size.bottom,actor:guard};
  }
  throw(dx,dy,ms,yaw=this.viewYaw(),preview=null){
    if(!this.readyToThrow())return false;
    const {state:s,weather}=this.ui.snapshot();
    if(s.stats.energy<16){this.ui.toast(t('先歇一会儿吧'));this.finish();return false;}
    const aim=preview?.a||throwAim(dx,dy,yaw,document.documentElement.clientWidth,document.documentElement.clientHeight,ms);
    const at=this.at();
    const dims=this.actor.avatar.dimensions();
    const guard={...at,radius:dims.radius*.77+this.size.radius,height:dims.height*.785};
    if(this.world){
      this.room=this.h.walk.space;
      this.track=preview?.track||this.trackForGuests();
      if(this.post&&aim.tap){aim.x=-sin(yaw);aim.z=-cos(yaw);aim.lob=this.dog&&this.id==='disc';}
      else if(this.id==='disc'&&this.dog&&aim.tap){
        const forward=yawTo(at,this.point);
        aim.x=sin(forward);aim.z=cos(forward);aim.lob=true;
      }
    }
    let best=null;
    // Taps pick an open lane. A swipe keeps the supplied heading, including
    // a wall reflection. If the landing is inaccessible, stop on the last
    // reachable stretch of the roll instead of warping across a planter.
    for(const yawShift of (aim.tap&&!this.post?[0,.87,-.87,1.63,-1.63,PI]:[0])){
      const a={...aim,x:aim.x*cos(yawShift)+aim.z*sin(yawShift),z:aim.z*cos(yawShift)-aim.x*sin(yawShift)};
      const plan=preview?.plan||flight(this.id,this.point,a,this.track,weather||{},!this.world,guard);
      const jump=this.id==='disc'&&this.world&&this.dog&&s.stats.energy>=32&&
        catchDisc(plan,this.actor,this.h.walk,this.track,this.size,this.h.company?.others,this.item);
      // A human-aimed shot must reach its actual previewed destination.
      // Keep the toy where it lands and offer a retrace if no muzzle fits.
      for(let n=plan.frames.length-1;n>=(preview?plan.frames.length-1:0);n-=7){
        const last=plan.frames[n];
        if(last.y>.019)continue;
        const pick=doorstep(this.room,this.track,at,last,this.reach);
        if(!pick)continue;
        const score=gap(last,this.source)-Math.abs(yawShift)*.19+(jump?1.93:0);
        if(!best||score>best.score){
          const step=plan.duration/(plan.frames.length-1);
          plan.frames.length=n+1;plan.duration=n*step;plan.final=last;
          plan.events=plan.events.filter(e=>e.frame<=n);
          best={a,plan,pick,score,jump};
        }
        break;
      }
      if(best&&best.score>(this.world?1.35:.48))break;
    }
    if(!best&&preview)best={plan:preview.plan,a:aim,pick:null};
    if(!best||best.plan.frames.length<2){this.blocked();return false;}
    this.stranded=!best.pick;
    if(!this.stranded)this.offerTurn(best);
    this.plan=best.plan;this.catchAt=best.pick;this.aim=best.a;
    this.bound=best.jump&&this.h.walk.intercept(best.jump);
    this.departed=this.waiting=false;
    this.eventAt=0;
    this.record(this.stranded?null:this.plan.final);
    const bounceBack=this.plan.events.find(e=>e.kind==='paw');
    const shy=s.pet.personality==='shy',bold=s.pet.personality==='mischievous';
    const familiar=clamp((s.life?.bond||0)/70);
    this.surprise=preview&&this.id==='ball'&&bounceBack&&!this.dog&&s.stats.energy>24&&
      Math.random()<(shy?.39:bold?.29:.21)*(1-.33*familiar)?bounceBack.frame/90:null;
    this.change('fly','盯紧啦');
    if(this.world){
      // Keep the exact release frame through the pick-up and return.
      // A quick toss has no dragged preview, so frame its open lane here.
      const camera=this.ui.snapshot().camera;
      this.stationShot=this.post||preview?.shot||throwView(this.source,best.plan,camera,this.teeYaw);
      this.adaptShot(camera,true);
    }
    this.cue(this.id==='disc'?'disc':'throw');
    this.h.company?.signal(this.id,this.plan.final);
    return true;
  }
  // Resize around a single fixed launch axis. Keep the preview intact
  // during a throw. Recompute only if the viewport actually changes.
  adaptShot(camera,initial=false){
    const shot=this.stationShot;
    if(!shot||shot.firstPerson||!camera?.aspect)return;
    const key=camera.aspect+':'+camera.fov;
    if(key===this.shotFormat&&!initial)return;
    if(this.shotFormat&&!initial){
      const fit=throwView(this.source,this.shotPlan,camera,shot.yaw);
      this.stationShot=fit;
    }else this.shotPlan=this.plan;
    this.shotFormat=key;
  }
  recall(){
    if(this.phase!=='stranded'||!this.plan)return;
    this.change('recall','收回玩具');this.cue('throw');
  }
  walk(route,done){
    const key=++this.epoch;
    if(this.world){
      this.owns=true;
      const stalk=!this.player.rig.S.dog&&this.phase==='fly';
      if(this.guest){
        const m=this.guest,c=this.h.company;
        const path=c.floor(m.walk,c.peers(m)).route(m.at,route.point,.02);
        const ok=!!path&&c.to(m,route.point,{route:path,swift:true,stalk,yaw:route.yaw,arrive:()=>{
          if(key!==this.epoch||!this.active||this.guest!==m)return;
          this.owns=false;done();
        }});
        if(!ok)this.owns=false;
        return ok;
      }
      const ok=this.h.goTo(route.point,{swift:this.phase!=='prepare',stalk,yaw:route.yaw,
        onArrive:()=>{
          if(key!==this.epoch||!this.active)return;
          this.owns=false;done();
        },
        onCancel:()=>{
          if(key!==this.epoch||!this.active)return;
          this.owns=false;
          if(this.phase!=='call')this.finish(true);
        }});
      if(!ok)this.owns=false;
      return ok;
    }
    this.path={route,done};
    return true;
  }
  nookStep(a,dt){
    const prev=this.at(),path=this.path;
    if(path){
      const {point,yaw}=path.route;
      const remaining=gap(prev,point),end=remaining<.003;
      const dir=end?yaw:yawTo(prev,point);
      const delta=wrap(dir-this.angle);
      const turn=clamp(delta,-dt*5.15,dt*5.15);
      this.angle=wrap(this.angle+turn);
      if(end&&Math.abs(delta)<.022){this.path=null;path.done();}
      else{
        const speed=lerp(.19,.777,smooth(0,.268,remaining));
        const step=end?0:Math.min(remaining,dt*speed*smooth(.82,.13,Math.abs(delta)));
        prev.x+=sin(dir)*step;prev.z+=cos(dir)*step;
        const rate=step/Math.max(.001,dt),pivot=Math.min(1,Math.abs(turn)/(dt*4.71));
        const run=smooth(.28,.61,rate);
        a.stroll={x:0,z:0,ready:1,yaw:this.angle,watch:.026,turn:Math.sign(turn)*pivot,
          look:clamp(delta*.4,-.46,.46),gaze:0,run,walk:Math.max((1-run)*clamp(rate*4.2),pivot*.44),
          cadence:Math.max(.74*pivot,rate/(.218+run*.087)),retrieve:this.held>.4};
      }
    }
    a.nookAt={x:prev.x/this.meter,z:prev.z/this.meter};
    a.homeYaw=this.angle;
  }
  grab(){
    this.catchAt.reach=gap(this.at(),this.point);
    this.change('grab','找到啦');
  }
  bring(){
    this.carry=1;
    const route=doorstep(this.room,this.track,this.at(),this.source,this.reach);
    if(!route){this.blocked();return;}
    this.drop=route;
    this.change('back','来接我吧');
    if(!this.walk(route,()=>this.deliver()))this.blocked();
  }
  deliver(){
    const at=this.at();
    const d=gap(at,this.source);
    if(d<.289||d>.542||this.phase==='call'){
      const p=putDown(this.track,at,this.world?this.runner.heading:this.angle,this.reach);
      if(!p)return this.blocked();
      this.source=p;
    }
    this.point={...this.source,y:0};
    const s=this.ui.snapshot().state;
    const playful=['mischievous','goofy','lively'].includes(s.pet.personality);
    const reluctant=!!this.player.rig.S.dog&&this.id==='disc'&&s.stats.energy>24&&
      this.score%3!==1&&Math.random()<(playful?.26:.11)+clamp((s.life?.bond||0)/1600,0,.07);
    const tease=!this.recovery&&(reluctant||this.player.breed==='tuxedo'&&this.score%3!==2);
    this.drop={reach:gap(at,this.source),tease};
    this.change('drop',tease?'藏一下再还你':'给你呀');
  }
  win(){
    this.carry=0;
    this.releaseTurn();
    if(!this.recovery){
      this.score++;
      this.h.api.retrieveDone?.(this.id);
      this.h.emit('fetch',{id:this.id});
      this.h.company?.signal('celebrate',this.point);
    }
    this.recovery=false;
    this.plan=null;
    this.record(null);
    this.cue('fetchDrop');
    this.change('won','给你呀');
  }
  event(kind,detail={}){
    if(!this.active)return;
    if(kind==='call'){
      // A room call changes the destination of a return. A furniture call
      // takes precedence: leave the toy on the floor before climbing up.
      if(this.held>.5&&!detail.item&&!this.guest){
        this.carry=1;
        this.change('call','来接我吧');
      }else this.finish(true);
    }else if(kind==='arrive'&&detail.source==='call'&&this.phase==='call'){
      this.deliver();
    }else if(['reset','switch','leave','pause','suspend','dispose'].includes(kind))this.finish(true);
  }
  blocked(){
    this.ui.toast(t('换个空旷的地方再玩吧'));
    this.finish(false);
  }
  finish(save=false){
    if(!this.active)return;
    const h=this.h;
    if(this.world&&save&&!this.stranded&&!this.readyToThrow()&&this.phase!=='prepare'){
      const p=this.held>.5?putDown(this.track,this.at(),this.runner.heading,this.reach):this.point;
      this.record(p&&this.track.free(p)?p:this.source);
    }else if(this.world&&this.phase!=='prepare')this.record(null);
    if(!this.world&&h.nookWalk?.places){
      h.nookWalk.places.set(this.breed,{x:this.nookAt.x/this.meter,z:this.nookAt.z/this.meter});
    }
    this.epoch++;
    this.phase='off';
    this.releaseTurn();
    if(this.bound&&!this.bound.launched&&h.walk.sequence[0]===this.bound)h.walk.interrupt();
    this.bound=null;
    if(this.owns&&h.trip?.source==='trip')h.stopRoute('retrieve');
    this.owns=false;
    this.sling?.show(false);
    this.shot=this.plan=this.path=this.catchAt=this.drop=null;
    this.post?.close();if(this.post&&h.world.view)delete h.world.view.throwing;this.post=null;
    this.stationShot=this.shotPlan=this.shotFormat=null;this.teeYaw=null;
    if(this.world)h.navigator?.restoreGame?.();
    this.recovery=false;this.carry=0;
    this.panel.hidden=true;
    document.body.classList.remove('retrieving');
    this.actor=this.item=null;
    this.layer?.dispose();this.layer=null;this.meshKey=null;
    this.checkAt=0;this.idle=null;
    if(!save)h.api.homeMotion('stand',2.2);
  }
  before(a,dt){
    if(!this.active)return;
    const h=this.h,{state:s,config:c}=this.ui.snapshot();
    if(!s||!a||s.pet.breed!==this.breed||a!==this.actor||this.world!==h.inRoom||
       this.world&&(h.layout!==this.layout||h.layout.kind!==this.kind)||document.hidden||
       c.floating||c.paused||c.docked||c.settingsOpen||s.sleeping||s.sick||s.doze||
       h.tools.open||h.book.open||h.game.active||!this.ui.stage(true)){
      this.finish(true);return;
    }
    this.dt=dt=clamp(dt,.001,.09);this.elapsed+=dt;this.time+=dt;
    if(this.guest&&(this.guest.leaving||!h.company.others.includes(this.guest)||
       this.owns&&!this.guest.walk.moving||this.elapsed>31))return this.finish(true);
    if(this.readyToThrow()&&this.elapsed>55&&!this.sling?.pulling){this.finish();return;}
    if(!this.sling?.pulling&&(this.phase==='ready'&&this.item||this.phase==='won'))this.point.y=.214*smooth(0,.414,this.elapsed);
    if(this.world&&this.item&&this.phase!=='prepare'){
      if(!this.post&&this.readyToThrow()){
        this.post=new ThrowStation(this.source,this.teeYaw??(yawTo(this.at(),this.source)+PI),this.track,this.ui.snapshot().camera);
      }
      if(this.post){
        this.stationShot=this.post;
        this.post.update(this.h.world.view,!!this.sling?.pulling);
        if(this.readyToThrow()&&!this.sling?.pulling){
          const next=this.post.releasePoint(this.track,this.size.bottom,this.dog&&this.id==='disc');
          const k=this.phase==='won'?smooth(.15,.62,this.elapsed):1;
          for(const axis of ['x','y','z'])next[axis]=lerp(this.source[axis]||0,next[axis],k);
          this.point=next;
        }
      }
    }
    if(this.phase==='stranded'&&this.elapsed>8)this.recall();
    if(this.phase==='recall'){
      const f=smooth(0,Math.min(1.45,.55+this.plan.duration*.41),this.elapsed);
      this.point=atTime(this.plan,(1-f)*this.plan.duration);
      if(f>=1){
        this.stranded=false;this.plan=null;
        this.change('ready');this.cue('fetchDrop');
      }
    }
    if(this.phase==='fly'){
      const {plan}=this,at=atTime(plan,this.elapsed);
      this.point=at;
      const bound=this.bound;
      if(bound&&!bound.launched&&(!bound.age||Math.abs(bound.age-this.elapsed)>.046)){
        // A newly occupied lane can delay the preparation. Never stretch a
        // delayed jump to follow a disc that has already passed overhead.
        if(h.walk.sequence[0]===bound)h.walk.interrupt();
        this.bound=null;
      }
      if(this.bound){
        const until=this.elapsed-bound.catchPlan.contact;
        this.carry=smooth(-.053,.049,until);
        if(until>=.049){
          this.carry=1;
          this.change('grab','找到啦');
          this.cue('fetchDrop');
        }
      }
      if(plan.events[this.eventAt]?.frame<=at.frame){
        while(plan.events[this.eventAt]?.frame<=at.frame)this.eventAt++;
        this.cue(this.id==='ball'?'bounce':this.id==='bird'?'chirpToy':'fetchDrop');
      }
      const release=this.player.rig.S.dog?.245:this.surprise!=null?this.surprise+.49:.394;
      const start=this.catchAt&&Math.max(release,plan.duration-gap(this.catchAt.point,this.at())/(this.world?1.4:.75)-.31);
      if(!this.stranded&&!this.bound&&!this.departed&&this.elapsed>=Math.min(start,plan.duration)){
        this.departed=true;
        if(!this.walk(this.catchAt,()=>{
          if(this.phase==='fly')this.waiting=true;
          else this.grab();
        })){
          this.stranded=true;this.record(null);
        }
      }
      if(!this.bound&&this.elapsed>=plan.duration){
        if(this.stranded)this.change('stranded','玩具卡住啦');
        else if(this.waiting)this.grab();
        else this.change('chase','盯紧啦');
      }
    }
    if(!this.world)this.nookStep(a,dt);
    if(!this.active)return;
    if(this.phase==='call'&&!h.walk.moving&&!h.calls.pending&&this.elapsed>.94)this.deliver();
    if(this.phase==='call'&&this.elapsed>26)return this.finish(true);
    if(this.phase==='won'&&this.elapsed>1.15&&!this.reminded){
      this.hint.textContent=t('向后拉，松手弹出 · 轻点抛出');
      this.reminded=true;
    }
    // Keep the host's natural idle timer from making a small run in place
    // or replacing the toy with an unrelated accessory halfway through.
    a.homeRoute=a.action;
    const at=this.at();
    if(this.guest){
      const watch=this.held>.46?at:this.point;
      turnTo(h.walk,watch,dt);
      a.homeYaw=h.walk.heading;
      a.habitatGesture={use:'home',id:'retrieve',elapsed:this.time,ready:1,
        watch:clamp(((watch.y||0)-.22)/Math.max(.42,gap(h.walk.at,watch)),-.62,.46),
        look:clamp(wrap(yawTo(h.walk.at,watch)-h.walk.heading),-.51,.51),eager:.15};
      a=this.player;
    }
    let angle=this.world?this.runner.heading:this.angle;
    if(this.readyToThrow()&&!a.stroll&&!h.walk.moving){
      const delta=wrap(yawTo(at,this.point)-angle),turn=clamp(delta,-dt*4.51,dt*4.51);
      angle=wrap(angle+turn);
      if(this.world)h.walk.heading=angle;
      else this.angle=angle;
      if(Math.abs(turn)>.045){
        const weight=clamp(Math.abs(turn)/(dt*4.51));
        a.stroll={x:0,z:0,yaw:angle,ready:1,look:.36*Math.sign(turn),gaze:0,
          turn:Math.sign(turn)*weight,watch:0,walk:.42*weight,run:0,cadence:weight*1.53};
      }
    }
    a.homeYaw=angle;
    const grab=this.phase==='grab',drop=this.phase==='drop';
    const tease=drop&&this.drop.tease;
    const u=clamp((this.elapsed-(tease?.74:0))/(grab?(a.rig.S.dog?1.06:1.35):.95));
    let dip=0;
    if(grab&&!this.bound||drop){
      dip=smooth(grab?.12:.018,.466,u)*smooth(.965,.595,u);
      this.carry=grab?smooth(.443,.574,u):smooth(.602,.485,u);
      if(tease&&!u)dip=.57*sin(this.elapsed*PI/.74)**2;
    }
    const aim=this.phase==='fly'?atTime(this.plan,this.elapsed+.14):this.point;
    const dx=aim.x-at.x,dz=aim.z-at.z;
    const watch=clamp(((aim.y||0)-.25)/Math.max(.29,hypot(dx,dz)),-.9,.82);
    const reach=grab?this.catchAt.reach:drop?this.drop.reach:this.reach;
    const step=a.avatar.dimensions().step;
    if(a.stroll){
      a.stroll.retrieve=this.held>.5||!!this.bound&&a.stroll.retrieve;
      if(!this.bound&&!a.stroll.retrieve&&this.phase==='fly')a.stroll.watch=watch;
    }else if(this.phase!=='call'){
      const stance=this.readyToThrow()||this.phase==='fly'&&!this.departed;
      const jump=this.phase==='fly'&&this.surprise!=null?this.elapsed-this.surprise:-1;
      if(jump>=0&&jump<.4)this.hint.textContent=t('球又弹回来了');
      const startled=smooth(0,.083,jump)*smooth(.311,.121,jump);
      const lean=smooth(.12,.29,jump)*smooth(.56,.31,jump);
      const tension=this.sling?.packet?.a?.strength||0;
      a.habitatGesture={use:'home',id:'retrieve',elapsed:this.time,ready:smooth(0,.38,this.time),
        dip:dip+.25*lean,carry:this.held>.28,look:clamp(wrap(yawTo(at,aim)-angle),-.54,.54),
        watch:stance?lerp(watch,.45,startled):this.held>.5?.14:0,
        eager:stance?lerp(.52+.43*cos(5*this.time),.994,tension):grab?smooth(.455,.02,u):0,
        reach:(reach-this.hold())/step,surface:Math.max(.082,this.size.bottom+.029)/step};
    }
    if(grab&&this.bound&&!h.walk.moving){
      this.bound=null;this.bring();
    }else if(grab&&!this.bound&&u>=1)this.bring();
    else if(this.phase==='drop'&&u>=1)this.win();
    if(!this.active)return;

    if(this.world&&this.stationShot&&!this.sling?.pulling)this.adaptShot(this.ui.snapshot().camera);
    // The opening throw and chase share a wide shot. During a return,
    // frame the mouth rather than an invisible, obsolete landing point.
    const focus=this.held>.53?at:aim,dist=gap(at,focus);
    const dy=Math.max(0,(focus.y||0)-(focus===at?H.baseY(at):0)-.49);
    const returning=this.phase==='back'||drop||this.readyToThrow();
    const behind=wrap(returning?(drop||this.readyToThrow()?yawTo(at,this.source):this.drop?.yaw||0):
      this.catchAt?.yaw||0);
    const arc=returning||grab?1:this.phase==='chase'||this.phase==='fly'?
      smooth(1.53,.29,dist)*smooth(.19,.64,this.elapsed):0;
    // A near frontal approach otherwise hides a small nose directly
    // behind the throw handle. Slide far enough to see both eyes and toy.
    const front=this.readyToThrow()?.796*smooth(1.26,.13,Math.abs(behind)):0;
    const turn=Math.max(front,smooth(1.4,2.88,Math.abs(behind))*arc);
    const blend=1-Math.exp(-dt*5);
    // Keep the handle beside the animal even when the return approach
    // faces away. Do not cross the whole screen at the +/-pi boundary.
    const side=(Math.abs(behind)>2.83||Math.abs(behind)<.086)&&Math.abs(this.orbit)>.14?
      Math.sign(this.orbit):Math.sign(behind)||1;
    this.orbit=lerp(this.orbit,turn*side*1.39,blend);
    this.rise=lerp(this.rise,.24*turn,blend);
    const toy={x:this.point.x,z:this.point.z,y:H.baseY(this.source)+(this.point.y||0)+this.size.bottom};
    this.shot={runner:at,orbit:this.orbit,rise:this.rise,toy:this.held>.53?null:toy,
      anchor:{x:lerp(at.x,focus.x,.405),z:lerp(at.z,focus.z,.405),
      y:H.baseY(this.source)+.31+dy*.44},radius:Math.max(.635,.394+dist*.54,.48+dy*.68)};
  }
  // A suspended game leaves one recoverable toy in its own home. If the
  // owner built a cupboard over it, retire the toy to the basket instead.
  atRest(){
    const h=this.h;
    if(!h.inRoom||!h.world.group.visible||h.tools.open||!this.ui.stage(true)){
      if(this.layer)this.layer.root.visible=false;
      this.checkAt=0;return null;
    }
    if(!this.checkAt||this.checkAt<performance.now()||this.layout!==h.layout){
      this.checkAt=performance.now()+1300;
      const saved=h.api.household?.()?.toy;
      this.layout=h.layout;
      this.idle=null;
      if(saved&&grip.includes(saved.id)){
        const size=toySize(saved.id,h.actor.breed,!!h.actor.rig.S.dog);
        const item=saved.item&&h.layout.items.find(f=>f.id===saved.item&&f.type===furniture[saved.id]);
        if((!saved.item||item)&&H.deckOf(item)===H.deckOf(saved)&&toySpace(h.layout,size.radius,[],item).free(saved)){
          this.idle={...saved,size,item};
          this.skin(saved.id,size);
        }else{
          h.api.homeChange?.({kind:h.layout.kind,op:'toy',toy:null});
        }
      }
      if(!this.idle&&this.layer){
        this.layer.dispose();this.layer=null;this.meshKey=null;
      }
    }
    return this.idle;
  }
  pick(x,y){
    if(this.active||!this.idle||!this.layer?.root.visible)return false;
    const p=this.layer.toy.getWorldPosition(new Vector3()).project(this.ui.snapshot().camera);
    if(p.z<-1||p.z>1||hypot((p.x+1)*innerWidth/2-x,(1-p.y)*innerHeight/2-y)>30)return false;
    return this.open(this.idle.id,this.idle.item);
  }
  frame(camera){
    const h=this.h,saved=!this.active&&this.atRest();
    if(!this.active&&!saved)return;
    const world=!!saved||this.world;
    const a=saved?h.actor:this.player;
    const {root,toy,shadow}=this.layer;
    const size=saved?saved.size:this.size,m=world?h.actor.avatar.dimensions().meter:this.meter;
    const id=saved?saved.id:this.id,p=saved||this.point;
    if(world&&(!h.world.group.visible||saved&&H.deckOf(saved)&&h.world.deck===0)){root.visible=false;return;}
    const placed=saved?saved.item:this.item;
    if(placed){
      const original=h.world.furniture?.get(placed.id);
      if(!saved&&this.phase==='prepare'&&h.walk.perch){
        root.visible=false;return;
      }
      if(original)original.visible=false;
    }
    root.visible=true;
    const reveal=saved||placed?1:smooth(.066,.332,this.time);
    toy.scale.setScalar(size.scale*reveal);
    root.scale.setScalar(1/m);
    if(world)root.position.copy(h.world.group.position);
    else root.position.set(0,0,0);
    const deck=H.deckOf(saved||this.source),base=deck*H.blueprint.height;
    const under=q=>world?base+floorLift(h.layout,{x:q.x,y:base,z:q.z,deck}):0;
    const ground=under(p);
    const held=saved?0:this.held;
    toy.position.set(p.x,ground+size.bottom+(p.y||0),p.z);
    if(held>0){
      const rig=a.rig;
      const center=rig.face?.lip?rig.head.localToWorld(rig.face.lip.clone()):a.avatar.anchor('chin');
      center.sub(root.position).multiplyScalar(m);
      center.x+=sin(a.petYaw)*this.hold();center.z+=cos(a.petYaw)*this.hold();
      center.y=Math.max(under(center)+size.bottom,center.y-.016);
      toy.position.lerp(center,held);
    }
    const fly=!saved&&this.phase==='fly',spin=p.spin||0;
    const q=new Quaternion();
    if(id==='ball'){
      const axis=this.aim&&!saved?new Vector3(this.aim.z,0,-this.aim.x):new Vector3(1,0,0);
      q.setFromAxisAngle(axis.normalize(),spin);
    }else if(id==='disc'){
      q.setFromEuler(new Euler(fly&&!p.ground?.18*sin(spin*.47):0,spin,0,'ZXY'));
    }else{
      q.setFromEuler(new Euler(fly&&!p.ground?spin*.42:0,spin*.21,fly&&!p.ground?.41*sin(spin):0,'YXZ'));
    }
    if(held){
      const gripAngle=id==='disc'?-.34:id==='bird'?.24:.11;
      q.slerp(new Quaternion().setFromEuler(new Euler(gripAngle,a.petYaw,0,'YXZ')),held);
    }
    toy.quaternion.copy(q);
    const surface=under(toy.position),air=Math.max(0,toy.position.y-surface-size.bottom);
    shadow.position.set(toy.position.x,surface+.0024,toy.position.z);
    shadow.scale.setScalar(1+.43*air);
    for(const o of shadow.children)o.material.opacity=.102*reveal/(1+6*air);
    if(saved)return;
    if(!world&&this.shot){
      const {anchor,radius}=this.shot;
      const aim=new Vector3(anchor.x,anchor.y,anchor.z).divideScalar(m);
      const manual=this.ui.view.orbitYaw||this.ui.view.orbitPitch;
      const yaw=this.viewYaw()+(manual?0:this.orbit);
      const pitch=clamp(.364+(this.ui.view.orbitPitch||0)+(manual?0:this.rise),.22,1.086);
      const distance=clamp(radius*1.17/(m*Math.tan(camera.fov*PI/360)*Math.min(1,camera.aspect)),12,65);
      const k=smooth(0,.44,this.time);
      const eye=new Vector3(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)).multiplyScalar(distance).add(aim);
      camera.position.lerp(eye,k);
      camera.lookAt(new Vector3(0,1.9,0).lerp(aim,k));
      camera.updateMatrixWorld();
    }
    if(this.readyToThrow()&&!this.sling?.pulling){
      const q=toy.getWorldPosition(new Vector3()).project(camera);
      const w=document.documentElement.clientWidth,h=document.documentElement.clientHeight;
      const x=(q.x+1)*w*.5,y=(1-q.y)*h*.5;
      this.handle.hidden=reveal<.7||q.z>1||q.z<-1||x<8||x>w-8||y<44||y>h-60;
      this.handle.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px) translate(-50%,-50%)';
    }
    this.sling?.frame(camera);
  }
  dispose(){
    this.finish(true);this.abort.abort();
    this.sling?.dispose();
    this.layer?.dispose();this.layer=null;
    this.panel?.remove();
  }
}
