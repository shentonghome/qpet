import * as T from '../renderer/three.js';
import {smooth,clamp} from '../renderer/math.js';
import {supportedBy} from './wallMount.js';

const v=value=>({value});
const vec=()=>new T.Vector3();
const N=3;
export function cutawayInputs(){
  return {veilMode:v(0),veilStrength:v(0),veilFade:v(0),veilWhole:v(0),veilFollow:v(0),
    apertures:v(Array.from({length:N},()=>new T.Vector4()))};
}

// A set of soft cones between lens and subjects in metres. The projected
// aperture stays fixed on a companion when orbiting past a tree or jamb.
// Architecture can span several rooms. Clip it in depth. For movable
// objects use one silhouette instead of slicing through a closed mesh.
export const veilShader=`
uniform float veilMode,veilStrength,veilFollow,veilFade,veilWhole;
uniform vec4 apertures[3];
float veilAt(vec3 point,vec3 lens){
  if(veilMode<.5||veilStrength<=0.||veilFade<=0.)return 0.;
  vec3 ray=point-lens;
  float opening=veilWhole*.789;
  for(int i=0;i<3;i++){
    float radius=apertures[i].w;
    if(radius<=.0)break;
    vec3 to=apertures[i].xyz-lens;
    float dist2=max(.0001,dot(to,to));
    float t=dot(ray,to)/dist2;
    if(t<=0.||t>=1.)continue;
    vec3 gap=ray-to*t;
    // A wall almost touching the lens occupies the whole picture. Open
    // the cone gradually there rather than painting a hard circular hole.
    float depth=(1.-t)*sqrt(dist2);
    float r=max(.0001,t*radius*(1.76-.76*smoothstep(.27,.88,t)));
    float aperture=1.-smoothstep(.036,1.,dot(gap,gap)/(r*r));
    float clarity=.789+.211*veilFollow*aperture;
    opening=max(opening,clarity*smoothstep(.024,.38,depth));
  }
  return opening*veilStrength*veilFade;
}`;

// A single low-resolution RGBA view with ordinary opaque depth testing.
// Only the frontmost surface contributes. Three glassy walls therefore
// veil the pet by the same small amount as one, with no dark alpha stack.
// This pass has its own depth; focus blur still sees the actual animal.
function screen(){
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
    uniforms:{cover:v(null)},
    vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D cover;
      void main(){
        gl_FragColor=texture2D(cover,st);
        #include <colorspace_fragment>
      }`
  }));
  quad.name='Foreground silhouette';
  quad.frustumCulled=false;quad.visible=false;quad.renderOrder=29;
  return quad;
}

export class Cutaway{
  constructor(mats,root){
    const src=mats.china,u=this.u=src.uniforms;
    this.material=src;
    this.extras=new Set([mats.glass,mats.fire]);
    // All three materials share a single program and lighting state.
    const version=mode=>new T.ShaderMaterial({
      vertexShader:src.vertexShader,fragmentShader:src.fragmentShader,
      uniforms:{...u,veilMode:v(mode)},vertexColors:true,toneMapped:false
    });
    this.cut=version(1);this.veil=version(2);
    this.screen=screen();root.add(this.screen);
    this.scene=new T.Scene();this.rows=new Map();
    this.records=new WeakMap();
    // The colour and occlusion passes share a per-object transition but
    // still use just one shader each. Unmarked transparent extras retain
    // their normal opacity, even when a different aquarium is fading.
    this.fade=(renderer,scene,camera,geometry,obj)=>{
      const row=this.records.get(obj);
      const mat=obj.material;
      const fade=row?smooth(0,1,row.progress):0;
      const whole=row?.whole?1:0;
      if(mat.uniforms.veilFade.value!==fade||mat.uniforms.veilWhole.value!==whole){
        mat.uniforms.veilFade.value=fade;mat.uniforms.veilWhole.value=whole;
        mat.uniformsNeedUpdate=true;
      }
    };
    this.cut.onBeforeRender=this.veil.onBeforeRender=this.fade;
    this.eye=vec();this.to=vec();this.ray=vec();
    this.frame=0;
    this.clear=new T.Color();
  }
  begin(view,anchor,heads,strength,tracking){
    const u=this.u;
    this.frame++;this.eye.copy(view.eye);
    this.screen.visible=false;
    u.veilStrength.value=strength;
    this.step=this.last==null||view.t<=this.last?1:Math.min(1,(view.t-this.last)/.3);
    this.last=view.t;
    u.veilFollow.value+=clamp(Number(!!tracking)-u.veilFollow.value,-this.step,this.step);
    let count=0;
    const put=(p,main)=>{
      const distance=this.eye.distanceTo(p);
      const shortSide=distance*Math.tan(view.camera.fov*Math.PI/360)*Math.min(1,view.camera.aspect);
      const radius=main?clamp(shortSide*1.04,1.03,4.85):clamp(shortSide*.72,.77,2.48);
      u.apertures.value[count++].set(p.x,p.y,p.z,radius);
    };
    if(strength>0){
      put(anchor,true);
      for(const p of heads||[]){
        if(count===N)break;
        const d=anchor.distanceToSquared(p);
        if(d>.095&&(!tracking||d<10.2))put(p,false);
      }
    }
    for(;count<N;count++)u.apertures.value[count].w=0;
  }
  // Conservative intersection of a padded segment and a metre-space box.
  // The exact per-pixel cone handles a sloped view and split-level rooms.
  intersects(box,y,h,pad=.09,maxMargin=.53){
    const eye=this.eye;
    for(const p of this.u.apertures.value){
      if(!p.w)break;
      const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z;
      const dist=Math.max(.001,dx*dx+dy*dy+dz*dz);
      const at=((box.x-eye.x)*dx+(y+h*.5-eye.y)*dy+(box.z-eye.z)*dz)/dist;
      const rad=((box.w*.5+pad)*Math.abs(dx)+(h*.5+pad)*Math.abs(dy)+(box.d*.5+pad)*Math.abs(dz))/dist;
      if(at-rad>=1||at+rad<=0)continue;
      // Select only real sight-line obstructions. The much wider clear
      // region used for shading must not dissolve a neighbouring shelf.
      const margin=Math.min(maxMargin,p.w*.39)*Math.min(1,at+rad)+pad;
      if(Math.min(p.y,eye.y)>y+h+margin||Math.max(p.y,eye.y)<y-margin)continue;
      let l=0,r=1;
      for(const dim of ['x','z','y']){
        const center=dim==='y'?y+.5*h:box[dim];
        const delta=eye[dim]-p[dim],start=center-p[dim];
        const half=(dim==='y'?h:dim==='x'?box.w:box.d)*.5+margin;
        if(Math.abs(delta)<1e-5){
          if(Math.abs(start)>half){l=2;break;}
        }else{
          const a=(start-half)/delta,b=(start+half)/delta;
          l=Math.max(l,Math.min(a,b));r=Math.min(r,Math.max(a,b));
          if(l>r)break;
        }
      }
      if(l<=r)return true;
    }
    return false;
  }
  mark(obj,support,whole=false){
    if(!obj?.visible)return;
    if(obj.isMesh&&(obj.material===this.material||obj.material===this.cut)){
      let row=this.rows.get(obj);
      if(!row){
        const copy=new T.Mesh(obj.geometry,this.veil);
        copy.matrixAutoUpdate=false;
        this.scene.add(copy);
        this.rows.set(obj,row={copy,progress:0});
        this.records.set(obj,row);this.records.set(copy,row);
        obj.material=this.cut;
      }
      row.frame=this.frame;row.whole=whole;
      support=row;
    }else if(obj.isMesh&&(this.extras.has(obj.material)||obj.userData.weatherGlass||obj.userData.glass)){
      // Match the pane, aquarium and flame to their supporting furniture.
      // Otherwise a floating opaque mirror remains in front of the pet.
      const material=obj.material;
      if(!material.uniforms.veilMode){
        const u=this.u;
        Object.assign(material.uniforms,{veilMode:v(1),apertures:u.apertures,veilStrength:u.veilStrength,
          veilFade:v(0),veilWhole:v(0),veilFollow:u.veilFollow,
          veilMeter:u.meter,veilHome:u.home});
        material.onBeforeRender=this.fade;
        material.vertexShader='varying vec3 veilPoint;\n'+material.vertexShader.replace('void main(){',
          'void main(){veilPoint=(modelMatrix*vec4(position,1.)).xyz;');
        material.fragmentShader='varying vec3 veilPoint; uniform float veilMeter; uniform vec3 veilHome;\n'+
          veilShader+material.fragmentShader.replace('#include <colorspace_fragment>',
          'float mask=veilAt(veilPoint*veilMeter+veilHome,cameraPosition*veilMeter+veilHome);'+
          (material.transparent?'gl_FragColor.a*=1.-smoothstep(.025,.72,mask);':'if(mask>.32)discard;')+
          '\n#include <colorspace_fragment>');
        material.needsUpdate=true;
      }
      if(support)this.records.set(obj,support);
    }
    for(const child of obj.children){
      this.mark(child,support,whole);
      support??=this.rows.get(child);
    }
  }
  finish(reset=false){
    for(const [obj,row] of this.rows){
      if(!reset&&row.frame===this.frame){
        row.progress=Math.min(1,row.progress+this.step);
        continue;
      }
      let connected=!reset;
      for(let node=obj;connected&&node!==this.screen.parent;node=node.parent){
        if(!node.parent||!node.visible)connected=false;
      }
      row.progress=connected?Math.max(0,row.progress-this.step):0;
      if(row.progress>0)continue;
      if(obj.material===this.cut)obj.material=this.material;
      this.records.delete(obj);
      this.scene.remove(row.copy);this.rows.delete(obj);
    }
  }
  // Do not accidentally pick a translucent shelf in front of a bowl.
  // WorldPoint is in the renderer's rig units here.
  through(obj,worldPoint){
    const row=this.records.get(obj);
    if(this.u.veilStrength.value<.5||!row||row.progress<.52)return false;
    if(row.whole)return true;
    const ray=this.ray.copy(worldPoint).multiplyScalar(this.u.meter.value).add(this.u.home.value).sub(this.eye);
    for(const p of this.u.apertures.value){
      if(!p.w)break;
      const to=this.to.copy(p).sub(this.eye);
      const d=Math.max(.001,to.lengthSq()),t=to.dot(ray)/d;
      const depth=(1-t)*Math.sqrt(d);
      if(t>0&&depth>.26)return true;
    }
    return false;
  }
  capture(renderer,view){
    if(!this.rows.size||this.u.veilStrength.value<=.001)return;
    const aspect=view.camera.aspect;
    const size=[384,512,768,960][this.u.quality.value]||512;
    const width=Math.round(Math.min(1,aspect)*size),height=Math.round(Math.min(1,1/aspect)*size);
    if(!width||!height)return;
    if(!this.rt)this.rt=new T.WebGLRenderTarget(width,height,{stencilBuffer:false});
    else if(this.rt.width!==width||this.rt.height!==height)this.rt.setSize(width,height);
    for(const [obj,row] of this.rows){
      obj.updateWorldMatrix(true,false);
      row.copy.matrix.copy(obj.matrixWorld);
    }
    const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    try{
      renderer.setClearColor(0,0);
      renderer.setRenderTarget(this.rt);renderer.render(this.scene,view.camera);
      this.screen.material.uniforms.cover.value=this.rt.texture;
      this.screen.visible=true;
    }finally{
      renderer.setRenderTarget(old);
      renderer.setClearColor(this.clear,alpha);
    }
  }
  free(){
    this.frame++;this.finish(true);this.last=null;
    this.screen.visible=false;
    this.u.veilStrength.value=0;
    this.screen.material.uniforms.cover.value=null;
    this.rt?.dispose();this.rt=null;
  }
  dispose(){
    this.free();
    this.screen.removeFromParent();
    this.screen.material.dispose();this.screen.geometry.dispose();
    this.cut.dispose();this.veil.dispose();
  }
}

// Manual floor changes are explicit dollhouse cutaways. Normal orbiting
// never shrinks a wall or switches off an entire object at a distance.
export function reveal(view,settings,{anchor,heads,outer,care,perch,step,heights,tracking}){
  const H=globalThis.QPetHabitat,room=view.room;
  const {solidView,edit}=settings;
  const veil=view.cutaway;
  const mount=edit&&view.wallView?.item;
  const compact=edit&&!mount&&!view.homecoming&&(view.building||view.choosingWall);
  const amount=solidView||edit&&!mount?0:1-smooth(.025,.47,outer);
  veil.begin(view,anchor,heads,amount,tracking);
  const level=view.deck===1;
  // The roof closes from the far eaves first. Its upper storey must be
  // present before the first strip appears, even when zooming from 1F.
  const upper=!!(room.loft&&(level||solidView||outer>.015));
  if(room.loft)room.loft.visible=upper;
  if(room.stairs)room.stairs.visible=true;
  const mark=(obj,r,floor,h,pad)=>{
    if(view.free&&view.fixed?.subject===obj)return;
    if(amount&&veil.intersects(r,floor,h,pad))veil.mark(obj);
  };
  if(amount&&tracking&&!settings.tend&&view.crops?.hedges){
    for(const hedge of view.crops.hedges){
      const b=hedge.userData.verge;
      mark(hedge,b,hedge.parent.position.y,b.h,.074);
    }
    for(const plot of view.crops.plots){
      if(!plot.crop||!plot.id)continue;
      mark(plot.crop,plot.bounds,plot.g.position.y,1.24,.055);
    }
  }
  for(const r of room.trees){
    r.obj.visible=true;
    // When the counter is the camera subject keep the facade intact.
    // It still fades normally if it is between the camera and a pet.
    if(r.route&&view.free&&Math.abs(anchor.x-r.x)<r.w/2&&Math.abs(anchor.z-r.z)<r.d/2)continue;
    mark(r.obj,r,r.y||0,r.h,r.rail?.03:.13);
  }
  function parts(floor,storey){
    const height=edit&&!mount?.182:1;
    const frames=storey.frames||[],walls=storey.walls||H.walls;
    for(const r of frames){
      r.obj.visible=true;
      r.obj.scale.y=height;
      mark(r.obj,r,floor,r.h||2.78);
    }
    for(let i=0;i<storey.partitions.length;i++){
      const obj=storey.partitions[i],wall=obj.userData.bounds||walls[i];
      obj.visible=true;
      // The indoor tour uses a cutaway. A clock or TV should still have
      // a real supporting panel, even when its neighbours are folded down.
      const support=edit&&!mount&&!compact&&view.mounts?.some(f=>H.baseY(f)===floor&&supportedBy(f,wall));
      obj.scale.y=support?1:height;
      const back=mount&&H.baseY(mount)===floor&&supportedBy(mount,wall);
      if(wall&&!back)mark(obj,wall,wall.y??floor,wall.h||2.84,.28);
    }
  }
  parts(0,room);
  if(upper)parts(3,room.loft);
  if(room.stairs&&amount&&view.layout.plan?.stairs){
    const box=room.stairs.userData.bounds;
    if(box)mark(room.stairs,box,box.y,box.h,.13);
  }
  for(const f of view.layout.items){
    const obj=view.furniture.get(f.id),spec=H.catalog[f.type];
    if(!obj)continue;
    obj.visible=(f.deck!==1||upper)&&(edit?!view.previewIds?.has(f.id):f.id!==view.hiddenItem);
    if(H.hanging(f)&&(compact||obj.userData.folded)){
      obj.userData.folded=!!compact;
      obj.scale.y=compact?.182:1;
      obj.position.y=H.baseY(f)+(f.y||0)*obj.scale.y;
    }
    if(!obj.visible||!amount||mount?.id===f.id||spec.category===5||spec.use==='ball'||f.type.startsWith('fetch')||
      f.id===perch||f.id===care?.id||
      settings.supports?.includes(f.id)||f.id===step?.support?.id||f.id===settings.subject?.walk?.perch?.id||
      view.company?.others?.some(peer=>peer.node?.visible&&peer.walk?.perch?.id===f.id))continue;
    if(view.free&&view.fixed?.subject===obj)continue;
    const throwing=settings.aimThrow||settings.fetch;
    const y=(f.y||0)+(f.deck===1?3:0);
    if(veil.intersects(H.box(f),y,heights[f.type]||spec.h,throwing?.012:.025,throwing?.102:.234)){
      veil.mark(obj,null,true);
    }
  }
  veil.finish(!amount);
}
