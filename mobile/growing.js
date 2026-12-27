import * as T from '../renderer/three.js';
import {Craft,daisy,release} from './craft.js';
const H=globalThis.QPetHabitat;
const leaves=['#668f4c','#60985e','#a7c565','#8db950'];
const leaf=(p,x,y,z,s,a,v=0)=>{
  p.e(x,y,z,s*.73,s*.17,s,leaves[v%4],-.57,a,.088*v);
  p.stick([x,y-.021,z],[x+.28*s*Math.sin(a),y+.055,z+.28*s*Math.cos(a)],s*.022,'#d0d682');
};
function border(mats,i){
  const p=new Craft(mats,'wood'), {w,d}=H.plots[i];
  p.b(0,.067,0,w-.06,.118,d-.06,'#864a30',.055);
  for(const s of [-1,1]){
    p.b(0,.089,s*(d/2-.039),w,.178,.076,'#c37a43',.017);
    p.b(s*(w/2-.037),.083,0,.074,.166,d-.1,'#b47145',.021);
    for(const a of [-1,1]){
      p.b(s*(w/2-.046),.1,a*(d/2-.049),.098,.2,.098,'#8d4b33',.014);
      p.e(s*(w/2-.045),.122,a*(d/2+.002),.029,.029,.018,'#dba65d');
    }
  }
  p.surface='grass';
  for(let j=-1;j<2;j++)p.e(0,.124,j*.247,w*.881,.109,.275,'#9c5b39');
  for(let j=0;j<45;j++){
    const x=.495*Math.sin(j*1.67),z=.325*Math.cos(j*.86);
    p.e(x,.157,z,.033,.038,.055,j%4?'#ab6744':'#da9364');
  }
  const marker=new Craft(mats,'wood');
  marker.b(-.476,.28,-.316,.041,.4,.055,'#f0c583',0,0,0,-.065);
  marker.b(-.47,.453,-.321,.28,.169,.045,'#ffdb98',.017,0,0,-.065);
  for(let j=0;j<=i;j++)marker.e(-.474+.047*(j-i*.5),.45,-.293,.032,.057,.013,'#875437');
  const g=p.group();
  g.add(marker.group());
  return g;
}
function shoots(mats,row,stage){
  const p=new Craft(mats,'leaf');
  if(!row.id)return p.group();
  for(let j=-1;j<=1;j++){
    const x=j*.322,z=j?.065:-.142;
    const h=.303+.039*Math.sin(17*j);
    for(let v=0;v<5;v++){
      const a=1.256*v+j;
      leaf(p,x+.115*Math.sin(a),.083,z+.132*Math.cos(a),.244,a,v);
    }
    if(row.id==='pumpkin'){
      if(stage>1){
        p.surface='glaze';
        for(let k=0;k<9;k++){
          const a=k*.698,r=.084;
          p.e(x+r*Math.sin(a),.136,z+r*Math.cos(a),.158,.237,.179,k%3?'#ef922c':'#f7a13e',0,a,0,true);
        }
        p.surface='leaf';
        p.stick([x,.236,z],[x+.032,.312,z-.02],.029,'#718249');
        leaf(p,x+.063,.301,z-.019,.152,1.13,1);
      }
    }else if(row.id==='daisy'){
      p.stick([x,.061,z],[x+.037*j,h,z],.014,'#78a049');
      leaf(p,x+.029,.216,z,.157,.87,j+1);
      if(stage>1){
        daisy(p,x+.037*j,h,z,.196,'#fffde8','#ffae39',true);
        daisy(p,x-.123,h-.138,z+.137,.125,'#ffe5aa','#e79335');
      }
    }else if(row.id==='cotton'){
      p.stick([x,.036,z],[x,h+.142,z],.015,'#966e4a');
      for(const side of [-1,1]){
        p.stick([x,.11,z],[x+.084*side,h,z],.009,'#755438');
        leaf(p,x+.086*side,.21,z,.182,side*1.48,1);
      }
      if(stage>1)for(const s of [-1,0,1]){
        p.surface='cloth';
        for(let k=0;k<4;k++)p.e(x+.084*s+.039*Math.sin(1.57*k),
          h+(s?0:.11)+.036*Math.cos(1.57*k),z+.026*Math.cos(3*k),.141,.133,.141,'#fff6e6');
      }
    }else if(row.id==='carrot'){
      if(stage>1)p.c(x,.046,z,.18,.166,.18,'#f5852a',.949);
      for(let k=-2;k<=2;k++){
        const y=.293-.034*Math.abs(k);
        p.stick([x,.071,z],[x+k*.039,y,z],.016,'#79a445');
        p.e(x+.073*k,y,z,.085,.19,.079,leaves[(k+3)%4],.17,k*.33,-k*.347);
      }
    }
  }
  return p.group();
}

// Geometry changes only as a plant passes a growth stage. The time value
// also keeps a plot growing after a pause, reload or a trip to the overlay.
export class GrowingBeds{
  constructor(mats){
    this.mats=mats;
    this.root=new T.Group();
    this.plots=H.plots.map(({x,z},idx)=>{
      const g=border(mats,idx);
      g.position.set(x,0,z);
      this.root.add(g);
      return {g};
    });
    // Warm enamel corners distinguish the bed selected in the notebook.
    const gleam=new Craft(mats,'lit');
    for(const a of [-1,1])for(const b of [-1,1]){
      gleam.b(.542*a,0,.426*b,.21,.021,.044,'#ffe67e',.009);
      gleam.b(.612*a,0,.352*b,.046,.021,.19,'#fff6be',.009);
    }
    this.selected=gleam.group();
    this.selected.visible=false;
    this.root.add(this.selected);
    this.water=new T.Group();
    const drop=new T.SphereGeometry(.023,7,6);
    const material=new T.MeshBasicMaterial({color:'#beeffc',toneMapped:false});
    for(let i=0;i<18;i++)this.water.add(new T.Mesh(drop,material));
    this.water.visible=false;
    this.root.add(this.water);
    this.material=material;
  }
  set(data){
    data.forEach((row,i)=>{
      const plot=this.plots[i];
      const stage=row.ready?3:row.progress>.55?2:1;
      if(plot.id!==row.id||plot.stage!==stage){
        if(plot.crop)release(plot.crop);
        plot.crop=shoots(this.mats,row,stage);
        plot.crop.position.y=.171;
        plot.g.add(plot.crop);plot.id=row.id;plot.stage=stage;
      }
      plot.crop.scale.setScalar(.32+.68*row.progress);
      plot.ready=row.ready;
    });
  }
  rain(index,t){
    const p=H.plots[index];
    this.water.position.set(p.x,0,p.z);
    this.until=t+1.7;this.water.visible=true;
  }
  update(t,slot){
    const p=H.plots[slot];
    this.selected.visible=!!p;
    if(p)this.selected.position.set(p.x,.24+.012*Math.sin(t*3.4),p.z);
    for(const [i,p] of this.plots.entries())if(p.crop)
      p.crop.rotation.z=.029*Math.sin(1.277*t+i)+.011*Math.sin(3.181*t+2*i);
    if(!this.water.visible)return;
    if(t>this.until){this.water.visible=false;return;}
    this.water.children.forEach((drop,i)=>{
      const y=((this.until-t)*1.85+i*.215)%1;
      drop.position.set(.5*Math.sin(i*4.18),.223+.87*y,.28*Math.cos(8.37*i));
      drop.scale.set(.71,(.27+y)*1.89,.71);
    });
  }
}
