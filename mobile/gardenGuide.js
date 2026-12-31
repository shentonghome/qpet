// Optional encounters on the actual map. No inventory changes, camera pans
// or UI navigation come from these prompts.
const H=globalThis.QPetHabitat;
const phrases={
  seed:'这里好像藏着一粒种子。',
  flower:'闻到了吗？花开了。',
  river:'刚才有个小尾巴！'
};
const calm=s=>!s.sleeping&&!s.sick&&!s.doze&&!s.waking&&!s.preferences?.quiet&&!s.pendingOffer&&
  s.stats.energy>=34&&s.stats.fullness>=24&&s.stats.hydration>=24;
function clearSky(w){
  return !(w?.rainRate>.13||w?.snowRate>.05||w?.windSpeed>12||w?.ground?.snow>.12);
}
export function storyTarget(h,seen,requested){
  const {weather}=h.ui.snapshot();
  if(!clearSky(weather))return;
  const {space,at}=h.walk;
  if(H.deckOf(at)!==0||!space)return;
  const info=h.gardenInfo(),bed=H.fields(h.layout);
  const matching=(type,p)=>type==='seed'?p.group==='crop'&&!p.id:
    p.group==='flower'&&p.ready&&p.id&&!p.faded;
  for(const key of requested?[requested]:['flower','seed','river']){
    if(seen.has(key))continue;
    if(key==='river'){
      const result=H.siteRoute(space,at,10000003,weather);
      if(result)return {key,...result,face:result.point.face};
      continue;
    }
    const slots=info.plots.map((p,i)=>({p,i,face:bed.plots[i]})).filter(t=>t.face&&matching(key,t.p))
      .sort((a,b)=>H.gap(a.face,at)-H.gap(b.face,at));
    for(const {p,i,face} of slots.slice(0,10)){
      const route=space.route(at,face,1.35);
      if(!route)continue;
      const point=route.at(-1)||at;
      if(H.gap(point,face)>1.55||h.company?.occupied?.({walk:h.walk},point))continue;
      return {key,slot:i,id:p.id,start:p.start,route,point,face};
    }
  }
}
export class GardenGuide {
  constructor(h){
    this.h=h;this.next=6;
    this.button=document.createElement('button');
    this.button.id='leadMe';this.button.hidden=true;this.button.type='button';
    this.button.onclick=()=>this.accept();
    h.root.append(this.button);
  }
  cancel(){
    this.goal=null;this.button.hidden=true;
    this.next=this.h.age+50;
  }
  valid(g){
    const h=this.h,{state,weather}=h.ui.snapshot();
    if(!g||g.breed!==state.pet.breed||!h.inRoom||g.layout!==h.layout||
      !calm(state)||!clearSky(weather)||h.calls.pending||h.tools.open||h.book.open||
      h.welcome||h.retrieve?.active||h.lenses?.immersive||h.riverside?.active)return false;
    if(h.ui.guide.learned.has(g.key)||h.ui.guide.learned.has('end'))return false;
    if(g.key==='river')return H.shoreOpen(weather);
    const p=h.gardenInfo().plots[g.slot],face=H.fields(h.layout).plots[g.slot];
    return !!(face&&H.gap(face,g.face)<.01&&p&&p.id===g.id&&p.start===g.start&&
      (g.key==='seed'?!p.id&&p.group==='crop':p.group==='flower'&&p.ready&&!p.faded));
  }
  inView(){
    const h=this.h,{camera}=h.ui.snapshot();
    if(!camera||!h.world.group)return true;
    const p=h.walk.at,v=camera.position.clone().set(p.x,(p.y||0)+.38,p.z);
    v.applyMatrix4(h.world.group.matrixWorld).project(camera);
    return Math.abs(v.x)<.96&&Math.abs(v.y)<.91&&Math.abs(v.z)<1;
  }
  accept(){
    const g=this.goal,h=this.h;
    if(!this.valid(g)||!h.available()||!h.ui.free())return this.cancel();
    this.button.hidden=true;
    g.expires=h.age+55;
    const go=()=>{
      if(this.goal!==g||!this.valid(g))return this.cancel();
      const route=h.walk.space.route(h.walk.at,g.point,.075);
      if(!route)return this.cancel();
      const yaw=Math.atan2(g.face.x-g.point.x,g.face.z-g.point.z);
      const arrive=()=>{
        if(this.goal!==g||!this.valid(g)||H.gap(h.walk.at,g.point)>.18||!h.ui.free()){
          this.cancel();return null;
        }
        h.api.homeMotion(g.key==='river'?'look':'sniff',3.2);
        h.actor.interestCue={life:2.7,side:1,yaw:.28,nod:.5};
        h.navigator.tip(phrases[g.key],4900);
        h.ui.guide.mark(g.key);
        h.delay=9;this.cancel();
        return true;
      };
      if(!route.length||H.gap(h.walk.at,g.point)<.08)return arrive();
      g.phase='last';
      if(!h.move(null,g.point,arrive,false,{external:true,swift:H.gap(h.walk.at,g.point)>2,route,yaw,onCancel:()=>this.cancel()}))this.cancel();
    };
    const path=g.route;
    const n=path.findIndex((p,i)=>i<path.length-1&&H.gap(p,h.walk.at)>2&&H.gap(p,g.point)>1);
    if(n<0)return go();
    g.phase='approach';
    if(!h.move(null,path[n],()=>{
      if(this.goal!==g||!this.valid(g)){this.cancel();return null;}
      g.phase='wait';g.after=h.age+1.65;g.go=go;
      h.api.homeMotion('look_back',1.52);h.delay=4;
      return true;
    },false,{external:true,swift:true,route:path.slice(0,n+1),onCancel:()=>this.cancel()}))this.cancel();
  }
  tick(){
    const h=this.h,seen=h.ui.guide?.learned,t=h.age;
    if(!seen?.has('begin')||seen.has('end')||seen.has('flower')&&seen.has('seed')&&seen.has('river')){
      if(this.goal)this.cancel();
      return;
    }
    const g=this.goal;
    if(g){
      if(t<this.check)return;
      this.check=t+.38;
      if(!this.valid(g)||t>g.expires||!h.ui.free()){
        this.cancel();return;
      }
      // A real recall may arrive between the two legs. Never overwrite it.
      if(g.phase==='wait'&&h.walk.moving)return this.cancel();
      if(g.phase==='wait'&&t>=g.after){
        if(!this.inView()){
          if(t-g.after>7)return this.cancel();
          h.delay=Math.max(h.delay,2);
        }else g.go();
      }
      if(g.phase==='offer'&&(!h.available()||h.walk.moving))this.cancel();
      return;
    }
    if(t<this.next)return;
    this.next=t+3.5;
    const {state,config}=h.ui.snapshot();
    if(!h.available()||h.walk.moving||!this.inView()||!calm(state)||!h.ui.free()||h.layout.moveIn||h.walk.perch||h.effect||
      h.navigator.atlas.active||h.world.free||h.cinema||h.ui.manualView?.()||
      state.behavior?.source==='llm'&&state.behavior.endsAt>Date.now()||
      globalThis.QPetPlatform?.night(config.experience))return;
    const target=storyTarget(h,seen);
    if(!target){this.next=t+18;return;}
    this.goal={...target,breed:state.pet.breed,layout:h.layout,expires:t+12,phase:'offer'};
    h.actor.interestCue={life:2.4,side:1,yaw:.39,nod:-.12};
    h.api.homeMotion('look_back',2.1);h.delay=Math.max(h.delay,7);
    this.button.textContent='跟我来呀';
    this.button.hidden=false;
    this.next=t+45;
  }
}
