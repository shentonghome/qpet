import * as T from '../renderer/three.js';
import {Craft} from './craft.js';
const {sin,cos,pow,abs}=Math;
const noise=n=>.5+.5*sin(n*169.239+2.7);
const wall=x=>-3.43+.037*x*x;

// All surfaces sample light in metres, so the caustics and the rippling
// reflection on the dry side of the glass stay put when the viewer turns.
const light=`
  uniform float clock;
  varying vec3 p;
  float wave(float a){return .5+.5*sin(a);}
  float grain(vec2 p){
    vec3 z=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    z+=dot(z,z.yzx+33.33);
    return fract((z.x+z.y)*z.z);
  }
  float caustic(vec2 x){
    float t=.71*clock;
    x*=vec2(7.,11.);
    x+=1.07*sin(x.yx*.81+t)+.64*cos(x.xy*.61-t);
    float q=sin(x.x+t)+cos(x.y-t)+.57*sin(.72*x.y+.93*x.x+1.28*t);
    float r=1.-smoothstep(.0,.155,abs(q));
    return r*r+.14*exp(-abs(q*2.1));
  }
  float shaft(float x,float y){
    float t=clock*.41;
    float a=(x+.7)/(1.6+4.55-y);
    float striae=.74*sin(a*31.+t)+.43*cos(a*72.-t)+.46*sin(a*149.+t)+.13*cos(a*456.+t);
    return pow(max(0.,.59+.27*striae),3.)*exp(-a*a*.63);
  }
`;
function shader(clock,body,vertices='',fragment='',options={}){
  return new T.ShaderMaterial({uniforms:{clock},side:T.DoubleSide,toneMapped:false,...options,
    vertexShader:`
      varying vec3 p;
      uniform float clock;
      ${vertices}
      void main(){
        p=position;
        ${vertices?'deform();':''}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:light+fragment+`
      void main(){
        vec3 c;float a=1.;
        ${body}
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`
  });
}
function panel(scene,material,corners,cuts=1){
  const g=new T.PlaneGeometry(1,1,cuts,1),pos=g.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setXYZ(i,...corners(pos.getX(i)+.5,pos.getY(i)+.5));
  g.computeVertexNormals();
  const object=new T.Mesh(g,material);
  scene.add(object);return object;
}
function ocean(scene,clock){
  // Sample the same eye-space light field on all three walls and the
  // underside of the water. This hides the seam where the panels meet.
  const blue=shader(clock,`
    vec3 d=p-cameraPosition;
    float h=d.y/max(.01,-d.z);
    float x=d.x/max(.01,-d.z);
    float fade=.106+.894*exp(-2.89*x*x);
    float sun=smoothstep(.01,.84,h);
    float beam=shaft(x*5.,h*6.);
    c=mix(vec3(.0015,.012,.046),vec3(.003,.229,.395),sun)*fade;
    c+=vec3(.031,.209,.31)*beam*(.022+.83*sun)*fade;
    c+=vec3(.005,.034,.051)*exp(-p.y*2.);
    float cover=smoothstep(.58,.86,h);
    if(cover>.001){
      vec2 xy=p.xz*vec2(1.4,1.75);
      float wavelet=wave(sin(xy.x*8.+clock)+xy.y*36.+1.1*sin(xy.x*12.-clock));
      float white=.49*caustic(xy)+.53*caustic(xy*2.+2.68);
      float glow=exp(-.28*(p.x+.55)*(p.x+.55));
      vec3 surface=vec3(.004,.077,.175)*fade;
      surface+=glow*vec3(.173,.65,.98)*(.065+.39*wavelet+white*white*4.3);
      c=mix(c,surface,cover);
    }
  `);
  panel(scene,blue,(u,v)=>[-6.3+u*12.6,v*4.56,-10]);
  for(const side of [-1,1])panel(scene,blue,(u,v)=>[6.29*side,v*4.56,-10+u*8.2]);
  panel(scene,blue,(u,v)=>{const x=(u-.5)*12.6;return [x,4.55,-10+(10+wall(x))*v];},64);
  const sand=shader(clock,`
    float s=grain(floor(p.xz*462.));
    float shore=smoothstep(-9.1,-4.8,p.z);
    float ridge=wave(p.z*23.+1.6*sin(p.x*3.)+sin(p.z*10.));
    c=vec3(.71,.74,.65)*(.66+.21*s+.15*ridge)+vec3(.82,.89,.93)*caustic(p.xz*.74);
    float shadow=smoothstep(.2,1.,abs(p.x)*.22+(-p.z-4.)*.19);
    c=mix(vec3(.005,.049,.092),c,shore*(1.-.91*shadow));
  `);
  panel(scene,sand,(u,v)=>{const x=(u-.5)*12.6;return [x,.136+.24*(1.-v),-10+(10+wall(x))*v];},60);
  const floor=shader(clock,`
    vec2 q=p.xz;
    vec2 grout=abs(fract(q*vec2(.67,1.)+.5)-.5);
    float grainy=grain(floor(q*288.));
    float shimmer=caustic(q*vec2(.67,.73)+.013*grainy);
    float shine=wave(q.x*3.+.77*clock)*.68+.32;
    float shadow=1.-.85*smoothstep(.5,3.,abs(q.x));
    float edge=1.-smoothstep(-3.4,-.4,q.y);
    c=vec3(.002,.004,.009)*(.65+grainy);
    c+=vec3(.067,.45,.76)*(.23+.77*edge)*shadow*(
      .13*shine+.046*grainy+shimmer*shine*(1.24+.96*grainy));
    c*=.23+.77*smoothstep(.0,.006,min(grout.x,grout.y));
  `);
  panel(scene,floor,(u,v)=>[(u-.5)*15,0,-6+8*v]);
  const rim=shader(clock,`
    float lip=(1.-smoothstep(.0,.0018,abs(p.y-.119)))+.26*(1.-smoothstep(.0,.008,abs(p.y-.101)));
    c=vec3(.001,.004,.009)+vec3(.066,.263,.41)*lip*(.45+.56*wave(3.*p.x-.41*clock));
  `);
  for(const base of [0,4.52]){
    panel(scene,rim,(u,v)=>{const x=(u-.5)*12.72;return [x,base+v*(base?2:.155),wall(x)+.019];},64);
  }
  const glass=shader(clock,`
    float glow=smoothstep(.6,4.65,p.y);
    float glint=1.-smoothstep(.0,.011,abs(p.y-.156));
    float reflection=pow(abs(p.x)/6.32,5.);
    float band=exp(-abs(p.x+3.84-.4*p.y)*7.);
    c=vec3(.108,.514,.83);
    a=.024+.121*shaft(2.*p.x,p.y)*glow+.081*reflection+.029*band+.47*glint;
  `,'','',{transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  panel(scene,glass,(u,v)=>{const x=(u-.5)*12.6;return [x,.145+v*4.39,wall(x)];},64).renderOrder=4;
}

function coral(p,x,y,z,h,tint,seed){
  function twig(start,angle,length,r,depth,k){
    const tip=[start[0]+length*sin(angle),start[1]+length*cos(angle),start[2]+.22*length*sin(k)];
    p.stick(start,tip,r,tint);
    p.e(...tip,2.1*r,2.35*r,2.1*r,depth?tint:'#ffc391');
    if(depth>0){
      for(const s of [-1,1])twig(tip,angle*.74+s*(.29+.44*noise(2.3*k+s)),length*(.72+.18*noise(k+s)),.73*r,depth-1,k*2.6+s);
    }
  }
  for(const s of [-1,0,1])twig([x,y,z],s*.76+.12*sin(seed),h*.36,h*.039,3,s+seed);
}
function reef(scene,clock){
  const ceramic=shader(clock,`
    float sun=max(0.,dot(n,normalize(vec3(-.27,1.,.42))));
    float wet=caustic(vec2(p.x+p.z*.34,p.z+p.y)*1.11);
    float depth=smoothstep(4.55,9.7,-p.z);
    float fleck=grain(floor((p.xy+p.z*.285)*184.));
    c=shade*(.18+sun*.87+.061*fleck+wet*.54)*vec3(.97,1.05,1.32);
    if(max(max(shade.r,shade.g),shade.b)<.24)c*=.37+.52*grain(floor(p.xy*43.))+fleck*.37;
    c=mix(c,vec3(.003,.078,.14),.69*depth);
  `,`attribute vec3 color;varying vec3 shade,n;
      void deform(){
        n=normal;shade=color;
        if(color.g>color.r*1.53&&color.g>color.b*1.27)
          p.x+=.049*sin(clock*1.27+p.z*5.+p.y*2.)*max(0.,p.y-.18);
      }`,'varying vec3 shade,n;');
  const p=new Craft({china:ceramic});
  p.distant=true;
  const stone=['#243944','#375051','#364457','#1d4953'],leaf=['#51ad31','#2b9e6a','#92cf41','#21734e'];
  for(let j=-8;j<=8;j++){
    const x=j*.73,z=-9+.5*sin(j),h=.43+.54*noise(j)+2.98*abs(x/6)**2;
    p.e(x,.075,z,1.6,2*h,1.48,stone[abs(j)%4],0,0,.244*cos(j));
  }
  for(const side of [-1,1]){
    for(let i=0;i<22;i++){
      const t=i/22,x=side*(1.08+4.96*t),y=.116,z=-7.55+3.75*t+.65*sin(i*5.1);
      const h=.065+pow(t,1.93)*2.4+noise(i+side)*.58;
      p.e(x,y,z,.88+noise(i),h*1.61,1.37,stone[i%4],.16*cos(i),.344*i,.34*sin(i));
      if(i%3===1){
        for(let j=0;j<10;j++){
          const q=j*2.4+i,height=(.25+t*1.41)*(.54+.86*noise(q));
          const a=x+.21*cos(q),b=.19+h*.31;
          p.blade([a,b,z],[a+.67*sin(q),b+height,z+.52*cos(q)],[0,0,1],.088+.11*noise(-q),leaf[j%4],'rush');
        }
      }
    }
    for(let i=0;i<12;i++){
      const x=side*(1.43+i*.32),z=-5.8+.094*i,y=.158+.034*i;
      p.e(x,y,z,.78,.307+.087*i,.712,stone[(i+1)%4],.02,.4,.059*i);
      if(i===2||i===6||i===9){
        coral(p,x,y+.058*i,z+.21,.33+.091*i,['#e94f49','#ff975d','#c579a6'][(i+1)%3],i*3.5+side);
      }
      for(let j=0;j<13;j++){
        const angle=2.4*j,length=.081+.113*noise(i+j+side),k=.045*Math.sqrt(j);
        const a=x+.25*sin(angle),b=y+.047*i,c=z+.28+.18*cos(angle);
        const shade=i%2?leaf[j%4]:['#9456a3','#f5947d','#e3577b'][i%3];
        const tip=[a+k*sin(angle),b+length,c+k*cos(angle)];
        p.stick([a,b-.055,c],tip,.031,shade);p.e(...tip,.072,.119,.072,shade);
      }
    }
    // Foreground reef fades out before the central sand channel.
    for(let i=1;i<=8;i++){
      const x=side*(2.67+i*.39),z=wall(x)-.53;
      p.e(x,.14,z,.76,.22+.125*i,.64,stone[i%4],0,.5*i,.31*sin(i));
      if(i===4||i===7)coral(p,x,.18+.05*i,z,.57+.09*i,i===4?'#fa9964':'#b95566',side+4*i);
      for(let j=0;j<8;j++){
        const k=j*2.4,from=[x+.22*cos(k),.136+.057*i,z+.17*sin(k)];
        p.blade(from,[from[0]+.226*sin(k),from[1]+.18+.44*noise(k+i),from[2]-.076],[0,0,1],.096,leaf[j%4],'rush');
      }
    }
  }
  scene.add(p.group());
}

function furniture(scene,clock){
  const dark=shader(clock,`
    float ca=caustic(p.xy+p.z*.31);
    vec2 stripe=p.xy+vec2(.28,.63)*p.z;
    float warp=sin(44.*stripe.y+.88*cos(19.*stripe.x));
    float wood=wave(stripe.x*107.+warp);
    float fabric=.19*sin(stripe.x*312.)*cos(stripe.y*317.);
    float lit=max(0.,dot(n,normalize(vec3(-sign(p.x),.78,-.7))));
    c=shade*(.051+.21*lit+.116*ca)*vec3(.37,.63,.99);
    c*=.67+.33*wood+fabric;
    c+=vec3(.011,.066,.126)*pow(lit,4.)*(.4+ca);
  `,'attribute vec3 color;varying vec3 shade,n;void deform(){shade=color;n=normal;}','varying vec3 shade,n;');
  const p=new Craft({china:dark});
  // At kitten eye height the bench legs and loose fringe tower overhead.
  for(const s of [-1,1]){
    p.b(s*6.35,2.45,-.46,.3,5.1,3.27,'#22323e',.024);
    p.b(s*6.27,2.29,-1.93,.22,4.55,.21,'#31414e',.02);
  }
  for(const a of [-1,1])for(const b of [-1,1])p.b(-2.49+a*.317,.403,-1.2+b*.775,.117,.79,.126,'#956445',.025);
  p.b(-2.49,.79,-1.2,.886,.121,2.055,'#b7835b',.04);
  p.b(-2.49,.327,-1.2,.084,.082,1.59,'#975c3b',.017);
  p.pillow(-2.49,.91,-1.62,.911,.153,.807,'#698a99','#d8ae87',0,0,0,true);
  p.b(-2.014,.666,-1.62,.066,.478,.764,'#628193',.032);
  for(let i=0;i<23;i++){
    const z=-1.967+.031*i;
    p.cord([[-2.01,.45,z],[-2+.02*sin(i),.397,z],[-2.021,.323+.031*sin(i),z+.014*cos(i)]],.008,'#dfbb8d',false,4);
  }
  p.c(2.58,.314,-1.256,1.21,.608,1.21,'#a5794f',.89,32);
  for(let j=1;j<22;j++)p.ring(2.58,.024+j*.026,-1.256,1.19-.005*j,1.19-.005*j,.024,j%2?'#d6af72':'#bd8b63');
  p.pillow(2.58,.642,-1.256,1.182,.294,1.18,'#70a5a2','#cff5db');
  scene.add(p.group());
}

function particulate(scene,clock){
  const g=new T.BufferGeometry(),n=480,xyz=[];
  for(let i=0;i<n;i++)xyz.push(11*(noise(i)-.5),noise(i*2.19+4),-3.6-noise(3.19*i+2)*4.7);
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  const mat=new T.ShaderMaterial({uniforms:{clock,px:{value:1}},transparent:true,depthWrite:false,
    vertexShader:`
      varying float shine;
      uniform float clock,px;
      void main(){
        float b=fract(position.y+clock*(.012+.004*position.y));
        vec3 p=vec3(position.x+.1*sin(8.*b+position.z),.183+b*4.38,position.z);
        shine=.18+.17*sin(b*9.+p.x*4.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(1.+3.*position.y)*px;
      }`,
    fragmentShader:`
      varying float shine;
      void main(){
        gl_FragColor=vec4(.48,.87,1.,shine*(1.-smoothstep(.026,.45,length(gl_PointCoord-.5))));
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Points(g,mat);
  mesh.frustumCulled=false;mesh.renderOrder=3;
  scene.add(mesh);
  return mat.uniforms.px;
}
export function tankHall(scene,clock){
  ocean(scene,clock);
  reef(scene,clock);
  furniture(scene,clock);
  return particulate(scene,clock);
}
