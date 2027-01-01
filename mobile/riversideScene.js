import {riverEdge} from './riverEdge.js';
import * as T from '../renderer/three.js';
import {Craft,daisy,release} from './craft.js';
import {fishShape,fishPaint} from './tankFish.js';
import {floorMirror,mirrorInputs} from './reflection.js';
import {clamp,smooth,lerp} from '../renderer/math.js';

const {sin,cos,PI}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const waterLevel=.008;
const cream='#ffe2a2',ink='#563c32',cedar='#b5794d';
function managed(mesh){
  mesh.userData.noSun=true;
  mesh.geometry.addEventListener('dispose',()=>mesh.material.dispose());
  return mesh;
}

// Ripples are anchored in house metres. The same reflected scene as the
// floor is distorted by the current, rather than rotating with the camera.
function riverSurface(mats){
  const u=mats.china.uniforms;
  const g=new T.PlaneGeometry(57,4.33,200,16);
  g.rotateX(-Math.PI/2);
  const ps=g.attributes.position;
  for(let i=0;i<ps.count;i++){
    const [a,b]=riverEdge(ps.getX(i));
    ps.setXYZ(i,ps.getX(i),waterLevel,lerp(a,b,1-g.attributes.uv.getY(i)));
  }
  g.computeBoundingSphere();
  const mat=new T.ShaderMaterial({
    toneMapped:false,
    uniforms:{...mirrorInputs(u),sky:u.sky,time:u.time,fall:u.fall,sun:u.sun,wind:u.wind,
      quality:u.quality,splash:{value:new T.Vector4(0,0,-20,0)}},
    vertexShader:`
      varying vec3 river;
      varying vec2 current;
      varying float bank;
      uniform float time;
      uniform vec4 wind;
      void main(){
        vec3 p=position;
        float t=time*(.86+wind.z*.77);
        current=vec2(cos(6.9*p.z-1.24*t+sin(p.x*2.-t)),
                     sin(3.9*p.x-t*1.16+sin(p.z*4.+t*.66)));
        p.y+=.0028*(current.x+current.y);
        river=p;bank=min(uv.y,1.-uv.y)*4.33;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 river;
      varying vec2 current;
      varying float bank;
      uniform float time,sun,quality;
      uniform vec3 sky;
      uniform vec4 fall,splash;
      ${floorMirror}
      float circle(vec2 xy,float r,float w){
        return 1.-smoothstep(0.,w,abs(length(xy)-r));
      }
      void main(){
        vec2 p=river.xz;
        float q=sin(5.4*p.x-1.41*time)*cos(7.17*p.y+.786*time);
        float ripple=sin(31.*p.y-1.271*time+q*1.3+4.*sin(p.x*4.2-.88*time));
        float shore=bank+.06*current.y;
        float depth=smoothstep(-.19,1.53,shore+.4*sin(p.x*.34));
        vec3 gravel=vec3(.578,.66,.37);
        vec3 color=mix(mix(gravel,vec3(.178,.641,.55),smoothstep(-.18,.5,shore)),
          vec3(.035,.292,.362),depth);
        float under=1.-smoothstep(.44,1.,abs(p.x+.22));
        vec2 bend=.005*current+.0017*vec2(q,ripple);
        color*=.84+.24*sun+.037*(q+ripple)-.33*under;
        color*=mix(vec3(.235,.35,.4),sky,.57+.23*sun);
        vec4 echo=floorEcho(river,bend,.21);
        color=mix(color,echo.rgb,.48*echo.a);
        float speck=sin(11.3*p.x+q+7.6*p.y+time*.643);
        float flecks=smoothstep(.69,.998,q)*smoothstep(.37,.88,ripple)*(.38+.62*smoothstep(-.61,.79,speck));
        color+=vec3(1.,.934,.712)*(.11+.56*sun)*flecks*(1.-under);
        float foam=smoothstep(.81,.98,ripple)*(1.-smoothstep(.0,.34,shore));
        color+=vec3(.582,.801,.799)*foam*.4;
        if(quality>.5&&fall.x>.02){
          vec2 cell=floor(p*2.4);
          float a=fract(time*1.95+sin(dot(cell,vec2(5.86,17.92)))*137.);
          color+=vec3(.389,.623,.757)*circle(fract(p*2.4)-.5,.42*a,.043)*(1.-a)*fall.x;
        }
        float age=time-splash.z;
        if(age>0.&&age<1.32){
          vec2 gap=p-splash.xy;
          float r=.016+age*(.34+.24*splash.w);
          float ring=circle(gap,r,.026)+.56*circle(gap,r*.684,.017);
          color+=vec3(.679,.82,.76)*ring*(1.-smoothstep(.02,1.32,age))*splash.w;
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  const water=managed(new T.Mesh(g,mat));
  water.name='The little river';
  return water;
}

// A small summer swarm stays by the actual rushes. The second half of
// the batch is the same insects' broken glints on the river, rather than
// a second reflection pass or lights evaluated by every surface.
function glowWorms(mats){
  const {time,wind}=mats.china.uniforms;
  const positions=[];
  for(let side=0;side<2;side++)for(let i=0;i<27;i++){
    const x=[-5.48,-3.52,-2.04,3.41,5.38,1.84][i%6]+.744*sin(i*2.17);
    positions.push(x,side?-(i+1):i+1,22.27+.873*cos(i*7.34));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const mat=new T.ShaderMaterial({
    uniforms:{time,wind},transparent:true,toneMapped:false,depthWrite:false,
    vertexShader:`
      uniform float time;
      uniform vec4 wind;
      varying vec2 gleam;
      void main(){
        float i=abs(position.y),shadow=step(position.y,0.);
        float phase=1.469*i+time*(1.083+.448*sin(37.91*i));
        vec3 p=position;
        p.xz+=.221*vec2(sin(phase*1.07),cos(phase*.725))+.171*wind.xy*wind.z;
        float pulse=.5+.5*sin(phase*1.77+sin(phase*1.33));
        float light=smoothstep(.08,.99,pulse);
        p.y=.249+.317*(1.+cos(phase*.788))+.068*sin(2.611*phase);
        if(shadow>.5){
          p.y=.022;
          p.x+=.042*cos(time*6.31+i);
          light*=smoothstep(21.6,21.91,p.z)*(.141+.128*abs(cos(3.829*phase)));
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float d=max(1.,-eye.z/length(modelMatrix[0].xyz));
        gl_PointSize=clamp((95.+173.*light)/d,2.,44.);
        gl_Position=projectionMatrix*eye;
        gleam=vec2(light,shadow);
      }`,
    fragmentShader:`
      varying vec2 gleam;
      void main(){
        vec2 p=gl_PointCoord-.5;
        p.y*=1.+gleam.y*2.61;
        float q=dot(p,p);
        float a=(1.-smoothstep(.001,.012,q))*.76+.37*pow(max(0.,1.-4.*q),3.);
        gl_FragColor=vec4(mix(vec3(1.,1.,.586),vec3(.69,.974,.213),smoothstep(.003,.051,q)),a*gleam.x);
        #include <colorspace_fragment>
      }`
  });
  const glow=managed(new T.Points(g,mat));
  glow.frustumCulled=false;glow.visible=false;
  return glow;
}

function arch(p){
  // A slight curve with rails following the actual deck, rather than a
  // horizontal box. Keep the approach open at the boundary of the lawn.
  const y=t=>.076+.66*sin(PI*t),z=t=>21.42+4.43*t;
  p.surface='wood';
  for(const s of [-1,1]){
    const x=s*.613;
    for(const h of [-.083,.471,.26]){
      p.cord(Array.from({length:13},(_,i)=>[x,y(i/12)+h,z(i/12)]),
        h===.471?.047:h===.26?.027:.084,h<0?'#744238':'#b6513d',false,31);
    }
    for(let i=0;i<7;i++){
      const f=i/6;
      p.b(x,y(f)+.184,z(f),.093,.598,.091,'#ad4f3d',.013);
      p.surface='metal';
      p.c(x,y(f)+.504,z(f),.131,.048,.131,'#e1a343',1.1,9);
      p.surface='wood';
      if(i%3===0){
        p.b(x,y(f)/2-.095,z(f),.146,y(f)+.118,.157,'#855642');
        p.surface='bulb';
        p.e(x,y(f)+.591,z(f),.137,.177,.137,'#ffc570');
        p.surface='wood';
      }
    }
  }
  for(let i=0;i<23;i++){
    const f=(i+.5)/23;
    const pitch=-Math.atan(.66*PI/4.43*cos(PI*f));
    p.b(0,y(f)-.04,z(f),1.373,.081,.188/cos(pitch),i%2?'#cf8652':'#dfa056',.011,pitch);
    for(const s of [-1,1])p.e(s*.506,y(f)+.001,z(f),.036,.013,.036,'#895233');
  }
}
function reed(p,x,z,seed){
  p.surface='leaf';
  for(let i=0;i<7;i++){
    const a=seed+i*2.4,r=.031+i*.021;
    const h=.24+.17*sin(6.7*i+seed)+r;
    p.blade([x,-.03,z],[x+sin(a)*r*1.53,h,z+cos(a)*r*1.84],[sin(a),0,cos(a)],.068,
      i%3?'#96ac50':'#688d48','rush');
  }
  for(const i of [-1,1]){
    const h=.53+.118*cos(seed+i*2.73),dx=x+.074*i;
    p.stick([x,0,z],[dx,h,z+.043],.0086,'#98934f');
    p.e(dx,h-.024,z+.043,.044,.192,.044,'#a05e31',0,0,-i*.11);
  }
}
function landing(p,spot){
  const x=spot.x;
  p.surface='wood';
  for(let i=0;i<5;i++){
    const z=21.573+i*.156;
    p.b(x,.017,z,1.351,.088,.151,i%2?'#da995c':'#d49b66',.012);
    for(const s of [-1,1])p.e(x+.483*s,.062,z,.026,.012,.026,ink);
  }
  for(const s of [-1,1]){
    p.c(x+.579*s,.045,22.143,.128,.275,.128,'#885b41');
    p.c(x+.579*s,.171,22.143,.135,.027,.135,'#efc695');
    for(let j=0;j<3;j++)p.ring(x+.579*s,.107+.014*j,22.143,.147,.147,.008,cream);
  }
  // A woven creel and its handle identify a casting spot even with the
  // controls hidden. Keep the approach clear for tiny companions.
  const ax=x+.417,b=21.786;
  p.c(ax,.177,b,.297,.216,.241,'#b2743f',1.05,15);
  p.c(ax,.284,b,.251,.012,.188,ink,1,15);
  for(let i=0;i<6;i++)p.ring(ax,.097+i*.037,b,.321,.254,.009,'#f3bd79');
  p.cord([[ax-.135,.26,b],[ax-.097,.442,b+.043],[ax+.081,.449,b+.029],[ax+.145,.264,b]],.012,cedar);
  p.surface='cloth';p.b(ax+.071,.251,b-.123,.108,.11,.037,'#d9664b',.017);
  p.b(ax+.071,.238,b-.142,.104,.013,.013,cream);
}
function banks(mats,spots){
  const p=new Craft(mats,'stone');
  p.distant=true;
  const rocks=['#a69c87','#7e8277','#bdb198','#8c9795','#a59679'];
  for(let edge=0;edge<2;edge++){
    for(let i=0;i<73;i++){
      const x=-10.129+i*.281;
      if(Math.abs(x)<.72||!edge&&spots.some(s=>Math.abs(x-s.x)<.72))continue;
      const k=1.93*i+edge,z=(edge?25.652:21.781)+sin(k)*.057;
      const r=.382+.133*sin(k*.306);
      p.surface='stone';
      p.e(x,.013,z,r*1.23,r*.62,r*1.08,rocks[i%rocks.length],.132,k);
      p.e(x-.104,.013,z+(edge?-.185:.19),r*.578,.125,r*.591,rocks[(i+3)%5],.114,-k);
      if(i%4===0){
        p.surface='powder';
        p.e(x,r*.297,z,r*.8,.037,r*.68,'#f1f7ff',.041,k);
      }
      if(i%8===0||x< -5.39&&i%3===0)reed(p,x,z+(edge?-.18:.17),k);
    }
  }
  // Beyond the fishing lane the stream widens into two natural pools.
  for(const sign of [-1,1])for(let j=0;j<=60;j++){
    const x=sign*(10.24+j*.304);
    const pair=riverEdge(x);
    for(const [i,bank] of pair.entries()){
      const z=bank+.121*sin(x*4),r=.28+.21*cos(x*3+i*.57);
      if(j%6===1&&r>.2)reed(p,x,z,j);
      p.surface='stone';
      p.e(x,.011,z,.33+r,r*.5,.26+r,rocks[(j+i)%5],.26,j*2.4);
      if(j%13===1){
        p.surface='leaf';
        const d=i?-.4:.4;
        p.e(x,.031,z+d,.54,.026,.5,'#85ba55');
        daisy(p,x,.064,z+d,.22);
      }
    }
  }
  // Clumps of floating lily leaves stay out of the casting lanes.
  reed(p,-2.974,22.18,11);reed(p,-3.155,22.49,12);
  for(const [x,z] of [[-6.71,22.66],[-3.53,24.97],[2.05,22.54],[6.72,24.8],[8.33,22.46]]){
    p.surface='leaf';
    for(let i=0;i<6;i++){
      const r=.293+.122*cos(i),dx=x+cos(i*2.4)*i*.127,dz=z+sin(i*2.4)*i*.09;
      p.e(dx,.021+i*.002,dz,r,.038,r*.862,i%2?'#799e4d':'#58965a',0,1.31*i);
    }
    for(let i=0;i<9;i++){
      const a=i*PI/4.5;
      p.e(x+.06*sin(a),.104,z+.06*cos(a),.067,.08,.154,i%2?'#ffc2bc':'#fff9eb',-.61,a);
    }
    p.e(x,.108,z,.084,.087,.084,'#f7c04e');
  }
  // A folded gingham cloth and flask on the far bank. No clickable
  // furniture occupies the safety strip in front of the water.
  p.surface='cloth';
  p.b(2.07,.015,26.119,1.738,.045,.83,'#f4b28a',.013);
  for(let i=-5;i<=5;i++)p.b(2.07+i*.15,.039,26.119,.044,.006,.793,'#fbdab3');
  for(let i=-2;i<=2;i++)p.b(2.07,.042,26.119+i*.153,1.686,.006,.047,'#ffd1aa');
  p.surface='glaze';
  p.c(1.66,.212,26.27,.189,.332,.189,'#629e9b');
  p.c(1.66,.401,26.27,.179,.074,.179,cream);
  for(const x of [1.91,2.42])p.c(x,.111,26.13,.103,.127,.103,'#fff1c6',1.27);
  p.surface='leaf';daisy(p,2.14,.058,26.18,.166);
  arch(p);
  for(const spot of spots)landing(p,spot);
  return p.group();
}

// A single instanced shoal. An approaching silhouette is one of the
// same swimming fish that could already be seen before a cast.
function shoal(){
  const shape=new T.Shape();
  shape.moveTo(.21,0);
  shape.bezierCurveTo(.18,.109,.017,.073,-.079,.023);
  shape.lineTo(-.181,.072);shape.lineTo(-.154,0);shape.lineTo(-.181,-.072);shape.lineTo(-.079,-.023);
  shape.bezierCurveTo(.017,-.073,.18,-.109,.21,0);
  const geometry=new T.ShapeGeometry(shape,7);
  geometry.rotateX(-PI/2);
  const mat=new T.MeshBasicMaterial({color:'#17404b',depthWrite:false,transparent:true,opacity:.417,side:T.DoubleSide,toneMapped:false});
  const group=managed(new T.InstancedMesh(geometry,mat,12));
  group.frustumCulled=false;group.renderOrder=1;
  geometry.addEventListener('dispose',()=>group.dispose());
  return group;
}
export function specimen(mats,f,seed=1){
  if(f.aquariumOnly){
    // Use the same silhouette and markings on the line and behind glass.
    const geometry=fishShape(f);
    const rhythm=new T.InstancedBufferAttribute(new Float32Array([seed%63/10,2,0]),3);
    geometry.setAttribute('rhythm',rhythm);
    const mesh=managed(new T.InstancedMesh(geometry,fishPaint(f.id,{value:0}),1));
    mesh.setMatrixAt(0,new T.Matrix4().makeScale(.37,.37,.37));
    geometry.addEventListener('dispose',()=>mesh.dispose());
    return mesh;
  }
  const p=new Craft(mats,'glaze');
  if(f.min){
    const body=new T.Color(f.body).offsetHSL(.034*sin(seed*3.12),.035*cos(seed*.33),.042*sin(seed*.52));
    f={...f,body:'#'+body.getHexString()};
  }
  if(f.id==='letter'){
    p.c(0,.014,0,.139,.221,.139,f.body,1.03);
    p.e(0,.111,0,.142,.083,.142,f.body);
    p.c(0,.165,0,.068,.087,.068,f.body,1.17);
    p.c(0,.222,0,.054,.037,.054,'#a76c39',1.18);
    p.c(0,.014,0,.143,.126,.143,'#ffe1b0');p.e(0,.022,-.073,.052,.046,.012,'#ef7553');
    return p.group();
  }
  if(f.id==='boot'){
    p.c(-.041,.071,0,.178,.301,.179,f.body,1.23);
    p.c(-.041,.21,0,.229,.059,.224,f.fin);
    p.e(-.041,.242,0,.186,.019,.182,ink);
    p.e(.044,-.076,0,.362,.174,.183,f.body);
    p.b(.027,-.142,0,.328,.05,.183,ink,.024);
    daisy(p,-.018,.094,-.097,.061,cream,'#d55444',true);
    return p.group();
  }
  if(f.id==='star'){
    p.e(0,0,0,.321,.103,.379,f.body,0,0,0,true);
    p.e(.012,-.017,0,.29,.081,.326,'#b5def0',0,0,0,true);
    p.cord([[-.069,0,0],[-.189,0,0],[-.271,-.016,.062],[-.363,-.023,.013]],.009,f.fin);
    for(const s of [-1,1]){
      p.e(.062,.047,.047*s,.039,.04,.041,ink);
      p.e(.062,.059,.047*s,.023,.02,.013,'#fff5ea');
      p.e(-.035,.002,.169*s,.216,.066,.171,f.body,0,-.497*s);
      p.blade([-.016,.003,s*.104],[-.091,.007,s*.296],[0,1,0],.196,f.body,'fan');
      for(let i=0;i<6;i++){
        const x=.076-i*.037,z=(.101+.019*sin(seed+2.41*i))*s;
        p.e(x,.044,z,.018,.016,.018,i%2?f.fin:'#c1f5ff');
      }
      p.e(-.045,.053,.046*s,.019,.012,.019,f.fin);
      p.e(-.079,.032,.166*s,.018,.015,.018,'#abf1fe');
    }
    return p.group();
  }
  const stocky=f.id==='reed'||f.id==='lotus',veil=f.id==='moon'||f.id==='cherry',sleek=f.id==='silver'||f.id==='maple';
  p.e(.027,0,0,.293,stocky?.179:.137,.116,f.body,0,0,0,true);
  p.e(.037,stocky?-.04:-.026,0,.241,stocky?.111:.094,.099,'#fff0d3',0,0,0,true);
  p.e(-.017,.057,0,.145,.101,.027,f.fin,0,0,.3);
  for(const s of [-1,1]){
    p.e(-.133,s*.029,0,veil?.185:.129,veil?.086:.064,.029,f.fin,0,0,-s*.428);
    if(veil){
      p.cord([[-.082,s*.012,0],[-.154,s*.055,.012],[-.246,s*.077,.008],[-.276,s*.065,.019]],.0058,'#fff1dc');
      p.blade([.023,-.044,.039*s],[-.115,-.127,.088*s],[0,0,s],.053,f.fin,'petal');
    }
    p.e(.106,.019,.046*s,.056,.056,.023,'#ffedc4');
    p.e(.112,.021,.055*s,.039,.041,.018,'#493b36');
    p.e(.119,.029,.064*s,.012,.012,.005,'#fffcf0');
    p.e(.018,-.024,.058*s,.103,.047,.032,f.fin,0,.49*s,.395);
    if(sleek)p.e(.003,.006,.057*s,.182,.013,.007,'#fef6cd',0,0,.079);
    for(let i=0;i<4;i++){
      const x=.051-i*.033,y=.03+.009*sin(i*3.07+seed),z=.057*Math.sqrt(Math.max(.22,1-((x-.027)/.147)**2-(y/.085)**2));
      p.e(x,y,z*s,.026,.013+.015*cos(seed+i)**2,.011,i%2?f.fin:'#fff1bd',0,0,.26*sin(seed+i));
    }
    if(f.id==='bass')for(let i=0;i<4;i++)
      p.e(.052-i*.033,.019,.053*s,.015,.072,.011,'#305954',0,.06,.224);
    if(f.id==='lantern')p.e(-.09,.001,.032*s,.028,.034,.013,'#fff3b2');
  }
  const o=p.group();
  if(sleek)o.scale.y=.82;
  return o;
}

function tackle(mats){
  const holder=new Craft(mats,'wood');
  holder.stick([0,0,-.284],[0,0,.198],.033,'#a15e3f');
  for(const z of [-.284,.199,.076])holder.stick([0,0,z],[0,0,z+.043],.037,'#f6b25a');
  holder.surface='metal';
  holder.stick([0,0,.023],[0,-.106,.026],.016,ink);
  holder.c(0,-.108,.036,.132,.126,.132,'#6a6b64',1,14,0,0,PI/2);
  for(const x of [-.067,.067])holder.c(x,-.108,.036,.148,.016,.148,'#e3a449',1,14,0,0,PI/2);
  const grip=holder.group();
  const tip=new T.Group();grip.add(tip);
  const ring=new Craft(mats,'metal');ring.stick([.078,0,0],[.092,-.067,0],.012,cream);
  ring.stick([.092,-.067,0],[.15,-.067,0],.019,ink);
  const crank=ring.group();crank.position.set(0,-.108,.036);grip.add(crank);
  const forward=V(0,0,1),direction=V(),pivot=V();
  const segments=[];
  // The taper bends progressively from the handle to the graphite tip.
  for(let i=0;i<5;i++){
    const p=new Craft(mats,'metal'),r=.024-i*.0038;
    p.stick([0,0,-.008],[0,0,.302],r,i%2?'#be7742':'#4b665d');
    p.stick([0,0,.251],[0,0,.294],r+.002,'#f8b253');
    p.ring(0,.021,.284,.041,.041,.007,cream,true);
    const o=p.group();
    grip.add(o);segments.push(o);
  }
  const bob=new Craft(mats,'glaze');
  bob.e(0,.031,0,.108,.167,.108,'#fcf7d6',0,0,0,true);
  bob.c(0,.071,0,.108,.05,.108,'#f85b39',.872,16);
  bob.c(0,.118,0,.019,.223,.019,ink);
  bob.surface='lit';bob.e(0,.221,0,.047,.079,.047,'#ff5958');
  const float=bob.group();
  const line=new T.BufferGeometry(),a=new T.Float32BufferAttribute(new Float32Array(21*3),3);
  line.setAttribute('position',a);
  line.setIndex(Array.from({length:21},(_,i)=>i));
  const thread=managed(new T.Line(line,new T.LineBasicMaterial({
    transparent:true,opacity:.85,color:'#fff1c9',depthWrite:false,toneMapped:false
  })));
  thread.frustumCulled=false;thread.renderOrder=3;
  const root=new T.Group();
  root.add(float,grip,thread);root.visible=false;
  return {root,float,grip,crank,thread,bend(force,slack){
    let z=.213,y=.001;
    for(const [i,o] of segments.entries()){
      const angle=force*(i+.33)**1.64*.052;
      o.position.set(0,y,z);
      o.quaternion.setFromUnitVectors(forward,direction.set(0,-sin(angle),cos(angle)));
      y-=sin(angle)*.292;z+=cos(angle)*.292;
    }
    tip.position.set(0,y+.013,z);
    pivot.copy(tip.position).applyQuaternion(grip.quaternion).add(grip.position);
    for(let i=0;i<21;i++){
      const f=i*.05;
      direction.copy(pivot).lerp(float.position,f);
      direction.y+=.21*f-slack*4*f*(1-f);
      a.setXYZ(i,direction.x,direction.y,direction.z);
    }
    a.needsUpdate=true;
  }};
}

export class RiverScene{
  constructor(view,angling){
    this.base=view.room.base;
    this.api=angling;
    this.mats=view.mats;
    this.rocks=view.riverBanks=banks(view.mats,angling.spots);
    this.stream=riverSurface(view.mats);
    this.school=shoal();
    this.fishPose=new T.Object3D();
    this.root=new T.Group();
    this.root.add(this.stream,this.school,this.rocks);
    this.base.add(this.root);
    view.sunlight?.invalidate();
  }
  ripple(t,scale=1){
    const p=this.rod?.float.position;
    if(p)this.stream.material.uniforms.splash.value.set(p.x,p.z,t,scale);
  }
  animate(t,view,game){
    const active=game.active,visible=active||!view.eye||view.aim.z+view.range*.74>16;
    // No per-fish draws or animation while the camera is in the house.
    this.school.visible=!!visible;
    const fireflies=visible&&Math.abs(this.mats.china.uniforms.season.value-1)<=.5&&
      !!(view.day?.night||view.day?.dusk)&&!view.day.wet;
    if(fireflies&&!this.flies){
      this.flies=glowWorms(this.mats);this.root.add(this.flies);
    }
    if(this.flies)this.flies.visible=fireflies;
    if(!active){
      if(this.rod)this.rod.root.visible=false;
      if(this.catch)this.catch.visible=false;
    }
    if(!visible)return;
    const round=game.round,spot=game.spot,phase=round?.phase;
    if(active&&!this.rod)this.install();
    const following=active&&round&&['waiting','nibble','dip','reel'].includes(phase);
    const mover=this.fishPose,school=this.school;
    for(let i=0;i<12;i++){
      const site=this.api.spots[0];
      const a=t*(.391+.153*cos(i*5.13))+i;
      const x=(i<4?site.x:i<7?-4.78:3.03+(i%3)*1.51)+sin(a)*1.086;
      let z=23.85+.883*sin(.631*a+i*2.63);
      if(following&&i===this.api.spots.indexOf(spot)){
        const p=this.rod.float.position;
        const approach=smooth(37,37+round.wait*.75,round.ticks);
        const orbit=phase==='waiting'?.46-.19*approach:.06,b=t*(phase==='waiting'?1.95:4.1);
        mover.position.set(lerp(x,p.x+orbit*sin(b),approach),.019,lerp(z,p.z+.81*orbit*cos(b),approach));
        mover.rotation.y=Math.atan2(.81*sin(b),cos(b));
      }else mover.position.set(x,.019,z);
      if(!following||i!==0)mover.rotation.y=Math.atan2(-.55*cos(.631*a+i*2.63),1.086*cos(a))+.139*sin(t*5.1+i);
      mover.scale.setScalar(.59+.21*sin(i*4.3)+.16*(i%4));
      if(following&&i===0)mover.scale.setScalar(.68+Math.min(round.plan.cm||0,80)/69+.061*sin(5.21*t));
      mover.updateMatrix();school.setMatrixAt(i,mover.matrix);
    }
    school.instanceMatrix.needsUpdate=true;
    if(!active)return;
    const tackle=this.rod;
    const {float,grip,crank}=tackle;
    tackle.root.visible=!game.guideOpen;
    const progress=round?.progress||0,pull=round?.pull||0;
    const flying=phase==='flight'?round.ticks/37:1;
    const nibble=phase==='nibble'?Math.max(0,sin((round.ticks-round.dipAt)/39*2*PI))**2:0;
    const force=phase==='reel'?round.tension:phase==='dip'?.39:.071;
    const landed=game.landed||phase==='caught'&&round.plan;
    const lift=landed?smooth(0,.67,t-game.catchAt):0;
    const aim=game.aim;
    const throwAngle=.51+1.187*(1-smooth(.0,.62,flying));
    grip.position.set(spot.x-.519,.563+.03*sin(t*2.33),21.148);
    grip.rotation.set(-throwAngle-.141*force-.387*lift,aim.x*.245+.055*sin(t*.74),.013,'YXZ');
    crank.rotation.x=-progress*41;
    const dx=(.154+.07*(round?.level||0))*(round?.turn||0)*pull+.036*sin(t*3.47)+aim.x*.798;
    zFloat(float.position,spot,dx,aim.reach,progress,flying,lift);
    float.position.y+=.117*sin(PI*progress)*pull-.078*nibble+.011*sin(t*4.7);
    if(phase==='dip')float.position.y-=.238;
    float.rotation.z=.14*sin(t*2.1)+.64*nibble;
    float.visible=!game.guideOpen&&phase!=='miss';
    tackle.thread.visible=float.visible;
    tackle.bend(force,Math.max(.035,.198-.128*force));
    if(landed&&this.catchId!==landed.id+':'+landed.seed){
      if(this.catch)release(this.catch);
      this.catch=specimen(this.mats,this.api.fish(landed.id),landed.seed);
      this.root.add(this.catch);this.catchId=landed.id+':'+landed.seed;
    }
    if(this.catch){
      this.catch.visible=!!landed&&!game.guideOpen;
      if(!this.catch.visible)return;
      this.catch.position.copy(float.position);
      this.catch.position.y-=.189;
      const fish=landed.cm>0;
      this.catch.rotation.set(.131*sin(6.28*t),.407*sin(4.1*t),fish?.945+.21*cos(t*7):.2);
      this.catch.scale.setScalar(fish?clamp(.974+landed.cm*.013,1,1.56):1.19);
    }
  }
  install(){
    this.rod=tackle(this.mats);this.root.add(this.rod.root);return this.rod;
  }
}
function zFloat(p,spot,dx,reach,progress,flying,lift){
  const x=spot.x+lerp(-.26,Math.min(.837,dx),flying);
  const z=lerp(21.67,lerp(22.46+2.37*reach,22.417,progress),flying);
  const y=waterLevel+1.066*(1-flying)+.91*sin(flying*PI)+lift*1.13;
  p.set(lerp(x,spot.x-.161,lift),y,lerp(z,21.935,lift));
}
