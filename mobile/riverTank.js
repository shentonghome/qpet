import * as T from '../renderer/three.js';
import {clamp} from '../renderer/math.js';
import {fishShape,fishPaint} from './tankFish.js';
import {tankHall} from './tankHall.js';

const {sin,cos,PI,atan2}=Math;
// Front glass lanes. Each species gets its own clear turning radius, even
// if the owner has only one catch. Angling records are never rescaled.
const lanes={
  reed:[-.27,1.93,-4.21,.80],bass:[.06,1.24,-4.06,.85],silver:[-.48,.67,-4.22,.65],
  lantern:[-1.64,.541,-4.24,.56],cherry:[-1.32,1.39,-4.33,.93],lotus:[2.35,1.53,-4.03,.85],
  maple:[1.24,1.93,-4.27,.89],raindrop:[1.40,1.02,-4.12,.67],frost:[-2.22,2.05,-4.36,.75],
  moon:[-2.17,.96,-4.42,.83],star:[.79,.49,-3.92,1.02]
};
const guests={
  angel:['#fdcf54','#edbd44'],clown:['#ff7715','#f95a19'],tang:['#2f68ff','#ffd84d'],
  butterfly:['#ffe158','#ffd042'],tetra:['#2adfea','#f54b48'],sardine:['#8bceec','#698bbf']
};
const noise=n=>.5+.5*sin(n*107.03+.76);
function visitor(id){
  const [body,fin]=guests[id]||['#366d94','#9ccbe0'];
  return {id,body,fin};
}
function shoals(add){
  add('orca',1.19,3.087,-4.96,1.94,2.94,.47,.126,PI+.03);
  add('dolphin',-3.17,3.65,-6.3,1.49,1.85,.41,.22,.14);
  add('sail',3.35,3.56,-6.11,1.59,1.81,.37,.203,PI-.045);
  add('sword',-3.74,2.27,-5.46,1.38,1.66,.32,.204,.035);
  for(let i=0;i<5;i++)add('jelly',(i%2?1:-1)*(2.9+i*.415),1.71+i*.38,-5.45,.61+.32*noise(i),.44,.18,.08,i);
  for(let i=0;i<75;i++){
    const x=(i%15-7)*.216;
    add('sardine',x-1.23,3.88-.19*x+.41*noise(i),-7.73+.61*noise(i+56),
        .21+.1*noise(i*7),2.71,.44,.22,.058*sin(i)+.092*x);
  }
  for(const [id,n,cx,cy,cz,scale] of [
    ['angel',4,-2.88,1.73,-4.71,.47],['butterfly',4,3.17,1.04,-4.54,.48],
    ['clown',5,-2.93,.765,-4.11,.34],['tang',4,2.76,2.17,-4.47,.44],
    ['tetra',12,.86,1.95,-5.42,.21],['tetra',8,2.44,.62,-4.93,.21]
  ]){
    for(let i=0;i<n;i++){
      add(id,cx+(i-n/2)*.60*scale,cy+(i%2?.35:-.17)*scale+noise(i)*.085,cz-.32*noise(i),
        scale*(.78+.26*noise(i*2)),.53,.14,.364,.46*sin(i)+(cx>0?PI:0));
    }
  }
}
function release(object){
  if(object.isInstancedMesh)object.dispose();
  object.geometry?.dispose();
  object.material?.dispose();
}

export function petEyeHeight({breed,species}){
  if(breed==='yorkie'||breed==='devon')return .223;
  if(breed==='bichon'||breed==='ragdoll')return .307;
  if(species==='dog')return breed==='shiba'?.391:.51;
  return .274;
}
export class RiverTank{
  constructor(api,eye=.274){
    this.api=api;
    this.scene=new T.Scene();
    this.scene.background=new T.Color('#02070f');
    this.camera=new T.PerspectiveCamera(54,1,.035,30);
    this.camera.position.set(0,eye,0);
    this.fish=new Map();this.batches=[];
    this.clock={value:0};
    this.px=tankHall(this.scene,this.clock);
    this.yaw=this.tilt=0;
    this.scratch=new T.Object3D();
    this.project=new T.Vector3();
  }
  clear(){
    for(const {mesh} of this.batches){
      this.scene.remove(mesh);release(mesh);
    }
    this.batches.length=0;this.fish.clear();
    this._selected=null;
  }
  fill(records,selected){
    this.clear();
    const schools=new Map();
    function add(id,x,y,z,size,reach,depth,speed,phase,record){
      if(!schools.has(id))schools.set(id,[]);
      const list=schools.get(id);
      list.push({id,x,y,z,size,reach,depth,speed,phase,record,slot:list.length,at:new T.Vector3()});
    }
    shoals(add);
    let extra=0;
    for(const v of records){
      const f=this.api.fish(v.id);
      if(!f?.tank)continue;
      const [x,y,z,length]=lanes[v.id];
      const size=length*(v.cm?1+.21*((v.cm-f.min)/(f.max-f.min)-.5):1);
      const a=(v.uid%2?0:PI)+.31*(noise(v.seed)-.5);
      const speed=(v.id==='star'?.26:.39)+.14*noise(v.seed*.72);
      if(!schools.has(v.id)){
        add(v.id,x,y,z,size,.316,.148,speed,a,v);
      }else{
        // A staggered second curtain leaves gaps in the near school.
        const i=extra++,row=Math.floor(i/6)%5,level=Math.floor(i/30);
        add(v.id,(i%6-2.5)*.88,.86+row*.55+.074*noise(i),-5.19-.71*(level%4),
          size*(level?.78:.91),.236,.121,speed,a+.37*level,v);
      }
    }
    for(const [id,list] of schools){
      const geometry=fishShape(this.api.fish(id)||visitor(id),id==='sardine'||id==='tetra');
      const rhythm=new T.InstancedBufferAttribute(new Float32Array(3*list.length),3);
      geometry.setAttribute('rhythm',rhythm);
      const mesh=new T.InstancedMesh(geometry,fishPaint(id,this.clock),list.length);
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for(const f of list){
        const r=noise(f.record?.seed||f.slot+f.y);
        const beat=id==='orca'||id==='dolphin'?1.5:id==='star'||id==='jelly'?2.2:id==='bass'?8:5;
        rhythm.setXYZ(f.slot,6.28*r,beat*(.78+.44*r),0);
        if(f.record){f.rhythm=rhythm;this.fish.set(f.record.uid,f);}
      }
      this.scene.add(mesh);
      this.batches.push({id,list,mesh});
    }
    this.selected=selected;
  }
  set selected(uid){
    for(const key of [this._selected,uid]){
      const f=this.fish.get(key);
      if(f){f.rhythm.setZ(f.slot,key===uid?1:0);f.rhythm.needsUpdate=true;}
    }
    this._selected=uid;
  }
  get selected(){return this._selected;}
  rotate(dx,dy){
    this.yaw=clamp(this.yaw+dx,-1.22,1.22);
    this.tilt=clamp(this.tilt+dy,-.52,.62);
    this.orient();
  }
  orient(){
    this.camera.rotation.set(clamp(this.pitch+this.tilt,-.219,.92),this.yaw,0,'YXZ');
    this.camera.updateMatrixWorld();
  }
  update(dt,width,height){
    const cam=this.camera;
    const aspect=Math.max(1,width)/Math.max(1,height);
    if(cam.aspect!==aspect||this.pitch===undefined){
      cam.aspect=aspect;
      cam.fov=clamp(Math.atan(.91/aspect)*360/PI,48,64);
      this.pitch=Math.atan(.588*Math.tan(cam.fov*PI/360))-Math.atan((cam.position.y-.15)/3.43);
      cam.updateProjectionMatrix();this.orient();
    }
    const t=this.clock.value+=dt,object=this.scratch;
    for(const {list,mesh,id} of this.batches){
      for(const f of list){
        const a=t*f.speed+f.phase;
        const yaw=atan2(sin(a)*f.depth,cos(a)*f.reach);
        f.at.set(f.x+sin(a)*f.reach,f.y+(id==='jelly'?.25:.066)*sin(1.69*a),f.z+cos(a)*f.depth);
        object.position.copy(f.at);
        object.rotation.set((id==='star'?.50:.085)*cos(yaw),id==='jelly'?0:yaw,.071*cos(1.69*a),'YXZ');
        object.scale.setScalar(f.size);object.updateMatrix();
        mesh.setMatrixAt(f.slot,object.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  position(uid){
    const f=this.fish.get(uid);
    if(!f)return;
    const p=this.project.copy(f.at).applyMatrix4(this.camera.matrixWorldInverse);
    if(p.z>=0)return p.set(Math.sign(p.x)*2,0,0);
    return p.applyMatrix4(this.camera.projectionMatrix);
  }
  pick(x,y,w,h){
    let closest=1,uid;
    for(const [key,f] of this.fish){
      const p=this.position(key);
      const size=f.size*h/(-f.at.z*Math.tan(this.camera.fov*PI/360)*2);
      const d=Math.hypot(((1+p.x)*w/2-x)/Math.max(15,size*.47),((1-p.y)*h/2-y)/Math.max(15,size*.226));
      if(d<closest){uid=key;closest=d;}
    }
    return uid;
  }
  draw(renderer){
    this.px.value=renderer.getPixelRatio();
    renderer.render(this.scene,this.camera);
  }
  dispose(){
    this.clear();
    this.scene.traverse(release);
    this.scene.clear();
  }
}
