import * as T from '../renderer/three.js';
import {smooth} from '../renderer/math.js';

// One shared bank of sunlit cumulus. Bake the noise once, so the descent
// does not require a full-screen volumetric shader on a phone.
function vapour(){
  const side=256,rgba=new Uint8Array(side*side*4),field=new Float32Array(4096);
  let seed=1771;
  for(let i=0;i<4096;i++)field[i]=(seed=seed*16807%2147483647)/2147483647;
  function noise(x,y){
    let i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    a*=a*(3-2*a);b*=b*(3-2*b);
    const u=(j&63)*64,v=((j+1)&63)*64,l=i&63,r=(i+1)&63;
    return ((1-a)*field[u+l]+a*field[u+r])*(1-b)+((1-a)*field[v+l]+a*field[v+r])*b;
  }
  for(let j=0,n=0;j<side;j++)for(let i=0;i<side;i++){
    const x=i/side-.5,y=j/side-.5;
    let p=0;
    for(let f=5,weight=.64;f<=160;f*=2,weight*=.52)p+=(noise(x*f,y*f)-.5)*weight;
    const r=Math.sqrt(x*x+y*y);
    const density=(1-smooth(.05,.48,r-.43*p))*(1-smooth(.41,.5,r));
    const shade=smooth(-.23,.18,p+y*.68+.035);
    rgba[n++]=194+61*shade;rgba[n++]=207+45*shade;rgba[n++]=230+10*shade;
    rgba[n++]=255*density;
  }
  const map=new T.DataTexture(rgba,side,side);
  map.colorSpace=T.SRGBColorSpace;map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

export class CloudFlight{
  constructor(world){
    this.world=world;
    const group=this.root=new T.Group();
    group.matrixAutoUpdate=false;
    group.renderOrder=19000;
    world.group.add(group);
    const flat=(color,map=null)=>new T.MeshBasicMaterial({color,map,transparent:true,
      depthWrite:false,depthTest:false,toneMapped:false,fog:false});
    const plane=new T.PlaneGeometry(1,1);
    const mesh=(geometry,material,order,parent=group)=>{
      const o=new T.Mesh(geometry,material);o.renderOrder=order;o.frustumCulled=false;parent.add(o);
      return o;
    };
    const map=this.map=vapour();
    this.sky=mesh(plane,flat('#68bceb'),19000);
    this.banks=Array.from({length:3},(_,i)=>{
      const material=flat(0xffffff,map);
      const cells=Array.from({length:7},(_,j)=>{
        const o=mesh(plane,material,19001+i);
        o.rotation.z=.23*Math.sin(j+8*i);
        return o;
      });
      return {material,cells};
    });
    // The keepsake's brass rims and individually hinged wings are real
    // geometry, sharing the flight's depth axis with the cloud layers.
    const badge=this.badge=new T.Group();
    badge.renderOrder=19010;group.add(badge);
    const amber=flat('#bd652e'),gold=flat('#fdb851'),cream=flat('#fff3ce'),rose=flat('#bb193c');
    const oval=new T.SphereGeometry(1,20,12);
    const add=(parent,material,x,y,z,w,h,angle,order)=>{
      const a=mesh(oval,material,order,parent);
      a.position.set(x,y,z);a.scale.set(w,h,.064);a.rotation.z=angle;
    };
    this.wings=[-1,1].map(sign=>{
      const g=new T.Group();g.renderOrder=19010;g.position.x=.72*sign;badge.add(g);
      for(let j=0;j<3;j++){
        const x=sign*(.5+.058*j),y=-.32+j*.23,a=sign*(j-1)*.17;
        add(g,gold,x,y-.052,-.05,.53+j*.077,.13,a,19011+2*j);
        add(g,cream,x,y,0,.53+j*.077,.13,a,19012+2*j);
      }
      return g;
    });
    [amber,gold,amber,cream,amber,gold].forEach((color,j)=>{
      const d=[1.03,.97,.902,.83,.774,.752][j];
      add(badge,color,0,0,j*.034,d,d,0,19020+j);
    });
    for(const sign of [-1,1]){
      add(badge,rose,.168*sign,.39,.24,.135,.212,-.23*sign,19030);
      add(badge,rose,.46*sign,.178,.24,.116,.181,-.46*sign,19030);
      add(badge,rose,.134*sign,-.233,.24,.29,.264,-.47*sign,19030);
    }
    this.confetti=Array.from({length:23},(_,i)=>mesh(plane,[rose,amber,cream,gold][i%4],19032));
  }
  frame(camera,t){
    const root=this.root;
    // Use the live inverse transform; the entire island moves under the
    // animal's unscaled rig. One vertical field of view at z=1 is one unit.
    this.world.group.updateWorldMatrix(true,false);
    root.matrix.copy(this.world.group.matrixWorld).invert().multiply(camera.matrixWorld);
    root.matrixWorldNeedsUpdate=true;
    const span=Math.tan(camera.fov*Math.PI/360)*2,aspect=camera.aspect;
    const place=(o,x,y,z,w,h=w)=>{
      // Wide island views use a tight near/far ratio. Map each travelling
      // sheet into that live frustum without changing its angular size.
      const depth=camera.near+(camera.far-camera.near)*(.2+.085*z);
      const s=span*depth/z;
      o.position.set(x*s*aspect,y*s,-depth);
      o.scale.set(w*s,h*s,w*s);
    };
    place(this.sky,0,0,6,6.1*aspect,6.1);
    this.sky.material.opacity=1-.83*smooth(.65,1.38,t)-.17*smooth(1.67,3.33,t);
    this.banks.forEach(({material,cells},i)=>{
      const d=1-.31*i,z=d*(1-.93*smooth(.14+i*.03,3-i*.62,t));
      material.opacity=(.88-.07*i)*(1-smooth(1.4-.5*i,2.64-.6*i,t));
      cells.forEach((o,j)=>{
        o.visible=material.opacity>.002;
        if(!o.visible)return;
        const r=j===6?.25:.39+.07*Math.sin(j*5+i*3)+.16*smooth(.7,1.67,t);
        const a=(j+i*.42)*Math.PI/3;
        const drift=(i%2?-1:1)*(j===6?.35:.022)*t;
        const w=d*(.74+.14*Math.sin(4*j+i));
        place(o,d*(Math.cos(a)*r+drift),d*(Math.sin(a)*r+.032*t),z,w*Math.max(.78,aspect*1.14),w);
      });
    });
    const z=.48+t*t*.66,flap=.41*Math.sin(t*17);
    const s=.074*Math.min(aspect,.61);
    place(this.badge,z*(.16*Math.sin(t*6)-t*.11),z*(.11*Math.cos(6*t)+.045),z,s);
    this.badge.rotation.set(.21*Math.sin(8*t),.3*Math.cos(t*6),-.24*Math.cos(t*4));
    this.wings[0].rotation.z=-flap;this.wings[1].rotation.z=flap;
    this.badge.visible=t<1.48;
    if(t>1.1)this.badge.scale.multiplyScalar(Math.max(.001,1-smooth(1.1,1.48,t)));
    this.confetti.forEach((o,j)=>{
      o.visible=t<1.35;
      if(!o.visible)return;
      const d=.33+.023*j;
      place(o,.446*d*Math.sin(7.2*j+t*.48),d*(.45*Math.cos(j*1.62)-.13*t),
        d*(1-.65*t),.009*d,.016*d);
      o.rotation.set(j+t*5,t*3,j*5-t*6);
    });
  }
  dispose(){
    this.root.removeFromParent();
    const resources=new Set([this.map]);
    this.root.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);}});
    for(const resource of resources)resource.dispose();
  }
}
