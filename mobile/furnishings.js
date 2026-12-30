import * as T from '../renderer/three.js';
import {lookingGlass} from './lookingGlass.js';
import {makeProp} from './props.js';
import {keepsake} from './keepsakes.js';
import {Craft,palette,book,daisy,pot,release} from './craft.js';
const H=globalThis.QPetHabitat,cream='#fff1cf',wood='#bf7348',peach='#ff9f72',honey='#f5b644',dark='#623c35',brass='#dc9640';
const rnd=i=>.5+.5*Math.sin(i*237.95);
const colors=['#c36448','#e8af4c','#548485','#f2c885','#97505c','#86a897','#6382a9'];
// A quilted cover spills over the footboard. Sewn channels, the folded
// edge and the piping follow the same curved sheet, also when compressed.
function quilt(p,tint,trim,w){
  const old=p.surface;p.surface='quilt';
  const sample=(u,v)=>{
    const a=Math.abs(u),drop=Math.max(0,a-.816)*5.435,foot=Math.max(0,v-.84)*6.25;
    const x=Math.sign(u)*(Math.min(a,.816)*w*.568+.089*Math.sin(drop*1.72));
    const z=-.343+1.469*Math.min(v,.84)+.101*Math.sin(foot*1.61);
    const hem=Math.sin(u*27+v*3)*.014*foot;
    const stitch=.006*Math.cos(u*31.416)+.005*Math.cos(v*37.7);
    const y=.524-stitch-.16*drop**1.8-.198*foot**1.7+hem;
    return [x+drop*.018*Math.cos(v*36),y,z+foot*.017*Math.sin(u*31)];
  };
  const geo=new T.PlaneGeometry(2,1,60,48),pos=geo.attributes.position;
  for(let j=0;j<pos.count;j++)pos.setXYZ(j,...sample(pos.getX(j),.5-pos.getY(j)));
  geo.computeVertexNormals();
  p.cast(geo,0,0,0,1,1,1,tint);
  geo.dispose();
  for(const k of [-1,1])p.cord(Array.from({length:25},(_,i)=>sample(k,i/24)),.011,trim);
  p.cord(Array.from({length:41},(_,i)=>sample(i/20-1,1)),.012,trim,false,48);
  for(let j=0;j<5;j++)for(let i=-3;i<=3;i++){
    const [x,y,z]=sample(i*.2,j/6+.083);
    p.e(x,y+.003,z,.023,.009,.023,trim);
  }
  p.surface=old;
}
// The cord hangs between the two wooden knobs. Model the brass edging
// and the star separately so they read in daylight with the lights off.
function nightLight(p){
  const old=p.surface;
  const wire=t=>[t*.591,.937+.212*t*t,-.724-.088*t*t];
  p.surface='metal';
  for(const k of [-1,1]){
    p.e(.591*k,1.148,-.822,.066,.066,.063,brass);
    p.e(.591*k,1.148,-.803,.036,.036,.042,honey);
  }
  p.cord(Array.from({length:13},(_,i)=>wire(i/6-1)),.0055,brass);
  for(let i=-3;i<=3;i++){
    const [x,y,z]=wire(i/4);
    p.surface='metal';
    p.c(x,y-.015,z,.028,.035,.029,brass,.83,8);
    if(i){
      p.surface='bulb';
      p.e(x,y-.048,z,.054,.065,.054,i%2?'#ffca71':'#ffe7a2');
      continue;
    }
    const star=new T.Shape();
    for(let k=0;k<10;k++){
      const a=k*Math.PI/5,r=k%2?.53:1;
      star[k?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
    }
    star.closePath();
    const g=new T.ExtrudeGeometry(star,{depth:.14,bevelSize:.073,bevelThickness:.04,bevelSegments:2});
    p.cast(g,x,y-.114,z,.087,.087,.087,brass);
    p.surface='bulb';
    p.cast(g,x,y-.114,z+.014,.073,.073,.073,'#ffd16a');
    g.dispose();
  }
  p.surface=old;
}
// Revolve a ceramic profile with a real hollow. Fill levels (food, water
// and seedlings) belong to the persistent garden, never to a static mesh.
function vessel(p,x,profile,col){
  const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),28);
  p.cast(g,x,0,0,1,1,1,col);
  g.dispose();
}
function bud(p,x,y,z,tint){
  const prev=p.surface;
  p.surface='leaf';
  for(let i=0;i<10;i++){
    const a=i*2.399,r=.022+.009*i;
    p.e(x+r*Math.sin(a),y+.109-i*.01,z+r*Math.cos(a),.132,.127,.082,i>4?tint:'#ffd6bb',-.49,a);
  }
  p.surface=prev;
}
export function supportPlanter(root,mats,item){
  if(!['vase','starVase','flowerpot'].includes(item.type))return;
  const present=root.getObjectByName('windowBracket');
  if(!H.sillPlant(item)){
    if(present)release(present);
    return;
  }
  if(present)return;
  const ledge=new Craft(mats,'wood');
  ledge.b(0,-.029,-.048,.49,.058,.524,'#ad6742',.019);
  ledge.b(0,-.012,-.041,.478,.022,.505,'#e8b879',.01);
  for(const side of [-1,1]){
    ledge.stick([.169*side,-.235,-.337],[.169*side,-.05,.103],.019,'#955333');
    ledge.b(.169*side,-.143,-.319,.044,.22,.042,'#a06b44',.007);
  }
  const bracket=ledge.group();
  bracket.name='windowBracket';root.add(bracket);
}
export function makeFurniture(mats,item){
  const finish={
    sofa:'cloth',bed:'wood',nest:'cloth',cushion:'cloth',tent:'cloth',
    wool:'cloth',mat:'cloth',round:'cloth',rug:'cloth',litter:'glaze',ball:'glaze',
    fridge:'glaze',dish:'glaze',water:'glaze',waterBowl:'glaze',flowerpot:'glaze',lamp:'glaze',pantry:'glaze',
    plant:'leaf',flower:'leaf',aquarium:'water',bath:'water'
  }[item.type]||'wood';
  const p=new Craft(mats,finish);
  const info=H.catalog[item.type],{w,d,h}=info;
  const [main,light,deep,pale]=palette[item.color];
  const sides=[-1,1],ornaments=[];
  const addMoving=(shape,tag,x,y,z)=>{
    const obj=shape.group();
    obj.userData.effect=tag;obj.position.set(x,y,z);
    obj.userData.home=obj.position.clone();
    ornaments.push(obj);
  };
  function legs(width,depth,height,r=.049,col=wood){
    const old=p.surface;p.surface='wood';
    for(const a of sides)for(const b of sides){
      const x=a*(width*.5-.09),z=b*(depth*.5-.09);
      p.c(x,height/2,z,r*1.82,height,r*1.82,col,1.35,10);
      p.shadow(x,z,r*6,r*6,.37);
    }
    p.surface=old;
  }
  if(info.category!==5&&!H.hanging(item))p.shadow(0,0,w*1.55,d*1.66,.35,item.on?.003:.023);
  switch(item.type){
    case 'pomBall':case 'snowMat':case 'pressedFrame':case 'pumpkinLamp':case 'strawNest':
    case 'berryMat':case 'shareBasket':keepsake(p,item,mats,ornaments);break;
    case 'vase':case 'starVase':{
      const night=item.type==='starVase';
      p.surface='glaze';
      vessel(p,0,[[0,.004],[.096,.004],[.116,.019],[.154,.083],[.161,.149],[.14,.213],
        [.081,.283],[.074,.326],[.092,.344],[.094,.355],[.073,.36],[.063,.341],
        [.058,.283],[.117,.186],[.12,.105],[.075,.051],[0,.051]],night?'#34476d':pale);
      p.ring(0,.344,0,.185,.185,.007,night?'#ffcf71':deep);
      p.ring(0,.027,0,.241,.241,.008,night?'#db983b':main);
      p.ring(0,.296,0,.16,.16,.007,night?'#fbbf5c':main);
      for(let i=0;i<7;i++){
        const a=i*Math.PI*2/7,sa=Math.sin(a),ca=Math.cos(a);
        if(night){
          for(const side of [-1,1]){
            p.e(.161*sa,.143,.161*ca,.019,.101,.014,'#ffdd87',0,a,side*.81);
          }
          p.e(.16*sa,.143,.16*ca,.022,.128,.02,'#ffea9c',0,a);
          p.e(.149*Math.sin(a+.35),.195,.149*Math.cos(a+.35),.018,.018,.018,'#fff1b8');
        }else{
          p.e(.16*sa,.137,.16*ca,.068,.087,.017,main,0,a,.24);
          p.e(.16*sa,.155,.16*ca,.05,.065,.021,pale,0,a,.24);
          p.e(.161*sa,.14,.161*ca,.021,.036,.017,deep,0,a,.24);
        }
      }
      break;
    }
    case 'fetchBall':{
      // Use the same resting centre as the fabric toy. Its stitched seam
      // follows a nudge, while the soft contact stays on the floor.
      const ball=new Craft(mats,'fabric');
      makeProp(ball,item);
      for(let i=1;i<ball.p.length;i+=3)ball.p[i]-=.081;
      const spindle=ball.group();
      spindle.name='rolling';spindle.position.y=.081;
      ornaments.push(spindle);break;
    }
    case 'fetchBird':case 'fetchDisc':case 'birdBowl':
      makeProp(p,item);break;
    case 'sofa':case 'bench': {
      legs(w,d,.22,.064,deep);
      p.b(0,.24,0,w-.06,.22,d,deep,.1);
      if(item.type==='bench'){
        for(let i=-2;i<=2;i++)p.b(0,h-.07,i*.163,w,.14,.155,main,.028);
        for(const x of sides)p.b(x*(w*.5-.12),.51,-d*.44,.07,.59,.085,deep,.02);
        for(let i=0;i<2;i++)p.b(0,.639+i*.17,-d*.46,w,.155,.088,main,.025);
        p.surface='powder';
        p.e(0,.884,-d*.46,w+.018,.027,.135,'#f1faff',0,0,0,true);
        // A continuous, slightly irregular blanket of snow turns down
        // over the slats. Its depth and the resting dent come from weather.
        const snow=new T.PlaneGeometry(2,2,25,16),pos=snow.attributes.position;
        for(let j=0;j<pos.count;j++){
          const u=pos.getX(j),v=-pos.getY(j);
          const edge=(Math.abs(u)**9+Math.abs(v)**9)**(1/9);
          const lip=Math.min(1,Math.max(0,(edge-.76)/.24));
          const roll=.006*Math.cos(7*u+3*v)+.004*Math.cos(3*u-9*v);
          pos.setXYZ(j,u*(w*.5-.034*Math.abs(v)**9+.011*Math.cos(v*7)),roll-.076*lip**1.86,
            v*(.367-.021*Math.abs(u)**9+.018*Math.sin(u*10))+.019);
        }
        snow.computeVertexNormals();p.cast(snow,0,h+.003,0,1,1,1,'#f4fbff');snow.dispose();
        break;
      }
      p.b(0,.65,-.34,w-.12,.815,.235,main,.11,-.1);
      p.surface='plush';
      p.b(0,.349,.059,1.81,.117,.762,light,.046);
      for(const x of sides){
        p.pillow(.439*x,.336,.046,.901,.158,.798,light,main,0,0,0,true);
        p.pillow(.437*x,.723,-.235,.909,.246,.64,light,main,1.435,0,0,true);
        p.b(.93*x,.44,.024,.19,.52,d+.04,main,.092);
        p.pillow(.933*x,.674,.02,.243,.177,d+.058,light,pale,0,0,0,true);
        // Flank the armrests so both cushions have a clear landing.
        p.pillow(.863*x,.77,-.17,.298,.175,.349,x<0?cream:pale,main,1.39,-x*.24,x*.22);
        p.surface='cloth';
        daisy(p,.843*x,.775,-.063,.084,main,honey,true);
        for(let j=-1;j<=1;j++){
          const px=.437*x+.193*j;
          p.e(px,.733,-.114,.03,.031,.025,main);
          p.e(px,.736,-.099,.008,.007,.004,pale);
        }
        p.surface='wood';
        p.b(.925*x,.236,.485,.148,.037,.015,deep,.007);
        p.surface='metal';
        for(const side of sides)p.e(.925*x+side*.049,.236,.497,.016,.016,.011,brass);
        p.surface='plush';
      }
      break;
    }
    case 'bed': {
      legs(w,d,.22,.081,deep);
      p.b(0,.232,0,w,.231,d,wood,.086);
      p.b(0,.67,-.91,w,.98,.139,main,.069);
      p.surface='cloth';
      p.pillow(0,.76,-.837,1.42,.156,.591,light,main,1.57,0,0,true);
      for(const side of sides){
        p.e(.59*side,1.14,-.904,.239,.229,.15,main);
        p.pillow(.369*side,.581,-.558,.737,.226,.445,cream,light,-.18,side*.048);
      }
      p.pillow(0,.398,0,w-.042,.197,d-.038,cream,main,0,0,0,true);
      nightLight(p);
      quilt(p,light,pale,w);
      p.pillow(0,.548,-.298,w+.022,.126,.252,pale,main,0,0,0,true);
      break;
    }
    case 'nest':case 'cushion': {
      const nest=item.type==='nest';p.surface='plush';
      p.e(0,h*.5,0,w,h,d,main,0,0,0,true);
      for(let i=0;i<(nest?16:9);i++){
        const a=2*Math.PI*i/(nest?16:9);
        p.e(.385*w*Math.sin(a),nest?.145-.068*Math.cos(a):.07,.371*d*Math.cos(a),
          nest?.287:.261,nest?.26-.05*Math.cos(a):.138,nest?.241:.324,i%2?light:main,0,a);
      }
      p.pillow(0,.076,0,w*.742,h*.95,d*.737,nest?pale:honey,light);
      if(nest){
        for(const side of sides){
          p.e(side*.222,.336,-.32,.176,.178,.12,deep);
          p.e(side*.081,.289,-.212,.037,.046,.02,dark);
        }
        p.e(0,.267,-.216,.069,.049,.061,dark);
      }
      break;
    }
    case 'mirror':
      ornaments.push(lookingGlass(p,mats,deep,main,brass,cream));
      break;
    case 'table':
      p.c(0,.335,0,.35,.63,.35,deep,.66);
      p.c(0,.073,0,.795,.115,.795,wood,.78);
      p.c(0,h-.083,0,w-.047,.115,d-.047,deep,1,32);
      p.c(0,h-.036,0,w,.072,d,light,1,40);
      p.surface='metal';
      p.ring(0,h+.002,0,1.231,1.231,.01,main);
      p.ring(0,h+.003,0,1.138,1.138,.01,pale);
      break;
    case 'longtable':
      legs(w,d,h-.104,.089,deep);
      p.b(0,h-.122,0,w-.18,.091,d-.18,deep,.029);
      p.b(0,h-.061,0,w,.119,d,wood,.048);
      for(const side of sides){
        p.b(0,h-.021,.501*side,w-.19,.015,.018,honey,.006);
        for(const end of sides)p.e(end*1.125,h-.059,.518*side,.061,.061,.014,brass);
      }
      break;
    case 'desk':
      legs(w,d,h-.08,.047,deep);p.b(0,h-.055,0,w,.11,d,light,.034);
      for(const a of sides){
        p.b(a*.435,h-.176,0,.84,.14,d-.069,main,.021);
        p.surface='metal';
        p.e(a*.435,h-.17,d/2-.025,.082,.08,.061,brass);p.surface='wood';
      }
      p.surface='matte';
      for(let i=0;i<3;i++)p.b(-.675,h+.031+i*.069,-.211,.284,.061,.38,colors[3+i],.012,0,i*.082);
      p.surface='glaze';
      p.c(.702,h+.082,-.184,.15,.173,.15,pale,1.12);
      p.c(.702,h+.17,-.184,.136,.005,.136,'#743b24');
      p.ring(.775,h+.094,-.184,.133,.113,.016,pale,true);break;
    case 'books':
      legs(w,d,.133,.052,deep);
      p.b(0,h/2,-.184,w,h-.17,.069,deep);
      for(const side of sides)p.b(side*.718,h/2+.03,0,.083,h-.068,d,main,.032);
      for(let i=0;i<5;i++)p.b(0,.131+i*.35,0,w,.07,d,i===4?light:main,.022);
      for(let row=0;row<4;row++){
        const y=.17+.35*row;
        for(let i=0;i<(row===2?7:12);i++)
          book(p,-.61+i*.103,y,.043,.087,.18+.08*rnd(i+row),colors[(i+row*2)%7],i%6===5?-.092:0);
        if(row===2)pot(p,.354,y,.041,.219,cream);
      }
      break;
    case 'piano':
      legs(w,d,.67,.058,deep);
      p.b(0,.72,-.14,w,1.18,.37,deep,.067);
      p.b(0,1.037,.043,w-.15,.374,.084,main,.034);
      p.b(0,.69,.134,w,.122,.421,main,.044);
      p.surface='glaze';
      for(let i=0;i<21;i++){
        p.b(-.657+.065*i,.757,.211,.061,.055,.237,cream,.012);
        if(![2,6].includes(i%7))p.b(-.625+.065*i,.81,.168,.034,.051,.139,dark,.007);
      }
      p.surface='metal';
      for(let i=-1;i<2;i++)p.b(i*.109,.071,.21,.059,.09,.175,honey,.027);
      break;
    case 'hearth':
      p.surface='stone';
      p.b(0,.64,-.093,w-.092,1.31,.336,'#b35d44',.04);
      // Alternate stretcher and half brick courses. Small tint changes
      // break up the repetition, especially in the warm light at night.
      for(let j=0;j<8;j++)for(let k=-3;k<=2;k++){
        const x=(k+(j%2?.5:1))*.35;
        const a=Math.max(-.875,x-.169),b=Math.min(.875,x+.169);
        if(b-a>.07)p.b((a+b)/2,.108+.155*j,.102,b-a,.143,.195,(k+j*5)%3===0?light:main,.016);
      }
      p.surface='matte';
      p.b(0,.523,.216,1.09,.872,.08,'#674136',.036);
      p.b(0,.49,.242,.948,.73,.071,'#472c30',.032);
      p.b(0,.078,.123,w,.15,.577,deep,.047);
      p.surface='wood';
      p.b(0,1.313,0,w,.152,.623,'#925031',.047);
      p.b(0,1.392,0,w+.059,.053,.632,light,.019);
      for(const s of sides){
        p.stick([-.341*s,.17,.327],[.344*s,.271,.316],.071,'#743d2e');
        p.stick([-.325*s,.151,.397],[-.19*s,.176,.397],.012,'#bf7050');
        p.stick([-.228*s,.181,.399],[-.104*s,.194,.399],.008,'#ef9764');
      }
      {
        const fire=new T.Mesh(new T.PlaneGeometry(.945,.728,12,1),mats.fire);
        fire.geometry.computeBoundingSphere();
        fire.position.set(0,.505,.301);fire.renderOrder=-3;
        ornaments.push(fire);
        // Split logs and the grate hide the roots of the flames at every angle.
        for(let i=-2;i<=2;i++){
          const x=i*.143,y=.21+.027*rnd(i);
          p.c(x,y,.36,.142,.175,.129,i%2?'#613222':'#81402c',.89,12,1.47,.16*i);
          p.c(x,y-.006,.444,.113,.01,.099,'#c67a48',1,11,1.47,.16*i);
          p.c(x,y-.006,.451,.058,.007,.054,'#9b5537',1,11,1.47,.16*i);
        }
        p.surface='metal';
        for(const x of [-.4,.4]){
          p.b(x,.239,.446,.033,.19,.038,'#473239',.014);
          p.e(x,.34,.446,.056,.049,.056,'#84604b');
        }
        p.b(0,.205,.453,.851,.028,.023,'#473239',.011);
        p.surface='lit';
        for(let i=0;i<14;i++)p.e(-.309+.048*i,.289+.034*rnd(i),.345,
          .021+.03*rnd(i+5),.015+.016*rnd(i),.028,i%2?'#f28d3a':'#e75116');
        p.surface='glaze';
      }
      for(const s of sides){
        p.c(s*.451,1.535,0,.142,.247,.142,cream);
        p.e(s*.451,1.729,0,.062,.135,.057,honey);
      }
      p.b(0,1.65,0,.39,.49,.093,deep,.028);
      p.b(0,1.65,.055,.32,.41,.044,pale,.014);
      daisy(p,0,1.68,.094,.132,main,honey,true);
      break;
    case 'fridge':
      p.b(0,h*.5,-.075,w,h,d-.18,main,.106);
      for(const [y,height] of [[.537,1.039],[1.32,.495]]){
        p.b(0,y,.411,w-.009,height,.151,light,.074);
        p.surface='metal';
        p.b(-.418,y,.519,.06,height*.617,.062,cream,.028);p.surface='glaze';
      }
      p.surface='matte';
      p.b(.115,1.125,.505,.28,.335,.012,'#fffada',0,0,0,-.09);
      for(let i=0;i<3;i++)p.b(.108,1.131-i*.054,.515,.154,.013,.013,deep);
      daisy(p,.155,1.29,.529,.072,'#dc8878',honey,true);
      p.e(-.164,1.417,.489,.096,.096,.044,peach);
      break;
    case 'pantry':
      p.surface='wood';
      p.b(0,.47,0,w,.93,d,main,.042);
      for(let i=-1;i<=1;i++){
        p.b(.613*i,.499,.38,.581,.821,.042,light,.02);
        p.b(.613*i,.434,.398,.445,.585,.012,main);
        p.surface='metal';
        p.e(.613*i,.803,.416,.074,.074,.073,brass);p.surface='wood';
      }
      p.surface='stone';
      p.b(0,.946,0,w+.024,.108,d+.027,pale,.026);
      p.surface='metal';
      p.b(-.183,1.006,0,.738,.026,.446,'#b1b8af',.013);
      p.surface='water';
      p.b(-.183,1.018,0,.689,.007,.392,'#64939e',.003);
      p.surface='metal';
      p.c(-.2,1.035,-.277,.102,.065,.102,brass,.84);
      p.cord([[-.2,1.05,-.277],[-.2,1.334,-.277],[-.2,1.419,-.241],
        [-.2,1.444,-.112],[-.2,1.385,-.021],[-.2,1.314,-.021]],.023,brass);
      p.c(-.2,1.313,-.021,.063,.046,.063,brass,.89);
      for(const s of sides){
        const x=-.2+s*.152;
        p.c(x,1.038,-.277,.055,.082,.055,brass,.88);
        p.b(x+.022*s,1.091,-.277,.112,.036,.044,cream,.017);
      }
      p.b(.585,.818,.457,.39,.027,.033,brass,.013);
      for(const x of [.403,.765])p.stick([x,.818,.392],[x,.818,.457],.018,brass);
      p.surface='cloth';
      p.b(.561,.666,.469,.217,.368,.058,'#eee6ce',.026);
      for(const y of [.531,.551,.779])p.b(.561,y,.499,.214,.009,.006,'#69959a',.003);
      pot(p,.679,1.001,0,.422);break;
    case 'dish':case 'waterBowl':
      p.b(0,.033,0,w,.066,d,main,.032);
      for(const i of item.type==='dish'?sides:[0]){
        const x=.202*i;
        vessel(p,x,[[0,.058],[.117,.058],[.134,.065],[.159,.126],[.16,.146],[.152,.155],[.142,.15],
          [.135,.137],[.133,.091],[.128,.083],[0,.083]],pale);
        p.ring(x,.151,0,.305,.305,.005,light);
      }
      for(const s of sides)p.e(w*.5*s-.038*s,.069,-.122,.055,.081,.071,light);
      break;
    case 'water':
      vessel(p,0,[[0,.005],[.231,.005],[.252,.02],[.267,.076],[.267,.174],[.26,.191],
        [.239,.195],[.225,.184],[.224,.137],[.214,.132],[0,.132]],light);
      p.ring(0,.19,0,.49,.49,.009,pale);
      p.c(0,.23,0,.16,.126,.16,pale,.81);
      daisy(p,0,.309,0,.135,pale,honey);break;
    case 'flowerpot':
      vessel(p,0,[[0,.006],[.13,.006],[.146,.02],[.18,.281],[.199,.286],[.201,.325],
        [.195,.34],[.172,.34],[.166,.323],[.151,.282],[0,.282]],main);
      p.ring(0,.303,0,.401,.401,.009,pale);
      p.ring(0,.031,0,.296,.296,.007,deep);
      for(let i=0;i<9;i++)p.e(.163*Math.sin(.698*i),.184,.163*Math.cos(.698*i),.027,.048,.027,light);
      p.surface='matte';
      p.c(0,.303,0,.32,.048,.32,'#66412d',1,28);
      for(let i=0;i<18;i++)p.e(.028*Math.sqrt(i)*Math.sin(i*2.4),.327,.028*Math.sqrt(i)*Math.cos(i*2.4),
        .021,.013,.016,i%2?'#976136':'#bf8353');
      break;
    case 'blossom':
      p.c(0,.035,0,.294,.067,.294,deep,.87);
      p.surface='metal';
      p.c(0,.153,0,.061,.23,.061,brass,.77);
      p.ring(0,.066,0,.229,.229,.01,brass);
      p.surface='bulb';
      p.e(0,.331,0,.184,.173,.184,'#ffcb70',0,0,0,true);
      for(let i=0;i<9;i++){
        const a=i*2*Math.PI/9;
        p.surface='glaze';
        p.e(.102*Math.sin(a),.291,.102*Math.cos(a),.118,.246,.067,i%2?light:pale,.54,a);
        p.surface='metal';
        p.e(.075*Math.sin(a),.397,.075*Math.cos(a),.021,.026,.021,brass);
      }
      break;
    case 'basket':
    case 'rattan': {
      const basket=item.type==='basket',height=basket?.373:.217;
      legs(w,d,.088,.032,deep);
      p.c(0,.113,0,w*.85,.105,d*.86,deep,1.05,32);
      for(let i=0;i<(basket?11:6);i++){
        const f=i/(basket?10:5);
        p.ring(0,.106+f*(height-.1),0,w*(.9+.07*f),d*(.9+.07*f),.018,
          i%2?'#e5a358':'#f0c185');
      }
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16,x=w*.5*Math.sin(a),z=d*.5*Math.cos(a);
        p.stick([.91*x,.093,.91*z],[.973*x,height,.973*z],.016,i%2?'#c98448':'#df9f5b');
      }
      if(basket){
        p.surface='cloth';
        p.e(-.147,.319,.018,.324,.311,.326,light);
        p.e(.119,.293,-.089,.296,.286,.289,'#73a7bd');
        const bone=new Craft(mats,'plush');
        for(const s of sides)for(const t of sides)bone.e(s*.195,s*.043,.054*t,.109,.107,.114,pale);
        bone.stick([-.196,-.043,0],[.196,.043,0],.059,pale);
        for(const s of sides)bone.stick([s*.078-.014,s*.018+.047,0],[s*.078+.014,s*.018-.047,0],.019,main);
        addMoving(bone,'tug',0,.461,.094);
        ornaments.at(-1).name='tug';
        p.b(0,.279,.299,.304,.139,.037,main,.016);
        daisy(p,0,.278,.32,.069,pale,brass,true);
      }else{
        p.pillow(0,.224,0,1.65,.173,.946,light,main,0,0,0);
        for(const s of sides)p.pillow(.719*s,.321,-.063,.25,.222,.621,main,pale,0,.07*s,-.25*s,true);
      }
      break;
    }
    case 'kennel':
      p.b(0,.044,0,1.49,.074,1.34,deep,.031);
      p.b(0,.487,-.636,1.413,.962,.051,deep);
      for(const s of sides){
        for(let i=0;i<6;i++)p.b(s*.677,.46,-.526+i*.211,.092,.887,.199,i%2?light:main,.017);
        p.b(.593*s,.476,.633,.206,.933,.072,cream,.026);
        p.b(.36*s,1.092,0,.878,.107,d,main,.029,0,0,-s*.458);
        p.b(.362*s,1.077,.703,.88,.085,.065,pale,.022,0,0,-s*.458);
        for(let i=1;i<7;i++)p.b(.358*s,1.145,.735-i*.224,.853,.015,.016,light,0,0,0,-s*.458);
      }
      p.c(0,1.305,0,.096,d,.096,deep,1,10,1.57);
      p.b(0,1.017,.635,.946,.189,.057,light,.036);
      p.b(0,1.059,.687,.238,.079,.036,pale,.023);
      for(const s of sides)for(const t of sides)p.e(.123*s,1.059+.041*t,.691,.082,.083,.049,pale);
      break;
    case 'windowseat':
      legs(w,d,.126,.049,wood);
      p.b(0,.31,0,w-.048,.405,d-.035,main,.039);
      for(const s of sides){
        p.b(.448*s,.316,.413,.84,.318,.044,light,.025);
        p.surface='metal';p.e(.448*s,.327,.459,.082,.073,.061,brass);p.surface='wood';
        for(const u of [-1,1])p.b(.448*s+u*.315,.32,.437,.025,.237,.021,main);
      }
      p.b(0,.565,0,w,.151,d,pale,.043);
      p.surface='cloth';
      p.b(0,.638,0,.914,.019,d-.019,light,.009);
      break;
    case 'shelf':
      for(const s of sides){
        p.b(s*.486,.798,-.338,.104,.437,.151,deep,.026);
        p.stick([s*.486,.656,-.326],[s*.486,.99,.189],.049,main);
      }
      p.b(0,h-.058,0,w,.113,d,main,.042);
      p.surface='pile';p.b(0,h-.002,0,w-.076,.007,d-.064,pale);
      break;
    case 'print':
      p.b(0,.364,0,w,h,.071,deep,.027);
      p.surface='matte';
      p.b(0,.36,.037,.739,.642,.006,pale);
      p.b(0,.362,.044,.64,.554,.004,light);
      p.e(.15,.518,.048,.14,.14,.006,'#ffecb8');
      for(const s of sides)p.e(.138*s,.243,.05+.003*s,.336,.228,.006,s>0?main:deep);
      p.b(0,.133,.057,.641,.099,.005,'#76a693');
      for(let i=0;i<6;i++)p.e(-.203+i*.078,.168-i%2*.047,.068,.059,.007,.006,pale);
      break;
    case 'tv':{
      // A miniature nature channel, made of the same batched meshes as
      // the room. No canvas uploads or decoder in the animation loop.
      p.b(0,.45,0,w,.886,.148,deep,.061);
      p.b(0,.457,.058,w-.047,.812,.064,brass,.029);
      p.surface='glaze';
      p.b(0,.458,.085,w-.081,.775,.037,'#8ac7da',.016);
      p.e(.44,.641,.106,.224,.226,.013,'#fff1bc');
      for(const [x,y] of [[-.45,.651],[.08,.565]]){
        p.e(x,y,.106,.341,.067,.013,cream);
        p.e(x+.012,y+.025,.106,.122,.106,.014,cream);
      }
      for(let i=0;i<7;i++)p.e((i-3)*.173,.207,.108,.392,.196+.025*(i%3),.014,
        ['#658989','#5a9a85','#98b877'][i%3]);
      p.b(0,.25,.122,1.43,.039,.017,'#74534a',.008,0,0,.041);
      for(const side of sides)for(let i=0;i<3;i++)p.e(side*(.522+i*.065),.299+i*.011,.125,
        .065,.139,.021,i%2?light:'#d0dc7c',0,0,-side*(.2+.28*i));
      p.e(.63,.04,.078,.03,.023,.014,honey);
      const bird=new Craft(mats,'matte');
      bird.e(0,0,0,.193,.153,.039,'#fff0cb');
      bird.e(.051,.063,0,.131,.121,.043,'#f4ad56');
      bird.e(.071,.075,.023,.027,.026,.012,dark);
      bird.e(.118,.046,0,.049,.028,.019,'#e06739');
      bird.e(-.037,.007,.018,.109,.072,.021,'#bd6b4b',0,0,-.24);
      bird.e(-.096,.038,0,.122,.036,.023,'#8e5551',0,0,-.41);
      addMoving(bird,'tvs',0,.35,.154);
      break;
    }
    case 'clock':{
      // A maple house with a recessed, four-digit, warm LED display.
      p.b(0,.422,0,w,.391,d,main,.044);
      p.b(0,.413,.083,.494,.255,.038,brass,.016);
      p.b(0,.413,.102,.464,.218,.026,'#273e42',.011);
      for(const s of sides){
        p.b(.133*s,.679,0,.342,.056,d+.022,deep,.018,0,0,-.504*s);
        p.e(s*.183,.237,.034,.049,.054,.04,brass);
        p.e(0,.413+s*.032,.121,.015,.015,.01,'#ffdd88');
      }
      p.stick([0,.245,.039],[0,.113,.039],.007,brass);
      p.e(0,.106,.039,.12,.127,.054,honey);
      p.e(0,.619,.088,.074,.067,.026,cream);
      const display=new Craft(mats,'glaze');
      const spans=[];
      for(const x of [-.157,-.069,.069,.157])for(const [dx,dy] of [[0,2],[1,1],[1,-1],[0,-2],[-1,-1],[-1,1],[0,0]]){
        const start=display.tints.length;
        display.b(x+dx*.031,.413+dy*.036,.119,dx?.013:.056,dx?.055:.013,.005,'#ffde80');
        spans.push([start,display.tints.length]);
      }
      const panel=display.group();
      panel.userData={effect:'clocks',spans};
      ornaments.push(panel);break;
    }
    case 'teapot':
      p.surface='glaze';
      p.c(0,.027,0,.31,.052,.271,deep,1.13);
      p.e(-.025,.16,0,.243,.203,.237,main,0,0,0,true);
      p.c(-.025,.25,0,.142,.052,.142,light,.811);
      p.e(-.025,.286,0,.054,.038,.054,brass);
      p.cord([[.039,.118,0],[.102,.144,0],[.152,.197,0],[.172,.247,0]],.029,main);
      p.ring(-.13,.175,0,.125,.142,.019,light,true);
      daisy(p,-.019,.16,.12,.048,cream,honey,true);
      break;
    case 'trellis':
      for(let i=0;i<=5;i++){
        p.b(-.775+i*.31,.822,0,.071,1.596,.091,i%5?light:main,.022);
        if(i%5===0)p.c(-.775+i*.31,1.644,0,.139,.149,.139,deep,.17,4,0,.784);
      }
      for(let i=0;i<4;i++)p.b(0,.32+i*.389,.035,w,.067,.058,main,.011);
      p.b(0,.162,.046,1.63,.237,.503,main,.034);
      p.surface='leaf';
      for(let i=0;i<8;i++){
        const x=-.63+i*.175,y=1.079+.445*Math.sin(i*1.161);
        p.cord([[x,.253,.132],[x-.11,y*.621,.109],[x+.067,y*.763,.151],[x,y,.111]],.017,'#708351');
        for(let j=0;j<8;j++)p.e(x+.12*Math.cos(i+j),.34+(y-.4)*(j/8),.121+.093*Math.cos(j*2.471),
          .104,.064,.211,j%2?'#73904c':'#9ca75b',.397,1.431*Math.sin(i+j),.439);
        bud(p,x,y,.154,i%2?'#e78a77':'#efb18e');
      }
      break;
    case 'tree':
      p.b(0,.046,0,w,.091,d,light,.04);
      // A staircase around the *outside* of the posts. Keep a clear
      // vertical shaft above each tread instead of stacking solid boards.
      for(const side of sides){
        const x=.389*side;
        p.surface='wood';
        p.c(x,.694,-.324,.155,1.244,.155,'#b18055');
        p.surface='pile';
        for(let i=0;i<22;i++)p.c(x,.134+i*.054,-.324,.163,.039,.163,'#f0c88b',1,11);
        const y=side>0?.748:.39;
        p.c(x,y*.5,.296,.166,y,.166,'#d29a67');
        for(let i=.123;i<y;i+=.049)p.c(x,i,.296,.176,.036,.176,'#f8d4a4',1,12);
      }
      p.surface='cloth';
      p.b(-.322,.393,.298,.609,.089,.476,main,.044);
      p.b(.316,.764,.294,.608,.091,.471,main,.045);
      p.b(0,1.334,-.234,1.19,.119,.575,light,.056);
      p.pillow(0,1.384,-.227,1.144,.084,.562,pale,main,0,0,0,true);
      p.stick([-.518,1.316,.034],[-.518,1.135,.034],.007,cream);
      p.e(-.518,1.065,.037,.126,.154,.127,peach);
      break;
    case 'box':
      p.b(0,.131,0,w,.261,d,'#be7c4d',.023);
      p.b(0,.258,0,.813,.044,.81,'#f8c486',.018);
      for(const side of sides)p.b(side*.406,.317,0,.054,.281,d,main,.021,0,0,-.12*side);
      p.b(0,.199,.447,.55,.091,.034,cream,.015);
      p.b(0,.095,.446,.35,.064,.026,deep,.012);break;
    case 'litter':
      p.b(0,.056,0,w,.111,d,pale,.053);
      p.surface='stone';
      p.b(0,.111,0,w-.127,.019,d-.127,'#dfc7a7');
      p.surface='glaze';
      for(const side of sides)p.b(.475*side,.11,0,.08,.222,d,light,.039);
      p.b(0,.101,-.418,w,.214,.077,main,.03);
      p.surface='stone';
      for(let i=0;i<36;i++)p.e(.667*(rnd(i)-.5),.124,.645*(rnd(i*4.5)-.5),.035,.02,.035,'#fff1c9');
      break;
    case 'aquarium':
      p.surface='wood';
      p.b(0,.244,0,w,.488,d,main,.042);
      for(const s of sides){
        p.b(w*s*.234,.261,d*.503,w*.439,.338,.019,light,.007);
        p.surface='metal';
        p.e(.086*s,.268,d*.527,.049,.049,.037,brass);p.surface='wood';
      }
      p.surface='water';
      p.b(0,.828,-d*.439,w-.052,.652,.043,'#5296a7',.016);
      p.b(0,1.09,0,w-.05,.013,d-.071,'#84d4df');
      p.surface='glaze';
      p.b(0,1.174,-.016,w,.075,d,light,.028);
      p.b(0,.485,0,w,.048,d,pale,.02);
      for(const x of sides)for(const z of sides)p.b(x*(w*.5-.032),.821,z*(d*.5-.03),.034,.637,.033,light,.01);
      // Clear glass is a second, translucent pass. The fish and the
      // plants have real depth inside the tank, including from the side.
      const pane=new Craft(mats);
      pane.b(0,.811,0,w-.067,.611,d-.052,'#9bdeed',.025);
      const glass=pane.group();
      glass.children[0].material=mats.glass;
      glass.children[0].renderOrder=2;
      ornaments.push(glass);
      p.surface='matte';
      for(let i=0;i<32;i++)p.e(-.518+i%11*.106,.524+.014*rnd(i),.18-Math.floor(i/11)*.183,.136,.083,.122,i%2?cream:i%3?light:'#ddb16c');
      p.surface='leaf';
      for(let i=0;i<14;i++)p.e((i%2?-.456:.443)+.079*Math.sin(2.51*i),.62,
        -.096+.152*Math.cos(4*i),.065,.226+.359*rnd(i),.051,i%2?'#98d9a1':'#82b888',0,0,.25*Math.sin(i));
      for(const x of sides){
        const fish=new Craft(mats,'glaze');
        const tint=x<0?'#ff952b':'#f07445';
        fish.e(0,0,0,.227,.126,.089,tint,0,0,0,true);
        fish.e(-.04,.041,0,.082,.076,.017,cream,0,0,.514);
        for(const s of sides){
          fish.e(.051,.019,.04*s,.025,.026,.017,dark);
          fish.e(.055,.022,.048*s,.008,.008,.006,'#fffdf3');
          fish.e(-.027,-.022,.042*s,.096,.026,.022,'#ffd38d',0,.36*s,.31);
          fish.e(-.11,s*.023,0,.114,.068,.024,cream,0,0,s*.61);
        }
        addMoving(fish,'fish',.268*x,.831+x*.108,x*.082);
      }
      for(let j=0;j<5;j++){
        const bubble=new Craft(mats,'glaze');
        bubble.e(0,0,0,.026,.03,.026,'#dbfaf7');
        addMoving(bubble,'bubble',-.344+.047*Math.sin(j),.542+j*.107,.129);
      }
      break;
    case 'ball':case 'wool':{
      // A moving sphere pivots at its centre. The contact shadow belongs
      // to its stationary floor frame. Bake all the windings in one mesh.
      const wool=item.type==='wool',skin=new Craft(mats,wool?'cloth':'glaze');
      const diameter=h-(wool?.011:.004);
      skin.e(0,0,0,diameter,diameter,diameter,main,0,0,0,true);
      const wire=new T.TorusGeometry(.5,.017,5,28);
      const normal=new T.Vector3(),angle=new T.Quaternion(),up=new T.Vector3(0,0,1);
      const tint=new T.Color(),edge=new T.Color(light),highlight=new T.Color(pale);
      for(let i=0;i<(wool?6:2);i++){
        normal.setFromSphericalCoords(1,.59+i*.443,.71+i*2.39);
        angle.setFromUnitVectors(up,normal);
        const strands=wool?2:1,r=h*.5-(wool?.0055-.00051*i:.0025);
        for(let j=-strands;j<=strands;j++){
          const offset=j*(wool?.0112:.009);
          const span=2*Math.sqrt(r*r-offset*offset);
          const thread=wool?j===-2?deep:j===2?tint.set(light).lerp(highlight,.66):
            tint.set(main).lerp(edge,.16+.56*rnd(i*31+j)):j===0?pale:i===0?deep:light;
          skin.cast(wire,offset*normal.x,offset*normal.y,offset*normal.z,
            span,span,wool?.34:.26,thread,0,0,0,0,angle);
        }
      }
      wire.dispose();
      const spindle=skin.group();
      spindle.name='rolling';spindle.position.y=h/2;
      ornaments.push(spindle);
      break;
    }
    case 'plant':pot(p,0,0,0,1.194,main);break;
    case 'flower':
      p.surface='glaze';
      p.b(0,.126,0,w,.25,d,main,.038);
      p.b(0,.22,0,w+.04,.083,d+.045,light,.029);
      p.surface='stone';
      p.b(0,.261,0,w-.084,.012,d-.077,dark);
      p.surface='leaf';
      for(let i=0;i<7;i++){
        const x=-.487+i*.161,y=.377+.123*rnd(i),z=.093*Math.cos(3*i);
        p.stick([x,.24,z],[x,y,z],.016,'#729958');
        daisy(p,x,y,z,.11,i%2?pale:light,honey,true);
      }break;
    case 'lamp':
      p.c(0,.056,0,.398,.11,.398,deep,.78);
      p.surface='metal';
      p.c(0,.68,0,.056,1.256,.056,wood);
      p.surface='lit';
      p.e(0,1.23,0,.272,.314,.272,'#fffed9');
      p.surface='cloth';
      p.c(0,1.344,0,.618,.364,.618,light,.547,32);
      p.ring(0,1.166,0,.61,.61,.026,cream);
      for(let i=0;i<11;i++)p.e(.24*Math.sin(i*.574),1.329,.24*Math.cos(i*.574),.05,.05,.045,cream);
      break;
    case 'hammock': {
      // Low cot: both ends of a fabric sling are stitched to the frame.
      // The edges stay anchored while the middle yields to an animal.
      const sling=new Craft(mats,'sling');
      const sag=(x,z)=>.255+.157*(x/.756)**2+.043*(z/.467)**4;
      const cloth=new T.PlaneGeometry(1.512,.934,32,18);
      cloth.rotateX(-Math.PI/2);
      const pos=cloth.attributes.position;
      for(let i=0;i<pos.count;i++)pos.setY(i,sag(pos.getX(i),pos.getZ(i)));
      cloth.computeVertexNormals();
      sling.cast(cloth,0,0,0,1,1,1,light);
      cloth.dispose();
      for(const a of sides){
        const x=.78*a;
        p.stick([x,.426,-.511],[x,.426,.511],.043,wood);
        for(const b of sides){
          const z=b*.48;
          p.stick([.871*a,.055,z],[.782*a,.49,z],.052,wood);
          p.e(.87*a,.041,z,.14,.085,.145,deep);
          p.e(.782*a,.484,z,.14,.106,.134,honey);
          for(let i=0;i<8;i++)p.c(a*(.862-i*.01),.081+i*.042,z,.113,.021,.113,i%2?cream:light,1,10);
        }
        for(let i=-7;i<8;i++)p.stick([x-.058*a,.414,i*.06],[x+.037*a,.46,i*.06],.012,pale);
        for(let j=-13;j<13;j++){
          const x0=j*.058,x1=(j+1)*.058,z=.467*a;
          sling.stick([x0,sag(x0,z),z],[x1,sag(x1,z),z],.021,main);
          sling.stick([x0,sag(x0,z*.864)+.006,z*.864],[x1,sag(x1,z*.864)+.006,z*.864],.012,pale);
          if(j%2===0)sling.stick([x0,sag(x0,z),z],[x0-.012,sag(x0,z)-.073,z*1.026],.012,j%4?pale:main);
        }
        p.stick([-.85,.084,.39*a],[.85,.084,.39*a],.033,deep);
        p.surface='leaf';
        for(let j=-4;j<=4;j++){
          const z=.1*j;
          p.e(x+.06*a,.435+.044*Math.sin(j),z,.094,.088,.15,j%2?'#8bb16b':'#7ca054',.32*j,0,.21*j);
          if(j%3===0)daisy(p,x+.075*a,.5,z,.115,j?cream:pale,honey);
        }
        p.surface='wood';
      }
      addMoving(sling,'hammock',0,0,0);
      break;
    }
    case 'tent':
      p.b(0,.052,0,w,.102,d,light,.046);
      for(const s of sides){
        p.b(.389*s,.673,0,.06,1.496,d,main,.024,0,0,.544*s);
        for(const z of sides)p.stick([.812*s,.08,z*.685],[-.192*s,1.634,z*.685],.039,wood);
        for(let i=0;i<5;i++)p.e(.389*s,.71,-.52+.266*i,.109,.134,.127,pale);
      }
      daisy(p,0,1.311,.73,.138,cream,honey,true);break;
    case 'bath':
      p.surface='stone';
      p.c(0,.135,0,w*.938,.256,d*.94,light,1,28);
      p.surface='water';
      p.e(0,.265,0,w*.932,.061,d*.936,'#69b7c2',0,0,0,true);
      p.surface='stone';
      for(let i=0;i<16;i++)p.e(.779*Math.sin(i*.393),.25,.645*Math.cos(i*.393),.324,.176,.215,i%2?'#b3b4ae':'#e8d6b1',0,i*.393);
      for(let i=0;i<3;i++){
        p.surface='leaf';
        p.e(.38*Math.cos(i*1.73),.306,.34*Math.sin(i*1.73),.287,.022,.27,'#76a84c');
        daisy(p,-.345+.34*i,.305,.166*Math.cos(3*i),.106,i%2?cream:'#ef95a3',honey);
      }
      break;
    case 'round':case 'rug':case 'mat':
      p.surface='pile';
      if(item.type==='round'){
        p.c(0,.008,0,w,.016,d,main,1,42);
        for(const t of [.71,.89,.95])p.ring(0,.016,0,w*t,d*t,.006,pale);
        for(let j=0;j<10;j++)daisy(p,.831*Math.sin(j*.628),.017,.831*Math.cos(j*.628),.061,pale,deep);
        break;
      }
      p.b(0,.006,0,w,.012,d,main);
      p.b(0,.013,0,w-.093,.003,d-.09,pale);
      p.b(0,.016,0,w-.118,.003,d-.115,main);
      for(const sign of sides){
        for(let i=0;i<w*9;i++){
          const x=.052-w/2+i/9;
          p.b(x,.012,(d/2+.029)*sign,.035,.009,.07,pale,0,0,.107*Math.cos(i));
          p.b(x,.018,(d/2-.124)*sign,.052,.002,.052,light,0,0,.784);
        }
      }
      for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
        const a=.103*Math.min(1,w/2);
        p.b(i*w*.167,.019,j*d*.227,a,.002,a,(i+j)%2?light:deep,0,0,.785);
      }
      break;
  }
  const root=p.group();
  supportPlanter(root,mats,item);
  if(ornaments.length)root.add(...ornaments);
  root.position.set(item.x,item.y||0,item.z);
  root.rotation.y=item.q*Math.PI/2;
  root.userData.item=item.id;
  return root;
}
