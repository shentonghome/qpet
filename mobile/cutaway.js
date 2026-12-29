import * as T from '../renderer/three.js';
import {smooth,clamp} from '../renderer/math.js';

const v=value=>({value});
const vec=()=>new T.Vector3();
const N=3;
export function cutawayInputs(){
  return {veilMode:v(0),veilStrength:v(0),apertures:v(Array.from({length:N},()=>new T.Vector4()))};
}

// A set of soft cones between lens and subjects in metres. The projected
// aperture stays fixed on a companion when orbiting past a tree or jamb.
// Clip *in front* of it only; never erase the far edge of the same sofa.
export const veilShader=`
uniform float veilMode,veilStrength;
uniform vec4 apertures[3];
float veilAt(vec3 point,vec3 lens){
  if(veilMode<.5||veilStrength<=0.)return 0.;
  vec3 ray=point-lens;
  float opening=0.;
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
    float rim=mix(min(.64,radius),radius,smoothstep(.26,1.46,depth));
    float r=max(.0001,t*rim*(1.76-.76*smoothstep(.27,.88,t)));
    float aperture=1.-smoothstep(.23,1.,dot(gap,gap)/(r*r));
    opening=max(opening,aperture*smoothstep(.024,.48,depth));
  }
  return opening*veilStrength;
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
    this.eye=vec();this.delta=vec();this.to=vec();this.ray=vec();
    this.frame=0;
    this.clear=new T.Color();
  }
  begin(view,anchor,heads,strength){
    const u=this.u;
    this.frame++;this.eye.copy(view.eye);
    this.screen.visible=false;
    u.veilStrength.value=strength;
    let count=0;
    const put=(p,main)=>{
      const distance=this.eye.distanceTo(p);
      const halfSpan=distance*Math.tan(view.camera.fov*Math.PI/360);
      // Loose room close-ups retain the edges of a shelf and the window
      // surround. At a distance, only the part in front of the pet fades.
      const width=Math.min(1.93,Math.max(1,view.camera.aspect));
      const tight=clamp(halfSpan*(main?1.37*width:.87),main?.78:.57,main?2.68:1.36);
      const wide=main?.911:.709;
      const radius=tight+(Math.min(wide,tight)-tight)*smooth(4.32,7.38,distance);
      u.apertures.value[count++].set(p.x,p.y,p.z,radius);
    };
    if(strength>0){
      put(anchor,true);
      for(const p of heads||[]){
        if(count===N)break;
        if(anchor.distanceToSquared(p)>.095)put(p,false);
      }
    }
    for(;count<N;count++)u.apertures.value[count].w=0;
  }
  // Conservative intersection of a padded segment and a metre-space box.
  // The exact per-pixel cone handles a sloped view and split-level rooms.
  intersects(box,y,h,pad=.09){
    const eye=this.eye;
    for(const p of this.u.apertures.value){
      if(!p.w)break;
      const dx=p.x-eye.x,dy=p.y-eye.y,dz=p.z-eye.z;
      const dist=Math.max(.001,dx*dx+dy*dy+dz*dz);
      const at=((box.x-eye.x)*dx+(y+h*.5-eye.y)*dy+(box.z-eye.z)*dz)/dist;
      const rad=((box.w*.5+pad)*Math.abs(dx)+(h*.5+pad)*Math.abs(dy)+(box.d*.5+pad)*Math.abs(dz))/dist;
      if(at-rad>=1||at+rad<=0)continue;
      const margin=p.w*Math.min(1,at+rad)*(1.76-.76*smooth(.27,.88,at-rad))+pad;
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
  mark(obj){
    if(!obj?.visible)return;
    if(obj.isMesh&&(obj.material===this.material||obj.material===this.cut)){
      let row=this.rows.get(obj);
      if(!row){
        const copy=new T.Mesh(obj.geometry,this.veil);
        copy.matrixAutoUpdate=false;
        this.scene.add(copy);
        this.rows.set(obj,row={copy});
        obj.material=this.cut;
      }
      row.frame=this.frame;
    }else if(obj.isMesh&&(this.extras.has(obj.material)||obj.userData.weatherGlass||obj.userData.glass)){
      // Match the pane, aquarium and flame to their supporting furniture.
      // Otherwise a floating opaque mirror remains in front of the pet.
      const material=obj.material;
      if(!material.uniforms.veilMode){
        const u=this.u;
        Object.assign(material.uniforms,{veilMode:v(1),apertures:u.apertures,veilStrength:u.veilStrength,
          veilMeter:u.meter,veilHome:u.home});
        material.vertexShader='varying vec3 veilPoint;\n'+material.vertexShader.replace('void main(){',
          'void main(){veilPoint=(modelMatrix*vec4(position,1.)).xyz;');
        material.fragmentShader='varying vec3 veilPoint; uniform float veilMeter; uniform vec3 veilHome;\n'+
          veilShader+material.fragmentShader.replace('#include <colorspace_fragment>',
          'float mask=veilAt(veilPoint*veilMeter+veilHome,cameraPosition*veilMeter+veilHome);'+
          (material.transparent?'gl_FragColor.a*=1.-smoothstep(.019,.197,mask);':'if(mask>.139)discard;')+
          '\n#include <colorspace_fragment>');
        material.needsUpdate=true;
      }
    }
    for(const child of obj.children)this.mark(child);
  }
  finish(){
    for(const [obj,row] of this.rows){
      if(row.frame===this.frame)continue;
      if(obj.material===this.cut)obj.material=this.material;
      this.scene.remove(row.copy);this.rows.delete(obj);
    }
  }
  // Do not accidentally pick a translucent shelf in front of a bowl.
  // WorldPoint is in the renderer's rig units here.
  through(obj,worldPoint){
    if(obj.material!==this.cut||this.u.veilStrength.value<.5)return false;
    const ray=this.ray.copy(worldPoint).multiplyScalar(this.u.meter.value).add(this.u.home.value).sub(this.eye);
    for(const p of this.u.apertures.value){
      if(!p.w)break;
      const to=this.to.copy(p).sub(this.eye);
      const d=Math.max(.001,to.lengthSq()),t=to.dot(ray)/d;
      const depth=(1-t)*Math.sqrt(d);
      const rim=Math.min(.64,p.w)+Math.max(0,p.w-.64)*smooth(.26,1.46,depth);
      const r=rim*t*(1.76-.76*smooth(.27,.88,t));
      if(t>0&&depth>.26&&this.delta.copy(ray).addScaledVector(to,-t).lengthSq()<.55*r*r)return true;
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
    this.frame++;this.finish();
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
export function reveal(view,settings,{anchor,heads,outer,care,perch,step,heights}){
  const H=globalThis.QPetHabitat,room=view.room;
  const {solidView,edit}=settings;
  const veil=view.cutaway;
  const amount=solidView||edit?0:1-smooth(.025,.47,outer);
  veil.begin(view,anchor,heads,amount);
  const level=view.deck===1;
  const upper=!!(room.loft&&(level||solidView||view.exterior));
  if(room.loft)room.loft.visible=upper;
  if(room.stairs)room.stairs.visible=true;
  const mark=(obj,r,floor,h,pad)=>{
    if(view.free&&view.fixed?.subject===obj)return;
    if(amount&&veil.intersects(r,floor,h,pad))veil.mark(obj);
  };
  for(const r of room.trees){
    r.obj.visible=true;
    mark(r.obj,r,0,r.h,r.rail?.03:.13);
  }
  function parts(floor,storey){
    const height=edit?.182:1;
    const frames=storey.frames||[],walls=storey.walls||H.walls;
    for(const r of frames){
      r.obj.visible=true;
      r.obj.scale.y=height;
      mark(r.obj,r,floor,r.h||2.78);
    }
    for(let i=0;i<storey.partitions.length;i++){
      const obj=storey.partitions[i],wall=obj.userData.bounds||walls[i];
      obj.visible=true;
      obj.scale.y=height;
      if(wall)mark(obj,wall,wall.y??floor,wall.h||2.84,.28);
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
    obj.visible=(f.deck!==1||upper)&&(edit||f.id!==view.hiddenItem);
    if(!obj.visible||!amount||spec.category===5||spec.use==='ball'||f.type.startsWith('fetch')||
      f.id===perch||f.id===care?.id||
      settings.supports?.includes(f.id)||f.id===step?.support?.id||f.id===settings.subject?.walk?.perch?.id||
      view.company?.others?.some(peer=>peer.node?.visible&&peer.walk?.perch?.id===f.id))continue;
    mark(obj,H.box(f),(f.y||0)+(f.deck===1?3:0),heights[f.type]||spec.h);
  }
  veil.finish();
}
