import {Vector3,Quaternion,Euler} from '../renderer/three.js';
import {clamp,lerp,smooth} from '../renderer/math.js';
import {atTime,doorstep,flight,putDown,throwAim,toySize,toySpace} from './toss.js';
import {floorLift} from './floorContact.js';
import {props} from './toyModels.js';

const {atan2,sin,cos,hypot,PI}=Math;
const H=globalThis.QPetHabitat;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const yawTo=(a,b)=>atan2(b.x-a.x,b.z-a.z);
const wrap=a=>atan2(sin(a),cos(a));
const grip=['ball','disc','bird'];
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
抓住玩具滑动，或轻点抛出|Swipe the toy or tap to throw|おもちゃをスワイプかタップ|장난감을 밀거나 톡 눌러요|Desliza el juguete o tócalo|Glisse le jouet ou touche-le
盯紧啦|Eyes on the toy!|じーっ…|집중!|¡Atención!|En piste !
找到啦|Got it!|見つけた！|찾았다!|¡Lo encontré!|Trouvé !
给你呀|Here you go!|はい、どうぞ|여기 있어!|¡Para ti!|Pour toi !
来接我吧|Coming back|いま帰るよ|돌아가는 중|Ya vuelvo|Je reviens
结束抛接|Finish fetch|遊びを終える|놀이 끝내기|Terminar el juego|Finir le jeu
先歇一会儿吧|Time for a rest|ちょっと休もう|잠깐 쉬어요|A descansar|Petite pause
换个空旷的地方再玩吧|Try a more open space|広い場所で遊ぼう|넓은 곳에서 놀아요|Busca un lugar más amplio|Cherche un peu plus de place
捡起上次的玩具|Picking up where we left off|前のおもちゃを取りに行くよ|지난번 장난감을 찾으러 가요|Voy por el juguete anterior|Je retrouve mon jouet
`);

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
  context(){
    if(!this.active)return null;
    return {id:this.id,phase:this.phase,round:this.score,heldBy:this.held>.5?this.breed:null,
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
    this.launch.onclick=()=>this.throw(0,0);
    const base=create('div','footer');
    base.append(this.hint,this.launch);
    const handle=this.handle=create('button','grip');
    this.line=create('div','line');
    this.line.hidden=true;
    handle.onpointerdown=e=>{
      if(!this.readyToThrow()||this.finger||e.button!==0)return;
      e.preventDefault();e.stopPropagation();
      this.finger={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),yaw:this.viewYaw()};
      handle.setPointerCapture(e.pointerId);
    };
    handle.onpointermove=e=>{
      const p=this.finger;
      if(!p||p.id!==e.pointerId)return;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      this.line.hidden=hypot(dx,dy)<11;
      this.line.style.width=hypot(dx,dy)+'px';
      this.line.style.transform='translate('+p.x+'px,'+p.y+'px) rotate('+atan2(dy,dx)+'rad)';
    };
    handle.onpointercancel=handle.onlostpointercapture=e=>{
      if(this.finger?.id===e.pointerId)this.letGo();
    };
    handle.onpointerup=e=>{
      const p=this.finger;
      if(!p||p.id!==e.pointerId)return;
      this.letGo();
      this.throw(e.clientX-p.x,e.clientY-p.y,performance.now()-p.start,p.yaw);
    };
    handle.onclick=e=>{if(!e.detail&&this.readyToThrow())this.throw(0,0);};
    panel.append(top,base,handle,this.line);
    document.body.append(panel);
  }
  letGo(){
    const p=this.finger;
    this.finger=null;
    if(p&&this.handle.hasPointerCapture(p.id))this.handle.releasePointerCapture(p.id);
    if(this.line)this.line.hidden=true;
  }
  readyToThrow(){return this.phase==='ready'||this.phase==='won';}
  change(phase,notice){
    this.phase=phase;this.elapsed=0;
    this.reminded=false;
    const show=this.readyToThrow();
    this.launch.hidden=this.handle.hidden=!show;
    this.launch.textContent=t(this.score?'再来一次':'抛出去');
    this.hint.textContent=t(notice||'抓住玩具滑动，或轻点抛出');
    this.count.textContent=this.score;
    this.panel.dataset.phase=phase;
  }
  open(id='ball'){
    const h=this.h,{state:s,config:c,actor:a}=this.ui.snapshot();
    if(!grip.includes(id)||this.active||!s||!a||c.floating||c.docked||c.paused||c.settingsOpen||
      document.hidden||h.game.active||h.book.open||h.tools.open||!this.ui.stage(true))return false;
    if(s.sleeping||s.waking||s.sick||s.doze||s.stats.energy<16||h.inRoom&&
        (h.walk.inTray||h.walk.airborne||h.supper?.swallowing)){
      this.ui.toast(t('先歇一会儿吧'));return false;
    }
    this.controls();
    this.world=!!h.inRoom;
    this.actor=a;
    this.breed=s.pet.breed;this.dog=!!a.rig.S.dog;
    this.kind=h.layout.kind;this.layout=h.layout;
    this.id=id;this.size=toySize(id,this.breed,this.dog);
    this.meter=a.avatar.dimensions().meter;
    this.reach=clamp(a.avatar.dimensions().step*(this.dog?2.27:2.11)+this.hold(),.34,.505);
    this.time=this.score=this.carry=this.orbit=this.rise=0;
    this.nookAt={x:(a.nookAt?.x||0)*this.meter,z:(a.nookAt?.z||0)*this.meter};
    this.angle=this.world?h.walk.heading:a.petYaw||0;
    this.point=this.source={...this.at()};
    this.track=toySpace(this.world?h.layout:null,this.size.radius);
    this.room=this.world?h.walk.space:this.aisle();
    this.skin(this.id,this.size);
    this.close.setAttribute('aria-label',t('结束抛接'));
    this.handle.setAttribute('aria-label',t('抛出去'));
    this.caption.textContent=t('叼回来');
    this.panel.hidden=false;
    document.body.classList.add('retrieving');
    if(this.world){
      h.tools.closeTray();
      if(h.observing)h.observe(false);
      h.interrupt();
      h.company?.signal('fetch',this.at());
      h.world.offset.set(0,0,0);
      if(h.focus&&h.focus!==true)h.focus=false;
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
  cue(kind){
    const p=this.point,at=this.at(),yaw=this.viewYaw();
    const dx=p.x-at.x,dz=p.z-at.z;
    this.ui.foley?.(kind,{distance:hypot(dx,dz),pan:clamp((dx*cos(yaw)-dz*sin(yaw))*.71,-.91,.91)});
  }
  viewYaw(){
    const camera=this.ui.snapshot().camera;
    if(this.world)return this.h.world.yaw||0;
    if(!camera)return 0;
    const dir=camera.getWorldDirection(new Vector3());
    return atan2(-dir.x,-dir.z);
  }
  at(){return this.world?this.h.walk.at:this.nookAt;}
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
    const at=this.at(),source=putDown(this.track,at,this.viewYaw()+.77,this.world?.52:.424);
    if(!source)return this.blocked();
    this.source=source;
    const old=this.world&&this.h.api.household?.()?.toy;
    if(old?.id===this.id&&this.track.free(old)){
      const pick=doorstep(this.room,this.track,at,old,this.reach);
      if(pick){
        this.point={x:old.x,z:old.z,y:0};
        this.catchAt=pick;this.recovery=true;
        this.change('chase','捡起上次的玩具');
        if(this.walk(pick,()=>this.grab()))return;
        this.recovery=false;
      }
    }
    if(old)this.record(null);
    this.point={...source,y:.214};
    this.change('ready');
  }
  record(p){
    if(!this.world||this.h.layout.kind!==this.kind)return;
    const toy=p&&Number.isFinite(p.x)&&Number.isFinite(p.z)?{id:this.id,x:p.x,z:p.z}:null;
    Promise.resolve(this.h.api.homeChange?.({kind:this.kind,op:'toy',toy})).catch(()=>{});
  }
  throw(dx,dy,ms,yaw=this.viewYaw()){
    if(!this.readyToThrow())return false;
    const {state:s,weather}=this.ui.snapshot();
    if(s.stats.energy<16){this.ui.toast(t('先歇一会儿吧'));this.finish();return false;}
    const aim=throwAim(dx,dy,yaw,document.documentElement.clientWidth,document.documentElement.clientHeight,ms);
    const at=this.at();
    const dims=this.actor.avatar.dimensions();
    const guard={...at,radius:dims.radius*.77+this.size.radius,height:dims.height*.785};
    if(this.world){
      this.room=this.h.walk.space;
      const others=this.h.company?.others||[];
      const guests=others.filter(m=>!m.leaving&&m.at&&gap(m.at,this.point)>.5)
        .map(m=>({x:m.at.x,z:m.at.z,w:.42,d:.42}));
      this.track=toySpace(this.layout,this.size.radius,guests);
    }
    let best=null;
    // Taps pick an open lane. A swipe keeps the supplied heading, including
    // a wall reflection. If the landing is inaccessible, stop on the last
    // reachable stretch of the roll instead of warping across a planter.
    for(const yawShift of (aim.tap?[0,.87,-.87,1.63,-1.63,PI]:[0])){
      const a={...aim,x:aim.x*cos(yawShift)+aim.z*sin(yawShift),z:aim.z*cos(yawShift)-aim.x*sin(yawShift)};
      const plan=flight(this.id,this.point,a,this.track,weather||{},!this.world,guard);
      for(let n=plan.frames.length-1;n>=0;n-=7){
        const last=plan.frames[n];
        if(last.y>.019)continue;
        const pick=doorstep(this.room,this.track,at,last,this.reach);
        if(!pick)continue;
        const score=gap(last,this.source)-Math.abs(yawShift)*.19;
        if(!best||score>best.score){
          const step=plan.duration/(plan.frames.length-1);
          plan.frames.length=n+1;plan.duration=n*step;plan.final=last;
          plan.events=plan.events.filter(e=>e.frame<=n);
          best={a,plan,pick,score};
        }
        break;
      }
      if(best&&best.score>(this.world?1.35:.48))break;
    }
    if(!best||best.plan.frames.length<2){this.blocked();return false;}
    this.plan=best.plan;this.catchAt=best.pick;this.aim=best.a;
    this.departed=this.waiting=false;
    this.eventAt=0;
    this.record(this.plan.final);
    this.change('fly','盯紧啦');
    this.cue(this.id==='disc'?'disc':'throw');
    this.h.company?.signal(this.id,this.plan.final);
    return true;
  }
  walk(route,done){
    const key=++this.epoch;
    if(this.world){
      this.owns=true;
      const ok=this.h.goTo(route.point,{swift:this.phase!=='prepare',yaw:route.yaw,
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
      const p=putDown(this.track,at,this.world?this.h.walk.heading:this.angle,this.reach);
      if(!p)return this.blocked();
      this.source=p;
    }
    this.point={...this.source,y:0};
    this.drop={reach:gap(at,this.source)};
    this.change('drop','给你呀');
  }
  win(){
    this.carry=0;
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
      if(this.held>.5&&!detail.item){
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
    if(this.world&&save&&!this.readyToThrow()){
      const p=this.held>.5?putDown(this.track,this.at(),h.walk.heading,this.reach):this.point;
      this.record(p&&this.track.free(p)?p:this.source);
    }else if(this.world)this.record(null);
    if(!this.world&&h.nookWalk?.places){
      h.nookWalk.places.set(this.breed,{x:this.nookAt.x/this.meter,z:this.nookAt.z/this.meter});
    }
    this.epoch++;
    this.phase='off';
    if(this.owns&&h.trip?.source==='trip')h.stopRoute('retrieve');
    this.owns=false;
    this.finger&&this.letGo();
    this.shot=this.plan=this.path=this.catchAt=this.drop=null;
    this.recovery=false;this.carry=0;
    this.panel.hidden=true;
    document.body.classList.remove('retrieving');
    this.actor=null;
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
    if(this.readyToThrow()&&this.elapsed>55){this.finish();return;}
    if(this.phase==='fly'){
      const {plan}=this,at=atTime(plan,this.elapsed);
      this.point=at;
      if(plan.events[this.eventAt]?.frame<=at.frame){
        while(plan.events[this.eventAt]?.frame<=at.frame)this.eventAt++;
        this.cue(this.id==='ball'?'bounce':this.id==='bird'?'chirpToy':'fetchDrop');
      }
      const release=this.dog?.245:.394;
      const start=Math.max(release,plan.duration-gap(this.catchAt.point,this.at())/(this.world?1.4:.75)-.31);
      if(!this.departed&&this.elapsed>=Math.min(start,plan.duration)){
        this.departed=true;
        if(!this.walk(this.catchAt,()=>{
          if(this.phase==='fly')this.waiting=true;
          else this.grab();
        }))return this.blocked();
      }
      if(this.elapsed>=plan.duration){
        if(this.waiting)this.grab();
        else this.change('chase','盯紧啦');
      }
    }
    if(!this.world)this.nookStep(a,dt);
    if(!this.active)return;
    if(this.phase==='call'&&!h.walk.moving&&!h.calls.pending&&this.elapsed>.94)this.deliver();
    if(this.phase==='call'&&this.elapsed>26)return this.finish(true);
    if(this.phase==='won'&&this.elapsed>1.15&&!this.reminded){
      this.hint.textContent=t('抓住玩具滑动，或轻点抛出');
      this.reminded=true;
    }
    // Keep the host's natural idle timer from making a small run in place
    // or replacing the toy with an unrelated accessory halfway through.
    a.homeRoute=a.action;
    const at=this.at();
    let angle=this.world?h.walk.heading:this.angle;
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
    const u=clamp(this.elapsed/(grab?(this.dog?1.06:1.35):.95));
    let dip=0;
    if(grab||drop){
      dip=smooth(grab?.12:.018,.466,u)*smooth(.965,.595,u);
      this.carry=grab?smooth(.443,.574,u):smooth(.602,.485,u);
    }
    const aim=this.phase==='fly'?atTime(this.plan,this.elapsed+.14):this.point;
    const dx=aim.x-at.x,dz=aim.z-at.z;
    const watch=clamp(((aim.y||0)-.25)/Math.max(.29,hypot(dx,dz)),-.9,.82);
    const reach=grab?this.catchAt.reach:drop?this.drop.reach:this.reach;
    const step=a.avatar.dimensions().step;
    if(a.stroll){
      a.stroll.retrieve=this.held>.5;
      if(!a.stroll.retrieve&&this.phase==='fly')a.stroll.watch=watch;
    }else if(this.phase!=='call'){
      const stance=this.readyToThrow()||this.phase==='fly'&&!this.departed;
      a.habitatGesture={use:'home',id:'retrieve',elapsed:this.time,ready:smooth(0,.38,this.time),
        dip,carry:this.held>.28,look:clamp(wrap(yawTo(at,aim)-angle),-.54,.54),
        watch:stance?watch:this.held>.5?.14:0,
        eager:stance?.52+.43*cos(5*this.time):grab?smooth(.455,.02,u):0,
        reach:(reach-this.hold())/step,surface:Math.max(.082,this.size.bottom+.029)/step};
    }
    if(this.phase==='grab'&&u>=1)this.bring();
    else if(this.phase==='drop'&&u>=1)this.win();
    if(!this.active)return;
    // The opening throw and chase share a wide shot. During a return,
    // frame the mouth rather than an invisible, obsolete landing point.
    const focus=this.held>.53?at:aim,dist=gap(at,focus),dy=Math.max(0,(focus.y||0)-.49);
    const behind=wrap(this.catchAt?.yaw||0);
    const arc=grab?1:this.phase==='chase'||this.phase==='fly'?
      smooth(1.53,.29,dist)*smooth(.19,.64,this.elapsed):0;
    const turn=smooth(1.4,2.88,Math.abs(behind))*arc;
    const blend=1-Math.exp(-dt*5);
    this.orbit=lerp(this.orbit,turn*Math.sign(behind)*1.33,blend);
    this.rise=lerp(this.rise,.24*turn,blend);
    this.shot={orbit:this.orbit,rise:this.rise,anchor:{x:lerp(at.x,focus.x,.405),z:lerp(at.z,focus.z,.405),
      y:.31+dy*.44},radius:Math.max(.635,.394+dist*.54,.48+dy*.68)};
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
        if(toySpace(h.layout,size.radius).free(saved)){
          this.idle={...saved,size};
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
    return this.open(this.idle.id);
  }
  frame(camera){
    const h=this.h,saved=!this.active&&this.atRest();
    if(!this.active&&!saved)return;
    const world=!!saved||this.world;
    const a=world?h.actor:this.actor;
    const {root,toy,shadow}=this.layer;
    const size=saved?saved.size:this.size,m=a.avatar.dimensions().meter;
    const id=saved?saved.id:this.id,p=saved||this.point;
    if(world&&!h.world.group.visible){root.visible=false;return;}
    root.visible=true;
    const reveal=saved?1:smooth(.066,.332,this.time);
    toy.scale.setScalar(size.scale*reveal);
    root.scale.setScalar(1/m);
    if(world)root.position.copy(h.world.group.position);
    else root.position.set(0,0,0);
    const under=q=>world?floorLift(h.layout,{x:q.x,y:0,z:q.z}):0;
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
    if(this.readyToThrow()&&!this.finger){
      const q=toy.getWorldPosition(new Vector3()).project(camera);
      const w=document.documentElement.clientWidth,h=document.documentElement.clientHeight;
      const x=(q.x+1)*w*.5,y=(1-q.y)*h*.5;
      this.handle.hidden=reveal<.7||q.z>1||q.z<-1||x<8||x>w-8||y<44||y>h-60;
      this.handle.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px) translate(-50%,-50%)';
    }
  }
  dispose(){
    this.finish(true);this.abort.abort();
    this.layer?.dispose();this.layer=null;
    this.panel?.remove();
  }
}
