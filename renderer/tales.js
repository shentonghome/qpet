import {clamp,smooth,V} from './math.js';
import {bead,group,glow,star} from './miniatures.js';
import {blossom,flying} from './littleGuests.js';
import {episode} from './episodes/stage.js';
import {biscuitChick,lotusFrog,icePenguin,thiefMouse,hatchling} from './episodes/surprises.js';
import {hayVole,oakSquirrel,woolly,snowFox,leafHog} from './episodes/tracks.js';
import {peonyWing,moonMoth,puffSeed,honeyBee} from './episodes/portraits.js';
const episodes={biscuitChick,lotusFrog,icePenguin,thiefMouse,hatchling,
  hayVole,oakSquirrel,woolly,snowFox,leafHog,peonyWing,moonMoth,puffSeed,honeyBee};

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
  hatchling:scene('devon','box','dino',0x268dab,0xffcb51,'恐龙盒','恐龙蛋','小恐龙'),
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
  const act=kind==='lanternBug'?flier(stage,cast,dir):episode(stage,cast,dir,feint,episodes[kind]);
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
