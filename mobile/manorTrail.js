// Select an actual, reachable place each time a leg starts. The farm may
// have been moved or removed since the previous visit. Never write walk.at.
const H=globalThis.QPetHabitat;
const t=s=>globalThis.qpetI18n?.t?.(s)||s;
const checkpoints=['tourSeed','tourFlower','tourRiver','tourHome'];
const labels=['小农场','花圃','小桥河岸','布置','收获'];
const pause='<path d="M8 6v12m8-12v12"/>';
const play='<path d="m7 5 11 7-11 7Z"/>';
const next='<path d="m6 5 9 7-9 7Zm12 0v14"/>';
const close='<path d="m6 6 12 12m0-12L6 18"/>';
const art=path=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+path+'</svg>';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function field(h,space,from,index){
  const plots=H.fields(h.layout).cells,info=h.gardenInfo().plots;
  const group=index===1?'flower':'crop';
  const choices=plots.map((face,slot)=>({face,slot,p:info[slot]}))
    .filter(({face,p})=>face.group===group&&p&&(index!==4||p.ready&&!p.faded))
    .sort((a,b)=>Number(!!a.p.id)-Number(!!b.p.id)||distance(from,a.face)-distance(from,b.face));
  for(const {face,slot,p} of choices.slice(0,12)){
    // Prefer the near edge so the pet stands beside the seedlings.
    const theta=Math.atan2(from.x-face.x,from.z-face.z);
    for(const offset of [0,1.57,-1.57,3.14]){
      const point={x:face.x+.88*Math.sin(theta+offset),z:face.z+.88*Math.cos(theta+offset)};
      if(!space.free(point))continue;
      const route=space.route(from,point,.11);
      if(!route)continue;
      return {point,face,slot,route,line:p.ready&&!p.faded?index===1?'闻到了吗？花开了。':'熟啦！来收第一篮吧。':
        index===1?'在这里种花，带回家插瓶吧。':p.id?'小苗在长大呢，给它浇点水吧。':'这里好像藏着一粒种子。'};
    }
  }
}
export function trailTarget(h,index){
  const {walk}=h,from=walk.ground||walk.at,peers=h.company?.peers?.(null)||[];
  const space=peers.length?h.company.floor(walk,peers):walk.space;
  if(index===2){
    // A guided walk stops on dry land even if the ambient invitation to
    // play in the river is unavailable today.
    const site=H.siteRoute(space,from,10000003,{});
    if(site)return {...site,face:site.point.face,line:'刚才有个小尾巴！'};
  }else if(index===3){
    const dog=h.layout.kind==='dog';
    const favorite=h.layout.items.find(f=>!f.deck&&f.type===(dog?'sofa':'tree'));
    const path=favorite&&space.approach(from,favorite);
    if(path?.length)return {point:path.at(-1),route:path,face:favorite,line:dog?'这张沙发也有我的位置吗？':'我喜欢高处，能看得好远。'};
    const site=H.siteRoute(space,from,10000001,{});
    if(site)return {...site,face:site.point.face,line:'窗边留一个位置给我吧。'};
  }else return field(h,space,from,index);
}

// Split one *clear* ground segment, never a stair, jump or a corner in
// the navigation mesh. Looking back doesn't shortcut the remaining walk.
function split(from,path){
  for(let i=0;i<path.length;i++){
    const a=path[i-1]||from,b=path[i];
    const len=distance(a,b);
    if(len<4.3||a.stair||b.stair||H.deckOf(a)!==H.deckOf(b))continue;
    const m=Math.min(.5,3.6/len);
    const p={x:a.x+(b.x-a.x)*m,z:a.z+(b.z-a.z)*m,deck:H.deckOf(a)};
    return [...path.slice(0,i),p];
  }
}
export class ManorTrail {
  constructor(h,done){
    this.h=h;this.done=done;
    const box=this.box=document.createElement('aside');
    box.id='manorTrail';box.hidden=true;box.translate=false;
    this.bubble=document.createElement('p');this.bubble.setAttribute('role','status');
    const bar=this.bar=document.createElement('div');
    this.label=document.createElement('strong');
    const btn=fn=>{
      const b=document.createElement('button');b.type='button';b.onclick=fn;return b;
    };
    this.hold=btn(()=>this.goal?.paused?this.resume():this.pause());
    this.doIt=btn(()=>this.use());
    this.advance=btn(()=>this.next());
    this.end=btn(()=>this.stop(true));
    bar.append(this.label,this.hold,this.doIt,this.advance,this.end);
    box.append(this.bubble,bar);h.root.append(box);
  }
  start(replay=false,stop){
    const seen=this.h.ui.guide.learned;
    this.farewell=0;
    this.replay=replay;
    const dest=['seed','flower','river','home','harvest'].indexOf(stop);
    this.single=dest>=0;
    if(this.single)return this.leg(dest);
    const index=replay?0:checkpoints.findIndex(key=>!seen.has(key));
    this.leg(index===-1?4:index);
  }
  leg(index,quick=false){
    const h=this.h;
    if(index>4||index===4&&!this.single&&!trailTarget(h,4))return this.stop(true);
    this.release();
    this.goal={index,quick};
    this.resume();
  }
  release(){
    const g=this.goal;this.goal=null;
    if(g?.trip&&this.h.trip===g.trip)this.h.stopRoute('tour');
  }
  stop(finished=false){
    const h=this.h,calling=finished&&this.goal&&!this.goal.paused&&!h.walk.perch&&!h.calls.pending;
    this.farewell=calling?h.age+4:0;
    this.release();
    this.box.hidden=true;
    if(finished){
      this.done(this.replay);
      if(calling&&!h.walk.moving&&!h.walk.at.stair){
        h.delay=5;
        h.goTo(h.walk.at,{route:[],yaw:.09,onArrive:()=>{
          if(!this.goal){h.delay=5;this.look();}
        }});
      }
    }
  }
  next(){
    const g=this.goal;
    if(!g)return;
    if(this.single)return this.stop(true);
    if(!this.replay&&checkpoints[g.index])this.h.ui.guide.mark(checkpoints[g.index]);
    this.leg(g.index+1,g.phase!=='arrived');
  }
  pause(line='等你哦。'){
    const g=this.goal;
    if(!g||g.paused)return;
    g.paused=true;
    if(g.trip&&this.h.trip===g.trip)this.h.stopRoute('tour');
    g.trip=null;
    this.render(line);
  }
  resume(){
    const g=this.goal,h=this.h;
    if(!g)return;
    h.recenter();
    h.ui.hideHud?.();
    g.paused=false;g.phase='hello';g.start=h.age;
    g.after=h.age+(g.index===0?3.08:.58);
    g.looked=false;
    if(g.index===0){
      const greet=()=>{
        if(this.goal!==g||g.paused)return;
        g.start=h.age;g.after=h.age+3.08;
        this.look();
      };
      if(!h.walk.moving&&!h.walk.perch&&!h.walk.at.stair&&Math.abs(h.walk.heading+.18)>.25&&
          h.goTo(h.walk.at,{route:[],yaw:-.18,onArrive:greet})){
        g.trip=h.trip;
      }else greet();
    }
    this.render(g.index===0?'跟紧我，带你去看看我的秘密基地。':'往这边走！');
  }
  look(back=false){
    const h=this.h,{state}=h.ui.snapshot();
    if(state.sleeping||state.sick||h.walk.moving)return;
    h.api.homeMotion(back?'look_back':'look',back?1.86:2.8);
    const side=Math.sin((h.world.yaw||0)-h.walk.heading)<0?-1:1;
    h.actor.interestCue={life:1.84,side,yaw:(back?.28:.07)*side,nod:.95};
  }
  render(line){
    const g=this.goal,arrived=g.phase==='arrived',rest=g.paused;
    const button=(b,label,path,show)=>{
      b.title=t(label);b.setAttribute('aria-label',b.title);
      b.innerHTML=path?art(path):'';
      if(show)b.append(document.createTextNode(b.title));
    };
    this.label.textContent=t(labels[g.index]);
    this.bubble.textContent=t(line);
    this.bubble.hidden=!line;
    this.bubbleUntil=this.h.age+4.8;
    this.doIt.hidden=!arrived||rest;
    this.hold.hidden=arrived&&!rest;
    button(this.hold,rest?'继续带路':'暂停带路',rest?play:pause,rest);
    button(this.doIt,['去种植','去花圃','去钓鱼','布置','去收获'][g.index],null,true);
    button(this.advance,this.single||g.index===4?'完成':'下一站',next,true);
    button(this.end,'自由探索',close,false);
    this.box.hidden=false;
  }
  use(){
    const g=this.goal,h=this.h;
    if(!g||g.paused||g.phase!=='arrived')return;
    if(g.index===2)h.riverside.open();
    else if(g.index===3)h.tools.begin();
    else h.book.show('plots',g.target.slot);
    if(h.tools.open||h.riverside.active||h.book.open){
      this.box.hidden=true;g.engaged=true;
    }
  }
  walk(){
    const g=this.goal,h=this.h;
    if(!g||g.paused)return;
    const dest=trailTarget(h,g.index)||(g.index===4&&this.single?trailTarget(h,0):null);
    if(!dest)return this.pause('这边暂时过不去，先去下一站吧。');
    g.target=dest;
    const path=!g.quick&&!g.looked&&split(h.walk.ground||h.walk.at,dest.route);
    const route=path||dest.route,point=path?path.at(-1):dest.point;
    const face=path?h.walk.at:dest.face;
    const arrive=()=>{
      if(this.goal!==g||g.paused)return null;
      g.trip=null;
      if(distance(h.walk.at,point)>.24){this.pause();return null;}
      h.delay=6;
      if(path){
        g.looked=true;g.phase='back';g.after=h.age+1.6;
        this.look(true);this.render('跟上了吗？');
      }else{
        g.phase='arrived';
        h.api.homeMotion(g.index===2?'look':'sniff',2.4);
        h.actor.interestCue={life:1.84,side:1,yaw:.28,nod:.38};
        this.render(dest.line);
      }
      return true;
    };
    g.phase='walking';g.until=h.age+48;
    this.bubble.hidden=true;
    // Glance at the destination while turning to the player. Using the
    // bearing directly often left us staring at the animal's back.
    const yaw=-.18+.56*Math.sin(Math.atan2(face.x-point.x,face.z-point.z)+.18);
    const ok=h.move(null,point,arrive,false,{external:true,swift:distance(h.walk.at,point)>2,route,yaw,
      leadPace:g.quick?1.29:1.1,
      onCancel:()=>{if(this.goal===g)this.pause();}});
    if(ok)g.trip=h.trip;
    else this.pause();
  }
  tick(blocked){
    const h=this.h,g=this.goal;
    if(!g)return;
    if(blocked){
      if(!g.engaged)this.pause();
      this.box.hidden=true;
      return;
    }
    if(g.engaged){g.engaged=false;this.next();return;}
    this.box.hidden=false;
    if(h.age>this.bubbleUntil)this.bubble.hidden=true;
    if(g.paused)return;
    const {state}=h.ui.snapshot();
    if(state.sleeping||state.sick||state.doze||state.waking)return this.pause('等我休息好，我们再逛吧。');
    if(h.world.free||h.focus||h.navigator.guest||h.cinema||h.calls.pending||h.ui.manualView?.())return this.pause();
    h.delay=Math.max(h.delay,2);
    if(g.phase==='hello'&&g.index===0&&h.age-g.start<1.94&&h.actor.interestCue)
      h.actor.interestCue.life=Math.max(.92,h.actor.interestCue.life);
    if(g.phase==='walking'){
      if(h.age>g.until||g.trip!==h.trip)this.pause();
    }else if(g.phase==='hello'||g.phase==='back'){
      if(h.age<g.after)return;
      if(h.walk.moving){
        if(h.walk.canRetarget&&h.trip?.source==='autonomy')h.stopRoute('tour');
        else if(h.age-g.after>8)this.pause();
        else return;
      }
      if(!g.paused)this.walk();
    }
  }
  get shot(){
    const g=this.goal;
    if(!g&&this.farewell>this.h.age){
      // Turning in place to say goodbye also sets walk.moving. Only release
      // early for a deliberate player command, not for that final turn.
      if(this.h.ui.manualView?.()||this.h.calls.pending||this.h.focus||this.h.world.free){this.farewell=0;return null;}
      return {near:null,lift:1,leave:Math.max(0,Math.min(1,(this.h.age-this.farewell+2.1)/2.1))};
    }
    if(!g||g.paused||this.box.hidden)return null;
    return {near:g.target?.face||null,
      lift:g.index===0&&g.phase==='hello'?Math.max(0,Math.min(1,(this.h.age-g.start-1.56)/1.4)):1};
  }
  frame(camera){
    if(this.box.hidden||this.bubble.hidden||this.goal?.paused)return;
    const h=this.h;
    const head=h.actor?.rig?.head;
    if(!head?.getWorldPosition||!camera)return;
    const dims=h.actor.avatar.dimensions();
    const up=(this.up??=camera.position.clone()).setFromMatrixColumn(camera.matrixWorld,1);
    const p=head.getWorldPosition(this.v??=camera.position.clone())
      .addScaledVector(up,dims.height*.57/dims.meter).project(camera);
    const x=Math.round((1+p.x)*innerWidth/2);
    const y=Math.round((1-p.y)*innerHeight/2);
    this.bubble.style.setProperty('--head-x',x+'px');
    this.bubble.style.setProperty('--head-y',y+'px');
  }
}
