// The aquarium uses one indexed mesh per species. Lengths are normalized
// snout to tail. Instance attributes animate individuals without skeletons.
import * as T from '../renderer/three.js';
import {lerp,TAU} from '../renderer/math.js';
const {sin,cos,PI,pow,abs}=Math;
const colors=new Map();
function dye(hex){
  if(!colors.has(hex))colors.set(hex,new T.Color(hex).toArray());
  return colors.get(hex);
}
class Form{
  xyz=[];tint=[];mark=[];tri=[];
  // 0 scales, 1 fin rays, 2 features, 3 jelly, 4 ray, 5 whale, 6 tail flukes.
  skin(n,m,shape,col,kind=0,loop=false){
    const offset=this.xyz.length/3,step=m+Number(!loop);
    const [r,g,b]=dye(col);
    for(let i=0;i<=n;i++)for(let j=0;j<step;j++){
      const u=i/n,v=j/m;
      this.xyz.push(...shape(u,v));this.tint.push(r,g,b);this.mark.push(u,v,kind);
      if(i<n&&j<m){
        const a=offset+i*step+j,c=offset+i*step+(j+1)%step;
        this.tri.push(a,c,a+step,c,c+step,a+step);
      }
    }
  }
  bead(x,y,z,w,h,d,col,kind=2){
    this.skin(6,10,(u,v)=>{
      const r=sin(PI*u);
      return [x+r*w*cos(TAU*v),y-h*cos(PI*u),z+r*d*sin(TAU*v)];
    },col,kind,true);
  }
  eye(x,y,z,r,side){
    this.bead(x,y,z,r,r,.65*r,'#553321');
    this.bead(x,y,z+side*.22*r,.88*r,.88*r,.57*r,'#ffca71');
    this.bead(x+r*.12,y,z+side*.51*r,.69*r,.71*r,.48*r,'#110f22');
    this.bead(x+r*.31,y+r*.3,z+side*.92*r,.216*r,.216*r,.12*r,'#ffffff');
    this.bead(x-r*.21,y-r*.26,z+side*.95*r,.092*r,.092*r,.072*r,'#c2efff');
  }
  mesh(){
    const g=new T.BufferGeometry();
    for(const [k,a] of [['position',this.xyz],['dye',this.tint],['mark',this.mark]]){
      g.setAttribute(k,new T.Float32BufferAttribute(a,3));
    }
    g.setIndex(this.tri);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}

// Depth, breadth and the head position of the gill cover vary with build.
const builds={
  reed:[.19,.104],lantern:[.133,.077],silver:[.09,.068],bass:[.145,.102],cherry:[.126,.093],
  lotus:[.203,.086],maple:[.109,.094],frost:[.152,.07],raindrop:[.136,.078],moon:[.157,.084],
  angel:[.236,.065],clown:[.16,.091],tang:[.19,.079],butterfly:[.186,.076],tetra:[.104,.07],
  sail:[.097,.071],sword:[.1,.08],sardine:[.084,.070]
};
const specials=['reed','lantern','silver','bass','cherry','lotus','maple','frost','raindrop','moon',
  'angel','clown','tang','butterfly','tetra','sail','sword','orca','dolphin'];
function bonyFish(p,{id,body,fin},tiny){
  const [h,b]=builds[id],veil=id==='moon'||id==='cherry',striped=id==='angel',spine=id==='bass';
  const bill=id==='sail'||id==='sword',nose=bill?.223:.49,base=veil?-.123:-.248,span=nose-base;
  const shape=t=>pow(Math.max(0,sin(PI*t**1.38)),.58)+.205*(1-t)**3+.03*t;
  const center=t=>.017*sin(t*PI)-.012*t;
  const X=t=>base+t*span;
  p.skin(tiny?10:28,tiny?7:20,(u,v)=>{
    const r=shape(u);
    return [X(u),center(u)+h*r*cos(TAU*v),b*r*sin(TAU*v)];
  },body,0,true);
  if(!tiny){
    const tx=.827,ty=center(tx)+.217*h;
    for(const side of [-1,1]){
      p.eye(X(tx),ty,b*shape(tx)*side*.94,.024+h*.098,side);
      // Small crescent mouth following the narrowing snout.
      p.skin(6,4,(u,v)=>{
        const t=.91+.087*u,r=shape(t),a=1.8+.105*u;
        return [X(t),center(t)+h*r*cos(a)+.004*cos(TAU*v),side*(b*r*sin(a)+.002+.004*sin(TAU*v))];
      },'#673f40',2,true);
      if(id==='cherry'||id==='reed')p.skin(7,4,(u,v)=>[nose-span*(.045+.071*u)+.002*cos(v*TAU),
        -.027-.061*sin(1.47*u),side*(.026+.025*u+.002*sin(v*TAU))],'#ffdca9',2,true);
    }
    if(bill)p.skin(6,9,(u,v)=>[.19+u*.31,-.01+.011*(1-u)*cos(TAU*v),.011*(1-u)*sin(TAU*v)],body,2,true);
    // Anal and dorsal fins grow just within the surface, no detached roots.
    for(const side of [1,-1]){
      const crest=id==='sail'&&side===1;
      const height=crest?.276:striped?.219:spine&&side===1?.109:side===1?.081:.051;
      p.skin(6,22,(u,v)=>{
        const t=.16+v*(side===1?.553:.31);
        const cut=spine?.91+.09*cos(v*TAU*11):1;
        return [X(t)-u*(striped?.165:.077),center(t)+side*(shape(t)*h*.91+height*u*cut*pow(sin(PI*v),.57)),.009*sin(PI*u)];
      },fin,1);
      // Paired pectorals flare away from the gill plates.
      p.skin(7,12,(u,v)=>{
        const x=X(.621)-(.162+.048*sin(PI*v))*u;
        return [x,-.016-.071*u+(.026+.045*u)*(v-.5)*2,side*(b*.86+.073*sin(2.15*u)+.014*v*u)];
      },fin,1);
      if(striped||veil)p.skin(12,4,(u,v)=>[X(.55)-u*(striped?.117:.19)+.004*cos(v*TAU),
        -h*.45-u*(striped?.305:.112),side*(.03+.057*sin(PI*u)+.004*sin(v*TAU))],'#fff0c3',2,true);
    }
  }
  // Fan tails, deep forked tails and flowing twin lobes.
  const lobed=veil||bill||id==='silver'||id==='tang';
  const sweep=bill?.185:veil?.18:tiny?.108:.14;
  p.skin(tiny?2:10,tiny?5:26,(u,v)=>{
    const side=2*v-1;
    const notch=lobed?.33*(1-Math.sqrt(abs(side))):.124*side**2;
    const x=lerp(base+.04,-.5+notch*.31,u);
    return [x,lerp(.024,sweep,u**.83)*side*(veil?1+.17*sin(PI*u):1),
      u*(.014*cos(v*TAU)+(veil?.041*sin(u*TAU+side*2):0))];
  },fin,1);
}
function mammal(p,id){
  const orca=id==='orca',head=orca?.5:.418,skin=orca?'#102945':'#5496bf';
  const r=u=>(.13*(1-u)+pow(Math.max(0,sin(PI*u**1.51)),orca?.49:.63))*(orca?.106:.077);
  p.skin(34,24,(u,v)=>[lerp(-.432,head,u),r(u)*cos(v*TAU)+.014*sin(u*PI),r(u)*.87*sin(v*TAU)],skin,5,true);
  if(!orca)p.bead(.425,-.016,0,.075,.023,.028,skin);
  p.skin(15,10,(u,v)=>[-.008+.088*(1-u)*cos(v*TAU)-.097*u**1.45,.075+(orca?.17:.11)*u,
    .029*(1-u)*sin(v*TAU)],skin,2,true);
  for(const s of [-1,1]){
    p.skin(13,8,(u,v)=>[.217-.16*u+.072*cos(v*TAU)*pow(sin(PI*u),.49),-.034-.106*u+.019*sin(v*TAU)*sin(PI*u),s*(.033+.153*u)],skin,2,true);
    p.skin(14,8,(u,v)=>[-.409-.084*u+.06*cos(v*TAU)*pow(sin(PI*u),.59),.014*u+.011*sin(v*TAU)*sin(PI*u),s*.142*u],skin,6,true);
    const u=orca?.901:.851;
    p.eye(lerp(-.432,head,u),.005,s*r(u)*.855,orca?.009:.008,s);
  }
}
function ray(p){
  for(const s of [-1,1]){
    p.skin(19,31,(u,v)=>{
      const z=sin(PI*u/2),w=.31*pow(1-z*z,.76);
      return [.14-.103*z+w*cos(TAU*v),.072*(1-z)**2*sin(TAU*v)+.015*z*z,s*z*.454];
    },'#346eba',4,true);
    p.bead(.282,.061,.063*s,.026,.021,.027,'#1f2941');
    p.bead(.291,.078,.065*s,.01,.008,.008,'#fcf9ef');
  }
  p.skin(12,6,(u,v)=>[-.121-.38*u,.041*u+.014*(1-u)*cos(TAU*v),.014*(1-u)*sin(TAU*v)],'#729bbf',2,true);
}
function jelly(p){
  p.skin(15,24,(u,v)=>{
    const a=v*TAU,r=.246*sin(u*1.77);
    return [r*cos(a),.16*cos(u*1.77)+.014*sin(a*10)*u**7,r*sin(a)];
  },'#98d5fe',3,true);
  for(let k=0;k<12;k++){
    const a=k*TAU/12;
    p.skin(14,4,(u,v)=>{
      const r=(k%2?.178:.083)*(1-.61*u);
      const width=(k%2?.004:.023)*(1-u);
      return [cos(a)*r+.04*sin(u*6+a)+width*cos(TAU*v),-.01-u*(.37+.19*sin(5*a)),sin(a)*r+width*sin(TAU*v)];
    },'#88cfff',3,true);
  }
}
export function fishShape(def,tiny=false){
  const p=new Form();
  if(def.id==='star')ray(p);
  else if(def.id==='orca'||def.id==='dolphin')mammal(p,def.id);
  else if(def.id==='jelly')jelly(p);
  else bonyFish(p,def,tiny);
  return p.mesh();
}

export function fishPaint(id,clock){
  const index=specials.indexOf(id)+1;
  const paint=new T.ShaderMaterial({
    uniforms:{clock,kind:{value:index}},
    side:T.DoubleSide,transparent:true,depthWrite:id!=='jelly',toneMapped:false,
    vertexShader:`
      attribute vec3 dye,mark;
      attribute vec3 rhythm;
      uniform float clock;
      uniform int kind;
      varying vec3 normalView,eye,d,tag,q;
      varying float selected,seed;
      void main(){
        float a=clock*rhythm.y+rhythm.x;
        selected=rhythm.z;seed=rhythm.x;
        vec3 p=position,n=normal;
        float flex=1.-smoothstep(-.51,.13,p.x);
        float phase=a+p.x*5.;
        float swing=flex*flex*sin(phase);
        if(kind==18||kind==19){
          p.y+=.071*swing;n.x-=.19*flex*cos(phase)*n.y;
        }else if(mark.z==3.){
          float lift=sin(a-2.*p.y);
          p.xz*=1.+.096*lift;
          p.x+=.123*sin(a+p.y*6.)*max(0.,-p.y);
          p.y+=.045*lift;
        }else if(mark.z==4.){
          float tip=abs(p.z)*2.2;
          p.y+=tip*tip*.115*cos(a+2.*tip+4.*p.x);
          n.z-=n.y*.42*tip*cos(a+2.*tip+4.*p.x)*sign(p.z);
        }else{
          float kick=kind==4?.88+.46*sin(clock*2.3+seed):1.;
          p.z+=.123*kick*swing;
          n.x-=n.z*flex*.38*cos(phase);
          p.z*=1.+.045*sin(a*.59)*smoothstep(.06,.21,p.x)*(1.-smoothstep(.21,.34,p.x));
          if(mark.z==1.)p.y+=.009*mark.x*sin(a*1.4+p.z*16.);
        }
        mat4 tr=modelViewMatrix*instanceMatrix;
        normalView=mat3(tr)*n;
        vec4 v=tr*vec4(p,1.);
        eye=-v.xyz;d=dye;tag=mark;q=position;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 normalView,eye,d,tag,q;
      varying float selected,seed;
      uniform int kind;
      uniform float clock;
      float pin(vec2 p,float r){return 1.-smoothstep(r*.75,r,length(p));}
      float wave(float v){return .5+.5*sin(v);}
      void main(){
        vec3 e=normalize(eye),n=normalize(normalView);
        if(dot(n,e)<0.)n=-n;
        float rim=pow(1.-max(0.,dot(n,e)),2.5);
        float spec=0.,alpha=1.;
        vec3 c=d;
        float x=q.x,y=q.y;
        if(tag.z<.5){
          float gill=tag.x-.052*sin(1.2+y*14.);
          vec2 cell=q.xy*vec2(35.,36.);
          cell.x+=mod(floor(cell.y),2.)*.5;
          vec2 t=fract(cell)-.5;
          float blend=(1.-smoothstep(.60,.71,gill))*(1.-smoothstep(.34,1.25,fwidth(cell.x)));
          float facets=wave(t.x*4.5+t.y*1.77);
          c=mix(c,vec3(.89,.903,.81),.72*(1.-smoothstep(-.109,.003,y)));
          float phase=seed*.2;
          if(kind==4||kind==11||kind==14){
            float m=cos(x*(kind==4?46.:23.)+y*5.+phase);
            float density=kind==4?smoothstep(-.10,.03,y):1.;
            c=mix(c,vec3(.016,.044,.069),smoothstep(.28,.62,m)*density*.92);
          }else if(kind==5){
            float blotch=sin(25.*x+phase)+.68*sin(17.*y+12.*x)+.31*cos(45.*y-53.*x);
            c=mix(vec3(1.,.84,.72),vec3(.908,.043,.112),smoothstep(.16,.31,blotch));
          }else if(kind==7){
            c=mix(vec3(.29,.44,.36),vec3(.98,.84,.68),1.-smoothstep(-.085,.077,y));
            c=mix(c,d,.66*exp(-abs(y)*52.));
            c*=1.-.81*pin(t,.274)*smoothstep(-.044,.015,y);
          }else if(kind==3||kind==15){
            c=mix(c,vec3(.021,.09,.19),1.-smoothstep(.008,.017,abs(y)));
            if(kind==15&&y<0.&&x<.124)c=vec3(.91,.015,.024);
          }else if(kind==12){
            float band=cos(24.*x+y*3.);
            c=mix(c,vec3(.018,.011,.012),smoothstep(.05,.33,band));
            c=mix(c,vec3(.96,.96,.93),smoothstep(.41,.63,band));
          }else if(kind==13){
            float band=.071*cos(8.*x)+.015;
            if(abs(band-y)<.031||length((q.xy-vec2(.055,.076))*vec2(.6,1.))<.07)c=vec3(.002,.01,.06);
          }else if(kind==9||kind==8){
            c+=vec3(.41,.76,.86)*pow(facets,4.)*blend;
          }else if(kind==16||kind==17){
            c*=.92+.40*wave(x*90.);
          }
          float edge=abs(t.x+.094-t.y*t.y);
          c*=1.+blend*(.42*facets-.18-.25*(1.-smoothstep(.03,.13,edge)));
          spec+=blend*pow(facets,6.)*.14;
          c*=1.-.31*(1.-smoothstep(.003,.013,abs(gill-.62)));
        }else if(tag.z<1.5){
          float ribs=wave(tag.y*112.);
          c=mix(c,vec3(.74,.935,1.),.41*tag.x*tag.x);
          c*=.57+.49*ribs;
          alpha=.96-(.33-.21*ribs)*tag.x;
          spec=.23*pow(ribs,4.)*tag.x;
        }else if(abs(tag.z-4.)<.1){
          float s=pin(fract(q.xz*vec2(9.,11.)+seed)-.5,.171);
          c=mix(c,vec3(.99,.66,.16),s);
          c=mix(c,vec3(.96,.78,.56),smoothstep(.406,.448,abs(q.z)));
        }else if(abs(tag.z-5.)<.1){
          float white=1.-smoothstep(-.004,.004,y+.044-.019*cos(x*11.));
          if(kind==18)white=max(white,pin((q.xy-vec2(.282,.045))*vec2(.355,1.),.026));
          c=mix(c,vec3(.85,.947,.962),white);
        }
        vec3 light=normalize(vec3(-.24,.83,.62));
        float sun=max(0.,dot(n,light));
        float glint=pow(max(0.,dot(n,normalize(light+e))),36.);
        float detail=abs(tag.z-2.)<.1?.32:1.;
        float shine=.5+.5*cos(clock*1.31+q.x*28.+seed+sin(q.y*37.-clock));
        c*=vec3(.9,.94,1.)*(.28+.86*sun+.053*shine);
        c+=vec3(.71,.93,1.)*(spec+glint*.61+rim*.27+sun*shine*.063)*detail;
        if(abs(tag.z-3.)<.1){
          c=vec3(.42,.69,1.)*(.71+rim+.14*cos(44.*q.y));
          alpha=.22+.55*rim+.21*pow(wave(tag.y*38.),5.);
        }
        c+=selected*(.11+rim*.3)*vec3(1.,.59,.17);
        float mist=smoothstep(4.7,10.,length(eye));
        c=mix(c,vec3(.008,.119,.26),mist*.49);
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`
  });
  paint.forceSinglePass=true;
  return paint;
}
