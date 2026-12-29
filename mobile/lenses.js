import * as T from '../renderer/three.js';
import {Airspace,Glider,clamp,wrap,distance} from './flight.js';
import {floorLift} from './floorContact.js';

const H=globalThis.QPetHabitat;
const at=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const follow=(a,b,k)=>a+wrap(b-a)*k;
const motions=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'];
const stepTo=(a,b,amount)=>a+clamp(wrap(b-a),-amount,amount);
const stop=e=>{e.preventDefault();e.stopImmediatePropagation();};
const papers={
  classic:['邮差纸翼','#fff1cd','#fff9e6','#ea7048','#579eae'],
  spring:['樱花爪印','#ffd5db','#ffe9e0','#d05570','#9b4867'],
  summer:['海盐爪印','#9ee5ed','#daf9fa','#228fbb','#1a5d88'],
  autumn:['枫糖爪印','#ffd584','#ffe8ae','#b24d2d','#954126'],
  winter:['雪绒爪印','#d3d9fc','#eef0ff','#7388c5','#424888']
};
export function fold(style='classic'){
  const [,left,right,edgeColor,ink]=papers[style];
  // Actual folded paper with two raised wings, keel, contrasting stripe
  // and narrow creases. The two sides receive different amounts of light.
  const points=[],colours=[],face=(a,b,c,shade)=>{
    const colour=new T.Color(shade);
    points.push(...a,...b,...c);
    for(let i=0;i<3;i++)colours.push(colour.r,colour.g,colour.b);
  };
  const nose=[0,.007,.276],back=[0,-.069,-.134];
  const along=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
  for(const s of [-1,1]){
    const edge=[s*.197,.043,-.207],crease=[s*.033,0,-.167],lip=[s*.156,.024,-.198];
    face(nose,back,crease,s<0?edgeColor:ink);
    face(nose,crease,lip,s<0?left:right);
    face(nose,edge,lip,edgeColor);
    const a=along(nose,lip,.69),b=along(nose,crease,.69),c=along(nose,crease,.76),d=along(nose,lip,.76);
    for(const pt of [a,b,c,d])pt[1]+=.001;
    face(a,b,c,ink);face(c,d,a,ink);
    // The stamp follows the two folds without a decal texture or extra draws.
    if(style!=='classic'){
      const point=(x,z)=>{
        const v=(.276-z)/.474,pt=along(along(nose,crease,v),along(nose,lip,v),x);
        pt[1]+=.00155;return pt;
      };
      for(const [cx,cz,rx,rz] of [[.53,.009,.202,.012],[.26,.027,.087,.0078],[.47,.034,.105,.0089],[.72,.029,.093,.0074]]){
        const centre=point(cx,cz),p=i=>point(cx+rx*Math.sin(i*Math.PI/6),cz+rz*Math.cos(i*Math.PI/6));
        for(let i=0;i<12;i++)face(centre,p(i),p(i+1),ink);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86}));
  mesh.name='Letter glider';mesh.visible=false;mesh.castShadow=true;mesh.userData.paper=style;
  return mesh;
}

export class Lenses{
  constructor(h){
    this.h=h;this.keys=new Set();this.notice=new Map();
    const stage=this.stage=document.createElement('section');
    stage.id='travelView';stage.hidden=true;
    stage.innerHTML='<button type="button" id="leaveView" aria-label="离开视角"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5 3 12l7 7M4 12h16"/></svg></button>'+
      '<div id="travelTip" role="status"></div><div id="walkPad"><i></i></div><button type="button" id="nearStep"></button>';
    this.h.root.append(stage);
    this.tip=stage.querySelector('#travelTip');this.pad=stage.querySelector('#walkPad');
    this.action=stage.querySelector('#nearStep');
    const paper=this.pattern=document.createElement('button');
    paper.id='paperFold';paper.type='button';paper.hidden=true;
    paper.setAttribute('aria-label','换张折纸');paper.title='换张折纸';
    paper.innerHTML='<svg width="26" height="26" viewBox="0 0 28 28" fill="var(--tint)" stroke="#704534" stroke-width="1.5" stroke-linejoin="round"><path d="M4 9 24 4l-6 20-5-7-4 4V13ZM9 13 24 4 13 17"/></svg>';
    paper.onclick=()=>this.switchPaper();
    stage.append(paper);
    stage.querySelector('#leaveView').onclick=()=>this.exit();
    this.action.onclick=()=>this.assist();
    this.eye=at();this.aim=at();this.bearing=at();this.look={};this.joy={};
    this.install();
  }
  get immersive(){return !!this.mode;}
  get driving(){return this.mode==='pilot';}
  install(){
    const el=this.stage;
    el.oncontextmenu=e=>e.preventDefault();
    el.onpointerdown=e=>{
      if(e.target.closest('button')||e.button!==0)return;
      const mobile=e.pointerType!=='mouse';
      const walk=this.driving&&(this.pad.contains(e.target)||mobile&&e.clientX<innerWidth*.41);
      const channel=walk?this.joy:this.look;
      if(channel.id!=null)return;
      Object.assign(channel,{id:e.pointerId,x:e.clientX,y:e.clientY,u:0,v:0});
      if(walk){
        const b=this.pad.getBoundingClientRect();
        if(this.pad.contains(e.target)){channel.x=b.left+b.width/2;channel.y=b.top+b.height/2;}
        else this.pad.style.transform='translate('+(e.clientX-b.left-b.width/2)+'px,'+(e.clientY-b.top-b.height/2)+'px)';
      }
      this.tip.classList.remove('show');
      el.setPointerCapture(e.pointerId);el.onpointermove(e);stop(e);
    };
    el.onpointermove=e=>{
      const pad=this.joy.id===e.pointerId,q=pad?this.joy:this.look;
      if(q.id!==e.pointerId)return;
      const x=e.clientX-q.x,y=e.clientY-q.y;
      if(pad||this.mode==='plane'){
        const scale=Math.max(Math.hypot(x,y),pad?41:Math.min(innerWidth,innerHeight)*.21);
        q.u=x/scale;q.v=-y/scale;
        if(pad)this.pad.firstChild.style.transform='translate('+(q.u*34)+'px,'+(-q.v*34)+'px)';
      }else{
        const r=2.6/Math.max(300,Math.min(innerWidth,innerHeight));
        this.yaw-=x*r;this.tilt=clamp(this.tilt-y*r,-1.06,1.04);
        if(!this.driving)this.yaw=clamp(this.yaw,-2.27,2.27);
        q.x=e.clientX;q.y=e.clientY;
      }
      stop(e);
    };
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
      if(e.pointerId===this.look.id||e.pointerId===this.joy.id)this.resetInput(e.pointerId);
    };
    const key=e=>{
      if(!this.immersive||e.metaKey||e.ctrlKey||e.altKey)return;
      if(e.code==='Escape'||e.code==='Enter'||e.code==='Space'){
        stop(e);
        if(e.type==='keydown'&&!e.repeat){
          if(e.code==='Escape')this.exit();
          else if(e.target.id==='leaveView'&&e.code==='Enter')this.exit();
          else if(!this.action.hidden)this.assist();
        }
      }else if(motions.includes(e.code)){
        if(e.type==='keydown')this.keys.add(e.code);else this.keys.delete(e.code);
        stop(e);
      }
    };
    window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);
    window.addEventListener('blur',()=>this.resetInput());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.exit();});
  }
  resetInput(id){
    if(id==null)this.keys.clear();
    for(const q of [this.joy,this.look])if(id==null||q.id===id){
      if(q.id!=null&&this.stage.hasPointerCapture(q.id))this.stage.releasePointerCapture(q.id);
      q.id=null;q.u=q.v=0;
      if(q===this.joy)this.pad.style.transform=this.pad.firstChild.style.transform='';
    }
  }
  hint(text){
    this.tip.textContent=text;this.tip.classList.add('show');
    clearTimeout(this.timeout);this.timeout=setTimeout(()=>this.tip.classList.remove('show'),3650);
  }
  enter(mode){
    const h=this.h,{state,camera,weather}=h.ui.snapshot();
    if(this.immersive||!h.inRoom||!h.ui.ready()||!h.ui.stage()||!h.world.room||h.riverside?.active||
       h.tools.open||h.game.active||h.retrieve?.active||h.book.open||h.photo?.active||h.navigator.lapsing||h.layout.moveIn)return;
    const w=h.walk;
    if(mode==='pilot'){
      if(state.sleeping||state.sick||state.doze)return h.ui.toast('等我醒来再散步吧');
      if(w.airborne||w.inTray||w.enteringTray||h.effect?.script||h.supper?.busy||h.company?.busy||w.moving&&!w.canRetarget)return h.ui.toast('等我站稳再出发吧');
      h.interrupt();h.api.homeIntent();h.api.homeMotion('stand',2);
    }
    this.mode=mode;this.breed=state.pet.breed;
    this.camera=camera;this.fov=camera.fov;this.clip=camera.near;
    this.space=new Airspace(h.layout,h.world.room.trees);
    this.space.open=!!weather.windowOpen;
    this.layout=h.layout;this.observing=h.observing;this.cinema=h.cinema;
    h.ui.hideHud();h.navigator.close();h.observe(false);h.fixtures.hide();
    this.stage.hidden=false;
    this.resetInput();
    h.root.classList.add('travelling');document.body.classList.add('in-travel-view');
    this.pad.hidden=!this.driving;
    this.yaw=this.driving?w.heading:0;this.tilt=this.driving?.026:0;
    this.speed=0;this.fresh=true;this.nearTime=0;this.action.hidden=true;this.hidden=[];
    if(mode==='plane'){
      this.glider=new Glider(this.space);
      this.usePaper(h.api.household()?.paper);
      this.launch();this.hint('划动转向和升降');
    }else{this.pattern.hidden=true;this.hint(!this.driving?'拖动环视，松开后继续看它看的地方':h.api.desktop?'方向键移动 · 拖动转头':'左侧移动 · 右侧转头');}
    return true;
  }
  exit(){
    if(!this.immersive)return false;
    const h=this.h;
    this.camera.fov=this.fov;this.camera.near=this.clip;this.camera.updateProjectionMatrix();
    this.reveal();
    if(this.plane){this.plane.visible=false;this.plane.removeFromParent();}
    if(this.driving){
      if(!h.walk.moving)h.walk.speed=0;
      h.remember('save',true);h.delay=3.1;
    }
    this.finishCatch();
    this.mode=null;this.glider=this.space=null;
    this.resetInput();clearTimeout(this.timeout);
    this.stage.hidden=true;
    h.root.classList.remove('travelling');document.body.classList.remove('in-travel-view');
    if(h.inRoom&&this.observing){
      h.observe(true);
      if(this.cinema){h.cinema=true;h.cineButton?.setAttribute('aria-pressed','true');}
    }
    return true;
  }
  usePaper(key){
    const style=Object.hasOwn(papers,key)?key:'classic';
    if(this.plane?.userData.paper!==style){
      this.plane?.removeFromParent();
      this.plane?.geometry.dispose();this.plane?.material.dispose();
      this.plane=fold(style);
    }
    this.h.world.group.add(this.plane);
    this.pattern.style.setProperty('--tint',papers[style][3]);
    this.pattern.hidden=!this.h.api.household()?.papers?.length;
  }
  async switchPaper(imprint){
    const h=this.h,life=h.api.household(),glider=this.glider;
    if(this.mode!=='plane'||!life||this.saving)return;
    const known=['classic',...life.papers||[]];
    if(imprint&&known.includes(imprint))return;
    const id=imprint||known[(known.indexOf(this.plane.userData.paper)+1)%known.length];
    this.saving=true;
    try{
      const next=await h.api.homeChange({op:imprint?'imprint':'fold',id,breed:this.breed,kind:h.layout.kind});
      if(!next||this.glider!==glider||this.mode!=='plane')return;
      this.usePaper(next.paper);
      this.hint(imprint?'收到了季节爪印':papers[id][0]);
    }catch{if(this.glider===glider)this.hint('没有保存成功，请再试一次');}
    finally{this.saving=false;}
  }
  finishCatch(){
    const cap=this.capture;
    if(!cap)return;
    const h=this.h;
    cap.who.actor.paperCatch=null;
    if(cap.route&&h.trip===cap.route&&h.walk.canRetarget)h.stopRoute('paper');
    this.capture=null;
  }
  launch(){
    this.finishCatch();
    const w=this.h.walk;
    this.origin={...w.at};
    this.glider.launch(w.at,w.heading);
    this.fresh=true;this.capture=null;
    this.press=0;this.contactY=0;
    this.action.hidden=false;this.action.textContent='再飞一次';
    this.h.ui.foley('paperFly');
  }
  showStep(){
    const h=this.h,w=h.walk,at=w.at,plan=h.layout.plan;
    this.next=null;
    let label='';
    if(!w.moving){
      const dog=h.actor.rig.S.dog;
      if(w.perch&&w.ground){label='跳下来';this.next={to:w.ground};}
      else if(plan?.stairs&&H.gap(at,H.blueprint.landing(plan,H.deckOf(at)))<.91){
        label='走楼梯';this.next={to:H.blueprint.landing(plan,1-H.deckOf(at))};
      }else{
        let best=1.4;
        for(const item of h.layout.items){
          const use=H.affordance(item,h.ui.snapshot().state.pet,h.layout);
          if(H.deckOf(item)!==H.deckOf(at)||!['climb','perch','high','rest'].includes(use)||
             dog&&['high','climb'].includes(use)||item.y||h.layout.items.some(f=>f.on===item.id))continue;
          const dist=Math.sqrt(H.gapToBox(H.box(item),at.x,at.z));
          const error=Math.abs(wrap(Math.atan2(item.x-at.x,item.z-at.z)-this.yaw));
          const score=dist+.41*error;
          if(error<1.25&&score<best&&!h.company.others.some(m=>m.walk.perch?.id===item.id)){
            const route=w.space.approach(at,item);
            if(!route||route.reduce((sum,p,i)=>sum+H.gap(p,route[i-1]||at),0)>2.58)continue;
            best=score;label='跳上去';this.next={item,use,route};
          }
        }
      }
    }
    this.action.hidden=!label;
    if(label&&this.label!==label){this.label=label;this.action.textContent=label;}
  }
  assist(){
    if(this.mode==='plane'){this.launch();return;}
    if(!this.driving||this.h.walk.moving)return;
    this.showStep();if(!this.next)return;
    const h=this.h,w=h.walk,{to,item,use,route}=this.next;
    if(w.follow(to,item,use,h.actor.rig.S.dog?'dog':'cat',()=>{
      this.yaw=w.heading;this.nearTime=0;h.remember('arrive',true);
    },{route})){
      this.speed=0;this.action.hidden=true;this.nearTime=0;
    }
  }
  before(actor,dt){
    const h=this.h,s=h.ui.snapshot();
    if(!this.mode)return;
    if(s.state.pet.breed!==this.breed||!h.inRoom||!h.ui.stage()||s.config.settingsOpen||
      this.driving&&(s.state.sleeping||s.state.sick||s.state.doze)){this.exit();return;}
    // Restore the regular projection before computing the saved orbit.
    this.camera.fov=this.fov;
    this.space.open=!!s.weather.windowOpen;
    const key=k=>Number(this.keys.has(k));
    const x=key('ArrowRight')+key('KeyD')-key('ArrowLeft')-key('KeyA');
    const z=key('ArrowUp')+key('KeyW')-key('ArrowDown')-key('KeyS');
    if(this.mode==='plane'){
      const g=this.glider,hit=g.advance(dt,x+this.look.u,z+this.look.v,s.weather);
      if(hit&&h.age>(this.thud||0)){h.ui.foley('paperTap');this.thud=h.age+.32;}
      if(this.capture)this.settleCatch();
      else if(g.stopped){
        if(hit)this.hint('再飞一次');
      }else if(!this.capture)this.flyby(dt);
    }else if(this.driving){
      if(this.nearTime<=h.age){this.nearTime=h.age+.17;this.showStep();}
      if(h.walk.moving)this.yaw=follow(this.yaw,h.walk.heading,1-Math.exp(-dt*6));
      else this.drive(actor,dt,x+this.joy.u,z+this.joy.v);
    }else if(this.look.id==null){
      this.yaw*=Math.exp(-dt*2.76);this.tilt*=Math.exp(-dt*2.76);
    }
  }
  drive(actor,dt,x,z){
    const h=this.h,w=h.walk,p=w.at;
    const input=Math.min(1,Math.hypot(x,z));
    // The thumbstick steers a walking animal. It turns its shoulders before
    // taking a step and never strafes or slides backwards down a corridor.
    if(input>.11){
      const alpha=Math.atan2(x,z);
      const offset=Math.sign(alpha)*Math.min(1,Math.abs(alpha)/1.56);
      this.yaw=wrap(this.yaw-offset*dt*2.64);
    }
    const prev=w.heading;
    w.heading=stepTo(w.heading,this.yaw,dt*4.45);
    const spin=wrap(w.heading-prev)/(dt*4.45);
    const body=clamp(1-Math.abs(wrap(w.heading-this.yaw)),0,1);
    const intended=w.perch?0:input>.11?input*body:0;
    this.speed+=(intended-this.speed)*(1-Math.exp(-dt*10));
    const g=actor.moves.gait,d=actor.avatar.dimensions();
    const sprint=g.runHz&&g.sprint?clamp((this.speed-.65)/.35,0,1):0;
    const foot=d.step*(g.stride+((g.sprint||g.stride)-g.stride)*sprint);
    const hz=g.walkHz*1.93*(1-sprint)+(g.runHz||g.walkHz)*1.35*sprint;
    const travel=foot*hz*this.speed*dt;
    let pace=0;
    if(travel>.00001&&!w.perch){
      const dest={...p,x:p.x+Math.sin(w.heading)*travel,z:p.z+Math.cos(w.heading)*travel};
      if(w.space.clear(p,dest)&&!h.company.others.some(m=>{
        const q=m.walk.at;
        return Math.abs(q.y-p.y)<.36&&H.gap(dest,q)<d.radius+m.actor.avatar.dimensions().radius+.08&&H.gap(dest,q)<H.gap(p,q);
      })&&h.contacts?.cross(w,dest,dt)!==false){
        Object.assign(p,dest);w.traveled+=travel;w.steps=Math.floor(2*w.traveled/foot);
        pace=Math.sqrt(this.speed);
        h.remember('save');
      }else this.speed=0;
    }
    w.speed=pace;
    const walk=Math.max(pace*(1-sprint),.37*Math.abs(spin)),run=pace*sprint;
    actor.stroll={x:0,z:0,yaw:w.heading,walk,run,cadence:hz*Math.max(walk,pace),turn:spin,
      ready:1,look:clamp(wrap(this.yaw-w.heading),-.57,.57),gaze:0,watch:this.tilt};
  }
  settleCatch(){
    const h=this.h,cap=this.capture,{who:a}=cap,dog=a.actor.rig.S.dog,age=h.age-cap.start;
    const w=a.walk,player=!!a.pet;
    if((!player&&!h.company.others.includes(a))||a.actor.mods.sleeping||w.airborne||a.leaving||
       (player&&(h.calls.pending||h.supper?.busy||h.effect?.script))){
      this.finishCatch();return;
    }
    if(!cap.decided&&age>.89){
      cap.decided=true;
      const distance=H.gap(w.at,this.origin);
      if(dog&&player&&!w.moving&&distance>.79&&distance<=4.6&&w.space.clear(w.at,this.origin)&&
        h.move(null,this.origin,()=>{h.api.homeMotion('sniff',1.9);return true;},false,{external:true,swift:distance>2})){
        cap.route=h.trip;
      }else if(!dog&&!w.moving){
        if(player)h.api.homeMotion('sit',2.46);
        else a.play('sit',2.46);
      }
    }
    // Release even if the player watches for a long time. A paper plane
    // must not follow a dog's nose into its next independent activity.
    if(!cap.dropped&&age>(dog?2.08:1.36)&&(!cap.route||h.trip!==cap.route||age>5.2)){
      cap.dropped=age;
    }
    if(cap.dropped&&age>cap.dropped+.74)this.finishCatch();
  }
  flyby(){
    const g=this.glider,p=g.p,h=this.h;
    if(g.age<.55||h.age<(this.nextPass||0)||g.speed<1.52)return;
    const state=h.ui.snapshot().state;
    const residents=[{actor:h.actor,walk:h.walk,pet:state.pet},...h.company.others];
    let target,best=2.95;
    for(const a of residents){
      const w=a.walk,body=a.actor,pet=a.pet||a.record.pet;
      const prev=this.notice.get(pet.breed);
      if(!body||a.leaving||w.airborne||w.inTray||body.mods.sleeping||a.fetch||prev?.until>h.age||
        a.pet&&(state.sick||state.sleeping||h.supper?.busy||h.calls.pending||h.effect?.script))continue;
      const head={...w.at,y:w.at.y+body.avatar.dimensions().height*.75};
      const d=distance(head,p),rel=wrap(Math.atan2(p.x-head.x,p.z-head.z)-w.heading);
      if(d>best||d>1.23&&Math.abs(rel)>2.26||this.space.sweep(head,p,.028).block)continue;
      target={a,w,pet,prev,d,rel,head};best=d;
    }
    if(!target)return;
    const {a,w,pet,prev,d,rel,head}=target;
    const curious=!['shy','gentle','quiet','timid'].includes(pet.personality);
    const dog=a.actor.rig.S.dog,count=(prev&&prev.until>h.age-92?prev.count:0)+1;
    this.notice.set(pet.breed,{count,until:h.age+6+Math.min(14,count*2.1)});
    this.nextPass=h.age+1.26;
    a.actor.interestCue={life:1.84,side:Math.sign(rel)||1,yaw:rel,nod:clamp((p.y-head.y)/Math.max(.1,d),-.84,.95)};
    if(!w.moving){
      const catchable=curious&&!w.perch&&!w.at.stair&&p.y<w.at.y+.84&&d<1.05&&Math.abs(rel)<1.45&&p.y>=w.at.y&&
        !a.inMeeting&&!(a.pet&&h.effect)&&Math.random()<.39;
      if(catchable){
        this.capture={who:a,start:h.age,paw:rel<0?'pawR':'pawL'};g.stopped=true;
        h.delay=Math.max(h.delay||0,5.75);
        a.actor.paperCatch={life:2.06,side:rel<0?-1:1,dog};
        this.hint('飞机被抓住啦');h.ui.foley('paperTap');
        const season=h.ui.snapshot().weather?.season;
        if(season)this.switchPaper(season);
      }
      if(a.pet){
        h.api.homeMotion(catchable?'sniff':'listen',2.56);
        if(!catchable&&curious&&count<=3&&d>1.24&&d<2.95&&!w.perch&&Math.random()<.45){
          const pos={x:p.x,z:p.z,deck:H.deckOf(w.at)};
          if(h.available()&&w.space.clear(w.at,pos))h.move(null,pos,()=>{h.api.homeMotion('sniff',2.2);},false,{swift:true});
        }
      }else{
        a.play(catchable?'sniff':dog?'head_tilt':'look_up',2.5);a.facing={...p};a.lookUntil=h.age+2.12;
      }
    }
  }
  reveal(){
    if(this.hidden)for(const [node,mask] of this.hidden)node.layers.mask=mask;
    this.hidden=[];this.masked=null;
  }
  mask(actor){
    if(actor===this.masked)return;
    this.reveal();this.masked=actor;
    const root=actor.rig.root,paws=actor.rig.legs.filter(l=>l.front).map(l=>l.foot);
    const visit=node=>{
      if(paws.includes(node))return;
      if(node.isMesh||node.isPoints||node.isSprite||node.isLine){
        this.hidden.push([node,node.layers.mask]);node.layers.set(29);
      }
      for(const c of node.children)visit(c);
    };
    visit(root);
  }
  compose(camera,eye,origin,dt,actor){
    const h=this.h,w=h.walk,m=h.world.scale,now=h.age;
    const aspect=camera.aspect,wide=aspect<.77;
    camera.fov=this.mode==='plane'?(wide?78:62):(wide?81:65);
    camera.near=.024/m;camera.updateProjectionMatrix();
    if(this.mode==='plane'){
      const g=this.glider,mesh=this.plane,p=g.p;
      let yaw=g.yaw,pitch=g.pitch,bank=g.bank;
      if(this.capture){
        const {who,paw,dropped}=this.capture;
        const a=who.actor;
        if(!who.pet&&!h.company.others.includes(who))this.finishCatch();
        else{
          const dog=a.rig.S.dog;
          const q=a.avatar.anchor(dog?'nose':paw).multiplyScalar(m).add(origin);
          const direction=who.walk.heading;
          const ground=H.baseY(who.walk.at);
          q.y=Math.max(ground+.081,q.y-(dog?.041:.04));
          const reach=dog?.246:.055;
          q.x+=Math.sin(direction)*reach;q.z+=Math.cos(direction)*reach;
          if(dropped)q.set(p.x,ground+.081,p.z);
          if(dropped||!dog&&now-this.capture.start>.32){
            // The raised keel collapses under a paw. Keep the centre of the
            // collision probe clear of the floor, but draw the paper on it.
            this.press+=(1-this.press)*(1-Math.exp(-dt*10));
            this.contactY=ground+floorLift(h.layout,{x:p.x,z:p.z,y:ground,deck:H.deckOf(who.walk.at)})+.011;
          }
          const dest=this.space.sweep(p,q,.056);
          const k=1-Math.exp(-dt*(dropped?10:dog?39:15));
          for(const key of ['x','y','z'])p[key]+=(dest[key]-p[key])*k;
          yaw=g.yaw=wrap(direction+Math.PI);pitch=g.pitch=0;bank=g.bank=0;
        }
      }
      this.bearing.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
      const cut=!!this.capture;
      const target=at(p.x,p.y,p.z).addScaledVector(this.bearing,cut?-.9:wide?-1.14:-1.42);
      target.y+=cut?.19:wide?.39:.335;
      if(this.fresh)this.eye.copy(target);else this.eye.lerp(target,1-Math.exp(-dt*10.32));
      const cam=this.space.sweep(p,this.eye,.067);
      this.eye.set(cam.x,cam.y,cam.z);eye.copy(this.eye);
      this.aim.set(p.x,p.y,p.z).addScaledVector(this.bearing,cut?.14:.57);
      this.aim.y+=cut?.21:wide?.34:.17;
      const press=this.press||0;
      mesh.scale.y=1-.896*press;
      mesh.position.set(p.x,p.y+(this.contactY-p.y)*press,p.z);mesh.rotation.set(-pitch,yaw,bank,'YXZ');
      mesh.visible=distance(eye,p)>.22;
    }else{
      const guest=this.driving?null:h.navigator.subject,a=guest?.actor||actor,walk=guest?.walk||w;
      this.mask(a);
      const l=a.avatar.anchor('eyeL'),r=a.avatar.anchor('eyeR');
      const midpoint=l.add(r).multiplyScalar(.5*m).add(origin);
      const head=a.avatar.anchor('head').multiplyScalar(m).add(origin);
      const dir=midpoint.clone().sub(head);
      const gaze=Math.atan2(dir.x,dir.z);
      const pitch=clamp(Math.atan2(dir.y,Math.hypot(dir.x,dir.z)),-.48,.56);
      const heading=this.driving?this.yaw:walk.heading+clamp(wrap(gaze-walk.heading),-1.53,1.53)+this.yaw;
      const height=this.driving?this.tilt:pitch*.64+this.tilt;
      const ease=this.fresh?1:1-Math.exp(-dt*(this.driving?18:6.4));
      this.angle=follow(this.angle??heading,heading,ease);
      this.elevation=(this.elevation??height)*(1-ease)+height*ease;
      const base=at(walk.at.x,Math.max(midpoint.y,walk.at.y+.144),walk.at.z);
      const offset=midpoint.sub(base);
      offset.y=0;offset.clampLength(0,Math.max(.08,walk.space.radius-.056));
      const goal=base.clone().add(offset);
      if(this.fresh)this.eye.copy(goal);
      else{
        const previous=this.eye.y;
        this.eye.lerp(goal,1-Math.exp(-dt*18));
        this.eye.y=previous+(goal.y-previous)*(1-Math.exp(-dt*(walk.airborne?13:5.4)));
      }
      const cam=this.space.sweep(base,this.eye,.043);
      eye.set(cam.x,cam.y,cam.z);
      this.bearing.set(Math.sin(this.angle)*Math.cos(this.elevation),Math.sin(this.elevation),Math.cos(this.angle)*Math.cos(this.elevation));
      this.aim.copy(eye).add(this.bearing);
    }
    this.fresh=false;return this.aim;
  }
}
