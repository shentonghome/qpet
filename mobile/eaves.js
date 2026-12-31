import * as T from '../renderer/three.js';
import {Craft,daisy} from './craft.js';

// Lift-off roof of a small painted wooden house. All the joinery, shutters
// and panes share one draw. Its cutaway moves in house space, independently
// of aspect ratio and camera rotation.
const H=globalThis.QPetHabitat;
const pine='#a46542',cream='#fff4d8',honey='#efb04a',copper='#bd744e',dark='#553533';
const pi=Math.PI;
function profile(p,x,y,z,points,depth,col,turn=0){
  const s=new T.Shape(points.map(([a,b])=>new T.Vector2(a,b)));
  s.closePath();
  const form=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false});
  form.translate(0,0,-depth/2);
  p.cast(form,x,y,z,1,1,1,col,0,turn);
  form.dispose();
}
function triangle(p,x,y,z,half,height,depth,col,turn=0){
  profile(p,x,y,z,[[-half,0],[half,0],[0,height]],depth,col,turn);
}
function shutters(p,cat,closed){
  for(const {x,z,nx,nz,w} of H.windows){
    const a=nx!==0,dx=nz,dz=-nx;
    const ledge=(u,y,v,b,h,d,col,r=0)=>p.b(x+u*dx-v*nx,y,z+u*dz-v*nz,a?d:b,h,a?b:d,col,r);
    const paint=cat?'#40817a':'#6d8d9e',trim=cat?'#315e62':'#446577';
    closed.surface='pane';
    closed.b(x-.18*nx,1.692,z-.18*nz,a?.015:w,1.29,a?w:.015,'#edbc7a');
    p.surface='wood';
    for(const s of [-1,1]){
      const u=s*(w*.5+.159);
      ledge(u,1.72,.259,.281,1.292,.068,trim,.023);
      for(let j=0;j<8;j++)ledge(u,1.184+j*.143,.311,.251,.118,.045,paint);
      for(let j=0;j<2;j++)ledge(u,1.319+j*.821,.345,.28,.035,.046,cream);
    }
    ledge(0,2.43,.289,w+.662,.113,.298,cream,.023);
    ledge(0,1.03,.263,w+.239,.085,.294,pine,.013);
    if(nz<0||nx>0){
      ledge(0,.918,.387,w*.87,.244,.283,cat?'#78a897':'#ba6240',.031);
      ledge(0,1.023,.399,w*.91,.073,.307,cream,.009);
      for(let i=-4;i<=4;i++){
        const u=i*w*.09,x0=x+u*dx-.432*nx,z0=z+u*dz-.432*nz;
        const y=1.078+.047*Math.sin(i*3.547+x);
        p.surface='leaf';
        p.e(x0,y,z0,.284,.192,.233,i%2?'#74914e':'#8ba45f');
        daisy(p,x0,y+.084,z0,.104,i%3?'#ffac90':'#fff1c0',honey);
      }
    }
  }
}
function lantern(p,x,y,z){
  p.surface='metal';
  p.stick([x,y+.227,z-.182],[x,y+.225,z],.018,dark);
  p.c(x,y+.16,z,.297,.16,.297,dark,.31,6);
  p.c(x,y-.164,z,.21,.086,.217,dark,.89,6);
  p.surface='bulb';
  p.c(x,y-.018,z,.191,.256,.191,'#ffce78',1.29,6);
}
function gate(p,cat,frameBatch){
  // Contrasting double door with soft corners and individual glazed panes.
  const base=cat?'#467d70':'#9f5137',frame=cat?'#2b645c':'#773b30';
  p.surface='wood';
  p.b(0,1.33,3.55,2.19,2.664,.168,frame);
  for(const s of [-1,1]){
    p.surface='wood';
    const x=s*.492;
    p.b(x,1.235,3.665,.958,2.438,.096,base,.043);
    p.b(x,.604,3.715,.756,.869,.061,frame,.022);
    p.b(x,.604,3.746,.671,.779,.048,base,.027);
    p.surface='pane';
    p.b(x,1.718,3.724,.706,.972,.047,'#ffe7a1');
    p.surface='wood';
    p.b(x,1.718,3.76,.036,1.026,.041,cream);
    p.b(x,1.718,3.76,.773,.043,.041,cream);
    frameBatch.surface='wood';
    frameBatch.b(s*1.127,1.39,3.665,.18,2.83,.242,cream,.035);
    p.surface='metal';
    p.e(.113*s,1.159,3.795,.14,.14,.123,honey);
    p.surface='wood';
    lantern(frameBatch,s*1.527,1.91,3.896);
  }
  frameBatch.surface='stone';
  for(let i=0;i<3;i++)frameBatch.b(0,.17-i*.074,3.73+i*.218,cat?2.69+i*.31:4.14+i*.39,.126,.446,
    i%2?'#e8ca98':'#ffddb1',.027);
}
function porch(p,cat){
  // Cat house has a high balcony. The dog house has a broad sheltered
  // veranda, low rail and striped awning over the garden entrance.
  const w=cat?4.63:11.147,d=cat?.849:1.514;
  p.surface='wood';
  for(const x of cat?[-1.968,1.968]:[-5.26,-2.11,2.11,5.26]){
    p.b(x,cat?1.447:1.364,3.51+d,.198,cat?2.794:2.628,.192,cream,.019);
    for(const y of [.224,2.547])p.b(x,y,3.51+d,.312,.372,.293,pine,.036);
    for(const y of [.423,2.346])p.b(x,y,3.51+d,.35,.074,.332,honey,.011);
    for(const s of [-1,1])p.stick([x,2.052,3.51+d],[x+s*.392,2.53,3.51+d],.059,pine);
  }
  p.b(0,2.653,3.51+d,w,.182,.224,pine,.027);
  if(cat){
    p.b(0,2.818,3.597+d*.5,w,.16,d+.274,cream,.041);
    p.b(0,3.201,3.611+d,w-.12,.095,.123,'#3f7571',.023);
    for(let j=-10;j<=10;j++)p.b(.208*j,3.031,3.606+d,.055,.338,.081,cream);
    for(const s of [-1,1]){
      const x=s*(w/2-.13);
      p.b(x,3.049,3.61+d,.127,.383,.136,pine);
      p.e(x,3.28,3.61+d,.19,.159,.19,honey);
    }
  }else{
    p.b(0,.16,3.51+d*.5,w,.185,d+.195,'#c4814d',.035);
    for(const s of [-1,1]){
      p.b(s*3.949,2.827,4.298,3.53,.192,2.014,'#743832',.027,.184);
      for(let j=0;j<11;j++){
        const tint=j%2?'#b9553d':'#df7a48',x=s*(2.395+j*.314);
        p.b(x,2.929,4.298,.311,.08,2.067,tint,0,.184);
        p.e(x,2.689,5.256,.314,.211,.103,tint);
      }
      p.b(s*2.113,1.448,5.025,.352,2.61,.329,'#8d4c34',.028);
      p.stick([s*2.1,1.859,5.106],[s*1.222,2.638,5.106],.101,cream);
      p.b(s*2.1,.399,5.028,.525,.571,.511,'#b86f45',.031);
      p.b(s*3.686,.961,3.509+d,3.231,.097,.194,cream,.029);
      for(let j=0;j<13;j++)p.b(s*(2.243+j*.24),.595,3.51+d,.113,.734,.083,cream,.017);
      p.b(s*3.686,.416,3.514+d,3.148,.084,.14,pine);
    }
  }
}
function gable(p,x,y,z,half,rise,depth,paint,tile,ridge){
  const slope=Math.atan2(rise,half),span=Math.hypot(half,rise);
  p.surface='wall';triangle(p,x,y,z,half,rise,depth,paint);
  for(const s of [-1,1]){
    const mid=x+s*half*.5;
    p.surface='slate';
    p.b(mid,y+rise*.5+.117,z,span+.396,.183,depth+.491,tile,.057,0,0,-s*slope);
    p.surface='wood';
    for(const e of [-1,1])p.b(mid,y+rise*.5+.044,z+e*(.253+depth*.5),span+.437,.163,.133,cream,.037,0,0,-s*slope);
    p.b(x+s*(half+.035),y+.017,z,.133,.168,depth+.55,pine,.017);
  }
  p.c(x,y+rise+.155,z,.258,depth+.69,.258,ridge,1,11,Math.PI/2);
}
// A pair of steep slate ridges with a copper valley between them. This
// silhouette carries round to the back even with a full layer of snow.
function moonLoft(p,paint,roof,ridge){
  const y=2.755,z=-1.919,d=12.422;
  const points=[[-3.37,0],[-2.143,3.431],[-.59,2.463],[.59,2.463],[2.143,3.431],[3.37,0]];
  p.surface='wall';profile(p,0,y,z,points,d,paint);
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[u,v]=points[i],x=(a+u)/2,h=y+(b+v)/2;
    const r=Math.atan2(v-b,u-a),length=Math.hypot(v-b,u-a);
    p.surface='slate';
    p.b(x,h+.126,z,length+.213,.168,d+.405,i===3?ridge:roof,0,0,0,r);
    p.surface='wood';
    for(const s of [-1,1]){
      p.b(x,h+.058,z+s*(d*.5+.21),length+.26,.192,.114,ridge,0,0,0,r);
      p.b(x,h+.025,z+s*(d*.5+.275),length+.23,.13,.067,cream,0,0,0,r);
    }
  }
  for(const s of [-1,1]){
    const x=s*2.144;
    p.c(x,6.329,z,.257,d+.603,.257,ridge,1,12,pi/2);
    // Recessed triangular shutters with a slim outline in aged brass.
    for(const side of [-1,1]){
      const f=z+side*(d*.5+.031);
      profile(p,x,4.891,f,[[-.541*s,0],[.292*s,0],[0,.996]],.069,ridge);
      profile(p,x,4.975,f+side*.048,[[-.388*s,0],[.191*s,0],[0,.646]],.046,'#dc8750');
    }
  }
  // A dark enamel rose window and its brass moon. The inlay gets its
  // light from the same material as the two little porch lanterns.
  for(const s of [-1,1]){
    const front=z+s*(d*.5+.065),cy=4.16;
    p.surface='wood';
    p.c(0,cy,front,2.016,.156,2.016,ridge,1,32,pi/2);
    p.c(0,cy,front+.094*s,1.86,.05,1.86,honey,1,32,pi/2);
    p.c(0,cy,front+.127*s,1.68,.033,1.68,'#183953',1,32,pi/2);
    p.surface='bulb';
    const arc=[];
    for(let i=0;i<=20;i++){
      const a=1.314+i*(2*pi-3.09)/20;
      arc.push([s*.655*Math.cos(a),.655*Math.sin(a)]);
    }
    const [ax,ay]=arc[0],[bx,by]=arc.at(-1);
    for(let i=1;i<14;i++){
      const t=i/14,k=1-t;
      arc.push([bx*k*k+ax*t*t-.993*k*t*s,by*k*k+ay*t*t-.471*k*t]);
    }
    profile(p,0,cy,front+s*.158,arc,.036,'#ffb737');
    profile(p,.345*s,cy+.213,front+s*.173,[[0,.272],[.058,.073],[.221,0],[.058,-.06],
      [0,-.27],[-.058,-.06],[-.221,0],[-.058,.073]],.036,'#ffdd84');
    p.surface='wood';
    p.b(0,3.238,front+.171*s,2.489,.155,.472,ridge,.025);
    for(const side of [-1,1])p.b(side*.911,3.106,front+.159*s,.106,.29,.218,pine);
  }
  for(const s of [-1,1]){
    const x=1.879*s;
    p.surface='wood';p.b(x,3.952,4.334,.888,1.339,.132,ridge);
    p.surface='pane';p.b(x,3.952,4.406,.697,1.161,.071,'#ffdb83');
    p.surface='wood';p.b(x,3.952,4.461,.067,1.195,.046,cream);
    p.b(x,4.093,4.46,.761,.077,.053,cream);
    p.b(x,3.389,4.52,1.046,.204,.289,copper);
    p.surface='leaf';
    for(let i=-2;i<=2;i++)p.e(x+i*.176,3.524+.063*(i%2),4.524,.258,.227,.265,i%2?'#9eb961':'#628449');
  }
}
function lodge(p,paint,roof,ridge,angle,height){
  // A full-width low ridge with a shallow cross-gable resting on the
  // veranda pillars. Its entrance projects beyond the main eaves.
  gable(p,0,2.666,1.361,2.894,2.531,7.206,paint,roof,ridge);
  p.surface='wood';
  p.b(0,2.698,5.169,5.647,.252,.308,ridge,.017);
  for(const s of [-1,1]){
    p.b(s*1.479,3.297,5.034,.134,1.192,.18,pine);
    p.b(s*1.742,3.045,5.053,.112,.827,.19,cream,0,0,0,-s*.721);
  }
  const y=3.704;
  p.c(0,y,5.016,1.942,.154,1.942,ridge,1,32,pi/2);
  p.c(0,y,5.101,1.75,.073,1.75,cream,1,32,pi/2);
  p.surface='bulb';p.c(0,y,5.154,1.545,.064,1.545,'#ff9631',1,32,pi/2);
  p.surface='wood';
  p.e(0,y-.182,5.203,.837,.647,.123,dark);
  for(let j=0;j<4;j++){
    const a=(j-1.5)*.682;
    p.e(.534*Math.sin(a),y+.579*Math.cos(a)-.039,5.206,.267,.338,.11,dark,0,0,-a);
  }
  // Long, inset roof lights follow the roof pitch. Their mullions remain
  // legible when the room is viewed as a tiny object on a phone.
  for(const s of [-1,1]){
    const x=s*5.672,z=.83,base=2.826+height*(4.12-z)/6.12;
    const rail=(dx,dz,h,w,d,t,col)=>p.b(x+dx,base-dz*Math.sin(angle)+h*Math.cos(angle),
      z+dz*Math.cos(angle)+h*Math.sin(angle),w,t,d,col,0,angle);
    p.surface='wood';rail(0,0,.168,3.296,1.641,.142,ridge);
    p.surface='pane';rail(0,0,.248,3.029,1.367,.059,'#ffbe6f');
    p.surface='wood';
    for(let i=-2;i<=2;i++)rail(i*.746,0,.292,i===-2||i===2?.12:.082,1.434,.081,cream);
    rail(0,0,.293,3.007,.071,.079,cream);
    for(const d of [-1,1])rail(0,d*.663,.294,3.107,.092,.088,cream);
  }
  p.surface='wood';
}
export function envelope(mats,kind,loft=false){
  const cat=kind!=='dog';
  const roof=cat?'#438381':'#bc583d',ridge=cat?'#275660':'#803f32',paint=cat?'#ffe4b5':'#eab777';
  const p=new Craft(mats,'wood');
  p.distant=true;
  const height=cat?2.34:1.69,run=6.12,span=Math.hypot(height,run),angle=Math.atan2(height,run);
  // Wide eaves, parallel ridge cap and stepped hip flashing.
  p.b(0,2.768,-2,16.96,.238,11.43,pine);
  for(const s of [-1,1]){
    triangle(p,8.389*s,2.774,-2,5.6,height,.14,paint,pi/2);
    p.surface='slate';
    p.b(0,2.826+height*.5,-2+run*.5*s,17.661,.235,span+.198,roof,.036,s*angle);
    p.surface='wood';
    p.b(0,2.723,-2+run*s,17.724,.183,.165,cream,.039);
    for(const side of [-1,1])p.b(side*8.831,2.789+height*.5,-2+s*run*.5,.127,.166,span+.235,cream,.015,s*angle);
    for(let i=-11;i<=11;i++)p.b(i*.738,2.578,-2+s*5.727,.129,.196,.657,pine,0,.216*s);
    p.c(8.474*s,cat?3.572:3.393,-2,cat?1.055:.733,.12,cat?1.055:.733,ridge,1,29,0,0,pi/2);
    p.surface='pane';
    p.c(8.548*s,cat?3.572:3.393,-2,cat?.87:.587,.063,cat?.87:.587,'#ffdc83',1,29,0,0,pi/2);
    p.surface='wood';
  }
  p.c(0,2.888+height,-2,.339,17.92,.339,ridge,1,15,0,0,pi/2);
  if(cat)moonLoft(p,paint,roof,ridge);
  else lodge(p,paint,roof,ridge,angle,height);
  if(cat){
    // Two small reading-room dormers with little flower ledges.
    for(const s of [-1,1]){
      const x=s*5.64;
      p.surface='wood';
      p.b(x,3.71,1.427,1.879,1.295,2.557,paint,.043);
      gable(p,x,4.344,1.487,1.052,.952,2.657,cream,'#518977',ridge);
      p.surface='pane';p.b(x,3.861,2.738,1.25,.84,.072,'#ffd375');
      p.surface='wood';
      for(const i of [-1,0,1])p.b(x+.603*i,3.838,2.784,.081,.887,.092,cream);
      p.b(x,3.873,2.791,1.25,.072,.087,cream);
      p.b(x,3.402,2.826,1.532,.132,.274,ridge,.034);
    }
  }
  const chimney={x:1.134,z:-5.983,y:cat?6.52:5.436};
  const {x,z,y}=chimney;
  p.surface='stone';
  p.b(x,(y+3.165)*.5,z,.807,y-3.165,.757,'#a3614c',.047);
  for(let j=0;j<13;j++)for(const s of [-1,1]){
    const h=y-.318-.172*j;
    p.b(x+(j%2?.133:-.139),h,z+.38*s,.467,.136,.041,j%3?'#c37c5d':'#d98d66',.011);
    p.b(x+.405*s,h,z+(j%2?-.1:.1),.037,.136,.438,j%3?'#ba6744':'#d7a282',.012);
  }
  p.b(x,y-.093,z,1.023,.218,.961,'#f8d9b7',.031);
  p.b(x,y+.023,z,.621,.047,.559,'#53362a');
  // The gables and chimney move up together. Door, porch and ground-floor
  // shutters stay at street level. Keep a separate drawn facade so the eye
  // camera and a flying plane can actually see through the glazed openings.
  const closed=new Craft(mats,'wood'),doors=new Craft(mats,'wood');
  if(loft){
    shutters(p,cat,closed);
    for(const batch of [p,closed])for(let i=1;i<batch.p.length;i+=3)batch.p[i]+=H.blueprint.height;
    chimney.y+=H.blueprint.height;
    p.surface='wood';
    for(const side of [-1,1]){
      p.b(0,2.927,-2+side*5.61,17.074,.193,.233,cream,.025);
      p.b(8.401*side,2.927,-2,.232,.193,11.378,cream,.025);
      p.b(0,2.812,-2+side*5.61,17.133,.081,.286,pine);
      p.b(8.401*side,2.812,-2,.286,.081,11.433,pine);
      if(!cat)p.b(side*2.584,4.34,4.875,.144,3.18,.163,cream,.024);
    }
  }
  shutters(p,cat,closed);gate(doors,cat,p);porch(p,cat);
  const group=p.group();
  for(const [batch,name] of [[closed,'windows'],[doors,'gate']]){
    for(const mesh of [...batch.group().children]){mesh.userData.closedFacade=name;group.add(mesh);}
  }
  // A single cut plane lifts the roof from front to back. The near wall
  // is already open by the time the player can see the floor beneath it.
  const source=mats.china;
  const mat=new T.ShaderMaterial({vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,
    // Use the same program as the furniture, but keep the moving roof cut
    // local to this material. The light and weather uniforms remain shared.
    uniforms:{...source.uniforms,houseShell:{value:1}},vertexColors:true,toneMapped:false});
  for(const mesh of group.children){
    mesh.material=mat;
    mesh.geometry.addEventListener('dispose',()=>mat.dispose());
  }
  group.visible=false;
  return {group,chimney};
}

export function windmill(mats){
  const {x,z,w,d}=H.landmarks[0],p=new Craft(mats,'stone');
  p.c(0,.149,0,1.12,.312,1.12,'#bb8a68',.941,16);
  p.surface='wall';
  p.c(0,1.074,0,1.021,1.724,1.021,'#fff1cc',.693,24);
  p.surface='wood';
  for(let i=0;i<2;i++)p.ring(0,.333+1.504*i,0,1.044-.266*i,1.044-.266*i,.035,pine);
  p.c(0,2.188,0,1.241,.697,1.241,'#bc553c',.121,16);
  p.e(0,2.573,0,.204,.211,.201,honey);
  for(const s of [-1,1]){
    p.b(0,.624,.447*s,.312,.584,.114,pine,.047);
    p.surface='bulb';p.b(0,.727,.509*s,.146,.19,.021,'#ffc678');p.surface='wood';
  }
  p.shadow(0,0,1.748,1.758,.46);
  const obj=p.group(),vanes=new Craft(mats,'wood');
  for(let j=0;j<4;j++){
    const a=j*.5*pi,c=Math.cos(a),s=Math.sin(a);
    const slat=(u,v,b,h,col,z=0)=>vanes.b(c*u-s*v,s*u+c*v,z,b,h,.046,col,.011,0,0,a);
    slat(0,.559,.059,1.101,pine);
    slat(.134,.738,.223,.667,'#fff1c8',-.017);
    for(let i=0;i<5;i++)slat(.142,.414+i*.16,.279,.035,pine,.016);
    slat(.256,.731,.044,.681,pine);
  }
  vanes.c(0,0,0,.297,.212,.297,'#ae5035',1,22,pi/2);
  vanes.e(0,0,.122,.187,.19,.061,honey);
  const rotor=vanes.group();rotor.position.set(0,1.788,.677);
  rotor.userData.effect='wind';obj.add(rotor);
  obj.rotation.y=.608;obj.position.set(x,0,z);
  return {x,z,w,d,h:2.95,obj,rotor};
}
