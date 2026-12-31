import * as T from '../renderer/three.js';
import {Craft,daisy} from './craft.js';
const H=globalThis.QPetHabitat,TAU=Math.PI*2;

// One transparent batch per cutaway wall. Slowly moving beads and the
// narrow trail behind them only appear on panes facing the weather.
export function wetWindow(mats,bays){
  const u=mats.china.uniforms,vertices=[],indices=[],local=[],uv=[];
  for(const bay of bays){
    const width=bay.sill.w*.25;
    for(const side of [-1,1])for(const fixed of [true,false]){
      const a=vertices.length,n=a/3;
      for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const x=bay.x+side*(fixed?1.5:.5)*width+dx*(width*.5-.01),y=1.706+dy*.587;
        vertices.push(x,y,fixed?-.041:.035);
        local.push(x,y);
        uv.push(dx,dy);
      }
      if(!fixed)bay.ranges.push({a,b:vertices.length,side,glass:true});
      indices.push(n,n+1,n+2,n,n+2,n+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeBoundingSphere();
  g.setAttribute('grain',new T.Float32BufferAttribute(local,2));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{time:u.time,fall:u.fall,wind:u.wind,sky:u.sky,day:u.sun,meters:u.meter,
      here:u.home,lamps:u.emitters,heat:u.fire,tier:u.quality,visitors:u.visitors,bodies:u.bodies,coats:u.coats},
    vertexShader:`
      attribute vec2 grain;
      varying vec2 pos,edges;
      varying vec3 normalPane,look;
      varying float exposed;
      uniform vec4 wind;
      void main(){
        pos=grain; edges=uv;
        normalPane=normalize(modelMatrix[2].xyz);
        look=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        exposed=.67+.33*dot(normalize(modelMatrix[2].xz),wind.xy)*wind.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 pos,edges;
      varying vec3 normalPane,look;
      varying float exposed;
      uniform float time,day,meters,tier,visitors,heat;
      uniform vec4 fall;
      uniform vec3 sky,here,lamps[4],coats[6];
      uniform vec4 bodies[6];
      float rand(float x){return fract(318.4931*sin(x*78.117));}
      void main(){
        vec3 eye=normalize(look);
        float facing=dot(eye,normalPane);
        vec3 ray=reflect(eye,normalPane);
        float fresnel=pow(1.-abs(facing),3.);
        vec2 rim=vec2(1.)-abs(edges);
        float edge=1.-smoothstep(.008,.062,min(rim.x,2.27*rim.y));
        float streak=fract(.747*pos.x-.31*pos.y+.17*ray.y+.108*dot(ray.xz,normalPane.zx));
        float glint=1.-smoothstep(.019,.124,abs(streak-.431))+.43*(1.-smoothstep(.0,.014,abs(streak-.265)));
        vec3 tint=mix(vec3(.082,.267,.312),vec3(.53,.817,.944),smoothstep(-.18,.42,ray.y))*sky;
        float glow=.0;
        if(tier>.5&&facing<0.){
          vec3 surface=(look+cameraPosition)*meters+here;
          vec3 bounce=mix(vec3(.33,.141,.059),vec3(.996,.76,.429),smoothstep(-.42,.53,ray.y));
          for(int j=0;j<4;j++){
            vec3 v=lamps[j]-surface;
            float d=dot(v,v),t=dot(v,ray);
            if(t<=0.||d>79.)continue;
            float halo=max(0.,1.-(d-t*t)/(.081+.016*d));
            glow+=halo*halo*(j==0?heat:1.-day*.59);
          }
          bounce*=.44+.56*day;
          for(int j=0;j<6;j++){
            if(float(j)>=visitors)break;
            vec3 v=bodies[j].xyz-surface;
            float t=dot(v,ray);
            if(t<=0.||t>4.)continue;
            float r=bodies[j].w;
            bounce=mix(bounce,coats[j],1.-smoothstep(.32*r*r,1.62*r*r,dot(v,v)-t*t));
          }
          tint=mix(tint,bounce,.49+.23*(1.-day))+glow*vec3(1.,.64,.23);
        }
        float opacity=.095+.30*fresnel+.16*glint+.24*edge+.25*glow;
        tint+=vec3(.46,.55,.58)*(glint+edge);
        float power=exposed*min(1.,fall.x+.22*fall.w);
        if(power>.003){
        float col=pos.x*16.,seed=rand(floor(col));
        vec2 q=vec2(fract(col)-.12-.76*seed,
          fract(pos.y*2.+seed*7.+time*(.075+seed*.34+fall.x*.12))-.16);
        q.x+=.036*sin(pos.y*13.+seed*9.4);
        float bead=1.-smoothstep(.009,.014,dot(q*vec2(1.,4.9),q*vec2(1.,4.9)));
        float edge=1.-smoothstep(.01,.081,abs(q.x));
        float trail=edge*step(0.,q.y)*(1.-smoothstep(.0,.63,q.y));
        opacity+=power*(.039+.173*trail+.54*bead);
        vec3 c=mix(vec3(.24,.414,.529),sky*(.9+.32*bead),smoothstep(-.018,.008,q.y));
        tint=mix(tint,c,power*(.28+.58*bead));
        }
        gl_FragColor=vec4(tint,min(.82,opacity));
        #include <colorspace_fragment>
      }`});
  g.addEventListener('dispose',()=>mat.dispose());
  const obj=new T.Mesh(g,mat);
  obj.visible=false;obj.userData.weatherGlass=true;return obj;
}

// A single batch of curved, two-sided blades. Random order lets low-power
// devices draw a smaller prefix without creating a bald half of the lawn.
export function meadow(mats,rng){
  const p=new Craft(mats,'blade');
  const {l,r,f}=H.bounds;
  const shades=[0x83ab4f,0x618e46,0x99bd5b,0xb2ce61,0x72a452,0x558949].map(c=>new T.Color(c));
  for(let tuft=0;tuft<10908;tuft++){
    // Reserve half of the existing blade budget near the front path. Mix
    // in the side terraces so the low-setting prefix still covers all beds.
    const x=tuft%2?l+rng()*(r-l):rng()*16.8-8.4;
    const back=Math.abs(x)<=8.4?3.63:H.terraces.find(([a,b])=>a<=x&&x<=b)[2];
    const z=back+rng()*(f-back);
    const inPath=H.stones.some(s=>{
      const a=x-s.x,b=z-s.z;
      return ((a*s.cos-b*s.sin)/.474)**2+((b*s.cos+a*s.sin)/.261)**2<1;
    });
    if(inPath)continue; // The live grass mask follows editable fields.
    const height=(.038+.063*rng()**2)*(.87+.21*Math.sin(2.7*x+z*5))*(z>f-.25||Math.abs(x)>r-.21?1.55:1);
    for(let j=0;j<3;j++){
      const a=rng()*TAU,dx=Math.cos(a),dz=Math.sin(a);
      const w=.006+rng()*.013,h=height*(.8+.46*rng());
      const c=shades[(rng()*shades.length)|0],bend=.37+rng()*.54;
      const i=p.p.length/3;
      for(const [t,sign] of [[0,-1],[0,1],[.51,-1],[.51,1],[1,0]]){
        const r=h*(.17+bend*t*t),s=sign*w*(1-.54*t);
        p.p.push(x+dx*r+dz*s,h*t-.012,z+dz*r-dx*s);
        const light=.54+t*.89;
        p.tints.push(c.r*light,c.g*light,c.b*light);
        p.normals.push(Math.round(dx*15111),25000,Math.round(dz*15111));
        p.finishes.push(16);
      }
      for(const k of [0,2,1,2,3,1,2,4,3])p.i.push(i+k);
    }
  }
  const mesh=p.group().children[0];mesh.userData.noSun=true;
  // Thin grass needs no duplicate back-face triangles. Retain both
  // viewing directions without doubling vertex and index work.
  const source=mats.china;
  const grass=new T.ShaderMaterial({vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,
    defines:{MEADOW:1},uniforms:source.uniforms,vertexColors:true,toneMapped:false,side:T.DoubleSide});
  mesh.material=grass;
  mesh.geometry.addEventListener('dispose',()=>grass.dispose());
  return mesh;
}

// Mixed borders sit beyond the buildable strip. Their layered silhouettes
// stay below the pet's eyes from a low tracking shot.
export function borders(mats,rng){
  const p=new Craft(mats,'leaf');
  p.distant=true;
  const colors=['#ffe3a1','#f2a25c','#fffbcd','#ffafa0','#e7c6f0'];
  const bloom=(x,z,n)=>{
    const y=.108+rng()*.24,h=.052+rng()*.056;
    const v=x+.034*Math.cos(n*3);
    p.stick([v,-.024,z],[x,y,z],.0085,'#67913b');
    p.e(x-.043,y*.54,z,.119,.035,.061,'#a2c459',-.24,.13,-.53);
    p.e(x+.038,y*.364,z,.109,.039,.059,'#689445',.24,-.24,.71);
    if(n%4===0){
      for(let i=0;i<4;i++)p.e(x+.018*Math.sin(i*2.4),y+.024*i,z+.019*Math.cos(2.4*i),
        .047,.059,.046,i%2?'#a591ce':'#d0afe8');
    }else{
      const shade=colors[n%colors.length];
      for(let j=0;j<7;j++){
        const t=j*TAU/7;
        p.e(x+Math.sin(t)*h*.54,y+Math.cos(t)*h*.39,z-Math.cos(t)*h*.34,
          h*.536,h*.849,h*.383,shade,-.65,0,-t);
      }
      p.e(x,y+.011,z-.008,h*.804,h*.569,h*.801,'#ffc053');
    }
  };
  for(let i=0;i<101;i++){
    const a=rng();
    const x=i%3!==0?(i%2?-1:1)*(H.bounds.r+.27+.18*rng()):-8.39+16.78*a;
    const z=i%3!==0?3.82+17.64*a:26.1+.27*rng();
    if(Math.abs(x)<.83)continue;
    const r=.187+.308*rng();
    p.e(x,.038,z,r*1.6,r,r*1.41,i%3?'#6a9f4c':'#93b94d');
    if(i%2)for(let j=0;j<3;j++)bloom(x+.183*j-.16,z-.292+.082*Math.sin(i),i+5*j);
  }
  for(let i=0;i<36;i++){
    const x=Math.sin(i*2.399)*8.3,z=26.11+Math.cos(i*2.399)*.22;
    if(Math.abs(x)<1.32)continue;
    p.e(x,.36,z,.83,.91,.74,i%3?'#4e8f57':'#7caa55');
  }
  return p.group();
}

// Window rain, slowly falling flakes or, on a dry night, a small cluster
// of glow-worms. Drops exist outside the house and are depth-tested.
export function air(mats){
  const u=mats.china.uniforms;
  const count=2220,geo=new T.BufferGeometry(),seed=[],indices=[];
  let state=73;
  const r=()=>((state=state*16807%2147483647)/2147483647);
  for(let i=0;i<count;i++){
    let x=r()*22-11,z=r()*36-10;
    if(i%2===0){x=(i%4?-1:1)*(8.55+r()*(H.bounds.r-7.8));z=H.bounds.b+r()*(H.bounds.f-H.bounds.b);}
    else if(i%3===0){x=r()*16.8-8.4;z=3.79+17.74*r();}
    else if(Math.abs(x)<8.55&&z>-7.69&&z<3.77)z=-7.94-r()*1.86;
    seed.push(x,r()*7.2,z);indices.push(i);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(seed,3));geo.setIndex(indices);geo.computeBoundingSphere();
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{time:u.time,climate:u.climate,sun:u.sun,fall:u.fall,wind:u.wind,home:u.home,extent:{value:H.bounds.r+1}},
    vertexShader:`
      uniform float time,sun,extent;
      uniform vec4 climate,fall,wind;
      uniform vec3 home;
      varying vec4 kind;
      void main(){
        vec3 q=position;
        float r=fract(dot(position,vec3(14.113,2.874,6.095)));
        float wet=climate.z+climate.w;
        float snow=step(r,fall.y/max(.001,fall.x+fall.y))*step(.5,wet);
        float rain=(1.-snow)*step(.5,wet);
        float speed=mix(.179+r*.27,3.17+r*.92,rain);
        q.y=mod(q.y-time*speed,7.2);
        q.xz+=(3.3-q.y)*wind.xy*wind.z*(.23+snow*.34);
        q.x+=snow*.16*sin(q.y*1.4+time*.89+r*6.);
        if(wet<.5){
          q.y=.11+.754*r+.144*sin(time*.84+position.z*4.23);
          q.x+=.146*cos(time*.67+r*6.281);
        }
        vec4 mv=modelViewMatrix*vec4(q,1.);
        gl_Position=projectionMatrix*mv;
        float distance=max(.03,-mv.z/length(modelMatrix[0].xyz));
        float px=(rain>.5?77.:snow>.5?37.:29.)*(.72+.56*r);
        float size=clamp(px/distance,rain>.5?3.4:1.65,34.);
        gl_PointSize=size;
        float edge=max(abs(q.x)-8.4,abs(q.z+2.)-5.6);
        float visible=smoothstep(.11,.31,edge)*smoothstep(.39,1.1,distance)*smoothstep(.0,.13,q.y);
        // A cutaway may put the camera outside the room. Hide all rain
        // and snow between the removed wall and the lens, while keeping
        // flakes behind the far window. Leave overhead estate views intact.
        float room=1.-smoothstep(-.34,.07,max(abs(home.x)-8.4,abs(home.z+2.)-5.6));
        float range=length((modelViewMatrix*vec4(home,1.)).xyz)/length(modelMatrix[0].xyz);
        visible*=1.-room*(1.-smoothstep(7.,17.,range))*(1.-smoothstep(-.53,.03,distance-range));
        visible*=1.-smoothstep(-.06,.05,max(abs(q.x)-extent,abs(q.z-8.4)-18.26));
        float lean=dot(vec2(viewMatrix[0].x,viewMatrix[2].x),wind.xy)*wind.z;
        kind=vec4(r,visible,rain,lean);
      }`,
    fragmentShader:`
      uniform float time,sun;
      uniform vec4 climate,fall;
      varying vec4 kind;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=kind.x;
        float d=dot(q,q),opacity;
        vec3 c=vec3(.73,.875,1.);
        if(kind.z>.5){
          q.x-=.28*kind.w*q.y;
          opacity=(1.-smoothstep(.026,.108,abs(q.x)))*(1.-smoothstep(.0,.5,abs(q.y)))*(.49+.43*fall.x);
        }else if(climate.z+climate.w>.5){
          opacity=(1.-smoothstep(.018,.212,d))*.885;
        }else{
          c=vec3(1.6,1.149,.36);
          opacity=(.68+.289*cos(2.41*time+r*18.))*(exp(-d*21.)*.48+exp(-d*182.));
        }
        gl_FragColor=vec4(c,opacity*kind.y);
        #include <colorspace_fragment>
      }`});
  const points=new T.Points(geo,mat);points.userData.motes=true;
  geo.addEventListener('dispose',()=>mat.dispose());
  return points;
}

// Soft smoke puffs drift from the actual chimney cap. Drips continue to
// fall for a while after rain, or as the snow on the eaves melts.
export function roofAir(mats,chimney){
  const u=mats.china.uniforms,g=new T.BufferGeometry(),seed=[],indices=[];
  for(let i=0;i<112;i++){
    const v=i/112;
    if(i<22)seed.push(chimney.x,v*5,chimney.z);
    else seed.push(((i-22)*7%90)/90*17.32-8.66,v,i%3===0?-8.19:4.29);
    indices.push(i);
  }
  g.setIndex(indices);g.setAttribute('position',new T.Float32BufferAttribute(seed,3));g.computeBoundingSphere();
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{time:u.time,wind:u.wind,sky:u.sky,fire:u.fire,fall:u.fall,top:{value:chimney.y}},
    vertexShader:`
      varying vec2 puff;
      uniform vec4 wind,fall;
      uniform float time,fire,top;
      void main(){
        vec3 p=position;
        bool smoke=p.z<-5.&&p.z>-8.;
        float t=fract(p.y+time*(smoke?.218:1.43));
        float alpha=0.,size=.0;
        if(smoke){
          p.y=top+t*3.52;
          p.xz+=wind.xy*wind.z*t*(1.+t*3.82);
          p.x+=t*.41*sin(t*8.6+time*1.6);
          p.z+=t*.22*cos(t*6.1+time*1.27);
          alpha=fire*.28*smoothstep(.0,.13,t)*(1.-smoothstep(.27,1.,t));
          size=389.+t*1318.;
        }else{
          p.y=2.678*(1.-t*t);
          p.xz+=wind.xy*.24*wind.z*t;
          alpha=.77*smoothstep(.01,.183,t)*(1.-smoothstep(.74,1.,t))*fall.w;
          size=48.;
        }
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float dist=max(1.,-eye.z/length(modelMatrix[0].xyz));
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size/dist,1.32,86.);
        puff=vec2(alpha,smoke?1.:0.);
      }`,
    fragmentShader:`
      varying vec2 puff;
      uniform vec3 sky;
      void main(){
        vec2 p=gl_PointCoord-.5;
        if(puff.y<.5)p.x*=3.1;
        vec3 c=mix(vec3(.74,.88,1.),vec3(1.,.921,.832),puff.y);
        float opacity=1.-smoothstep(.0,.235,dot(p,p));
        gl_FragColor=vec4(c*(.42+.68*sky),opacity*puff.x);
        #include <colorspace_fragment>
      }`});
  const obj=new T.Points(g,mat);obj.frustumCulled=false;
  g.addEventListener('dispose',()=>mat.dispose());
  return obj;
}
