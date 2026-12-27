import * as T from '../renderer/three.js';
import {footContacts} from '../renderer/pawTiming.js';
import {KeepsakeMarks,groundAt} from './traceMarks.js';
import {makeStory,storyShot} from './roomStories.js';

const limit=24;
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));

// One instanced draw for a whole trail. The masks are in paw-local space,
// so the prints stay on the floor when the observer circles the animal.
function trail(){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    vertexShader:`
      varying vec2 st;
      varying vec3 mark;
      void main(){
        st=uv*2.-1.;
        mark=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 mark;
      float oval(vec2 p,vec2 at,vec2 span){
        float r=length((p-at)/span);
        return 1.-smoothstep(.72,1.02,r);
      }
      void main(){
        vec2 p=vec2(st.x,-st.y);
        float heel=oval(p,vec2(0.,-.22),vec2(.46,.39));
        heel=max(heel,oval(vec2(abs(p.x),p.y),vec2(.273,-.39),vec2(.253,.247)));
        vec2 toe=vec2(abs(p.x),p.y);
        float ink=max(heel,max(oval(toe,vec2(.216,.49),vec2(.183,.266)),
                               oval(toe,vec2(.618,.27),vec2(.17,.216))));
        if(mark.z>.5)ink=max(ink,.72*max(oval(toe,vec2(.228,.821),vec2(.052,.09)),
                                            oval(toe,vec2(.685,.57),vec2(.057,.086))));
        gl_FragColor=vec4(mix(vec3(.109,.068,.062),vec3(.647,.774,.848),mark.y),ink*mark.x);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,limit);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0,new T.Color());mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.renderOrder=-2;mesh.count=0;
  return mesh;
}

export class PawTrail{
  mesh=null;
  marks=[];
  wet=0;
  constructor(parent){this.parent=parent;this.stamp=new T.Object3D();this.ink=new T.Color();}
  reset(){
    this.marks.length=0;this.wet=0;this.phase=undefined;
    if(this.mesh)this.mesh.visible=false;
  }
  update(layout,actor,walk,dt,settings,view){
    const before=this.phase;
    this.phase=actor.phase;
    if(!view.day?.wet&&!this.wet&&!this.marks.length)return;
    if(!settings.edit&&!walk.perch&&walk.at.y<.025&&actor.stroll?.walk>.16){
      const foot=view.mats.china.uniforms.feet?.value;
      for(const {paw} of footContacts(actor,before)){
        const spot=foot?.[paw];
        if(!spot||!Number.isFinite(spot.x)||!Number.isFinite(spot.z))continue;
        const {x,z}=spot,out=z>3.6;
        if(out&&view.day?.wet){this.wet=1;this.snow=view.day.snow;}
        if(this.wet<.075)continue;
        const {surface,y}=groundAt(layout,spot);
        const dog=!!actor.rig.S.dog;
        const size=(dog?.114:.098)*clamp(view.mats.china.uniforms.contact.value.x,.72,1.25);
        const angle=walk.heading+(paw%2?.083:-.083);
        const weight=this.wet*(surface==='fabric'?.38:surface==='grass'?.43:.54);
        const near=this.marks.some(m=>m.age<.63&&Math.hypot(x-m.x,z-m.z)<.041);
        if(!near){
          this.marks.push({x,z,y,size,angle,dog,age:0,weight,snow:this.snow?out?.16:.69:0});
          if(this.marks.length>limit)this.marks.shift();
        }
        this.wet*=.847;
      }
    }
    this.wet=Math.max(0,this.wet-dt*.016);
    for(const m of this.marks)m.age+=dt;
    while(this.marks[0]?.age>=24)this.marks.shift();
    if(!this.marks.length){
      if(this.mesh)this.mesh.visible=false;
      return;
    }
    if(!this.mesh){this.mesh=trail();this.parent.add(this.mesh);}
    this.mesh.visible=!settings.edit;
    this.mesh.count=this.marks.length;
    if(!this.mesh.visible)return;
    this.marks.forEach(({x,y,z,angle,size,weight,age,snow,dog},i)=>{
      this.stamp.position.set(x,y,z);
      this.stamp.rotation.y=angle;
      this.stamp.scale.setScalar(size);
      this.stamp.updateMatrix();
      this.mesh.setMatrixAt(i,this.stamp.matrix);
      const opacity=weight*clamp(age*8)*(1-age/24)**1.36;
      this.mesh.setColorAt(i,this.ink.setRGB(opacity,snow,+dog));
    });
    this.mesh.instanceMatrix.needsUpdate=true;this.mesh.instanceColor.needsUpdate=true;
  }
  dispose(){
    this.reset();
    if(!this.mesh)return;
    this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();
    this.mesh.dispose();this.mesh=null;
  }
}

export class RoomTraces{
  constructor(parent,mats){
    this.parent=parent;this.mats=mats;
    this.trail=new PawTrail(parent);
    this.keepsakes=new KeepsakeMarks(parent,mats);
  }
  update(layout,actor,walk,dt,settings,view){
    if(actor.breed!==this.breed){this.reset();this.breed=actor.breed;}
    this.view=view;
    this.trail.update(layout,actor,walk,dt,settings,view);
    this.keepsakes.update(layout,actor,walk,settings,view);
    const story=!settings.edit&&!settings.tend&&settings.story||null;
    if(this.storyId!==story?.id||this.subject!==story?.subject||
      (story&&story.elapsed<this.elapsed)){
      this.scene?.dispose();
      this.storyId=story?.id;this.subject=story?.subject;
      this.scene=story&&makeStory(story.id,this.parent,this.mats,layout,actor,walk,story.subject);
    }
    this.elapsed=story?.elapsed;
    if(story)this.scene?.update(story,actor,walk,view);
  }
  shot(...args){return storyShot(...args,this.view);}
  shoo(x,y){return !!this.scene?.shoo?.(group=>this.hit(group,x,y));}
  hit(group,x,y){
    if(!group?.visible||!this.view?.camera)return false;
    const ray=this.view.ray;
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.view.camera);
    const hit=ray.intersectObject(group,true)[0];
    if(!hit)return false;
    // A hidden toy behind opaque furniture is not a target.
    for(const block of this.view.furniture.values()){
      if(!block.visible)continue;
      const surface=ray.intersectObject(block,true).find(h=>!h.object.material?.transparent);
      if(surface&&surface.distance<hit.distance-.01)return false;
    }
    return true;
  }
  toyAt(x,y){
    const den=this.keepsakes.den;
    if(den?.group.visible&&this.hit(den.group.userData.toy,x,y))return den.id;
  }
  reset(){
    this.trail.reset();this.keepsakes.reset();
    this.scene?.dispose();this.scene=this.storyId=this.subject=this.view=undefined;
  }
  dispose(){this.reset();this.trail.dispose();}
}
