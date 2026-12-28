import * as T from './three.js';
import {V,TAU,smooth} from './math.js';

// Only the nearest surface contributes colour. Without a depth pass the
// translucent fingertips darken where they meet the palm or overlap a cuff.
export function handModel(g) {
  const palm=new T.Group();
  g.add(palm);
  const shade=new T.MeshPhongMaterial({
    vertexColors:true,transparent:true,opacity:.54,depthWrite:false,
    shininess:11,specular:0x271e24,toneMapped:false
  });
  shade.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float edgeAlpha; varying float vEdgeAlpha;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vEdgeAlpha=edgeAlpha;');
    shader.fragmentShader='varying float vEdgeAlpha;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4( diffuse, opacity * vEdgeAlpha );');
  };
  const mask=new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,alphaTest:.006,depthWrite:true,colorWrite:false
  });
  const skin=new T.Color(0xffc69d),blush=new T.Color(0xf39583),peach=new T.Color(0xffe1c1);
  const cuffColor=new T.Color(0xffefce),thread=new T.Color(0xe79d92),yarn=new T.Color(0xad7a91);
  const {sin,cos}=Math;
  function surface(x,y,z,slices,rings,shape) {
    const points=[],colors=[],edge=[],index=[];
    for(let j=0;j<=rings;j++)for(let i=0;i<slices;i++){
      const u=TAU*i/slices,t=j/rings;
      const [px,py,pz,color,fade=1]=shape(t,cos(u),sin(u),u);
      points.push(px,py,pz);
      colors.push(color.r,color.g,color.b);edge.push(fade);
      if(j===rings)continue;
      const a=i+j*slices,b=(i+1)%slices+j*slices;
      index.push(a,a+slices,b,b,a+slices,b+slices);
    }
    const geo=new T.BufferGeometry();
    geo.setIndex(index);
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setAttribute('edgeAlpha',new T.Float32BufferAttribute(edge,1));
    geo.computeVertexNormals();
    const layer=new T.Mesh(geo,shade),depth=new T.Mesh(geo,mask);
    depth.renderOrder=42;
    layer.renderOrder=43;
    layer.position.set(x,y,z);
    layer.add(depth);
    palm.add(layer);
    return layer;
  }
  // The same curved outline runs from the wrist through the knuckles.
  const contour=new T.CatmullRomCurve3([
    V(.226,0,.123),V(.22,.2,.136),V(.267,.37,.146),V(.334,.58,.152),
    V(.35,.77,.135),V(.31,.91,.102),V(.23,.974,.048),V(.005,1,.005)
  ]);
  surface(.096,-1.106,.133,40,36,(t,c,s)=>{
    const q=contour.getPoint(t);
    const color=skin.clone().lerp(blush,.32*Math.abs(c)+.27*t).lerp(peach,.31*Math.max(s,0));
    return [q.x*c-.019*t,.807*q.y,q.z*s-.03*t,color];
  });
  function digit(x,y,z,r,length,spread,curl){
    const digit=surface(x,y,z,22,24,(t,c,s)=>{
      const cap=Math.sqrt(Math.max(0,1-Math.max(0,(t-.804)/.196)**2));
      const w=r*(1.026-.147*t+.024*cos(t*13))*cap;
      const tint=skin.clone().lerp(blush,.2+.41*smooth(.58,1,t)).lerp(peach,.3*Math.max(s,0));
      return [c*w,t*length,s*w-curl*t*t+.026*sin(t*Math.PI),tint];
    });
    digit.rotation.z=spread;
    return digit;
  }
  const fingers=[
    digit(-.137,-.484,.098,.086,.475,.101,.081),
    digit(.019,-.438,.103,.089,.493,.023,.086),
    digit(.175,-.443,.101,.083,.443,-.072,.101),
    digit(.308,-.512,.095,.073,.348,-.16,.099)
  ];
  const thumb=digit(-.137,-.751,.094,.104,.445,.629,.078);
  surface(-.152,-.705,.106,24,18,(t,c,s)=>{
    const w=Math.sqrt(Math.max(0,1-(2*t-1)**2));
    return [.149*c*w-.178*(t-.5),.397*(t-.5),.131*s*w,skin];
  });
  // Knit ribs continue into the sleeve, then fade before its open end.
  const cuff=surface(.105,-1.017,.142,72,56,(t,c,s,u)=>{
    const v=(1-t)*1.58;
    const knit=.5+.5*cos(18*u);
    const hem=smooth(.005,.068,v)*(1-smooth(.23,.292,v));
    const roll=.063*hem+.057*smooth(.23,.436,v);
    const width=.242+roll+.119*v+.014*knit*(.66+.34*hem);
    const rib=cuffColor.clone().lerp(thread,.28*knit+.36*smooth(.16,.22,v));
    const base=yarn.clone().lerp(thread,.53+.17*knit+.154*cos(8*u+v*7)).lerp(rib,hem);
    const alpha=smooth(.018,.127,v)*(1-smooth(.184,1.507,v));
    return [width*c+.122*v*v,.122-v,.646*width*s+.134*v,base,alpha];
  });
  return {palm,fingers,thumb,cuff};
}
