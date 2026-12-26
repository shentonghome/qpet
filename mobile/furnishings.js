import * as T from '../renderer/three.js';
import {Craft,palette,book,daisy,pot} from './craft.js';
const H=globalThis.QPetHabitat,cream='#fff1cf',wood='#bf7348',peach='#ff9f72',honey='#f5b644',dark='#623c35',brass='#dc9640';
const rnd=i=>.5+.5*Math.sin(i*237.95);
const colors=['#c36448','#e8af4c','#548485','#f2c885','#97505c','#86a897','#6382a9'];
export function makeFurniture(mats,item){
  const finish={
    sofa:'cloth',bed:'wood',nest:'cloth',cushion:'cloth',tent:'cloth',
    wool:'cloth',mat:'cloth',round:'cloth',rug:'cloth',litter:'glaze',ball:'glaze',
    fridge:'glaze',dish:'glaze',water:'glaze',lamp:'glaze',pantry:'glaze',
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
    for(const a of sides)for(const b of sides){
      const x=a*(width*.5-.09),z=b*(depth*.5-.09);
      p.c(x,height/2,z,r*1.82,height,r*1.82,col,1.35,10);
      p.shadow(x,z,r*6,r*6,.37);
    }
  }
  if(info.category!==5)p.shadow(0,0,w*1.55,d*1.66,.35);
  switch(item.type){
    case 'sofa':case 'bench': {
      legs(w,d,.22,.064,deep);
      p.b(0,.24,0,w-.06,.22,d,deep,.1);
      if(item.type==='bench'){
        for(let i=-2;i<=2;i++)p.b(0,h-.07,i*.163,w,.14,.155,main,.028);
        for(const x of sides)p.b(x*(w*.5-.12),.51,-d*.44,.07,.59,.085,deep,.02);
        for(let i=0;i<2;i++)p.b(0,.639+i*.17,-d*.46,w,.155,.088,main,.025);
        break;
      }
      p.b(0,.65,-.34,w-.12,.815,.235,main,.11,-.1);
      for(const x of sides){
        p.b(.444*x,.349,.036,.87,.142,.764,light,.071);
        p.b(.444*x,.73,-.25,.866,.596,.219,light,.1,-.15);
        p.b(.93*x,.44,.024,.19,.52,d+.04,main,.092);
        p.b(.936*x,.684,.02,.222,.14,d+.061,light,.066);
        p.b(.686*x,.618,.038,.374,.421,.252,x<0?cream:pale,.11,-.17,-x*.23,x*.25);
        daisy(p,.67*x,.63,.174,.105,main,honey,true);
        for(let j=-2;j<=2;j++)p.e(.43*x+.128*j,.71,-.139,.021,.022,.017,main);
      }
      break;
    }
    case 'bed': {
      legs(w,d,.22,.081,deep);
      p.b(0,.232,0,w,.231,d,wood,.086);
      p.b(0,.67,-.91,w,.98,.139,main,.069);
      p.b(0,.76,-.831,1.42,.591,.112,light,.055);
      for(const side of sides){
        p.e(.59*side,1.14,-.904,.239,.229,.15,main);
        p.b(.369*side,.588,-.565,.725,.217,.436,cream,.106,-.18,side*.05);
      }
      p.surface='cloth';
      p.b(0,.409,0,w-.046,.188,d-.06,cream,.086);
      p.b(0,.469,.301,w+.029,.11,1.32,light,.054);
      for(let i=-3;i<=3;i++){
        p.b(i*.211,.524,.36,.087,.003,1.05,main);
        for(let j=0;j<3;j++)p.e(i*.211,.529,.05+j*.28,.045,.009,.046,pale);
      }
      p.b(0,.57,-.275,w+.024,.129,.259,pale,.059);
      break;
    }
    case 'nest':case 'cushion': {
      const nest=item.type==='nest';
      p.e(0,h*.5,0,w,h,d,main,0,0,0,true);
      for(let i=0;i<(nest?16:9);i++){
        const a=2*Math.PI*i/(nest?16:9);
        p.e(.385*w*Math.sin(a),nest?.145-.068*Math.cos(a):.07,.371*d*Math.cos(a),
          nest?.287:.261,nest?.26-.05*Math.cos(a):.138,nest?.241:.324,i%2?light:main,0,a);
      }
      p.e(0,.077,0,w*.682,h*.99,d*.64,nest?pale:honey);
      if(nest){
        for(const side of sides){
          p.e(side*.222,.336,-.32,.176,.178,.12,deep);
          p.e(side*.081,.289,-.212,.037,.046,.02,dark);
        }
        p.e(0,.267,-.216,.069,.049,.061,dark);
      }
      break;
    }
    case 'table':
      p.c(0,.335,0,.35,.63,.35,deep,.66);
      p.c(0,.073,0,.795,.115,.795,wood,.78);
      p.c(0,h-.083,0,w-.047,.115,d-.047,deep,1,32);
      p.c(0,h-.036,0,w,.072,d,light,1,40);
      p.ring(0,h+.002,0,1.231,1.231,.01,main);
      p.ring(0,h+.003,0,1.138,1.138,.01,pale);
      break;
    case 'desk':
      legs(w,d,h-.08,.047,deep);p.b(0,h-.055,0,w,.11,d,light,.034);
      for(const a of sides){
        p.b(a*.435,h-.176,0,.84,.14,d-.069,main,.021);
        p.e(a*.435,h-.17,d/2-.025,.082,.08,.061,brass);
      }
      for(let i=0;i<3;i++)p.b(-.675,h+.031+i*.069,-.211,.284,.061,.38,colors[3+i],.012,0,i*.082);
      p.c(.702,h+.082,-.184,.15,.173,.15,pale,1.12);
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
      for(let i=0;i<21;i++){
        p.b(-.657+.065*i,.757,.211,.061,.055,.237,cream,.012);
        if(![2,6].includes(i%7))p.b(-.625+.065*i,.81,.168,.034,.051,.139,dark,.007);
      }
      for(let i=-1;i<2;i++)p.b(i*.109,.071,.21,.059,.09,.175,honey,.027);
      break;
    case 'hearth':
      p.surface='wall';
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
        p.b(-.418,y,.519,.06,height*.617,.062,cream,.028);
      }
      p.b(.115,1.125,.505,.28,.335,.012,'#fffada',0,0,0,-.09);
      for(let i=0;i<3;i++)p.b(.108,1.131-i*.054,.515,.154,.013,.013,deep);
      daisy(p,.155,1.29,.529,.072,'#dc8878',honey,true);
      p.e(-.164,1.417,.489,.096,.096,.044,peach);
      break;
    case 'pantry':
      p.b(0,.47,0,w,.93,d,main,.042);
      for(let i=-1;i<=1;i++){
        p.b(.613*i,.499,.38,.581,.821,.042,light,.02);
        p.b(.613*i,.434,.398,.445,.585,.012,main);
        p.e(.613*i,.803,.416,.074,.074,.073,brass);
      }
      p.b(0,.946,0,w+.024,.108,d+.027,pale,.026);
      p.b(-.183,1.015,0,.729,.045,.44,'#89aeb4',.017);
      p.stick([-.2,1,-.262],[-.2,1.36,-.262],.036,deep);
      p.stick([-.2,1.36,-.262],[-.2,1.36,.073],.035,deep);
      pot(p,.679,1.001,0,.422);break;
    case 'dish':
      p.b(0,.045,0,w,.092,d,main,.037);
      for(let i of sides){
        p.c(.202*i,.098,0,.28,.096,.28,cream,1.23);
        p.c(.202*i,.148,0,.292,.012,.292,i>0?'#8cc5cb':deep);
        if(i<0)for(let j=0;j<7;j++)p.e(-.19+.079*Math.sin(1.15*j),.152,.068*Math.cos(1.15*j),.064,.051,.063,wood);
      }
      break;
    case 'water':
      p.c(0,.096,0,w,.182,d,light,.944,24);
      p.c(0,.189,0,w*.841,.025,w*.841,'#7bc2da',1,24);
      p.c(0,.23,0,.16,.126,.16,pale,.81);
      daisy(p,0,.309,0,.135,pale,honey);break;
    case 'tree':
      p.b(0,.046,0,w,.091,d,light,.04);
      // A staircase around the *outside* of the posts. Keep a clear
      // vertical shaft above each tread instead of stacking solid boards.
      for(const side of sides){
        const x=.389*side;
        p.c(x,.694,-.324,.155,1.244,.155,'#b18055');
        for(let i=0;i<22;i++)p.c(x,.134+i*.054,-.324,.163,.039,.163,'#f0c88b',1,11);
        const y=side>0?.748:.39;
        p.c(x,y*.5,.296,.166,y,.166,'#d29a67');
        for(let i=.123;i<y;i+=.049)p.c(x,i,.296,.176,.036,.176,'#f8d4a4',1,12);
      }
      p.surface='cloth';
      p.b(-.322,.393,.298,.609,.089,.476,main,.044);
      p.b(.316,.764,.294,.608,.091,.471,main,.045);
      p.b(0,1.334,-.234,1.19,.119,.575,light,.056);
      p.e(0,1.391,-.228,1.123,.069,.561,pale,0,0,0,true);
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
      p.b(0,.111,0,w-.127,.019,d-.127,'#dfc7a7');
      for(const side of sides)p.b(.475*side,.11,0,.08,.222,d,light,.039);
      p.b(0,.101,-.418,w,.214,.077,main,.03);
      for(let i=0;i<36;i++)p.e(.667*(rnd(i)-.5),.124,.645*(rnd(i*4.5)-.5),.035,.02,.035,'#fff1c9');
      break;
    case 'aquarium':
      p.surface='wood';
      p.b(0,.244,0,w,.488,d,main,.042);
      for(const s of sides){
        p.b(w*s*.234,.261,d*.503,w*.439,.338,.019,light,.007);
        p.e(.086*s,.268,d*.527,.049,.049,.037,brass);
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
    case 'ball':case 'wool':
      p.e(0,h/2,0,w,h,d,main,0,0,0,true);
      for(let i=0;i<(item.type==='wool'?8:2);i++){
        const a=i*.32;
        const loop=new Craft(mats);
        loop.ring(0,0,0,w*1.012,d*1.012,.006,i%2?deep:pale);
        const child=loop.group();child.rotation.set(a,.28,i*.71);child.position.y=h/2;
        // Shared centre allows all the windings to roll as one.
        ornaments.push(child);
      }
      break;
    case 'plant':pot(p,0,0,0,1.194,main);break;
    case 'flower':
      p.b(0,.126,0,w,.25,d,main,.038);
      p.b(0,.22,0,w+.04,.083,d+.045,light,.029);
      p.b(0,.261,0,w-.084,.012,d-.077,dark);
      for(let i=0;i<7;i++){
        const x=-.487+i*.161,y=.377+.123*rnd(i),z=.093*Math.cos(3*i);
        p.stick([x,.24,z],[x,y,z],.016,'#729958');
        daisy(p,x,y,z,.11,i%2?pale:light,honey,true);
      }break;
    case 'lamp':
      p.c(0,.056,0,.398,.11,.398,deep,.78);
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
      p.c(0,.135,0,w*.938,.256,d*.94,light,1,28);
      p.e(0,.265,0,w*.932,.061,d*.936,'#69b7c2',0,0,0,true);
      for(let i=0;i<16;i++)p.e(.779*Math.sin(i*.393),.25,.645*Math.cos(i*.393),.324,.176,.215,i%2?'#b3b4ae':'#e8d6b1',0,i*.393);
      for(let i=0;i<3;i++){
        p.e(.43,-.06*i+.303,0,.287,.022,.27,'#76a84c');
        daisy(p,-.345+.34*i,.305,.166*Math.cos(3*i),.106,i%2?cream:'#ef95a3',honey);
      }
      break;
    case 'round':case 'rug':case 'mat':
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
  if(ornaments.length)root.add(...ornaments);
  root.position.set(item.x,0,item.z);
  root.rotation.y=item.q*Math.PI/2;
  root.userData.item=item.id;
  return root;
}
