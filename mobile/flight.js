// The flight field uses the same metres, wall segments, room openings and
// furniture transforms as paw navigation. No screen-space boundary checks.
const H=globalThis.QPetHabitat;
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const slab=(x,z,w,d,y,top,kind)=>({x,z,w,d,y,top,kind});
const inside=(p,r)=>Math.abs(p.x)<8.43+r&&Math.abs(p.z+2)<5.65+r;
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const lerp=(a,b,t)=>a+(b-a)*t;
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
    if(!Number.isFinite(x+y+z)||Math.abs(x)>10.3-r||z< -9.55+r||z>26.69-r||y>12-r)return 'edge';
    if(y<.023+r)return z>21.46&&z<25.795?'water':'floor';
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
      if(b.apertures?.length&&(this.open||!b.outer)&&y-b.y>1.115+r&&y-b.y<2.295-r&&
         b.apertures.some(w=>Math.abs(p[b.axis]-w[b.axis])<w.w*.5-r-.088))continue;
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
      if(block)break;
      t=u;
    }
    out.x=lerp(a.x,b.x,t);out.y=lerp(a.y,b.y,t);out.z=lerp(a.z,b.z,t);out.block=block;
    return out;
  }
}
export class Glider {
  constructor(space){this.space=space;this.age=0;this.p={};}
  launch(center,heading){
    for(const rise of [1.16,1.68,.83,2.19])for(const back of [.85,0,1.68])for(const offset of [0,.7,-.7,1.6,-1.6,Math.PI]){
      const yaw=heading+offset,s=Math.sin(yaw),c=Math.cos(yaw);
      const p={x:center.x-back*s,y:(center.y||0)+rise,z:center.z-back*c};
      const ahead={x:p.x+s*.74,y:p.y,z:p.z+c*.74};
      if(this.space.hit(p,.2)||this.space.sweep(p,ahead,.165).block)continue;
      this.reset(p,yaw);return;
    }
    this.reset({x:0,y:2.42,z:5.8},0);
  }
  reset(p,yaw){
    this.p=p;this.yaw=yaw;this.pitch=-.062;this.speed=2.78;this.bank=0;
    this.turn=0;this.age=0;this.rebound=0;this.stopped=false;this.bumps=0;this.lastHit=-9;
  }
  advance(dt,x,y,wind={}){
    if(this.stopped)return;
    dt=clamp(dt,0,.12);this.age+=dt;
    const p=this.p;
    const ease=1-Math.exp(-dt*6);
    this.turn+=(-clamp(x,-1,1)*2.45-this.turn)*ease;
    this.bank+=(-this.turn*.29-this.bank)*ease;
    this.yaw=wrap(this.yaw+dt*this.turn);
    this.rebound=Math.max(0,this.rebound-dt);
    this.pitch+=((clamp(y,-1,1)*.95-.016)-this.pitch)*ease*(this.rebound?.12:1);
    this.speed+=(2.84-.78*this.pitch-this.speed)*(1-Math.exp(-dt*2.35));
    const s=this.speed*dt,drift=inside(p,.12)&&p.y<this.space.roof?0:dt*Math.min(.59,(wind.windSpeed||0)*.018);
    const bearing=(wind.windDirection||0)*Math.PI/180;
    const b={x:p.x+s*Math.sin(this.yaw)*Math.cos(this.pitch)-Math.sin(bearing)*drift,
      y:p.y+s*Math.sin(this.pitch),z:p.z+s*Math.cos(this.yaw)*Math.cos(this.pitch)+Math.cos(bearing)*drift};
    const next=this.space.sweep(p,b,.144);
    const lastY=p.y;
    if(!next.block){Object.assign(p,next);return;}
    const side=this.space.sweep(p,{...b,y:lastY},.144).block;
    Object.assign(p,next);
    if(this.age-this.lastHit>1.3)this.bumps=0;
    this.lastHit=this.age;
    if(++this.bumps>=4||next.block==='water'){
      this.stopped=true;return next.block;
    }
    if(!side){
      this.pitch=b.y>lastY?-.43:.49;
    }else{
      const hitX=this.space.hit({x:b.x,y:lastY,z:p.z},.144);
      const hitZ=this.space.hit({x:p.x,y:lastY,z:b.z},.144);
      this.yaw=wrap(hitX&&!hitZ?-this.yaw:hitZ&&!hitX?Math.PI-this.yaw:this.yaw+Math.PI);
      this.turn*=.16;this.bank*=.43;
      this.pitch=clamp(this.pitch+.052,-.4,.35);
    }
    this.speed=1.56;this.rebound=.35;return next.block;
  }
}
