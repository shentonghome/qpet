import {clamp,lerp,smooth,V} from './math.js';
import {bead,group,glow,heart,star} from './miniatures.js';
import {animal,blossom,flying,shelter,toyBox} from './littleGuests.js';

const {sin,cos,PI}=Math;
const wave=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
const pulse=(t,x,r)=>Math.exp(-(((t-x)/r)**2));
const scene=(breed,game,guest,dark,light,...names)=>({breed,game,guest,hue:[dark,light],names});

// Invitation aliases are exact after removing a conversational prefix. An
// ordinary message about a butterfly, the pet or the owner stays in chat.
export const tales=Object.freeze({
  lanternBug:scene('siamese','fly','glowfly',0xf69232,0xffea78,'小灯笼','萤火虫','提灯萤火虫'),
  biscuitChick:scene('british','box','chick',0xc95e42,0xffcd84,'饼干盒','饼干小鸡','小鸡'),
  hayVole:scene('american','hide','vole',0xb37033,0xffdb7e,'小田鼠','草垛里的田鼠'),
  lotusFrog:scene('orange','box','frog',0x248e78,0xa6e0b2,'荷花盒','小青蛙'),
  oakSquirrel:scene('golden','hide','squirrel',0x528449,0xc0d561,'橡果松鼠','小松鼠'),
  icePenguin:scene('husky','box','penguin',0x4679b9,0xbcecff,'冰雪盒','小企鹅'),
  peonyWing:scene('calico','fly','butterfly',0xd93172,0xffb798,'簪花蝶','花蝴蝶'),
  thiefMouse:scene('tuxedo','box','mouse',0x765195,0xeba7c0,'怪盗鼠','怪盗小鼠','小老鼠'),
  moonMoth:scene('ragdoll','fly','moth',0x667ec4,0xf2eaff,'月光蛾','月亮飞蛾'),
  hatchling:scene('devon','box','dino',0x268dab,0xffcb51,'恐龙盒','小恐龙'),
  puffSeed:scene('bichon','fly','puff',0xe6b966,0xfffbe2,'蒲公英','小绒球'),
  woolly:scene('collie','hide','lamb',0x38987e,0x9bdd78,'小羊','找小羊','小绵羊'),
  snowFox:scene('samoyed','hide','fox',0x88b7dc,0xf3faff,'小雪狐','雪狐'),
  leafHog:scene('shiba','hide','hog',0xca4125,0xffac38,'小刺猬','枫叶刺猬'),
  honeyBee:scene('yorkie','fly','bee',0xdb7235,0xffd460,'小蜜蜂','蜜蜂')
});
export const personalTale=Object.freeze(Object.fromEntries(Object.entries(tales).map(([k,v])=>[v.breed,k])));
export function invitedTale(text,breed){
  const name=text.trim().replace(/^(?:我?想看|看看|来一[只个朵]?|邀请|请来|叫来)/,'').replace(/[吧呀！!。~～]+$/,'');
  if(['我的彩蛋','专属彩蛋','小伙伴来玩','小伙伴','来个彩蛋','来个小彩蛋'].includes(name))return personalTale[breed];
  if(['惊喜盒','打开惊喜盒','来个惊喜盒'].includes(name)){
    const personal=personalTale[breed];
    return tales[personal]?.game==='box'?personal:'thiefMouse';
  }
  return Object.keys(tales).find(id=>tales[id].names.includes(name));
}

// Guest transforms, shadow and pick volumes all use the same world frame.
// The pick volume is projected after the animated camera has moved.
function project(camera,point,scale,r,choice){
  if(!camera)return {x:0,y:0,r:0,choice};
  const p=point.clone().multiplyScalar(scale);
  const edge=V().setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(r*scale).add(p).project(camera);
  p.project(camera);
  const unit=Math.min(1,camera.aspect);
  return {x:p.x*camera.aspect/unit,y:p.y/unit,r:p.z<1&&p.z>-1?clamp(Math.abs(edge.x-p.x)*camera.aspect/unit,.166,.39):0,choice};
}
function shade(g,x,z,w){
  const f=glow(g,0x412937,x,.014,z,w,.59*w,.27);
  f.rotation.x=-PI/2;
  return f;
}
function scatter(g,hue,game,guest){
  const dots=Array.from({length:13},(_,i)=>{
    const obj=group(g);
    if(i%4===0)star(obj,0,0,.077,i%8?hue[1]:0xffbd35);
    else if(game==='hide'||guest==='butterfly')bead(obj,hue,0,0,0,.034,.076,.019);
    else bead(obj,[0xffbe41,0xfff1ac],0,0,0,.032);
    return obj;
  });
  return (pos,t,heartPath)=>{
    const u=clamp(t/1.38);
    for(const [i,b] of dots.entries()){
      b.visible=u>0&&u<1;
      if(!b.visible)continue;
      const a=2*PI*i/dots.length, k=1-(1-u)**3;
      const delta=heartPath?V(.91*sin(a)**3,.69*cos(a)-.284*cos(a*2)-.117*cos(a*3)-.064*cos(a*4),.14*sin(2*a)):
        V(.82*cos(a),.31*sin(a),.48*sin(a));
      b.position.copy(pos).addScaledVector(delta,k);
      b.position.y+=heartPath?.57*u:(1.88+.392*(i%3))*u-2.28*u*u;
      b.rotation.set(0,a*.2+u*PI,a+u*2.94);
      b.scale.setScalar(Math.sin(PI*u)**.46);
    }
  };
}

function surprise(stage,cast,dir){
  const base=group(stage),box=group(base);
  const lid=toyBox(box,cast.hue,cast.guest);
  shade(base,0,0,1.94);
  const friend=group(box),tick=animal(friend,cast.guest);
  const burst=scatter(stage,cast.hue,'box',cast.guest);
  const mark=group(stage);heart(mark,.111);
  const pos=V(dir*1.44,0,1.75);
  const auto=4.16;
  return {
    duration:11.3,open: auto,
    tap(t){
      if(this.choice || t<1.16 || t>7.04 || Math.abs(t-auto)<.08)return false;
      this.choice=t<auto?'peek':'settle';
      this.at=t;
      if(t<auto)this.open=t;
      this.duration=this.open+7.14;
      return true;
    },
    play(t,m){
      const dt=t-this.open, calm=this.choice==='peek';
      const at=this.at==null?-1:t-this.at;
      const scale=smooth(.06,.97,t)*(1-smooth(5.63,6.94,dt));
      const shake=wave(t,1.13,1.62,3.96,4.26)*(1-smooth(-.06,.13,dt));
      const swing=.076*shake*(sin(13*t)+.43*sin(22*t))*sin(t*3.33);
      const lidUp=smooth(0,calm?.93:.31,dt)*(1-smooth(5.14,5.74,dt));
      const pop=smooth(calm?.218:.073,calm?1.24:.54,dt)*(1-smooth(4.67,5.36,dt));
      const nudge=calm?0:wave(dt,.12,.35,.36,.69);
      base.position.copy(pos);
      base.position.x+=dir*1.22*(1-smooth(.04,1.08,t));
      base.scale.setScalar(Math.max(.001,scale));
      box.rotation.set(0,-dir*.267,swing);
      box.position.y=.48*Math.abs(swing)+.054*nudge;
      lid.rotation.x=-lidUp*(1.87+.13*sin(17*dt)*pulse(dt,.55,.22));
      const hello=wave(dt,.37,.83,2.62,3.66);
      friend.visible=pop>.003;
      friend.scale.setScalar(.48+.79*pop);
      friend.position.set(0,.144+.461*pop+.29*nudge+.054*hello*sin(6*dt),0);
      friend.rotation.set(-.08*pop,dir*(-.26+.422*cos(dt*1.65)),.118*hello*sin(dt*6.22));
      tick(t,hello,dir*sin(2.38*dt));
      const met=this.choice==='settle', grateful=met?at:calm?dt-1.53:-1;
      mark.visible=grateful>0&&grateful<1.59;
      if(mark.visible){
        mark.position.set(pos.x,.99+.82*smooth(0,1.35,grateful),pos.z+.37);
        mark.scale.setScalar(wave(grateful,0,.25,1.04,1.59));
      }
      burst(V(pos.x,.89,pos.z),dt-(calm?.63:.25),false);
      m.target=V(pos.x,.43+pop*.588,pos.z);
      if(!this.choice&&t>1.16&&t<7.04&&Math.abs(dt)>.08)m.hits.push([m.target,.737]);
      m.dt=dt;
      m.tap=wave(dt,-1.19,-.83,-.49,.056)*(calm?0:1);
      m.start=!calm&&dt>=.154&&dt<.72?{k:met?.48:1,age:dt-.154}:null;
      m.watch=wave(dt,.69,1.42,3.51,4.22);
      m.owner=wave(dt,calm?1.73:2.64,calm?2.59:3.36,4.17,5.46);
      m.joy=wave(grateful,.02,.54,1.68,2.92);
      m.feeling=calm?'bashful':null;
      m.since=dt-1.84;
      m.lookY=.331-.187*pop;
      m.focus=wave(t,.35,1.41,this.open-.76,this.open+.06);
      m.close=wave(dt,2.36,3.71,4.21,5.66);
      m.sound=dt<0?['rattle',t-1.63,'paw_wood',.29,1.29]:
        met?['hello',at,'bubble',.226,1.19]:['open',dt-.12,calm?'tinkle':'bubble',.29,calm?1.18:.858];
      m.outcome=this.choice||'surprise';
    }
  };
}

function findFriend(stage,cast,dir,feint){
  const patches=[-1,1].map(s=>{
    const spot=group(stage,s*1.392,0,2.13);
    shade(spot,0,0,1.83);
    shelter(spot,cast.hue,cast.guest);
    return spot;
  });
  const friend=group(stage), tick=animal(friend,cast.guest);
  const shadow=shade(stage,0,1.655,1.07);
  const burst=scatter(stage,cast.hue,'hide',cast.guest);
  const winner=feint?dir:-dir;
  return {
    duration:11.88, reveal:7.43, winner,
    tap(t,side){
      if(![-1,1].includes(side)||t<3.73||t>=this.reveal-.17||this.choice)return false;
      if(side!==winner){
        if(this.tried)return false;
        this.tried=t;
        this.reveal=Math.max(this.reveal,t+1.93);
      }else{
        this.choice=this.tried?'retry':'found';
        this.reveal=t;
      }
      this.duration=this.reveal+4.45;
      return true;
    },
    play(t,m){
      const dt=t-this.reveal, off=this.tried?t-this.tried:-1;
      const entry=smooth(.3,1.31,t)*(1-smooth(2.08,4.24,dt));
      const hurry=smooth(1.18,2.96,t);
      const dodge=feint?smooth(2.67,3.62,t):0;
      const hop=smooth(0,.822,dt);
      const x=dir*(1.39-2.78*hurry+2.78*dodge)-winner*1.082*hop;
      const y=.026+(.163+.068*Math.abs(sin(9.78*t)))*wave(t,1.31,1.65,2.44,2.95)
        +.37*sin(PI*hop)+.068*wave(dt,.87,1.27,2.28,2.62)*Math.abs(sin(dt*6));
      const run=wave(t,.93,1.38,2.86,3.21)+.74*wave(dt,0,.29,.69,1.47);
      friend.position.set(x,y,1.676+.637*hop);
      friend.rotation.set(0,-dir*.921*run,-.138*run*sin(9.78*t));
      const hide=wave(t,feint?3.21:2.72,3.67,this.reveal,this.reveal+.32);
      friend.scale.setScalar(Math.max(.001,entry*(1.18-.88*hide)));
      tick(t,run+.36*hop,winner);
      shadow.position.set(x,.013,friend.position.z);
      shadow.scale.setScalar(entry*(1-hide)*(1-y*.41));
      for(let i=0;i<2;i++){
        const sign=i===0?-1:1;
        const hint=sign===winner?pulse(t,4.13,.18)+pulse(t,5.62,.23)+pulse(off,.977,.19)+pulse(dt,.13,.26):pulse(off,.14,.226);
        const patch=patches[i];
        patch.scale.setScalar(Math.max(.001,entry));
        patch.rotation.z=.153*sin(21*t)*hint;
        if(t>3.73&&dt<-.17&&(!this.tried||sign===winner))m.hits.push([V(1.392*sign,.273,2.13),.677,sign]);
      }
      const seek=wave(t,3.38,4.12,this.reveal-.27,this.reveal+.49);
      const missed=wave(off,0,.37,.64,1.43);
      m.target=V(x,y+.334,friend.position.z);
      m.follow=clamp(x/1.39,-1,1)*dir;
      m.owner=wave(dt,.667,1.31,2.43,3.41);
      m.tap=!this.choice?wave(dt,-.84,-.47,-.23,.47):0;
      m.joy=wave(dt,.113,.631,1.877,3.16)*(this.choice?1:.64);
      m.watch=seek;
      m.dt=dt;
      m.feeling=missed>.02&&dt<0?'disappointed':this.choice?'relieved':null;
      m.since=m.feeling==='disappointed'?off:dt-.58;
      m.lookY=.383-.12*hop;
      m.focus=wave(t,.18,1.22,2.69,3.77);
      m.close=wave(dt,.687,1.68,2.07,3.77);
      m.attempt=this.tried;
      m.sound=dt>0?['pop',dt,'paw_pad',.32,1.2]:off>0?['rustle',off,'sisal',.164,1.32]:
        ['patter',t-1.49,'taps',.189,1.33];
      m.outcome=this.choice||'tracked';
      burst(V(1.391*winner,.34,2.12),dt,false);
    }
  };
}


// The flying visitor actually touches the moving nose or temple. Never
// estimate the face from the viewport centre (breed muzzles differ).
function flier(stage,cast,dir){
  const {guest:id,hue}=cast;
  const bloom=id==='butterfly'||id==='bee', soft=id==='puff', lantern=id==='glowfly';
  const insect=group(stage),tick=flying(insect,id,hue);
  const trail=Array.from({length:9},(_,i)=>{
    const p=group(stage);
    if(lantern||id==='moth'){
      glow(p,hue[1],0,0,-.03,.31,.31,.407);
      star(p,0,0,.062,hue[1]);
    }else if(soft)bead(p,0xfff9d4,0,0,0,.031,.052,.031);
    else bead(p,hue,0,0,0,.034,.071,.026);
    return p;
  });
  const souvenir=bloom?blossom(stage,hue):group(stage);
  if(!bloom)star(souvenir,0,0,.11,hue[1]);
  const burst=scatter(stage,hue,'fly',id);
  return {
    duration:10.3,land:4.61,
    tap(t){
      if(this.choice||t<.93||t>6.78)return false;
      this.at=t;
      this.choice=t<this.land-.4?'beckon':'send';
      this.launch=this.choice==='send'?t:6.98;
      this.duration=this.launch+3.48;
      return true;
    },
    play(t,m,actor,scale){
      const friend=actor?.rig;
      const contact=friend?.face?.noseTip?
        friend.head.localToWorld(friend.face.noseTip.clone().add(V(0,.132,.124))).divideScalar(scale):
        V(0,2.125,1.31);
      const ear=friend?.head?
        friend.head.localToWorld(V(dir*.834,.626,.819)).divideScalar(scale):V(dir*.81,2.97,.75);
      const end=bloom?ear:contact;
      const dt=t-(this.launch??6.91);
      const at=this.choice?t-this.at:-1;
      const dance=this.choice==='beckon'?wave(at,0,.39,.87,1.58):0;
      const approach=smooth(1.29,4.63,t), lift=smooth(.03,1.6,dt);
      const rest=approach*(1-lift);
      // Cross over the forehead first. Descend along the bridge of the
      // nose, leaving the eyes visible rather than cutting through a cheek.
      const arc=bloom?1.682-.496*sin(2.61*t):1.824*(1-smooth(.42,2.46,t));
      const path=V(dir*arc,3.413+.326*cos(2.39*t),2.083+.22*sin(1.53*t));
      path.lerp(end,approach);
      path.z+=.498*sin(PI*approach);
      path.x+=dir*dance*.28*sin(5.56*at);
      path.y+=dance*.467;
      path.addScaledVector(V(-dir*1.844*lift,1.654,-.8),lift);
      path.z+=.86*sin(PI*lift);
      insect.position.copy(path);
      insect.rotation.y=dir*(-.43*(1-approach)+.54*lift);
      insect.scale.setScalar(Math.max(.001,(1-.24*rest)*wave(t,0,1.05,this.duration-2.47,this.duration-.97)));
      tick(t,1-rest);
      souvenir.visible=dt>0;
      if(souvenir.visible){
        souvenir.position.copy(end);
        souvenir.position.z+=.035;
        souvenir.position.y+=bloom?0:.75*smooth(.11,1.7,dt);
        const gift=bloom?wave(dt,.04,.43,1.83,2.68):wave(dt,0,.32,.73,1.65);
        souvenir.scale.setScalar((bloom?1.57:1)*gift);
        souvenir.rotation.z=.14*sin(3*t);
      }
      const flutter=wave(t,.157,1.35,3.53,4.57)+.82*wave(dt,0,.31,1.14,2.18);
      trail.forEach((p,i)=>{
        const a=t*2.15+i*2.399;
        const d=.33+.062*i;
        p.position.copy(path).add(V(d*sin(a),.51*d*cos(a*1.19)-.124,.41*cos(a)));
        p.scale.setScalar(flutter*(.58+.39*sin(3.23*t+i)));
        p.rotation.z=a;
      });
      // A beckoned friend leaves its trail above the brow. A goodbye
      // draws the heart off the nose, leaving room for the answering blink.
      const drift=V(0,.768+.22*Number(bloom),.36);
      burst(end.clone().add(drift),this.choice==='beckon'?at:dt,!!this.choice);
      m.target=path;
      if(t>.93&&t<6.78&&!this.choice)m.hits.push([path,.439]);
      m.follow=dir*clamp(path.x/1.441,-1,1);
      m.lookY=clamp((2.26-path.y)*.29,-.343,.193);
      m.dt=dt;
      m.focus=wave(t,.061,1.59,3.21,4.65);
      m.close=wave(t,2.31,4.5,(this.launch??6.91)+.73,this.duration-.197);
      m.owner=wave(dt,.25,1.25,2.16,3.016);
      m.joy=dance*.6+wave(dt,0,.539,1.667,2.856);
      m.perched=rest;
      m.feeling=bloom?'bashful':this.choice==='send'?'wary':'relieved';
      m.since=dt+.25;
      m.sneeze=soft&&!this.choice?pulse(dt,.04,.133):0;
      m.sound=soft&&!this.choice&&dt>0?['sneeze',dt,'huff',.225,1.189]:
        this.choice?['twinkle',at,'tinkle',.258,1.24]:['wing',t-3.998,'chime',.195,1.127];
      m.outcome=this.choice||'perched';
    }
  };
}

export function makeTale(layer,kind,dir,feint=true){
  const cast=tales[kind],stage=group(layer);
  const act=cast.game==='fly'?flier(stage,cast,dir):
    cast.game==='hide'?findFriend(stage,cast,dir,feint):surprise(stage,cast,dir);
  return Object.assign(act,{
    world:true,story:true,targets:[],
    choose:act.tap,
    tap(t,x,y){
      const hit=this.targets.find(h=>Math.hypot(h.x-x,h.y-y)<h.r);
      if(!hit||!this.choose(t,hit.choice))return false;
      this.targets=[];
      return true;
    },
    update(t,aspect,actor,camera){
      const scale=actor?.rig?.root?.scale.x||1;
      stage.scale.setScalar(scale);
      const m={kind,story:true,game:cast.game,guest:cast.guest,side:dir,t,hits:[],follow:1,
        joy:0,watch:0,tap:0,close:0,focus:0,owner:0,leave:smooth(this.duration-1.47,this.duration-.137,t)};
      this.play(t,m,actor,scale);
      this.targets=m.hits.map(([p,r,c])=>project(camera,p,scale,r,c))
        .filter(h=>h.r>0&&Math.abs(h.x)<Math.max(1,aspect)&&Math.abs(h.y)<Math.max(1,1/aspect));
      const a=project(camera,m.target,scale,.1);
      this.sound=m.sound;
      this.outcome=m.outcome;
      return {x:clamp(a.x,-1,1),y:clamp(-a.y,-1,1),moment:m};
    }
  });
}
