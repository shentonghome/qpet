import {personal} from '../renderer/keepsakes.js';
import {personalTale} from '../renderer/tales.js';
import {readyForGuest} from '../renderer/guestPace.js';
import {materialAt} from './footfalls.js';
const H=globalThis.QPetHabitat;
// A manual invitation can bring a winter toy out of season. Autonomous
// guests need the weather and time of day to fit their story.
export const places={
  ufo:'sky',plane:'yard',feather:'either',butterfly:'flowers',bird:'yard',ladybug:'flowers',
  lanternBug:'dusk',biscuitChick:'indoors',hayVole:'yard',lotusFrog:'pond',oakSquirrel:'yard',
  icePenguin:'snow',peonyWing:'flowers',thiefMouse:'indoors',moonMoth:'dusk',hatchling:'yard',
  puffSeed:'flowers',woolly:'yard',snowFox:'snow',leafHog:'autumn',honeyBee:'flowers',
  dove:'window',goldfish:'tank',napkin:'indoors',prism:'sun',citrus:'indoors',snowball:'snow',
  stick:'yard',petal:'flowers',cups:'indoors',beam:'sun',page:'indoors',bubble:'either',
  flock:'either',crystal:'snow',maple:'autumn',ribbon:'either'
};
export function eligibleGuest(id,sky,manual=false){
  const zone=places[id];
  if(!zone||sky.preview)return false;
  if(['indoors','tank','either'].includes(zone))return true;
  if(zone==='window')return sky.isDay!==false&&H.habits.sky(sky)!=='rain';
  if(sky.windSpeed>27||sky.rainRate>3.2||sky.snowRate>2)return false;
  if(manual)return true;
  if(zone==='dusk')return sky.isDay===false&&!(sky.rainRate>0);
  if(zone==='snow')return sky.snowRate>0||sky.ground?.snow>.05||sky.tempC<1;
  if(zone==='autumn')return [9,10,11].includes(sky.month||new Date().getMonth()+1);
  if(zone==='sky')return sky.isDay===false&&!(sky.rainRate>0);
  if(zone==='pond')return sky.tempC>9&&sky.isDay!==false;
  if(zone==='flowers'&&sky.tempC<11)return false;
  return sky.isDay!==false&&!(sky.rainRate>0||sky.snowRate>0);
}
export function inPlace(zone,p){
  if(zone==='either')return true;
  if(['sun','indoors','tank','window'].includes(zone))return p.z<3.1;
  return !p.deck&&p.z>(zone==='sky'?5.9:4.65);
}
export function guestSpace(h,id,p){
  const zone=places[id];
  if(!zone||p.stair||!inPlace(zone,p)||!h.walk.space.free(p))return false;
  const deck=H.deckOf(p),r=zone==='sky'?1.32:.82;
  if(zone==='sky'){
    if(materialAt(h.layout,p)!=='grass')return false;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      if(materialAt(h.layout,{x:p.x+.32*Math.sin(a),z:p.z+.32*Math.cos(a)})!=='grass')return false;
    }
  }
  if(H.doorsFor(h.layout,deck).some(o=>H.gapToBox(o,p.x,p.z)<r*r))return false;
  if(h.layout.plan?.stairs&&H.gap(H.blueprint.landing(h.layout.plan,deck),p)<r+.61)return false;
  if(h.company?.others.some(m=>H.deckOf(m.at)===deck&&H.gap(m.at,p)<r+.39))return false;
  for(let i=0;i<14;i++){
    const a=i*Math.PI/7;
    if(!h.walk.space.clear(p,{...p,x:p.x+Math.sin(a)*r,z:p.z+Math.cos(a)*r}))return false;
  }
  return true;
}
export function chooseGuest(h,state,sky,random=Math.random){
  const {breed,personality}=state.pet,brave=['mischievous','goofy','lively','curious'].includes(personality);
  const candidates=[personalTale[breed],personal[breed],brave?'plane':'feather',brave?'ufo':'bubble',
    'ribbon','crystal','beam','maple','stick','lanternBug','prism','biscuitChick','ladybug'];
  if(brave)candidates.unshift('ufo');
  const options=candidates.filter(id=>readyForGuest(id)&&eligibleGuest(id,sky)&&
    !['tank','window'].includes(places[id])&&inPlace(places[id],h.walk.at));
  if(!options.length)return;
  return random()<.44?options[0]:options[Math.floor(random()*options.length)];
}
export function guestSpot(h,id){
  const origin=h.walk.at,zone=places[id],out=!['sun','indoors','either'].includes(zone);
  if(guestSpace(h,id,origin))return {...origin};
  const options=[];
  if(zone==='flowers'){
    const beds=h.gardenInfo?.()?.plots||[];
    const {plots}=H.fields(h.layout);
    for(const [i,f] of beds.entries())if(f.group==='flower'&&f.ready&&!f.faded&&plots[i]){
      for(const a of [0,1,2,3])options.push({x:plots[i].x+1.93*Math.sin(a*1.571),z:plots[i].z+1.93*Math.cos(a*1.571)});
    }
  }
  const centre=inPlace(zone,origin)?origin:out?{x:0,z:7.3}:{x:0,z:.45};
  for(let i=0;i<90;i++){
    const r=.14+i*.082,a=i*2.39996;
    options.push({x:centre.x+r*Math.sin(a),z:centre.z+r*Math.cos(a),...(centre.deck?{deck:1}:{})});
  }
  for(const p of options)if(guestSpace(h,id,p)&&h.walk.space.route(origin,p,.061))return p;
}
