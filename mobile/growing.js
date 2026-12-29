import * as T from '../renderer/three.js';
import {Craft,release} from './craft.js';
const H=globalThis.QPetHabitat;
const leaves=['#668f4c','#60985e','#a7c565','#8db950'];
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
  const earth=p.tints.length;
  p.surface='grass';
  for(let j=-1;j<2;j++)p.e(0,.124,j*.247,w*.881,.109,.275,'#9c5b39');
  for(let j=0;j<45;j++){
    const x=.495*Math.sin(j*1.67),z=.325*Math.cos(j*.86);
    p.e(x,.157,z,.033,.038,.055,j%4?'#ab6744':'#da9364');
  }
  const end=p.tints.length;
  const marker=p;
  marker.surface='wood';
  marker.b(-.476,.28,-.316,.041,.4,.055,'#f0c583',0,0,0,-.065);
  const labelStart=p.tints.length;
  marker.b(-.47,.453,-.321,.28,.169,.045,'#ffffff',.017,0,0,-.065);
  const labelEnd=p.tints.length;
  for(let j=0;j<=i%4;j++)marker.e(-.474+.047*(j-(i%4)*.5),.45,-.293,.032,.057,.013,'#874132');
  const g=p.group();
  const color=g.children[0].geometry.attributes.color;
  const original=color.array.slice(earth,end);
  const sign=color.array.slice(labelStart,labelEnd);
  g.label=group=>{
    const c=new T.Color(group==='crop'?'#ffdb98':group==='flower'?'#ffa798':'#a7c9dd');
    for(let j=0;j<sign.length;j+=3){
      color.array[labelStart+j]=sign[j]*c.r;
      color.array[labelStart+j+1]=sign[j+1]*c.g;
      color.array[labelStart+j+2]=sign[j+2]*c.b;
    }
    color.needsUpdate=true;
  };
  g.moisten=v=>{
    for(let i=0;i<original.length;i++)color.array[earth+i]=original[i]*(1-.38*v);
    color.needsUpdate=true;
  };
  return g;
}
const TAU=Math.PI*2;
const bloomColor={
  daisy:['#fff3d8','#fffdf2','#f1a72b'],sunflower:['#ff9f19','#ffd44d','#7e4420'],
  rose:['#c94762','#ff9d9e','#ffbc78'],viola:['#9460c8','#d4adff','#ffcc51'],
  cosmos:['#ea6798','#ffabc1','#ffb035'],snapdragon:['#e85e47','#ffad64','#ffdc81'],
  zinnia:['#ed633c','#ffab52','#ffdb76'],bluebell:['#5774bc','#98baff','#f8d87e'],
  flax:['#719fdf','#a1d4ff','#ffe390'],twinDaisy:['#ef6583','#fff9cc','#e6ab26']
};
const soil=[0,1,0];
const point=(x,z,h,a,r)=>[x+r*Math.sin(a),h,z+r*Math.cos(a)];
function foliage(p,x,z,h,spread,n,tilt,dry,form='leaf',base=0){
  for(let i=0;i<n;i++){
    const a=TAU*i/n+base,len=spread*(.921+.088*Math.cos(a*3.27));
    const y=tilt*(.95+.28*Math.cos(i*7))-(dry?.55:0);
    const end=point(x,z,h+len*y,a,len);
    p.blade([x,h,z],end,soil,len*(form==='rush'?.281:.68),
      dry?['#9e9b54','#c3b355'][i%2]:leaves[i%4],form);
  }
}
function corolla(p,x,y,z,id,r,slope,faded){
  // Each flower has its own layered silhouette, including a curled centre
  // on roses and a dark sunflower seed head with a rim of golden pollen.
  const [warm,pale,middle]=faded?['#b58b71','#d7b589','#8f6852']:bloomColor[id];
  const layers=id==='rose'?3:id==='zinnia'?2:1;
  const count={viola:5,sunflower:14,flax:5,daisy:9,twinDaisy:12,zinnia:11,rose:8}[id]||8;
  const center=[x,y,z],vertical=Math.sin(slope),horizontal=Math.cos(slope);
  const axis=[0,vertical,horizontal];
  for(let k=0;k<layers;k++)for(let i=0;i<count-k*2;i++){
    const a=TAU*i/(count-k*2)+k*.37;
    const scale=1-.225*k,len=scale*r*(1+.082*Math.sin(i*3));
    const height=id==='rose'?.43+(.184*k):id==='zinnia'?.27+.16*k:id==='viola'?.18:.075;
    const u=(Math.cos(a)-.055)*len;
    const rise=(height+(i%2?.084:.006))*r;
    const end=[x+Math.sin(a)*len,y+u*horizontal+rise*vertical,z-u*vertical+rise*horizontal];
    const width=r*scale*(id==='viola'||id==='rose'?1.1:id==='sunflower'?.373:id==='cosmos'?.72:.52);
    p.blade(center,end,axis,width,(i+k)%2?pale:warm,'petal');
  }
  const core=id==='sunflower'?.449:id==='rose'?.29:.317;
  const h=id==='rose'?.573:id==='zinnia'?.219:.12;
  p.e(x,y+r*h*vertical,z+r*h*horizontal,r*core*2,r*core*2,r*.327,middle,-slope);
  if(id==='sunflower')for(let i=0;i<9;i++){
    const a=TAU*i/9;
    p.e(x+.313*r*Math.sin(a),y+r*(.313*Math.cos(a)*horizontal+.26*vertical),
      z+r*(-.313*Math.cos(a)*vertical+.26*horizontal),r*.135,r*.135,r*.074,'#cb742b',-slope);
  }
  if(id==='viola'||id==='daisy'||id==='twinDaisy'){
    for(let i=0;i<5;i++){
      const a=TAU*i/5;
      const v=.41*Math.cos(a),u=.258;
      p.e(x+.41*r*Math.sin(a),y+r*(v*horizontal+u*vertical),
        z+r*(u*horizontal-v*vertical),.158*r,.172*r,.09*r,id==='viola'?'#673578':'#fff5ab',-slope);
    }
  }
}
function flowering(p,id,x,z,j,h,phase,dry){
  const faded=phase===5,tall=id==='snapdragon',bell=id==='bluebell',flax=id==='flax';
  const down=dry||faded;
  const r=flax?.078:id==='sunflower'?.197:id==='daisy'||id==='twinDaisy'?.123:.152;
  const head=[x+.034*j,h,z+(down?.071:0)];
  const bud=phase===3;
  const stem=flax?'#9d9944':down?'#8b8c4e':'#5f873a';
  p.stick([x,0,z],head,.012,stem);
  foliage(p,x,z,.056,flax?.092:.164,5,.52,dry,flax?'rush':'leaf',j);
  for(const s of [-1,1]){
    const base=[x+.011*j,h*(s<0?.4:.55),z];
    p.blade(base,[base[0]+s*.133,base[1]+(down?-.06:.062),z+.044*s],soil,
      id==='sunflower'?.17:.085,leaves[s+1],'fan');
  }
  if(phase<3)return;
  if(bud){
    p.e(...head,.084,.118,.084,bloomColor[id][0]);
    p.e(head[0],h-.035,head[2],.093,.072,.093,'#74994e');
    return;
  }
  if(tall){
    for(let i=0;i<6;i++){
      const a=2.4*i,y=h-.21+.047*i,d=.096-i*.006;
      const end=point(head[0],head[2],y,a,.061);
      p.e(...end,d,d*.82,d*1.12,faded?'#c59066':bloomColor[id][i%2],-.21,a,0);
      p.e(end[0],y+.018,end[2]+.02,d*.81,d*.6,d*.86,faded?'#d3a771':'#ffc172');
    }
  }else if(bell){
    for(const side of [-1,1]){
      const y=h-(side<0?0:.086);
      const tip=[head[0]+side*.079,y+.02,head[2]];
      p.stick([head[0],y-.03,head[2]],tip,.008,stem);
      p.c(tip[0],y-.037,tip[2],.118,.125,.118,faded?'#b1a9b8':'#7c9aec',.4,10,.17,0,.18*side);
      for(let i=0;i<6;i++)p.e(...point(tip[0],tip[2],y-.092,i*TAU/6,.047),.05,.031,.061,
        faded?'#cfb1a8':'#b0cbff',0,i*TAU/6);
      p.e(tip[0],y-.12,tip[2],.024,.063,.024,'#ffe185');
    }
  }else{
    const angle=down?-.31:id==='sunflower'?.33:1.02-j*.16;
    corolla(p,...head,id,r,angle,faded);
    if(flax||id==='daisy'||id==='twinDaisy'){
      const b=[x-.11,h-.119,z+.061];
      p.stick([x,.09,z],b,.007,stem);
      corolla(p,...b,id,r*.75,angle+.28,faded);
    }
  }
}
function heritage(p,id,x,z,j,h,phase,dry){
  if(id==='pumpkin'){
    foliage(p,x,z,.043,.225,6,.28,dry,'fan',j);
    if(phase<3)return;
    p.surface='glaze';
    const r=phase===3?.059:.086;
    for(let k=0;k<9;k++){
      const a=k*TAU/9;
      p.e(...point(x,z,r*1.5,a,r),r*1.83,r*2.75,r*2.07,phase===3?'#aca339':k%3?'#ef922c':'#ffb045',0,a);
    }
    p.surface='leaf';
    p.stick([x,r*2.6,z],[x+.024,r*3.59,z-.018],.022,'#768545');
    p.blade([x,r*3.21,z],[x+.139,r*3.73,z+.01],soil,.117,'#86a950');
    return;
  }
  if(id==='cotton'){
    p.stick([x,.01,z],[x,h+.076,z],.012,'#966e4a');
    for(const side of [-1,1]){
      p.stick([x,.116,z],[x+.084*side,h,z],.011,'#755438');
      p.blade([x,.143,z],[x+.167*side,dry?.108:.217,z+.032*side],soil,.134,'#76a354','fan');
    }
    if(phase>=3)for(const s of [-1,0,1]){
      const dx=x+.084*s,y=h+(s?0:.089);
      p.e(dx,y-.048,z,.124,.073,.131,'#92592d');
      if(phase===3)p.e(dx,y,z,.097,.12,.095,'#e3c183');
      else{
        p.surface='cloth';
        for(let k=0;k<4;k++)p.e(dx+.039*Math.sin(1.57*k),y+.036*Math.cos(1.57*k),
          z+.026*Math.cos(3*k),.132,.133,.14,k%2?'#fff6e6':'#f6dcc6');
        p.surface='leaf';
      }
    }
  }
}
function fruiting(p,id,x,z,j,h,phase,dry){
  const grown=phase>=3,ripe=phase===4;
  if(id==='turnip'||id==='carrot'||id==='potato'){
    const carrot=id==='carrot',yam=id==='potato';
    if(grown){
      if(carrot)p.c(x,.036,z,.18,.166,.18,ripe?'#fa832d':'#f1b466',1.076);
      else if(yam){
        for(const s of [-1,1])p.e(x+.071*s,.046,z+.027*s,.147,.167,.265,ripe?'#995169':'#b98083',0,s*.51,.14);
      }else{
        p.e(x,.017,z,.202,.19,.202,'#fff1d0');
        p.e(x,.071,z,.189,.129,.189,ripe?'#df4d6d':'#f6938a');
      }
    }
    const y=grown?.099:.046;
    foliage(p,x,z,y,carrot?.102:yam?.191:.157,carrot?8:6,carrot?1.92:yam?.49:1.03,dry,carrot?'rush':'fan',j);
  }else if(id==='corn'){
    p.stick([x,0,z],[x,h,z],.018,'#749842');
    for(let k=0;k<6;k++){
      const a=k*2.4+j,y=.065+.061*k;
      p.blade([x,y,z],point(x,z,y+(dry?-.037:.194),a,.163),soil,.097,leaves[k%4],'rush');
    }
    if(!grown)return;
    const side=j<0?-1:1,dx=x+.067*side;
    p.e(dx,.337,z,.119,.25,.124,ripe?'#f9be2b':'#c9ca6e',0,0,-.18*side);
    if(ripe)for(let i=0;i<5;i++){
      const yy=.26+i*.036;
      for(let k=-1;k<=1;k++)p.e(dx+k*.034+side*(i-2)*.006,yy,z+.052,
        .037,.034,.025,k?'#ffe173':'#ffce50');
    }
    for(let i=-1;i<2;i++)p.stick([x,h,z],[x+.038*i,h+.094-.025*Math.abs(i),z+.021*i],.005,'#ecc467');
  }else if(id==='rice'){
    for(let k=-3;k<=3;k++){
      const a=k*2.4+j;
      const start=[x,.005,z],tip=point(x,z,h*(1.07+.16*Math.sin(a)),a,.086);
      p.blade(start,tip,[Math.sin(a),.09,Math.cos(a)],.042,dry?'#bf9239':ripe?'#d1b545':'#8eae4d','rush');
      if(!grown||k%2===0)continue;
      const end=point(tip[0],tip[2],tip[1]-.049,a,.096);
      p.stick(tip,end,.006,'#b3872d');
      for(let i=0;i<5;i++){
        const f=i*.27,dx=(end[0]-tip[0])*f,dz=(end[2]-tip[2])*f;
        p.e(tip[0]+dx,tip[1]-.052*f,tip[2]+dz,.029,.063,.025,ripe?'#f4ce63':'#b5b96a',.29,a,.24);
      }
    }
  }else if(id==='pea'){
    p.stick([x,.01,z],[x,h,z],.01,'#568849');
    for(let i=0;i<5;i++){
      const y=h*(.19+.14*i),s=i%2?1:-1;
      p.blade([x,y,z],[x+.119*s,y+(dry?-.023:.082),z+.033],soil,.11,leaves[i%4],'fan');
    }
    if(!grown)return;
    for(const side of [-1,1]){
      const y=h*(side>0?.56:.92),dx=x+side*.074;
      p.stick([x,y,z],[dx,y,z+.067],.005,'#548843');
      p.e(dx,y-.06,z+.066,.059,.184,.049,'#579154',0,0,side*.38);
      if(ripe)for(let i=0;i<3;i++)p.e(dx+side*.017*(i-1),y-.06-.045*(i-1),z+.081,
        .046,.052,.043,'#afd967');
    }
  }else if(id==='berry'){
    foliage(p,x,z,.033,.168,7,.76,dry,'fan',j*.46);
    if(!grown)return;
    for(const side of [-1,1]){
      const dx=x+.081*side,y=.147+.032*side;
      p.stick([x,.037,z],[dx,y+.047,z+.084],.008,'#528742');
      if(!ripe){corolla(p,dx,y,z+.087,'daisy',.073,.79,false);continue;}
      p.e(dx,y,z+.089,.127,.142,.128,'#e3424b',.1,0,.27*side);
      foliage(p,dx,z+.089,y+.057,.063,4,.027,false,'leaf',.43);
      for(let i=-1;i<2;i++)p.e(dx+.027*i,y+.009-.028*Math.abs(i),z+.148,
        .012,.021,.009,'#ffdc8b');
    }
  }
}
function shoots(mats,row,phase,single=false){
  const p=new Craft(mats,'leaf'),id=row.id,dry=row.dry;
  if(!id)return p.group();
  for(let j=single?0:-1;j<=(single?0:1);j++){
    const x=j*.349,z=single?0:j?.061:-.137;
    const h=({sunflower:.69,snapdragon:.584,bluebell:.547,rose:.446,daisy:.38,twinDaisy:.38,flax:.591,corn:.646,
      pea:.478,rice:.431,cotton:.367}[id]||.448)+.048*Math.sin(17*j);
    if(phase===0){
      p.e(x,.017,z,.092,.055,.113,'#ddb472',.13,j*1.65);
      p.e(x+.049,.011,z-.028,.061,.052,.071,'#794228');
      continue;
    }
    if(phase===1){
      p.stick([x,0,z],[x,.057,z],.01,'#84ab43');
      foliage(p,x,z,.054,.113,2,.61,dry,'leaf',j*.5+1.19);
      continue;
    }
    if(bloomColor[id])flowering(p,id,x,z,j,h,phase,dry);
    else if(id==='pumpkin'||id==='cotton')heritage(p,id,x,z,j,h,phase,dry);
    else fruiting(p,id,x,z,j,h,phase,dry);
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
  set(data,info){
    this.info=info;
    data.forEach((row,i)=>{
      const plot=this.plots[i];
      if(!plot)return;
      const stage=row.phase??(row.ready?4:row.progress>.55?2:1);
      if(plot.id!==row.id||plot.stage!==stage||plot.dry!==row.dry){
        if(plot.crop)release(plot.crop);
        plot.crop=shoots(this.mats,row,stage);
        plot.crop.position.y=.171;
        plot.g.add(plot.crop);plot.id=row.id;plot.stage=stage;plot.dry=row.dry;
      }
      const wet=Math.round((row.moisture||0)*10)/10;
      if(plot.group!==row.group){plot.group=row.group;plot.g.label(row.group);}
      if(plot.wet!==wet){plot.wet=wet;plot.g.moisten(wet);}
      const scale=stage===2?.45+.49*row.progress:stage===3?.84+.14*row.progress:1;
      plot.crop.scale.set(1,scale*(row.dry?.83:1),1);
      plot.ready=row.ready;
    });
  }
  rain(index,t){
    const p=H.plots[index];
    if(!p)return;
    this.water.position.set(p.x,0,p.z);
    this.until=t+1.7;this.water.visible=true;
  }
  update(t,slot){
    const p=H.plots[slot];
    this.selected.visible=!!p;
    if(p)this.selected.position.set(p.x,.24+.012*Math.sin(t*3.4),p.z);
    // The same wind field as the orchard bends only leaf and stem vertices.
    // Root positions must stay anchored even when the gust changes direction.
    if(!this.water.visible)return;
    if(t>this.until){this.water.visible=false;return;}
    this.water.children.forEach((drop,i)=>{
      const y=((this.until-t)*1.85+i*.215)%1;
      drop.position.set(.5*Math.sin(i*4.18),.223+.87*y,.28*Math.cos(8.37*i));
      drop.scale.set(.71,(.27+y)*1.89,.71);
    });
  }
}

export function potted(mats,row){
  const bush=shoots(mats,row,row.phase,true);
  bush.position.y=.327;
  bush.scale.set(.84,(row.phase===2?.55:.87)*(row.dry?.82:1),.84);
  return bush;
}

// Anchor each stem below the rim. Lean outward from the mouth of the vase
// so the buds stay separate as the player rotates or trims a bouquet.
export function bouquet(mats,stems){
  const root=new T.Group();
  stems.forEach(({id,dried,height,turn},i)=>{
    const p=new Craft(mats,'leaf'),a=i*2.4,front=turn*Math.PI/6;
    const reach=stems.length===1?.01:i===0&&stems.length===5?0:.118;
    const x=reach*Math.sin(a-front),z=reach*Math.cos(a-front),h=.21+.043*height;
    const start=[x*.24,-.078,z*.24],bend=[x*.29,.016,z*.29];
    const color=dried?'#b58b50':'#608039';
    p.stick(start,bend,.006,color);
    p.stick(bend,[x,h,z],.006,color);
    for(const side of [-1,1]){
      const q=side<0?.36:.61;
      p.blade([x*(.29+.71*q),.016+(h-.016)*q,z*(.29+.71*q)],
        [x+.079*side,h*q+.046,z+.034],soil,.047,dried?'#bf975e':'#83ac55','fan');
    }
    if(id==='bluebell'||id==='snapdragon'){
      for(let k=0;k<4;k++){
        const dx=x+.032*(k%2?-1:1),y=h-.024*k;
        p.stick([x,y-.016,z],[dx,y,z],.004,color);
        if(id==='bluebell')p.c(dx,y-.018,z,.055,.061,.055,dried?'#c4a578':'#7d98dc',.54,10,.28,0,.18);
        else p.e(dx,y,z,.064,.055,.061,dried?'#d4966a':bloomColor[id][k%2]);
      }
    }else corolla(p,x,h,z,id,id==='sunflower'?.092:.072,.51,dried);
    const stem=p.group();stem.rotation.y=front;stem.position.y=.356;root.add(stem);
  });
  return root;
}
