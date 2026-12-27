// A live lighting study. It uses the production room, pet and lens without reading a save.
import * as T from '../../renderer/three.js';
import {buildPet,disposePet} from '../../renderer/petModel.js';
import {PetAnimator} from '../../renderer/animator.js';
import {stagePixelRatio} from '../../renderer/framing.js';
import {HomeView} from '../../mobile/homeView.js';
import {PortraitLens} from '../../renderer/portraitLens.js';

const $=s=>document.querySelector(s),canvas=$('canvas'),friend=$('#friend'),level=$('#level'),place=$('#place');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.1,80);
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
const layout=QPetHabitat.fresh(),view={},room=new HomeView(scene,layout,view),lens=new PortraitLens(renderer);
const walk={at:{x:0,y:0,z:0},heading:0,sequence:[]};
const climate=[['sunny',10],['clear',17.7],['clear',22],['rain',15],['snow',16]];
let actor,pet,elapsed=0,last=0,hour=10,weather,seat=null,focus=null;
room.setLayout(layout);
function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(stagePixelRatio(innerWidth,innerHeight,devicePixelRatio,false,level.value,true));
  renderer.setSize(innerWidth,innerHeight,false);
}
function change(){
  if(pet)disposePet(pet);
  pet=buildPet(friend.value,.29);
  scene.add(pet.group);
  actor=new PetAnimator(pet.rig,pet,()=>elapsed);
  actor.setPersonality(QPetCore.createState(friend.value).pet.personality);
  pose();
}
function pose(){
  room.reset();room.eye=null;room.aim=null;
  const [x,z,angle,pitch,zoom,at,action]=[
    [0,.06,-.21,-.053,.79],[-1.52,-.15,-.48,-.03,.79,3,'loaf_paws'],
    [-.53,6.68,2.91,-.113,.79],[ -3.12,6.47,1.2,-.043,.94],
    [-4.32,-3.12,.22,.012,.82,8,'sleep'],[4.06,1.47,-.26,-.05,.87],
    [4.2,-2.22,.13,-.04,.89],[-4.06,.91,.21,-.042,.91],[0,0,-.13,0,1],[1.07,2.8,0,0,.92]
  ][place.selectedIndex];
  focus=place.selectedIndex===8?{x:0,z:1.9,w:12,d:12.6}:null;
  seat=at&&layout.items.find(f=>f.id===at);
  walk.at={x,y:seat?QPetHabitat.catalog[seat.type].h:0,z};
  walk.heading=place.selectedIndex===9?Math.PI/2:seat?seat.q*Math.PI/2:angle;
  Object.assign(view,{orbitYaw:angle,orbitPitch:pitch,zoom});
  actor.play(action==='loaf_paws'&&pet.species==='dog'?'lie':action||'sit',3600000,'',{mode:'hold',source:'preview'});
  for(let i=0;i<46;i++){elapsed+=.03;actor.update(.03);}
}
function sky(index){
  const [condition,h]=climate[index];hour=h;weather={condition,isDay:h<19};
  document.querySelectorAll('nav button:not(#reset)').forEach((b,i)=>b.setAttribute('aria-pressed',i===index));
}
function draw(time){
  const dt=Math.min(.08,Math.max(.001,(time-last)/1000));last=time;
  elapsed+=dt;actor.update(dt);
  pet.group.rotation.y=walk.heading;
  pet.group.updateMatrixWorld(true);
  room.update(camera,actor,walk,dt,{weather,hour,quality:level.value,perch:seat?.id,observing:true,focus,story:place.selectedIndex===9?{id:"vanity"}:null});
  lens.draw(scene,camera,{room,quality:level.value,weather,hour});
  requestAnimationFrame(draw);
}
const touches=new Map();
canvas.onpointerdown=e=>{touches.set(e.pointerId,e);canvas.setPointerCapture(e.pointerId);};
canvas.onlostpointercapture=e=>touches.delete(e.pointerId);
const span=()=>{const [a,b]=touches.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);};
const zoom=k=>view.zoom=Math.min(2.6,Math.max(.52,view.zoom*k));
canvas.onpointermove=e=>{
  const old=touches.get(e.pointerId);if(!old)return;
  const a=touches.size===2?span():0;touches.set(e.pointerId,e);
  if(a)return zoom(a/Math.max(1,span()));
  view.orbitYaw-=(e.clientX-old.clientX)*.008;
  view.orbitPitch=Math.max(-.17,Math.min(.9,view.orbitPitch+.006*(e.clientY-old.clientY)));
};
canvas.onwheel=e=>zoom(Math.exp(e.deltaY*.001));
for(const b of QPetCatalog.breeds)friend.add(new Option(b.nick+' · '+b.name,b.id));
document.querySelectorAll('nav button:not(#reset)').forEach((b,i)=>b.onclick=()=>sky(i));
$('#reset').onclick=place.onchange=pose;
friend.onchange=change;level.onchange=window.onresize=resize;
change();sky(0);resize();requestAnimationFrame(draw);
