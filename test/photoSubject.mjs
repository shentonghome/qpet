import assert from 'node:assert/strict';
import {Wildlife} from '../mobile/wildlife.js';
import {Group,PerspectiveCamera,Vector3} from '../renderer/three.js';
import {inPhoto} from '../mobile/photoSubject.js';
import {KeepsakeAlbum} from '../mobile/album.js';

// Exercise the actual camera projection. The main pet is at scene origin,
// a guest and plants belong to a scaled room and a toy has a third parent.
const meter=.174;
const room=new Group();room.scale.setScalar(1/meter);
const node=(parent,x,y,z)=>{
  const g=new Group();parent.add(g);g.position.set(x,y,z);
  return g;
};
const actor=root=>({rig:{root},avatar:{dimensions:()=>({meter}),anchor:key=>
  root.localToWorld(new Vector3(0,key==='head'?.46:.26,0))}});
const hero=actor(node(room,0,0,0)),guest=node(room,.69,0,0);
const friend={actor:actor(guest),node:guest};
const camera=new PerspectiveCamera(36,.69,.1,210);
function focus(x=0){
  camera.position.set(x/meter,.62/meter,5/meter);
  camera.lookAt(x/meter,.42/meter,0);camera.updateMatrixWorld();
}
focus();
const field=node(room,3.6,0,-4),flower={ready:true,group:'flower',id:'rose'};
const pot=node(room,.46,.32,0);
const crops={plots:[{id:flower.id,crop:field}],info:{plots:[flower],pots:[]}};
const snap={actor:hero,camera,weather:{},config:{},state:{pet:{breed:'calico'}}};
const h={ui:{snapshot:()=>snap},enabled:true,inRoom:true,visible:true,tools:{},book:{},
  world:{group:room,crops,traces:{}},supper:{contents:new Map([[23,{model:pot}]])},
  company:{others:[friend]},life:{},wildlife:{},calls:{}};
const check=(event,expected)=>assert.equal(inPhoto(h,event),expected,event);
check('together',true);check('cuddle',false);
h.company.pair={kind:'nap',guest:friend,age:2.2};
check('cuddle',true);
friend.leaving=true;check('cuddle',false);friend.leaving=false;
guest.position.x=1.45;check('together',false);
guest.position.x=.69;guest.visible=false;check('together',false);guest.visible=true;
guest.position.set(0,0,-.92);check('together',false);
guest.position.set(.69,0,0);
for(const aspect of [.43,.61,1,1.73]){
  camera.aspect=aspect;camera.updateProjectionMatrix();
  guest.position.x=aspect*.92;check('together',true);
  guest.position.x=aspect*2;check('together',false);
}
camera.aspect=.69;camera.updateProjectionMatrix();guest.position.x=.69;
camera.setViewOffset(512,860,330,0,512,860);check('together',false);
camera.clearViewOffset();check('together',true);
check('bloom',false);
field.position.set(.7,.2,-.24);check('bloom',true);
flower.faded=true;check('bloom',false);flower.faded=false;
field.position.x=4;check('bloom',false);
focus(4);check('bloom',true);focus();
crops.info.pots=[{ready:true,item:23}];check('bloom',true);
pot.visible=false;check('bloom',false);pot.visible=true;
snap.weather.preview=true;check('bloom',false);snap.weather.preview=false;
const bird=node(room,.65,.27,-.3);
h.wildlife.current={actors:[{root:bird}],t:2.65,id:'pigeon'};
check('visitor',true);check('neighbor',false);
h.wildlife.current.interrupted=true;check('visitor',false);
h.wildlife.current.interrupted=false;bird.position.z=7;check('visitor',false);
bird.position.z=0;h.wildlife.current.id='butterfly';check('neighbor',true);
h.wildlife.current.leave=2.74;check('neighbor',false);h.wildlife.current=null;
const sill={x:0,y:.51,z:-.42,nx:0,nz:1,w:1.36};
h.life.story={id:'sill',sill,elapsed:2.31};h.world.traces.storyId='sill';
check('visitor',true);
h.life.story.shooAt=2.26;check('visitor',false);h.life.story=null;
const layer=new Group();layer.scale.setScalar(1/meter);
const toy=node(layer,.39,.15,.49);
h.retrieve={active:true,phase:'won',size:{radius:.062},layer:{root:layer,toy}};
check('fetch',true);check('together',false);
h.retrieve.phase='back';check('fetch',false);h.retrieve.phase='won';
h.enabled=false;h.visible=false;h.inRoom=false;check('fetch',true);
layer.visible=false;check('fetch',false);layer.visible=true;
h.enabled=h.visible=h.inRoom=true;h.retrieve.active=false;

// Turning the camera away during the shutter delay must not consume the
// one-time album stamp or start an expensive canvas encoding.
globalThis.document={body:{dataset:{}},hidden:false,getElementById:()=>null,
  createElement:()=>{throw Error('off-screen photo encoded');}};
const album=new KeepsakeAlbum(h,h.ui);album.auto=true;
assert(album.capture('together'));
focus(5);album.afterDraw({});
assert.equal(album.request,null);assert(!album.busy);assert(!album.seen.size);
const endings=[];
const yard={inRoom:true,age:3};
const wild=new Wildlife(yard,{});
wild.clear=()=>{};
wild.note=(id,result)=>endings.push([id,result]);
const dove={story:'sill'};
wild.event('story',dove);
yard.age+=.6;wild.event('storyEnd',dove);
wild.event('story',dove);
wild.event('suspend');yard.age+=4;wild.event('storyEnd',dove);
assert.deepEqual(endings,[]);
wild.event('story',dove);
yard.age+=3;wild.event('storyEnd',dove);wild.event('storyEnd',dove);
wild.event('story',dove);
yard.age+=2.3;wild.event('storyEnd',{...dove,shoo:true});
assert.deepEqual(endings,[['dove','watched'],['dove','flew']]);
console.log('Photo subjects: four camera aspects, cropped views, hidden guests, flowering beds, pot, dove, yard visitor, fetch and a cancelled exposure.');
