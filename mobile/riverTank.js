import * as T from '../renderer/three.js';
import {clamp} from '../renderer/math.js';
import {fishShape,fishPaint} from './tankFish.js';
import {tankHall} from './tankHall.js';

const {sin,cos,PI,atan2}=Math;
// Position, display length and (optionally) swim radius, depth and pace.
// These are places for individual catches, never ambient schools.
const lanes={
  reed:[-.27,1.93,-4.21,.80],bass:[.06,1.24,-4.06,.85],silver:[-.48,.67,-4.22,.65],
  lantern:[-1.64,.541,-4.24,.56],cherry:[-1.32,1.39,-4.33,.93],lotus:[2.35,1.53,-4.03,.85],
  maple:[1.24,1.93,-4.27,.89],raindrop:[1.40,1.02,-4.12,.67],frost:[-2.22,2.05,-4.36,.75],
  moon:[-2.17,.96,-4.42,.83],star:[.79,.49,-3.92,1.02],
  angel:[-2.94,1.69,-4.79,.59],clown:[-2.97,.76,-4.18,.49],tang:[2.74,2.21,-4.73,.62],
  butterfly:[3.21,1.02,-4.54,.58],tetra:[1.68,.67,-4.89,.45],sardine:[.16,3.94,-7.39,.59,1.76,.35,.25],
  orca:[.74,3.03,-5.18,1.94,2.34,.47,.126],dolphin:[-2.67,3.65,-6.3,1.49,1.57,.41,.22],
  sail:[3.39,3.51,-6.18,1.59,1.51,.37,.203],sword:[-3.74,2.29,-5.46,1.38,1.36,.32,.204],
  jelly:[-1.24,2.65,-5.55,.79,.47,.18,.13]
};
const noise=n=>.5+.5*sin(n*107.03+.76);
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
    this._selected=null;this.reveal=false;
  }
  fill(records,selected){
    this.clear();
    const schools=new Map();
    function add(id,x,y,z,size,reach,depth,speed,phase,record){
      if(!schools.has(id))schools.set(id,[]);
      const list=schools.get(id);
      list.push({id,x,y,z,size,reach,depth,speed,phase,record,slot:list.length,at:new T.Vector3()});
    }
    let extra=0;
    for(const v of records){
      const f=this.api.fish(v.id);
      if(!f?.tank)continue;
      const [x,y,z,length,reach=.316,depth=.148,pace]=lanes[v.id];
      const size=length*(v.cm?1+.21*((v.cm-f.min)/(f.max-f.min)-.5):1);
      const a=(v.uid%2?0:PI)+.31*(noise(v.seed)-.5);
      const speed=pace??((v.id==='star'?.26:.39)+.14*noise(v.seed*.72));
      if(!schools.has(v.id)){
        // Keep a lone catch in view on a portrait phone, including large swimmers.
        const lone=records.length===1;
        add(v.id,lone?0:x,lone?1.52:y,z,size,lone?Math.min(reach,.82):reach,depth,speed,a,v);
      }else{
        // Keep repeat catches distinct. Large swimmers need wider spacing.
        const wide=length>1.1,cols=wide?3:6;
        const i=extra++,row=Math.floor(i/cols)%4,level=Math.floor(i/(4*cols));
        add(v.id,(i%cols-(cols-1)/2)*(wide?1.97:.88),.86+row*.79+.074*noise(i),-5.99-.49*(level%4),
          size*(level?.78:.91),.236,.121,speed,a+.37*level,v);
      }
    }
    for(const [id,list] of schools){
      const geometry=fishShape(this.api.fish(id));
      const rhythm=new T.InstancedBufferAttribute(new Float32Array(3*list.length),3);
      geometry.setAttribute('rhythm',rhythm);
      const mesh=new T.InstancedMesh(geometry,fishPaint(id,this.clock),list.length);
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for(const f of list){
        const r=noise(f.record.seed);
        const beat=id==='orca'||id==='dolphin'?1.5:id==='star'||id==='jelly'?2.2:id==='bass'?8:5;
        rhythm.setXYZ(f.slot,6.28*r,beat*(.78+.44*r),0);
        f.rhythm=rhythm;this.fish.set(f.record.uid,f);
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
    this.reveal=uid!==this._selected&&this.fish.has(uid);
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
    // A portrait screen can miss an entire lane. Turn once to the chosen
    // resident if off-screen, then leave the player's view alone.
    if(this.reveal){
      this.reveal=false;
      const p=this.position(this.selected);
      if(p&&(Math.abs(p.x)>.9||Math.abs(p.y)>.9)){
        const {x,y,z}=this.fish.get(this.selected).at;
        this.yaw=atan2(-x,-z);
        this.tilt=atan2(y-cam.position.y,Math.hypot(x,z))-this.pitch;
        this.orient();
      }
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
