import * as T from '../renderer/three.js';
import {bead,stem,discard,group} from '../renderer/miniatures.js';
import {inlay} from '../renderer/souvenirs.js';

const {sin,cos,PI}=Math;
const ivory=0xfff3d0,honey=0xf6a634;
function hoop(g,x,y,z,r,thick,tint){
  const edge=new T.Mesh(new T.TorusGeometry(r,thick,8,40),
    new T.MeshPhongMaterial({color:tint}));
  edge.rotation.x=PI*.5;
  edge.position.set(x,y,z);
  g.add(edge);
}
function paw(g,y,s,tint){
  bead(g,tint,0,y,-.012*s,.019*s,.0021*s,.015*s);
  for(const side of [-1,1]){
    bead(g,tint,side*.021*s,y,.002*s,.006*s,.002*s,.008*s);
    bead(g,tint,side*.008*s,y,.013*s,.007*s,.002*s,.009*s);
  }
}
function disc(g){
  bead(g,[0x22648e,0x49bee1],0,0,0,.105,.019,.105);
  hoop(g,0,-.003,0,.097,.011,0x2d8ec5);
  hoop(g,0,.005,0,.101,.0036,ivory);
  hoop(g,0,.012,0,.076,.0032,0xffcc64);
  bead(g,honey,0,.018,0,.044,.004,.044);
  paw(g,.022,1.12,ivory);
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    bead(g,ivory,sin(a)*.06,.015,cos(a)*.06,.0036,.002,.0045);
  }
}
function ball(g){
  bead(g,[0xad3049,0xff8678],0,0,0,.061);
  // Raised cream piping runs around the ball like the seam of a baseball.
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const arc=[];
      for(let j=0;j<9;j++){
        const a=PI*(i+j/8)/2,u=.49+.34*sin(2*a),r=cos(u)*.061;
        arc.push([r*cos(a),s*sin(u)*.061,r*sin(a)]);
      }
      stem(g,ivory,arc,.0031);
    }
    bead(g,honey,0,s*.059,0,.019,.004,.019);
  }
  paw(g,.062,.5,ivory);
}
function bird(g){
  // A stitched felt chick. Hingeless wings, felt loop, cross-stitch eyes
  // and a bright fabric tail keep it distinct from the live garden birds.
  bead(g,[0xd88125,0xffe78f],-.004,-.008,0,.058,.044,.042);
  bead(g,[0xffb23b,0xffeea5],.03,.018,0,.036,.034,.036);
  bead(g,0xf76c38,.066,.015,0,.018,.007,.012);
  stem(g,0xd65b3d,[[.018,.046,0],[.007,.063,0],[.022,.07,0],[.03,.05,0]],.0041);
  for(const s of [-1,1]){
    bead(g,[0xbf4560,0xff9983],-.072,.007,s*.012,.029,.012,.012).rotation.z=-.55;
    bead(g,[0xc54d52,0xff9083],-.021,-.003,s*.035,.034,.019,.01).rotation.z=-.32;
    bead(g,0xf77956,.027,.008,s*.035,.008,.004,.003);
    for(const k of [-1,1]){
      bead(g,0x633e35,.036,.024,s*.034,.0027,.007,.0025).rotation.z=k*.8;
    }
    for(let i=-2;i<=2;i++){
      const q=i*.42;
      bead(g,ivory,-.02+.027*sin(q),-.016+.009*(1-cos(q)),s*.042,.0038,.0016,.0018).rotation.z=q*.55;
    }
  }
}
export function makeToy(id,scale=1){
  const toy=group();
  ({ball,disc,bird})[id](toy);
  inlay(toy);
  toy.traverse(o=>{
    if(!o.material)return;
    o.material.transparent=false;
    o.material.depthWrite=true;
    o.material.shininess=id==='disc'?32:8;
    o.material.specular.setHex(id==='disc'?0x332622:0x11090a);
  });
  toy.name='Retrieve · '+id;
  toy.scale.setScalar(scale);
  return toy;
}

export function props(scene,id,size){
  const root=group(scene),toy=makeToy(id,size.scale);
  root.add(toy);
  const shadow=group(root);
  for(let i=1;i<=3;i++){
    const mat=new T.MeshBasicMaterial({color:0x603627,transparent:true,depthWrite:false,toneMapped:false,opacity:.08});
    const layer=new T.Mesh(new T.CircleGeometry(size.radius*(i*.37+.29),28),mat);
    layer.rotation.x=-PI/2;shadow.add(layer);
  }
  return {root,shadow,toy,dispose(){discard(root);}};
}
