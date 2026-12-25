import {V,clamp,lerp,smooth} from '../math.js';
import {bead,group,glow,star,heart,stem} from '../miniatures.js';
import {animal,flying,blossom} from '../littleGuests.js';

export const {sin,cos,PI,abs,max,min}=Math;
export const arc=u=>sin(PI*clamp(u));
export const peak=(t,x,r)=>Math.exp(-(((t-x)/r)**2));
export const span=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
export const pink=[0xcf2446,0xffa898],butter=[0xe48822,0xffe895];
export const moss=[0x247757,0xaeda78],ice=[0x619fda,0xe1fcff];

export function size(g,s){
  g.visible=s>.001;
  g.scale.setScalar(Math.max(.001,s));
  return g;
}
export function shade(g,x,z,w){
  const f=glow(g,0x412937,x,.016,z,w,.61*w,.33);
  f.rotation.x=-PI/2;
  return f;
}
export function visitor(layer,cast,scale=1){
  const g=group(layer);
  const flight=cast.game==='fly';
  const tick=flight?flying(g,cast.guest,cast.hue):animal(g,cast.guest);
  const ground=shade(layer,0,0,flight?.71:1.1);
  return (m,x,y,z,facing,activity=1,amount=1,roll=0,pitch=0)=>{
    const s=amount*scale;
    size(g,s);
    g.position.set(x,y,z);
    g.rotation.set(pitch,facing,roll);
    tick(m.t,activity,clamp(-x,-1,1));
    ground.position.set(x,.017,z);
    size(ground,s*(1-smooth(0,2.74,y)));
    return V(x,y+(flight?0:.327*s),z);
  };
}

export function ripple(layer,tint=0xb6f4ff,n=3){
  const waves=Array.from({length:n},(_,i)=>{
    const g=group(layer);
    const line=stem(g,tint,Array.from({length:21},(_,j)=>{
      const a=PI*j/10;
      return [cos(a),0,sin(a)];
    }),.018/(i+1));
    line.material.userData.level=.65;
    return g;
  });
  return (x,y,z,t,r=1)=>{
    waves.forEach((g,i)=>{
      const u=clamp((t-.19*i)/1.15);
      g.position.set(x,y,z);
      size(g,r*(1-(1-u)**2)*smooth(1,.84,u));
    });
  };
}

export function glints(layer,count,color=0xffd369){
  const dots=Array.from({length:count},(_,i)=>{
    const dot=group(layer);
    star(dot,0,0,.069+(i%3)*.031,color);
    return dot;
  });
  return (at,dt,width=1)=>{
    dots.forEach((g,i)=>{
      const a=i*2.4,u=clamp((dt-i*.039)/1.28),k=width*(1-(1-u)**3);
      g.position.copy(at).add(V(sin(a)*k,cos(a)*k+.65*arc(u),.44*k*sin(2*a)));
      size(g,arc(u));
      g.rotation.z=u*2.7;
    });
  };
}

export function blooms(root,n,hue=pink){
  const flowers=Array.from({length:n},(_,i)=>{
    const f=group(root);
    blossom(f,hue);
    f.rotation.z=2.4*i;
    return f;
  });
  return (progress,position)=>{
    for(const [i,f] of flowers.entries()){
      f.position.copy(position(i));
      size(f,(1.2+i%3*.32)*smooth(i/n,i/n+.135,progress));
    }
  };
}

export function reward(layer){
  const g=group(layer);
  heart(g,.17);
  return (at,t)=>{
    const u=clamp(t/1.78);
    size(g,span(t,.02,.36,1.1,1.78));
    g.position.copy(at).add(V(.14*sin(6*u),.24+.82*u,.15));
    g.rotation.z=.18*sin(7*u);
  };
}

// The lens and the gesture share the same time base. Each beat gives
// [time, target x/y/z, azimuth, elevation, distance, focus]. Distances
// describe a 26-degree square frame. Mirroring includes the camera rail.
export function shot(m,keys,clock=m.t){
  let i=1;
  while(i<keys.length-1&&keys[i][0]<clock)i++;
  const a=keys[i-1],b=keys[i],u=smooth(a[0],b[0],clock);
  const v=j=>lerp(a[j]||0,b[j]||0,u);
  m.rail={pivot:V(m.side*v(1),v(2),v(3)),angle:v(4)*m.side,pitch:v(5),length:v(6)};
  m.focus=v(7);
  m.close=clamp((13.9-v(6))/4.8);
}

export function aim(m,target,pose={}){
  m.target=target;
  m.lookY=clamp(.21*(2.23-target.y),-.322,.47);
  m.follow=m.side*clamp(target.x/1.31,-1,1);
  m.pose=pose;
}

export function prop(layer,tint,radius){
  const g=group(layer);
  bead(g,tint,0,0,0,radius);
  return g;
}

// Keep the old outcome ids in saves. Choreography and hit regions belong
// to the individual story. The first correct press commits one ending.
export function episode(layer,cast,dir,feint,create){
  const reveal=cast.game==='hide',timed=cast.game==='box';
  const play=create(layer,cast,dir,feint);
  return {
    duration:play.duration||10.86, winner:reveal?(feint?dir:-dir):undefined,
    tap(t,choice){
      if(this.choice||t<.91||t>7.29)return false;
      if(reveal&&choice!==this.winner){
        if(this.tried)return false;
        this.tried=t;return true;
      }
      this.at=t;
      this.choice=reveal?(this.tried?'retry':'found'):
        timed?(t<3.63?'peek':'settle'):(t<4.46?'beckon':'send');
      return true;
    },
    play(t,m,actor,scale){
      const at=t-(this.at??1e3);
      const result=this.choice;
      const early=result==='peek'||result==='beckon';
      const dt=t-(reveal?6.91:timed?3.67:6.68);
      const hit=(point,radius=.58,choice=1)=>{
        if(!result&&t>(reveal?3.32:1.09)&&t<(reveal?6.77:6.46)&&
           (!this.tried||choice===this.winner))m.hits.push([point,radius,choice]);
      };
      m.dt=dt;
      m.since=at;
      m.outcome=result||(reveal?'tracked':timed?'surprise':'perched');
      m.start=timed&&!early&&dt>.12&&dt<.72?{k:1,age:dt-.12}:null;
      m.feeling=early?'bashful':result?'relieved':null;
      m.sneeze=m.perched=0;
      const win=result?smooth(0,.77,at):0;
      const failed=t-(this.tried??1000);
      const fade=span(t,.02,.93,this.duration-1.42,this.duration-.09);
      const n=actor?.rig?.head?.getWorldPosition(V()).divideScalar(scale)||V(0,2.3,.45);
      const anchor=(x,y,z)=>actor?.rig?.head?.localToWorld(V(x,y,z)).divideScalar(scale)||n.clone().add(V(x,y,z));
      m.watch=span(t,.63,1.84,6.31,8.45);
      m.owner=span(t,6.71,7.96,9.4,10.28);
      m.joy=Math.max(span(t,6.74,7.82,8.64,9.88)*.63,span(at,0,.5,1.4,2.54));
      play({t,m,at,dt,result,early,win,fade,hit,anchor,actor,scale,failed,winner:this.winner});
      if(this.tried&&failed<1.1)m.feeling='wary';
    }
  };
}
