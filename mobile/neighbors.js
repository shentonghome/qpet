import * as T from '../renderer/three.js';
import {Craft} from './craft.js';
import {clamp,smooth} from '../renderer/math.js';

const {sin,cos,PI}=Math;
function part(parent,mats,x,y,z,make,finish='matte'){
  const p=new Craft(mats,finish);make(p);
  const group=p.group();parent.add(group);group.position.set(x,y,z);
  return group;
}
function eyes(p,y,z,x,r){
  for(const side of [-1,1]){
    p.e(side*x,y,z,r,r*1.21,r,'#2d2227');
    p.e(side*(x+r*.26),y+r*.24,z+r*.32,r*.32,r*.32,r*.32,'#fffde9');
  }
}
function bird(root,mats,parrot){
  const upper=parrot?'#85c866':'#7e899e',lower=parrot?'#f2dd77':'#dad4c7',tip=parrot?'#277b94':'#465375';
  const body=part(root,mats,0,.128,0,p=>{
    p.e(0,.003,0,.181,.179,.308,upper,-.29,0,0,true);
    p.e(0,-.019,.031,.157,.159,.229,lower,-.36,0,0,true);
    p.e(0,.066,.083,.133,.165,.138,parrot?'#fcc163':'#377d80',-.34);
    for(let i=-2;i<=2;i++)p.e(i*.016,.031,-.18,.03,.03,parrot?.206:.157,tip,.17,i*.055);
  });
  const head=part(body,mats,0,.118,.117,p=>{
    p.e(0,0,0,.158,.157,.158,parrot?'#fff2ad':'#758199',0,0,0,true);
    for(const s of [-1,1]){
      p.e(.063*s,-.018,.034,.034,.042,.041,parrot?'#ff8c45':'#81929e');
      if(parrot)p.e(.014*s,.074,-.017,.018,.116,.022,'#f3d16e',-.45,.14*s);
    }
    eyes(p,.011,.048,.051,.035);
    p.e(0,-.012,.088,.045,.036,.071,parrot?'#c67748':'#414354',.22);
    p.e(0,-.029,.1,.025,.032,.032,parrot?'#975033':'#f1bf86');
  });
  const wings=[],legs=[];
  for(const s of [-1,1]){
    wings.push(part(body,mats,s*.061,.021,.023,p=>{
      p.e(.046*s,0,-.041,.124,.056,.219,parrot?'#6aa745':'#a6b1be',.12);
      for(let i=0;i<6;i++)p.e(s*(.09+.019*i),0,-.034-.013*i,.042,.027,.141-.01*i,
        i%2?tip:upper,0,-s*(.13+i*.16));
      p.e(s*.071,.021,-.072,.102,.011,.025,tip,.12);
    }));
    legs.push(part(root,mats,s*.033,.047,.01,p=>{
      p.e(0,-.012,0,.015,.048,.015,'#ba7455');
      for(let i=-1;i<=1;i++)p.e(.009*i,-.039,.018,.009,.012,.05,'#b66b57',0,i*.32);
    }));
  }
  return (t,air,stride,curious)=>{
    const beat=sin(35*t),peck=(1-stride)*Math.pow(Math.max(0,sin(t*2.12)),5)*(1-curious)*(1-air);
    head.rotation.set(.13+peck*.33,sin(1.58*t)*.47,parrot?.31*sin(2.6*t):.055*cos(2*t));
    head.position.z=.117+.018*stride*sin(t*14);
    body.position.y=.128+.013*stride*Math.abs(sin(t*14))+.038*air+.005*sin(t*3)-.02*peck;
    body.rotation.x=peck*.881-.13*air;
    for(const [i,s] of [-1,1].entries()){
      wings[i].rotation.z=s*(-1.17+air*(1.39+beat*.98));
      wings[i].rotation.y=s*(.19+(.62-.14*beat)*air);
      const phase=14*t+i*PI;
      legs[i].position.y=.047+.034*air+stride*.019*Math.max(0,sin(phase));
      legs[i].position.z=.01+.031*stride*cos(phase);
    }
  };
}
function squirrel(root,mats){
  const rust='#b85a2f',gold='#de8543',cream='#ffdf9d';
  const trunk=part(root,mats,0,.137,0,p=>{
    p.e(0,0,0,.164,.223,.179,rust,-.23,0,0,true);
    p.e(0,-.015,.044,.127,.182,.127,cream,.11);
    for(const s of [-1,1]){
      p.e(s*.065,-.052,-.024,.084,.115,.131,gold);
      p.e(s*.079,-.112,.007,.058,.05,.116,rust);
      p.e(s*.067,.024,.079,.049,.048,.132,gold,-.05,-.42*s);
    }
    p.e(0,.022,.129,.079,.092,.078,'#d69e4c',.52);
    p.e(0,.048,.136,.092,.039,.083,'#78422d');
  },'plush');
  const face=part(trunk,mats,0,.141,.053,p=>{
    p.e(0,0,0,.19,.181,.164,gold,0,0,0,true);
    for(const s of [-1,1]){
      p.e(s*.059,.084,0,.051,.091,.036,rust,0,0,-s*.27);
      p.e(s*.059,.084,.011,.032,.062,.023,'#edb689');
      p.e(s*.037,-.035,.059,.086,.072,.065,cream);
    }
    p.e(0,-.019,.092,.033,.025,.021,'#532a23');
    eyes(p,.008,.058,.057,.039);
  },'plush');
  const brush=part(trunk,mats,0,-.082,-.071,p=>{
    p.cord([[0,0,0],[0,.13,-.137],[0,.271,-.16],[0,.343,-.105]],.047,rust);
    for(let i=0;i<9;i++){
      const v=i/8,phi=v*3.69-1.8;
      p.e(0,.218+.153*sin(phi),-.101-.091*cos(phi),.115,.14,.14,i===8?cream:i%3?rust:gold);
    }
  },'plush');
  return (t,air,stride,curious)=>{
    const hop=Math.abs(sin(10*t)),dig=(1-stride)*smooth(.32,.91,sin(t*1.24))*(1-curious);
    trunk.position.y=.137+stride*.077*hop+.005*cos(3*t)-.008*dig;
    trunk.rotation.x=stride*.58+dig*.79;
    face.rotation.set(dig*.43+.063*cos(t*9),.38*sin(t*3),.07*cos(t*4));
    brush.rotation.x=.18*sin(t*4)-stride*.65;brush.rotation.z=.32*sin(t*2+.34);
  };
}
function bug(root,mats,id){
  const fire=id==='firefly',beetle=id==='ladybug',fly=id==='dragonfly',snail=id==='snail';
  const insect=part(root,mats,0,.026,0,p=>{
    if(snail){
      p.e(0,.002,0,.068,.063,.189,'#ddb077');
      p.e(0,.033,-.021,.123,.12,.134,'#bf7148');
      for(const s of [-1,1]){
        p.cord([[.047*s,.061,-.033],[.055*s,.039,-.059],[.061*s,.011,-.022],[.058*s,.04,.001],[.06*s,.044,-.022]],.007,'#ffe6a3');
        p.e(s*.022,.043,.074,.009,.066,.011,'#b48142',.23,0,-s*.18);
      }
      eyes(p,.074,.082,.026,.017);
    }else{
      p.e(0,0,0,beetle?.071:.025,beetle?.052:.027,fly?.224:.101,'#443036');
      p.e(0,0,fly?.103:.046,.054,.043,.049,fly?'#448f9e':'#342d38');
      if(!beetle)for(const s of [-1,1])p.cord([[s*.01,.004,.05],[s*.021,.032,.06],[s*.031,.04,.083]],.002,'#604345',false,5);
      if(fire){p.surface='lit';p.e(0,0,-.046,.061,.064,.068,'#ffec82');}
      if(beetle){
        p.e(0,.016,-.006,.089,.063,.095,'#de5330');
        for(const s of [-1,1])for(const i of [-1,1])p.e(s*.017,.043,.018*i,.012,.011,.012,'#3d3033');
      }
    }
  });
  const wings=[];
  if(!snail&&!beetle)for(const sign of [-1,1])wings.push(part(insect,mats,0,.007,0,p=>{
    if(id==='cricket'){
      p.e(sign*.013,.003,0,.022,.02,.134,'#625536');
      p.cord([[sign*.008,0,.01],[sign*.038,.029,-.062],[sign*.05,-.021,-.049]],.006,'#4b422c',false,5);
    }else for(const i of [-1,1]){
      const x=fly?.088:fire?.023:.061;
      p.e(sign*x,0,.032*i,fly?.19:x*2,.015,fly?.034:x*1.31,fly?'#99cdd3':fire?'#846746':i<0?'#df7c2c':'#ffb732',0,sign*-i*.38);
      if(!fire&&!fly)p.e(sign*x*1.32,.007,.041*i,.04,.01,.034,'#fff7ce');
    }
  }));
  return (t,air)=>{
    for(let i=0;i<wings.length;i++)wings[i].rotation.z=(i===0?-1:1)*(id==='cricket'?.08*sin(21*t):.48+.78*sin(t*(fly?46:17))*(.45+.55*air));
    if(fire)insect.scale.setScalar(1.12+.27*sin(t*4));
  };
}
export function neighbor(mats,id){
  const root=new T.Group();
  const update=id==='squirrel'?squirrel(root,mats):['pigeon','parrot','dove'].includes(id)?
    bird(root,mats,id==='parrot'):bug(root,mats,id);
  const scale=id==='pigeon'?1.05:id==='parrot'?.92:id==='squirrel'?1.07:id==='firefly'?1.3:1;
  root.scale.setScalar(scale);
  root.name='Garden · '+id;
  return {root,update};
}
