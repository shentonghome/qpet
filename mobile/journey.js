// Time-continuous root motion on the same floor as the visible furniture.
// The controller has no references to scene nodes or a specific skeleton.
const H=globalThis.QPetHabitat;
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const range=(a,b,u)=>a+(b-a)*u;
export function landing(f,use,species){
  const spec=H.catalog[f.type];
  const high=['high','perch','climb'].includes(use);
  if(species==='dog'&&high)return [];
  const at=(x,z,y)=>({...H.local(f,x,z),y});
  if(use==='climb')return [at(-.322,.309,.44),at(.316,.314,.813),at(0,-.204,1.425)];
  if(use==='high')return [at(0,0,spec.h)];
  if(['perch','hide','dig','tent','rest'].includes(use)){
    const z=f.type==='bed'?.25:f.type==='sofa'?.11:f.type==='desk'?.113:0;
    return [at(0,z,spec.h)];
  }
  return [];
}
export class Journey {
  constructor(layout,radius){
    this.space=new H.Floor(layout,radius);
    this.at={...this.space.anchor({x:0,z:.4}),y:0};
    this.heading=0;
    this.time=0;this.steps=0;this.traveled=0;this.speed=0;
    this.sequence=[];
  }
  get moving(){return !!this.sequence.length;}
  get inTray(){return !!this.perch?.tray;}
  get enteringTray(){return !!this.sequence[0]?.support?.tray;}
  get canRetarget(){
    return this.moving&&!this.perch&&this.at.y<.001&&['turn','walk'].includes(this.sequence[0].mode);
  }
  // A touch can supersede a route on any video frame. Keep support under
  // the paws. Only a leap that has actually left the floor must finish.
  interrupt(){
    const current=this.sequence[0];
    this.sequence=current?.mode==='leap'&&current.launched?[current]:[];
    this.speed=0;
  }
  setFloor(layout,radius){
    this.space=new H.Floor(layout,radius);
    this.cancel();
  }
  cancel(){
    const landing=this.sequence[0]?.support;
    const floor=landing?.tray?landing.back.at(-1):this.ground;
    this.sequence=[];
    this.perch=null;
    this.speed=0;
    const at=this.space.anchor(floor||this.at);
    this.at={...at,y:0};this.ground=null;
  }
  leaveTray(){
    if(!this.inTray||this.moving)return;
    const p=this.ground;
    if(p&&this.space.free(p)){
      // Jump back onto the known approach, then take a few clear steps.
      // Trays against walls may only have room to leave sideways.
      const yaw=Math.atan2(p.x-this.at.x,p.z-this.at.z);
      for(const turn of [0,.78,-.78,1.57,-1.57]){
        const target={x:p.x+.74*Math.sin(yaw+turn),z:p.z+.74*Math.cos(yaw+turn)};
        if(this.space.clear(p,target)&&this.follow(target))return;
      }
      if(this.follow(p))return;
    }
    this.cancel();
  }
  follow(target,item,use,species,onDone,approach={}){
    if(this.moving&&!this.canRetarget)return false;
    const from=this.ground||this.at;
    const route=item?this.space.approach(from,item):this.space.route(from,target,.73);
    if(!route)return false;
    const next=[];
    const leap=(start,to,support)=>{
      const yaw=Math.atan2(to.x-start.x,to.z-start.z);
      if(H.gap(start,to)>.13)next.push({mode:'turn',yaw});
      next.push({to,mode:'leap',support});
    };
    if(this.perch){
      const {id,back}=this.perch;
      back.forEach((p,i)=>leap(back[i-1]||this.at,p,
        i===back.length-1?null:{id,back:back.slice(i+1)}));
    }
    for(const p of route)next.push({to:{...p,y:0},mode:'walk',swift:!!approach.swift});
    const ground={...(route.at(-1)||from),y:0};
    const levels=item?landing(item,use,species):[];
    if(item&&H.solid(item)){
      next.push({mode:'turn',yaw:Math.atan2(item.x-ground.x,item.z-ground.z)});
      if(use==='climb')next.push({mode:'scratch',time:2.8});
      else if(levels.length&&levels.at(-1).y>.63)next.push({mode:'look',time:.43});
    }
    levels.forEach((to,i)=>leap(levels[i-1]||ground,to,
      {id:item.id,tray:use==='dig',back:[ground,...levels.slice(0,i)].reverse()}));
    const yaw=Number.isFinite(approach.yaw)?approach.yaw:
      item&&levels.length?item.q*Math.PI/2:item&&H.solid(item)?null:
      item&&use==='ball'?Math.atan2(item.x-ground.x,item.z-ground.z):
      target?.face?Math.atan2(target.face.x-ground.x,target.face.z-ground.z):0;
    if(yaw!=null)next.push({mode:'turn',yaw});
    next.push({mode:'arrive',run:()=>onDone?.(false)});
    this.sequence=next;
    return true;
  }
  // Keep carry cues on the route itself. Replacing a route automatically
  // releases the toy, without persisting a handoff across a pet switch.
  carryHome(){
    if(!this.moving||this.perch||this.sequence.at(-1).mode!=='arrive')return false;
    for(const step of this.sequence)step.toy=true;
    this.sequence.unshift({mode:'pick',time:.56});
    this.sequence.splice(-1,0,{mode:'drop',time:.68});
    return true;
  }
  advance(actor,dt,callback){
    const step=this.sequence[0];
    if(!step)return;
    dt=Math.min(.09,dt);
    const {walkHz,stride}=actor.moves.gait;
    const dims=actor.avatar.dimensions();
    this.time+=dt;
    const at=this.at;
    const done=()=>{this.sequence.shift();};
    if(step.mode==='arrive'){
      done();this.speed=0;
      step.run();
      return;
    }
    if(!step.from){
      step.from={...at};step.age=0;
      if(step.mode==='scratch')callback('scratch');
    }
    step.age+=dt;
    let turn=0,gait=0,aim=0,tempo=1.96;
    const nav={x:0,z:0,walk:0,yaw:this.heading,turn:0,look:0,gaze:0,cadence:0,watch:0,ready:1};
    if(step.toy)nav.carry=1;
    if(step.mode==='pick'||step.mode==='drop'){
      const pick=step.mode==='pick',u=clamp(step.age/step.time);
      nav.carry=pick?ease((u-.25)/.45):1-ease((u-.41)/.49);
      nav.watch=-.48*Math.sin(Math.PI*u);
      if(u>=1)done();
    }else if(step.mode==='walk'||step.mode==='turn'){
      const moving=step.mode==='walk',dist=moving?H.gap(at,step.to):0;
      const desired=moving?Math.atan2(step.to.x-at.x,step.to.z-at.z):step.yaw;
      const error=wrap(desired-this.heading);
      turn=Math.sign(error)*Math.min(Math.abs(error),dt*(moving?4.76:4.42));
      this.heading=wrap(this.heading+turn);aim=error;
      if(moving){
        const cruising=clamp(1-Math.abs(error)*.86)*clamp(step.age*4+.22);
        this.speed=range(this.speed,cruising,1-Math.exp(-dt*10));
        const foot=dims.step*stride;
        // A sharp corner can keep old momentum for a few frames. Turn
        // the shoulders first, then advance with the same stride as the paws.
        const forward=clamp(Math.cos(error-turn));
        this.speed=Math.min(this.speed,forward);
        tempo=step.swift?2.62:1.96+.24*clamp((dist-2.3)*1.5);
        const travel=Math.min(dist,dt*foot*walkHz*tempo*this.speed);
        if(dist>.00001){
          at.x+=(step.to.x-at.x)*travel/dist;at.z+=(step.to.z-at.z)*travel/dist;
          this.traveled+=travel;this.steps=Math.floor(2*this.traveled/foot);
        }
        gait=Math.sqrt(this.speed);
        if(dist-travel<.005){Object.assign(at,step.to);done();}
      }else{
        this.speed*=.43;gait=.31*clamp(Math.abs(error));
        if(Math.abs(error)<.035)done();
      }
    }else if(step.mode==='leap'){
      const start=step.from,end=step.to,dy=end.y-start.y;
      const duration=.58+Math.sqrt(Math.abs(dy))*.37+H.gap(start,end)*.085;
      const t=clamp(step.age/duration),u=clamp((t-.2)/.65);
      step.launched=u>0;
      const up=dy>0,arc=.16+.12*H.gap(start,end);
      // A high shelf needs extra vertical clearance *before* the near edge.
      const cross=up?ease((u-.17)/.83):ease(u/.81);
      at.x=range(start.x,end.x,cross);
      at.z=range(start.z,end.z,cross);
      at.y=range(start.y,end.y,up?1-(1-u)**3:u**3)+4*arc*u*(1-u);
      nav.air=Math.sin(Math.PI*u);
      nav.spring=Math.sin(Math.PI*clamp(t/.24))+.83*Math.sin(Math.PI*clamp((t-.78)/.22));
      nav.pitch=(up?-.24:.26)*nav.air;
      nav.reach=nav.air*(.3+u*.63);
      if(u===1&&!step.landed){
        step.landed=true;
        callback('land',step.support?.id,Math.min(1,.32+.4*Math.abs(dy)));
      }
      if(t>=1){
        Object.assign(at,end);
        this.perch=step.support;
        this.ground=step.support?.back.at(-1)||null;
        done();
      }
    }else if(step.mode==='scratch'){
      if(step.age>step.time)done();
      actor.homeYaw=this.heading;
      return;
    }else if(step.mode==='look'){
      nav.watch=1;
      if(step.age>step.time)done();
    }
    const pivot=Math.min(1,Math.abs(turn)/(4.76*Math.max(dt,.001)));
    nav.walk=Math.max(gait,.45*pivot);
    nav.cadence=walkHz*nav.walk*tempo;
    nav.yaw=this.heading;nav.turn=Math.sign(turn)*pivot;
    nav.look=Math.max(-.67,Math.min(.67,aim*.48));
    nav.gaze=nav.look*.63;
    actor.stroll=nav;
  }
}
