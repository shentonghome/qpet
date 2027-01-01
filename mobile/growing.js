import * as T from '../renderer/three.js';
import {Craft,release} from './craft.js';
import {makeFurrows,roots} from './furrows.js';
import {pumpkinGlow} from './fieldScenery.js';
const H=globalThis.QPetHabitat;
const leaves=['#70b332','#519e43','#b6e045','#92c633'];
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
  const r=flax?.115:id==='sunflower'?.223:id==='daisy'||id==='twinDaisy'?.169:.19;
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
    p.e(...head,.168,.198,.168,bloomColor[id][0]);
    p.e(head[0],h-.059,head[2],.157,.108,.155,'#74994e');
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
    const angle=down?-.31:id==='sunflower'?.78-j*.09:1.02-j*.16;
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
    const r=phase===3?.076:.112;
    for(let k=0;k<9;k++){
      const a=k*TAU/9;
      p.e(...point(x,z,r*1.47,a,r*.9),r*1.72,r*2.97,r*1.94,phase===3?'#a2b23e':k%3?'#f6821b':'#ffae2c',0,a);
    }
    p.surface='leaf';
    p.stick([x,r*2.6,z],[x+.024,r*3.59,z-.018],.022,'#768545');
    p.blade([x,r*3.21,z],[x+.139,r*3.73,z+.01],soil,.117,'#86a950');
    if(phase===4)p.cord([[x,.327,z],[x-.067,.357,z-.019],[x-.111,.342,z+.018],[x-.061,.332,z+.044]],.006,'#93a641',false,8);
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
    if(grown&&carrot){
      const roll=j===0?.22:-.15,width=ripe?.234:.154,cap=ripe?.16:.108;
      const u=x-roll*.116,v=z-.022,skin=ripe?'#ff7b20':'#e0b955';
      p.c(x,cap*.45,z+.019,width*.57,cap*1.58,width*.57,skin,1.59,14,-.32,0,roll);
      p.e(u,cap,v,width,width*.78,width,skin,-.32,0,roll);
      if(ripe){
        p.distant=true;
        for(let i=0;i<3;i++)p.e(u+.019*(i%2?1:-1),cap-.024+i*.033,v+.111-.008*Math.abs(i-1),
          .088,.013,.021,i===1?'#c96a28':'#ffb548',.02,0,roll);
        p.distant=false;
      }
      foliage(p,u,v,cap+.046,.178,8,1.37,dry,'rush',j*.88);
      return;
    }
    if(grown){
      if(yam){
        for(const s of [-1,1])p.e(x+.071*s,.046,z+.027*s,.147,.167,.265,ripe?'#995169':'#b98083',0,s*.51,.14);
      }else{
        p.e(x,.042,z,.251,.216,.251,'#fff1d0');
        p.e(x,.105,z,.248,.154,.248,ripe?'#df4d6d':'#f6938a');
      }
    }
    const y=grown?.136:.046;
    foliage(p,x,z,y,carrot?.188:yam?.191:.171,6,carrot?1.21:yam?.49:1.03,dry,'fan',j);
  }else if(id==='corn'){
    p.stick([x,0,z],[x,h,z],.018,'#749842');
    for(let k=0;k<6;k++){
      const a=k*2.4+j,y=.065+.061*k;
      p.blade([x,y,z],point(x,z,y+(dry?-.037:.194),a,.163),soil,.097,leaves[k%4],'rush');
    }
    if(!grown)return;
    const side=j<0?-1:1,dx=x+.067*side;
    p.e(dx,.337,z+.041,.18,.32,.18,ripe?'#f8af22':'#c7ce66',0,0,-.18*side);
    if(ripe){
      p.distant=true;
      for(let i=0;i<6;i++)for(let k=-2;k<=2;k++){
        const y=.231+i*.044,a=k*.51,r=.083*(1-.035*(i-2)**2);
        p.e(dx+side*(y-.337)*.18+r*Math.sin(a),y-.013*Math.sin(a),z+.045+r*Math.cos(a),
          .046,.05,.045,(i+k)%2?'#ffe878':'#ffce50');
      }
      p.distant=false;
    }
    for(const s of [-1,1])p.blade([dx,.181,z+.099],[dx+.131*s,.416,z+.087],soil,.087,'#8db445','rush');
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
      p.e(dx,y,z+.089,.163,.193,.166,side>0?'#f33e46':'#d73249',.1,0,.27*side);
      foliage(p,dx,z+.089,y+.074,.078,5,.041,false,'leaf',.43);
      p.distant=true;
      for(let i=0;i<7;i++){
        const a=i*TAU/7;
        p.e(dx+.047*Math.sin(a),y+.046*Math.cos(a),z+.157,.016,.024,.016,'#fff3b1');
      }
      p.distant=false;
    }
  }
}
function shoots(mats,row,phase,single=false){
  const p=new Craft(mats,'leaf'),id=row.id,dry=row.dry;
  if(!id)return p.group();
  for(let j=single?0:-1;j<=(single?0:1);j++){
    const [x,z]=single?[0,0]:roots[j+1];
    if(!single){
      // Freshly turned ridges show the planted slot even when the seed
      // leaves are still side-on to the camera.
      p.surface='soil';
      p.e(x,-.026,z,.324,.129,.286,'#78442f',0,j*.36);
      p.distant=true;
      for(let i=0;i<5;i++)p.e(x+.154*Math.cos(i*1.24),.034,z+.132*Math.sin(i*1.24),
        .069,.057,.062,i%2?'#b56f43':'#8d4f2b');
      p.distant=false;
      p.surface='leaf';
    }
    const start=p.p.length;
    const h=({sunflower:.69,snapdragon:.584,bluebell:.547,rose:.446,daisy:.38,twinDaisy:.38,flax:.591,corn:.646,
      pea:.478,rice:.431,cotton:.367}[id]||.448)+.048*Math.sin(17*j);
    if(phase<2){
      const tip=phase===0?.132:.229;
      p.stick([x,-.012,z],[x,tip,z],.016,dry?'#95974e':'#6ea232');
      for(let k=0;k<(phase===0?2:4);k++){
        const a=.041+j*.451+k*(phase===0?Math.PI:2.4),len=phase===0?.205:.219;
        const color=dry?'#b6aa4b':['#c0fc43','#87e122','#75c332','#489744'][k];
        p.blade([x,tip-k*.022,z],[x+len*Math.cos(a),tip+(dry?-.064:.091)-.023*k,z+len*Math.sin(a)],
          soil,phase===0?.179:.183,color,'fan');
      }
      if(phase===0){
        p.e(x+.054,.077,z+.066,.121,.091,.087,'#ffc650',.19,j*.61,-.37);
        p.e(x+.047,.107,z+.084,.082,.042,.045,'#fff3b8',.4,j*.61,-.37);
      }
      continue;
    }
    if(phase===2&&!single){
      foliage(p,x,z,.083,.191,4,.687,dry,'fan',j+.76);
      if(id==='carrot')p.e(x,.089,z,.141,.126,.146,'#f4ad48');
    }
    if(bloomColor[id])flowering(p,id,x,z,j,h,phase,dry);
    else if(id==='pumpkin'||id==='cotton')heritage(p,id,x,z,j,h,phase,dry);
    else fruiting(p,id,x,z,j,h,phase,dry);
    if(!single){
      // Scale about each root, never the centre of the whole cell. Three
      // neighbouring plants must remain on their own side of the furrow.
      const scale=id==='pumpkin'||id==='sunflower'?1.09:id==='pea'||id==='rice'?1.29:1.19;
      for(let k=start;k<p.p.length;k+=3){
        p.p[k]=x+(p.p[k]-x)*scale;
        p.p[k+1]*=scale;
        p.p[k+2]=z+(p.p[k+2]-z)*scale;
      }
    }
  }
  return p.group();
}

// Geometry changes only as a plant passes a growth stage. The time value
// also keeps a plot growing after a pause, reload or a trip to the overlay.
export class GrowingBeds{
  constructor(mats,layout){
    this.mats=mats;
    this.root=new T.Group();
    this.emerging=new Set();
    this.setLayout(layout);
    // One pool for the entire stroke. A new cell must not steal the spray
    // from the previous one, even when the player sweeps a full row.
    const drop=new T.SphereGeometry(.031,6,4);
    const material=new T.MeshBasicMaterial({toneMapped:false});
    this.water=new T.InstancedMesh(drop,material,24*16);
    this.water.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.water.frustumCulled=false;
    this.spray=new Map();
    this.matrix=new T.Matrix4();
    const light=new T.Color('#e3fcff'),blue=new T.Color('#70dbff');
    for(let i=0;i<this.water.count;i++)this.water.setColorAt(i,i%3?blue:light);
    drop.addEventListener('dispose',()=>this.water.dispose());
    this.water.visible=false;
    this.root.add(this.water);
    this.material=material;
  }
  setLayout(layout){
    const style=H.styleOf(layout);
    const reserved=(layout?.items||[]).filter(f=>f.z>3.9).map(f=>H.box(f));
    const signature=style+':'+JSON.stringify([layout?.field,reserved]);
    if(this.signature===signature)return;
    this.signature=signature;
    if(this.ground)release(this.ground);
    this.fields=H.fields(layout);
    this.ground=new T.Group();
    this.root.add(this.ground);
    this.emerging.clear();
    this.lanterns=[];
    this.plots=makeFurrows(this.mats,this.ground,this.fields,this.lanterns,style,reserved);
    this.hedges=[];
    this.ground.traverse(obj=>{if(obj.userData.verge)this.hedges.push(obj);});
    this.bridges=this.ground.children.map(o=>o.userData.bridge).filter(Boolean);
    this.glow=pumpkinGlow(this.ground,this.lanterns,this.mats);
    if(this.water){this.water.visible=false;this.spray.clear();}
  }
  bridgeLift(at,support){
    if(support||at.deck||at.stair||at.y>.032)return 0;
    for(const b of this.bridges){
      const x=Math.abs(at.x-b.x),z=Math.abs(at.z-b.z);
      if(x<.6&&z<.75)return (.113-.059*Math.min(1,(z/.576)**2))*
        Math.min(1,(.6-x)/.21,(.75-z)/.17);
    }
    return 0;
  }
  set(data,info){
    this.info=info;
    data.forEach((row,i)=>{
      const plot=this.plots[i];
      if(!plot)return;
      const stage=row.phase??(row.ready?4:row.progress>.55?2:1);
      const replanted=!!plot.id!==!!row.id;
      if(plot.id!==row.id||plot.stage!==stage||plot.dry!==row.dry){
        // Leave a restored farm still, but let an individual seed spring out
        // of the soil the instant a finger crosses its cell.
        this.emerging.delete(plot);
        if(row.id&&plot.crop&&(plot.stage!==stage||replanted)){
          plot.burst=replanted?.64:.29;
          plot.start=null;
          this.emerging.add(plot);
        }
        if(plot.crop)release(plot.crop);
        plot.crop=shoots(this.mats,row,stage);
        plot.crop.position.set(0,.07,plot.offset);
        plot.crop.rotation.y=.064*Math.sin(i*19.42);
        plot.g.add(plot.crop);plot.id=row.id;plot.stage=stage;plot.dry=row.dry;
      }
      // The glistening surface dries sooner than the roots. When the next
      // watering is available the surface has returned to its dry colour.
      const wet=Math.max(0,Math.round(((row.moisture||0)-.7)*100)/30);
      if(plot.wet!==wet||replanted){plot.wet=wet;plot.moisten(wet,!!row.id);}
      const progress=row.progress||0;
      const scale=stage===2?.691+.362*progress:stage===3?.83+.14*progress:1;
      plot.height=scale*(row.dry?.83:1);
      if(!this.emerging.has(plot))plot.crop.scale.y=plot.height;
      plot.ready=row.ready;
    });
  }
  rain(index,t){
    const p=this.fields.plots[index];
    if(!p)return;
    this.spray.set(index,t);
    if(this.spray.size>24)this.spray.delete(this.spray.keys().next().value);
    this.water.visible=true;
    this.sprinkle(t);
  }
  sprinkle(t){
    let count=0;
    for(const [slot,start] of this.spray){
      const elapsed=t-start;
      if(elapsed>=1.48||elapsed<-.1){this.spray.delete(slot);continue;}
      const p=this.fields.plots[slot];
      for(let i=0;i<16;i++){
        const age=elapsed-.062*i;
        if(age<0||age>.545)continue;
        const q=Math.min(1,age/.357),s=Math.max(0,(age-.357)/.188);
        const a=i*2.4+slot,r=(i%2?.48:.29)+s*.1;
        const x=p.x+Math.sin(a)*r-.22*(1-q);
        const y=(p.y||0)+.122+1.1*(1-q*q)+s*(1-s)*.53;
        const z=p.z+p.offset+.67*Math.cos(a)*r;
        const w=s?.81*(1-s):.96;
        this.matrix.makeScale(w,s?w:1.5+q*1.85,w).setPosition(x,y,z);
        this.water.setMatrixAt(count++,this.matrix);
      }
    }
    this.water.count=count;
    this.water.visible=this.spray.size>0;
    this.water.instanceMatrix.needsUpdate=true;
  }
  update(t){
    if(this.glow)this.glow.visible=this.mats.china.uniforms.sun.value<.44;
    for(let i=0;i<this.lanterns.length;i++){
      const lamp=this.lanterns[i],angle=t*1.98+4.21*i;
      lamp.rotation.x=-.723+.073*Math.sin(angle);
      lamp.rotation.z=.098*Math.sin(1.58*angle);
    }
    for(const plot of this.emerging){
      plot.start??=t;
      const progress=Math.min(1,Math.max(0,(t-plot.start)/.356));
      const bounce=1-plot.burst*Math.cos(progress*7.4)*(1-progress)**2;
      plot.crop.scale.y=plot.height*bounce;
      if(progress===1)this.emerging.delete(plot);
    }
    // The same wind field as the orchard bends only leaf and stem vertices.
    // Root positions must stay anchored even when the gust changes direction.
    if(this.water.visible)this.sprinkle(t);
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
