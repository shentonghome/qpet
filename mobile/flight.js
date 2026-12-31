import {riverEdge} from './riverEdge.js';
// The flight field uses the same metres, wall segments, room openings and
// furniture transforms as paw navigation. No screen-space boundary checks.
const H=globalThis.QPetHabitat;
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const slab=(x,z,w,d,y,top,kind)=>({x,z,w,d,y,top,kind});
const inside=(p,r)=>Math.abs(p.x)<8.43+r&&Math.abs(p.z+2)<5.65+r;
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const lerp=(a,b,t)=>a+(b-a)*t;
// These are also the fold vertices and the two vapour trail origins.
export const paperNose=[0,.007,.276];
export const paperTips=[[-.197,.043,-.207],[.197,.043,-.207]];
// Reserve the space swept by each trailing wing as the glider turns away
// from a narrow opening. Otherwise its back edge can get trapped across
// the frame after the nose has already passed through.
const corners=[paperNose,...paperTips,...paperTips.map(([x,y,z])=>[x,y,-z])];
const curve=v=>v*(.52+.48*v*v);
export class Airspace {
  constructor(layout,trees=[]){
    this.layout=layout;
    this.upper=!!layout.plan?.stairs;
    this.holes=this.upper?H.blueprint.holes(layout.plan):[];
    this.roof=this.upper?5.83:2.83;
    this.cat=H.styleOf(layout)!=='dog';
    this.boxes=[];
    for(let i=0;i<=(this.upper?1:0);i++){
      const floor=i*3;
      for(const wall of H.wallsFor(layout,i)){
        const axis=wall.along?'x':'z',cross=wall.along?'z':'x';
        const apertures=wall.outer?H.windows.filter(w=>Math.abs(w[cross]-wall[cross])<.29&&Math.abs(w[axis]-wall[axis])<(wall.w+wall.d)/2):
          wall.window?[{...wall,w:Math.max(wall.w,wall.d)-.23}]:[];
        this.boxes.push({...wall,y:floor,top:floor+3,kind:'wall',apertures,axis});
      }
      for(const door of H.doorsFor(layout,i)){
        const side=door.along??Math.abs(door.z-3.6)<.01;
        this.boxes.push(slab(door.x,door.z,side?door.w:.14,side?.14:door.d,floor+2.31,floor+3,'lintel'));
      }
    }
    for(const f of layout.items){
      const s=H.catalog[f.type],y=H.baseY(f)+(f.y||0);
      if(!s||s.category===5)continue;
      const b=H.box(f);
      if(f.type==='table'||f.type==='desk'){
        this.boxes.push({...b,y:y+s.h-.13,top:y+s.h,kind:'top'});
        const c=b.c??1,sin=b.s||0;
        for(const sign of [-1,1])for(const end of [-1,1]){
          const x=(s.w*.5-.11)*sign,z=(s.d*.5-.11)*end;
          this.boxes.push(slab(f.x+c*x+sin*z,f.z-sin*x+c*z,.106,.106,y,y+s.h,'leg'));
        }
      }else this.boxes.push({...b,y,top:y+s.h,kind:'furniture'});
    }
    for(const t of trees){
      if(t.rail&&t.z>21)continue; // Actual pickets stop at the bridge.
      const y=t.y||0;
      if(!t.rail&&!t.low&&t.w>2.1){
        this.boxes.push(slab(t.x,t.z,.41,.41,y,y+t.h*.74,'trunk'));
        this.boxes.push(slab(t.x,t.z,t.w*.8,t.d*.8,y+t.h*.32,y+t.h,'branches'));
      }else this.boxes.push(slab(t.x,t.z,t.w,t.d,y,y+t.h,'garden'));
    }
    for(const s of [-1,1])this.boxes.push(slab(s*4.68,21.71,7.65,.16,0,.89,'fence'));
    // Coarse bins keep the number of tests per flight/camera sweep bounded
    // even in a furnished two-storey home and a fully grown orchard.
    this.grid=new Map();
    for(const b of this.boxes){
      const x=Math.floor((b.x-b.w/2-.24)/3),z=Math.floor((b.z-b.d/2-.24)/3);
      for(let i=x;i<=Math.floor((b.x+b.w/2+.24)/3);i++)
        for(let j=z;j<=Math.floor((b.z+b.d/2+.24)/3);j++){
          const k=i*128+j;
          if(!this.grid.has(k))this.grid.set(k,[]);
          this.grid.get(k).push(b);
        }
    }
  }
  hit(p,r=.112){
    const {x,y,z}=p;
    if(!Number.isFinite(x+y+z)||Math.abs(x)>H.bounds.r+2-r||z< -9.55+r||z>26.69-r||y>12-r)return 'edge';
    if(y<.023+r){
      const [edge,far]=riverEdge(x);
      return z>edge&&z<far?'water':'floor';
    }
    if(z>=21.47-r&&z<=25.86+r&&Math.abs(x)<.69+r){
      const arch=.75*(1-Math.min(1,((z-23.665)/2.195)**2));
      if(y>=arch-.16-r&&y<=arch+r+.055+(Math.abs(x)>.565-r?.472:0))return 'bridge';
    }
    if(y>this.roof-.18-r&&Math.abs(x)<8.96+r&&Math.abs(z+2)<6.41+r){
      const sx=Math.abs(x),sz=Math.abs(z+2);
      let top=this.roof+Math.max(0,1-sz/6.12)*(this.cat?2.34:1.69)+.16;
      if(Math.abs(x-1.134)<.51+r&&Math.abs(z+5.98)<.5+r)top=this.roof+(this.cat?3.74:2.69);
      if(this.cat){
        if(sx<=3.37)top=Math.max(top,this.roof+.18+Math.min(2.46+.64*Math.max(0,sx-.59),2.79*(3.37-sx)));
        if(Math.abs(sx-5.64)<1.1+r&&Math.abs(z-1.487)<1.5+r)top=Math.max(top,this.roof+2.68);
      }else if(Math.abs(z-1.36)<3.8+r)top=Math.max(top,this.roof+.08+2.53*(1-sx/3.13));
      if(y<top+r)return 'roof';
    }
    if(inside(p,r)){
      if(this.upper){
        const stairs=H.blueprint.onFlight(this.layout.plan,p);
        if(stairs&&y>stairs.y-.18-r&&y<stairs.y+.08+r)return 'stairs';
        if(y>2.87-r&&y<3.03+r&&!this.holes.some(h=>Math.abs(x-h.x)<=h.w*.5-r&&Math.abs(z-h.z)<=h.d*.5-r))return 'ceiling';
      }
    }
    const list=this.grid.get(Math.floor(x/3)*128+Math.floor(z/3));
    if(!list)return;
    for(const b of list){
      if(y<b.y-r||y>b.top+r||Math.abs(x-b.x)>b.w*.5+r||Math.abs(z-b.z)>b.d*.5+r)continue;
      if(b.a&&H.gapToBox(b,x,z)>r*r)continue;
      if(b.apertures?.length&&y-b.y>1.115+r&&y-b.y<2.295-r&&b.apertures.some(w=>{
        const offset=Math.abs(p[b.axis]-w[b.axis]);
        if(!b.outer)return offset<w.w*.5-r-.088;
        const opening=this.windows?this.windows[H.windowKey(w,b.y>0?1:0)]||0:Number(!!this.open);
        return offset+r<H.clearGap(w.w,opening);
      }))continue;
      return b.kind;
    }
  }
  // Continuous motion is sampled more finely than the thinnest blocking
  // surface plus the probe diameter. Return the last *clear* point.
  sweep(a,b,r=.112,out={}){
    const n=Math.max(1,Math.ceil(distance(a,b)/Math.min(.068,r+.027)));
    const p=this.probe??={};
    let block,t=0;
    for(let i=1;i<=n;i++){
      const u=i/n;
      p.x=lerp(a.x,b.x,u);p.y=lerp(a.y,b.y,u);p.z=lerp(a.z,b.z,u);
      block=this.hit(p,r);
      if(block){
        // Keep the chase camera from stepping in 6.8 cm increments when
        // sliding past a door jamb, tree or the underside of a table.
        let end=u;
        for(let k=0;k<6;k++){
          const mid=(t+end)*.5;
          p.x=lerp(a.x,b.x,mid);p.y=lerp(a.y,b.y,mid);p.z=lerp(a.z,b.z,mid);
          if(this.hit(p,r))end=mid;else t=mid;
        }
        break;
      }
      t=u;
    }
    out.x=lerp(a.x,b.x,t);out.y=lerp(a.y,b.y,t);out.z=lerp(a.z,b.z,t);out.block=block;
    return out;
  }
}
export class Glider {
  constructor(space){this.space=space;this.age=0;this.p={};this.probe={};this.next={};}
  hit(p,yaw=this.yaw,pitch=this.pitch,bank=this.bank){
    const body=this.space.hit(p,.144);
    if(body)return body;
    // The rolled wings and nose extend beyond the fuselage. Rotate the
    // probes in the same YXZ order as the folded paper mesh.
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const cb=Math.cos(bank),sb=Math.sin(bank),q=this.probe;
    for(const corner of corners){
      const u=corner[0]*cb-corner[1]*sb,v=corner[0]*sb+corner[1]*cb;
      const f=corner[2]*cp-v*sp;
      q.x=p.x+u*cy+f*sy;q.y=p.y+v*cp+corner[2]*sp;q.z=p.z+f*cy-u*sy;
      const hit=this.space.hit(q,.031);
      if(hit)return hit;
    }
  }
  launch(){
    // The central path begins where the bridge meets the picket fence.
    // Keep that ground position and heading even in a furnished garden.
    // Check the wings, the first second of flight and the chase arm.
    const door=H.doors.at(-1),p={x:0,y:1.52,z:H.bounds.f};
    const yaw=Math.atan2(door.x-p.x,door.z-p.z);
    for(const y of [1.52,2.12,2.84,3.86,5.4]){
      p.y=y;
      if(!this.hit(p,yaw,0,0)&&!this.space.sweep(p,{...p,z:p.z-3.1},.29).block&&
        !this.space.sweep(p,{...p,z:p.z+1.73,y:y+.46},.09).block)break;
    }
    this.reset(p,yaw);
    this.pitch=0;
  }
  reset(p,yaw){
    this.p=p;this.yaw=yaw;this.pitch=-.062;this.speed=1.1;this.bank=0;
    this.turn=0;this.age=0;this.rebound=0;this.stopped=false;this.bumps=0;this.lastHit=-9;
  }
  advance(dt,x,y,wind={},throttle=0){
    if(this.stopped||!(dt>0))return;
    dt=Math.min(dt,.12);
    // Even at full speed no substep can cross the diameter of a wingtip
    // probe. Integrate over the actual frame duration without input lag.
    const steps=Math.ceil(dt*120),h=dt/steps;
    const roll=curve(clamp(x,-1,1))*.74,climb=curve(clamp(y,-1,1))*.88-.012;
    const drift=Math.min(.59,(wind.windSpeed||0)*.018),bearing=(wind.windDirection||0)*Math.PI/180;
    let impact;
    for(let i=0;i<steps&&!this.stopped;i++){
      const hit=this.step(h,roll,climb,clamp(throttle,-1,1),-Math.sin(bearing)*drift,Math.cos(bearing)*drift);
      if(hit)impact=hit;
    }
    return impact;
  }
  step(dt,roll,climb,throttle,windX,windZ){
    this.age+=dt;
    const p=this.p,b=this.next;
    const bank=this.bank,turn=this.turn,yaw=this.yaw,pitch=this.pitch,speed=this.speed;
    // Roll into the turn. Keep fine corrections gentle near centre, and
    // let a faster plane carve a wider arc at the same bank angle.
    this.bank+=(roll-this.bank)*(1-Math.exp(-dt*10.6));
    this.turn+=(-(bank+this.bank)*1.66*clamp(speed/2.65,.36,1)*clamp(2.6/speed,.66,1)-turn)*(1-Math.exp(-dt*10));
    const angle=dt*(turn+this.turn)*.5;
    this.yaw=wrap(yaw+angle);
    this.rebound=Math.max(0,this.rebound-dt);
    this.pitch+=(climb-pitch)*(1-Math.exp(-dt*(this.rebound?.72:6)));
    const indoor=inside(p,.12)&&p.y<this.space.roof;
    const cruise=indoor?.91:1.18;
    const tilt=(pitch+this.pitch)*.5;
    const v=cruise+throttle*(throttle<0?cruise-.62:indoor?2.02:4.18)-.85*tilt;
    this.speed+=(clamp(v,.59,indoor?3.02:5.75)-this.speed)*(1-Math.exp(-dt*2.65));
    const s=(speed+this.speed)*.5,forward=s*Math.cos(tilt),bearing=yaw+angle*.5;
    const windLimit=Math.min(1,forward*.64/Math.max(.001,Math.hypot(windX,windZ)));
    windX*=windLimit;windZ*=windLimit;
    b.x=p.x+dt*(forward*Math.sin(bearing)+(indoor?0:windX));
    b.y=p.y+dt*s*Math.sin(tilt);
    b.z=p.z+dt*(forward*Math.cos(bearing)+(indoor?0:windZ));
    const impact=this.hit(b);
    if(!impact){Object.assign(p,b);return;}
    const side=this.hit({...b,y:p.y});
    if(this.age-this.lastHit>1.3)this.bumps=0;
    this.lastHit=this.age;
    if(++this.bumps>=4||impact==='water'){
      this.stopped=true;this.yaw=yaw;this.pitch=pitch;this.bank=bank;
      return impact;
    }
    if(!side){
      this.pitch=b.y>p.y?-.43:.49;
    }else{
      const hitX=this.hit({...p,x:b.x});
      const hitZ=this.hit({...p,z:b.z});
      this.yaw=wrap(hitX&&!hitZ?-this.yaw:hitZ&&!hitX?Math.PI-this.yaw:this.yaw+Math.PI);
      this.turn*=.16;this.bank*=.43;
      this.pitch=clamp(this.pitch+.052,-.4,.35);
    }
    // In a narrow corner a reflection can itself embed the opposite
    // wing. Level out, then stop at the last valid pose if still boxed in.
    if(this.hit(p)){
      this.bank=this.pitch=0;
      if(this.hit(p)){
        this.yaw=yaw;this.pitch=pitch;this.bank=bank;this.stopped=true;
      }
    }
    this.speed=Math.min(this.speed,1.12);this.rebound=.35;return impact;
  }
}
