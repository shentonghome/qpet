import * as T from '../renderer/three.js';
import {smooth,clamp,lerp,V,PI} from '../renderer/math.js';
import {createCorn,createDove} from '../renderer/dove.js';
import {Craft,release} from './craft.js';
import {finish} from './surfaces.js';
import {softToy,surface,groundAt} from './traceMarks.js';
import {ledge,departAt,kernels,preening} from './sillVisit.js';

const H=globalThis.QPetHabitat,{sin,cos}=Math;
const turn=x=>Math.atan2(sin(x),cos(x));
const sillYaw=p=>Math.atan2(-p.nz,p.nx);
const forward=(at,heading,x,y,z)=>V(at.x+cos(heading)*x+sin(heading)*z,at.y+y,at.z+cos(heading)*z-sin(heading)*x);
const lit=(group,mats,surface)=>{
  group.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry;
    g.setAttribute('finish',new T.Uint8BufferAttribute(new Uint8Array(g.attributes.position.count).fill(finish[surface]),1));
    o.material=mats.china;
  });
};

// Tutu's actual spotted-dove friend. Approach through the narrow opening
// between two mullions. The bill reaches the corn at its real world height.
function sill(root,mats){
  const bird=createDove(),corn=createCorn();
  lit(bird.group,mats,'matte');lit(corn.group,mats,'glaze');
  root.add(bird.group,corn.group);
  const size=.35,meal=.52*size;
  const shade=new Craft(mats);
  shade.shadow(0,0,.175,.322,.42,.002);
  const shadow=shade.group();
  root.add(shadow);
  corn.group.scale.setScalar(size);
  corn.group.position.z=meal;
  let takeoff=departAt,time=0;
  return {
    shoo(hit){
      if(time<2.14||time>takeoff-.24||!hit(bird.group))return false;
      takeoff=time;
      return true;
    },
    update(story){
      const location=story.sill||H.windows[0];
      root.position.copy(ledge(location,story.deck));root.rotation.y=sillYaw(location);
      takeoff=story.shooAt??story.takeoff??departAt;
      const t=time=story.elapsed,dt=t-takeoff,motion=t+(story.waited||0);
      const fly=1-smooth(.12,2.14,t),leave=smooth(.13,1.61,dt);
      const lift=fly+leave;
      // Push up from the ledge before accelerating. Tuck both wings while
      // crossing the narrow opening, then spread them on the outside.
      const squeeze=smooth(.337,.215,lift)*(smooth(2.075,1.84,t)+smooth(.064,.176,dt));
      const flap=(1-smooth(1.76,2.115,t)+smooth(.018,.183,dt))*(1-.51*squeeze);
      const rise=smooth(2.135,1.81,t)*smooth(.36,.141,fly)+smooth(0,.156,dt)*smooth(1.04,.526,dt);
      const hop=sin(PI*clamp((t-2.41)*3.28))*.035;
      let dip=0,count=0,preen=0;
      for(const when of preening)preen+=smooth(when-.62,when,t)*smooth(when+1.21,when+.54,t);
      for(const when of kernels){
        dip+=smooth(when-.234,when,t)*smooth(when+.334,when+.071,t);
        if(t>=when+.023&&takeoff>when+.023)count++;
      }
      const face=1-smooth(1.22,2.19,t);
      const yaw=PI*.5*(1+face-smooth(-.12,.376,dt));
      bird.group.rotation.set(0,yaw,-.19*fly-.23*leave,'YXZ');
      bird.group.position.set(0,0,0);
      bird.group.position.x-=1.84*fly+.021*sin(PI*fly)+1.81*leave;
      bird.group.position.y+=.235*lift+.59*fly*fly+1.14*leave*leave+hop+.094*rise;
      bird.group.position.z-=.036*face+.032*smooth(0,.28,dt);
      bird.group.scale.setScalar(size*(1-.096*lift));
      bird.group.visible=leave<1;
      shadow.visible=lift<.16;
      shadow.scale.setScalar(1-smooth(.002,.17,lift));
      bird.update(motion,t<2.1?'in':dt<0?'watch':'out',flap,dip*smooth(.13,0,dt),preen*smooth(.13,0,dt));
      corn.update(t,count);
      corn.group.visible=dt<1.7;
    },
    dispose(){bird.dispose();corn.dispose();}
  };
}

function firefly(root,mats){
  const insect=new Craft(mats,'lit');
  insect.e(0,0,0,.044,.052,.046,'#ffeb64');
  insect.surface='glaze';insect.e(0,.021,-.011,.031,.027,.032,'#6a4539');
  const body=insect.group();root.add(body);
  const wings=[];
  for(const side of [-1,1]){
    const shell=new Craft(mats,'glaze');
    shell.e(side*.023,.011,0,.045,.009,.031,'#ffe1a1',0,0,side*.37);
    const wing=shell.group();wings.push(wing);body.add(wing);
  }
  const glow=new T.Mesh(new T.PlaneGeometry(.311,.311),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*center;st=uv-.5;
      }`,
    fragmentShader:`
      varying vec2 st;
      void main(){
        float r=dot(st,st);
        gl_FragColor=vec4(1.,.59,.092,.7*exp(-26.*r)*(1.-smoothstep(.14,.25,r)));
        #include <colorspace_fragment>
      }`
  }));
  body.add(glow);
  return {
    update(story,actor,walk){
      const t=story.elapsed,out=smooth(7.5,8.9,t);
      const h=actor.avatar.dimensions().height;
      const x=.35*sin(.91*t-.49)+.069*sin(t*3.52)+out*.21;
      const arch=.305*smooth(.335,.043,Math.abs(x));
      const y=h*(.849+arch-.112*cos(t*1.56))+.037*sin(t*5.21)+out*.61;
      const z=.403+.082*cos(t*1.96);
      body.position.copy(forward(walk.at,walk.heading,x,y,z));
      body.scale.setScalar(smooth(0,.71,t)*(1-out));
      glow.scale.setScalar(1+.171*sin(t*8.7)+.112*cos(t*3.21));
      wings[0].rotation.z=.593*sin(t*43);wings[1].rotation.z=-wings[0].rotation.z;
      body.visible=t>.01&&out<1;
    },
    dispose(){glow.material.dispose();}
  };
}

function cuddle(root,mats,actor,site){
  const plush=softToy(mats,actor.breed);
  root.add(plush);
  const p=new Craft(mats);
  p.shadow(0,0,.205,.131,.46,.001);
  const shade=p.group();root.add(shade);
  let heightAt=null;
  return {
    update(story,pet,walk,view){
      // Real sleeping and carry poses already supply this very same toy.
      root.visible=!(pet.lastPose?.lovie>.001);
      if(!root.visible)return;
      const t=story.elapsed,scale=pet.avatar.dimensions().radius/.285;
      const lying=pet.lastPose?.lie||0;
      const tiny=story.id==='teddy',nest=site.type==='nest'||site.type==='cushion';
      const centre=view.mats.china.uniforms.home.value;
      const point=forward(centre,walk.heading,(tiny?-1:1)*(nest?.224:.274)*scale,0,(nest?.246:.31)*scale);
      // A loose blanket sits higher than the compressed point under the
      // pet, and the rounded bed lip is taller still. Follow its real mesh.
      if(heightAt===null){
        const c=cos(site.q*PI/2),s=sin(site.q*PI/2),x=point.x-site.x,z=point.z-site.z;
        const support=view.furniture.get(site.id);
        const cover=support&&surface(support)(x*c-z*s,x*s+z*c,H.catalog[site.type].h+.19);
        heightAt=cover??H.catalog[site.type].h;
      }
      const dent=mats.china.uniforms.dent.value,delta=(point.x-dent.x)**2+(point.z-dent.z)**2;
      point.y=heightAt-dent.w*Math.exp(-10.5*delta);
      const radius=(tiny?.232:.247)*scale;
      const weight=clamp(.976+.024*sin(t*3.7)-.068*lying,.87,1.025);
      const show=smooth(0,.49,t)*smooth(0,.54,story.duration-t);
      const height=plush.userData.height*radius*weight*show;
      shade.position.copy(point);
      plush.position.copy(point);plush.position.y+=height;
      plush.scale.set(radius*show,radius*weight*show,radius*show);
      shade.scale.setScalar(scale*show);
      plush.rotation.set(-.128,walk.heading+(tiny?.31:-.21),.109*sin(1.55*t)*lying,'YXZ');
    }
  };
}

// Little woolly sheep tumble around the existing ball. Only choose lanes
// with room to roll; a narrow corridor may fit one sheep instead of two.
function roundup(root,mats,layout,walk,item){
  const lanes=[];
  const solids=[...H.walls,...H.fields(layout).plots,...H.landmarks,...layout.items.filter(f=>f!==item&&H.solid(f)).map(H.box)];
  const at=(x,z)=>forward({...item,y:0},walk.heading,x,0,z);
  for(const side of [-1,1]){
    const z=side<0?.244:-.123;
    const end=.273,start=.69,margin=.126;
    let room=0;
    for(let x=end;x<start+.01;x+=.05){
      const q=at(x*side,z);
      if(q.x<H.bounds.l+margin||q.x>H.bounds.r-margin||q.z<H.bounds.b+margin||q.z>H.bounds.f-margin||
        solids.some(b=>Math.abs(q.x-b.x)<margin+b.w/2&&Math.abs(q.z-b.z)<margin+b.d/2))break;
      room=x;
    }
    if(room-end<.077)continue;
    const p=new Craft(mats,'pile');
    const head=side<0?'#70433e':'#765044',fleece=side<0?'#fff0cd':'#fedcb8';
    p.e(0,0,0,.179,.179,.179,fleece,0,0,0,true);
    for(let i=0;i<13;i++){
      const a=i*.4833;
      p.e(sin(a)*.072,cos(a)*.072,.024,.051,.05,.068,fleece);
    }
    p.e(0,0,.059,.127,.131,.094,head);
    for(const s of [-1,1]){
      p.e(.073*s,.043,.051,.039,.047,.029,head,0,0,.721*s);
      p.e(.026*s,.013,.102,.013,.016,.008,'#fff1d0');
    }
    p.e(0,-.011,.106,.019,.014,.009,'#ef9992');
    const sheep=p.group(),shadow=new Craft(mats);shadow.shadow(0,0,.222,.226,.45,.002);
    const shade=shadow.group();
    root.add(sheep,shade);lanes.push({side,room,z,end,sheep,shade});
  }
  return {
    update(story,pet,move,view){
      for(const {side,room,z,end,sheep,shade} of lanes){
        const t=story.elapsed,alpha=smooth(.06,.67,t)*smooth(0,.6,story.duration-t);
        const u=smooth(side<0?2.53:3.46,6,t);
        const nudge=.038*sin((t-6)*6.7)*smooth(6,6.43,t)*smooth(7.61,6.43,t);
        const x=lerp(room,end,u)+nudge,spot=at(x*side,z);
        spot.y=groundAt(layout,spot).y;
        const twist=turn(view.yaw-walk.heading);
        shade.position.copy(spot);shade.scale.setScalar(alpha);
        sheep.position.copy(spot);sheep.position.y+=alpha*.091+.034*sin(PI*u);
        sheep.rotation.set(0,walk.heading+twist*.78,side*(x-end)*9.43,'YXZ');
        sheep.scale.setScalar(alpha);
      }
    }
  };
}

export function makeStory(id,parent,mats,layout,actor,walk,subject){
  const group=new T.Group();
  const place=layout.items.find(f=>f.id===subject);
  const scene=id==='sill'||id==='windowGuest'?sill(group,mats):id==='firefly'?firefly(group,mats):
    (id==='blanket'||id==='teddy')&&place?cuddle(group,mats,actor,place):
    id==='roundup'&&place?roundup(group,mats,layout,walk,place):null;
  if(!scene)return;
  parent.add(group);
  return {update:scene.update,shoo:scene.shoo,dispose(){scene.dispose?.();release(group);}};
}

// The owner's pan/rotation takes priority. Ordinary walks never inherit a
// story's framing, and the lens never changes the animal's pose or position.
export function storyShot(story,actor,walk,view,target,distance,azimuth,elevation,world){
  if(!story||story.id==='windowGuest'||!world||world.offset?.lengthSq()>.0001||
    Math.abs(view.orbitYaw||0)>.035||Math.abs(view.orbitPitch||0)>.035)return;
  const {id,elapsed:t,duration}=story;
  const w=smooth(.04,1.36,t)*smooth(.02,1.07,duration-t);
  const aspect=world.camera.aspect,vfov=2*Math.tan(world.camera.fov*PI/360);
  const scale=actor.avatar.dimensions().radius/.285;
  const fit=(span,height)=>Math.max(span/Math.max(.32,aspect),height)*(view.zoom||1)/vfov;
  let yaw,pitch,range;
  if(id==='encounter'){
    if(!story.watch&&!story.sky)return;
    yaw=story.watch?walk.heading+.28:azimuth;pitch=story.sky?.23:.357;
    target.y+=(story.sky?.722:.066)*w;
    range=fit(story.sky?2.02:1.47,story.sky?2.96:1.52);
    world.aperture=.42;
  }else if(id==='sill'){
    const flight=story.shooAt??departAt;
    const orbit=smooth(1.6,6.4,t)*smooth(flight+1.8,flight-.39,t);
    const near=smooth(flight+.51,flight+(story.shooAt==null?2.27:1.57),t);
    const portrait=clamp((1-aspect)*2);
    const sill=story.sill||H.windows[0];
    const angle=1.78+.15*orbit-.052*portrait+.21*near;
    yaw=sillYaw(sill)+angle;
    pitch=.142+.074*orbit+.081*near;
    const spot=ledge(sill,story.deck),gap=H.gap(walk.at,spot);
    range=fit(lerp(gap*Math.abs(cos(angle))+1.052,1.14,near),Math.max(1.53,spot.y-walk.at.y+1.19));
    target.lerp(spot,(.461-.28*near)*w);target.y+=.054*w;
    world.aperture=.32;
  }else if(id==='firefly'){
    yaw=walk.heading+.245*sin(t*.77);pitch=.121+.089*cos(t*.833);
    target.y+=.092*w;range=fit(1.27,1.318);
    world.aperture=.57;
  }else if(id==='blanket'||id==='teddy'){
    const side=id==='blanket'?1:-1;
    yaw=walk.heading+side*(.365+.132*sin(t*.23));
    pitch=(id==='teddy'?.476:.329)+.073*cos(t*.37);
    target.lerp(forward(walk.at,walk.heading,side*.042,.294*scale,.11*scale),.77*w);
    range=fit(1.132*scale,1.315*scale);
  }else if(id==='meadow'){
    // Keep the planter off the lens axis; settle lower as the roll ends.
    const turnOver=smooth(1.69,5.83,t);
    const flank=smooth(1.92,3.185,t)*smooth(6.08,4.99,t);
    yaw=walk.heading+1.34-.207*turnOver+.771*flank;
    pitch=.45-.078*turnOver+.092*flank;
    target.lerp(forward(walk.at,walk.heading,0,.264*scale,.024),.74*w);
    range=fit(1.64*scale,1.54*scale);
  }else if(id==='roundup'||id==='fetch'||id==='cache'){
    yaw=walk.heading+PI*.47-.14*smooth(1.5,6,t);
    pitch=.5-.113*smooth(4.9,7.1,t);
    const herd=id==='roundup';
    target.lerp(forward(walk.at,walk.heading,0,.279,herd?.338:.386),w);
    range=fit(herd?1.886-.228*smooth(3,6,t):1.91,1.551);
  }else return;
  return {azimuth:azimuth+w*turn(yaw-azimuth),distance:lerp(distance,range,w),elevation:lerp(elevation,pitch,w)};
}
