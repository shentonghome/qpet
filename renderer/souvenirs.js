import * as T from './three.js';
import {group,bead,stem,glow,star} from './miniatures.js';
import {TAU} from './math.js';

// Bake each rigid charm into one lit mesh. A rose's petals can share a
// draw call even though the whole rose still sways independently.
export function inlay(root){
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(), pieces=[];
  let n=0,indices=0;
  root.traverse(node=>{
    if(!node.material?.isMeshPhongMaterial||!node.geometry?.index)return;
    pieces.push(node);
    n+=node.geometry.attributes.position.count;
    indices+=node.geometry.index.count;
  });
  if(pieces.length<2)return root;
  const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(n*3),3),
    norm=new T.BufferAttribute(new Float32Array(n*3),3),color=new T.BufferAttribute(new Float32Array(n*3),3);
  const ids=new (n>65535?Uint32Array:Uint16Array)(indices);
  const v=new T.Vector3(),m=new T.Matrix4(),normal=new T.Matrix3(),tint=new T.Color();
  let ix=0,o=0;
  for(const part of pieces){
    m.multiplyMatrices(inv,part.matrixWorld);normal.getNormalMatrix(m);
    const {position:p,normal:a,color:c}=part.geometry.attributes;
    for(const i of part.geometry.index.array)ids[ix++]=o+i;
    for(let i=0;i<p.count;i++,o++){
      v.fromBufferAttribute(p,i).applyMatrix4(m);pos.setXYZ(o,v.x,v.y,v.z);
      v.fromBufferAttribute(a,i).applyNormalMatrix(normal);norm.setXYZ(o,v.x,v.y,v.z);
      if(c)tint.fromBufferAttribute(c,i);else tint.copy(part.material.color);
      color.setXYZ(o,tint.r,tint.g,tint.b);
    }
    part.removeFromParent();part.material.dispose();part.geometry.dispose();
  }
  g.setIndex(new T.BufferAttribute(ids,1));
  g.setAttribute('position',pos);g.setAttribute('normal',norm);g.setAttribute('color',color);
  root.add(new T.Mesh(g,new T.MeshPhongMaterial({vertexColors:true,shininess:39,specular:0x3e3026,
    depthWrite:false,transparent:true,toneMapped:false})));
  return root;
}

const gold=[0xae5c1a,0xffdc8a];
function brass(o,kind){
  // Lathed silhouette, flared lip, bead striker, and a stitched silk tail.
  const shell=bead(o,kind==='calico'?[0x358991,0xfff0db]:gold,0,0,0,.088,.091,.078,
    p=>{p.x*=1-.41*p.y;p.z*=1-.41*p.y;p.y=Math.max(-.57,p.y);});
  if(kind==='calico')shell.material.shininess=86;
  bead(o,[0xbf642b,0xffe89d],0,-.049,0,.102,.011,.096);
  bead(o,0x965227,0,-.076,0,.02,.023,.02);
  bead(o,0xffdd89,0,.091,0,.014,.024,.014);
  for(let k=0;k<8;k++)bead(o,0xfff1c3,.087*Math.sin(k*TAU/8),-.02,.08*Math.cos(k*TAU/8),.0055);
  if(kind==='calico'){
    stem(o,0x8e4e38,[[0,-.052],[0,-.106],[.008,-.139]],.0026);
    bead(o,[0xca4944,0xffbf83],.008,-.199,0,.028,.083,.004,p=>{p.z+=p.y*p.y*3;}).rotation.z=-.18;
    bead(o,0xffdf9a,.009,-.184,.005,.01,.01,.005);
  }
  glow(o,0xffc765,0,0,-.13,.43,.4,.34);
}
function lamp(o){
  bead(o,[0xffab2c,0xfff7bd],0,0,0,.061,.084,.061);
  for(const s of [-1,1]){
    bead(o,[0x804629,0xb46540],0,s*.078,0,.08,.021,.08);
    stem(o,0x945934,[[s*.046,-.074,.043],[s*.055,0,.043],[s*.046,.074,.043]],.005);
  }
  stem(o,0xaa6732,[[-.045,.08],[0,.152],[.045,.08]],.005);
  glow(o,0xffac34,0,0,-.09,.59,.57,.68);
  glow(o,0xffe692,0,-.126,-.07,.37,.46,.22,true);
}
function pine(o){
  for(let j=0;j<4;j++){
    const y=j*.095;
    bead(o,[0x183e48,0x5aa399],0,y,0,.157-.019*j,.121,.113,p=>{p.x*=1-p.y*.79;p.z*=1-p.y*.73;});
    bead(o,[0xaec8d1,0xfffbed],0,y+.036,.001,.149-.019*j,.101,.115,p=>{p.x*=1-p.y*.64;p.z*=1-p.y*.64;});
  }
  bead(o,0x744333,0,-.113,0,.034,.077,.034);
}
function pendant(o,breed,c){
  if(breed==='siamese'||breed==='calico')return brass(o,breed);
  if(breed==='samoyed'||breed==='husky')return lamp(o);
  if(breed==='tuxedo'){
    const ring=group(o);ring.rotation.z=-.61;
    const pts=Array.from({length:19},(_,i)=>[.087*Math.sin(.315*i),.087*Math.cos(.315*i)]);
    stem(ring,gold,pts,.011);
    star(o,0,0,.059,0xffb331);
    glow(o,0xffcd76,0,0,-.03,.49,.49,.45);return;
  }
  // Small enamel and pearl pieces match the flowers on the lower edge.
  const side=breed==='british'||breed==='yorkie';
  if(side){
    for(let i=-1;i<=1;i++){
      bead(o,gold,i*.057,Math.abs(i)*.016,0,.019,.066,.028).rotation.z=-i*.48;
      bead(o,c.petals,i*.078,.075,0,.014);
    }
    bead(o,gold,0,-.04,0,.094,.021,.052);
  }else{
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      bead(o,c.petals,.057*Math.sin(a),.057*Math.cos(a),0,.034,.05,.015).rotation.z=-a;
    }
  }
  bead(o,gold,0,0,.023,.026);
  bead(o,[0xdfab87,0xfffed9],0,-.114,0,.023,.036,.022);
}

export function souvenir(layer,breed,c){
  const anchor=group(layer,.793,1.01,-.054);
  anchor.name='Hanging · '+breed;
  const line=group(anchor);
  stem(anchor,gold,[[0,0],[.002,.42],[.004,1.62]],.0034);
  stem(line,gold,[[0,0],[-.004,-.145],[0,-.214]],.0034);
  for(let j=0;j<4;j++)bead(line,j%2?0xf1c99c:c.rim,0,-.062-j*.027,0,.009);
  const bob=group(line,0,-.26);
  pendant(bob,breed,c);inlay(line);
  let tree;
  if(breed==='samoyed'||breed==='husky'){
    tree=group(layer,-.82,-.579,-.049);
    pine(tree);inlay(tree);
  }
  return (t,top=0,width=0,toolbar=0)=>{
    anchor.position.set(.793+width,1.01+top-toolbar,-.054);
    if(tree)tree.position.set(-.82-width,-.579-top*.84,-.049);
    line.rotation.z=.087*Math.sin(t*1.79)+.033*Math.sin(t*2.83);
  };
}
