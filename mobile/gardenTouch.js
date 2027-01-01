// Shared by the foreground pet, furniture tools, fishing and gardening.
// The legacy on/off flag still works for people upgrading with effects off.
const pref='qpet.garden.touch', strength='qpet.feedback.strength';
const cues=new Set(['plant','water','harvest','root','berry','flower','craft','finish',
  'stroke','grain','ear','chin','belly','pat','rump','paw','purr','nuzzle',
  'snap','lightPlace','heavyPlace','bite','menu']);
function current(){
  try{
    if(localStorage.getItem(pref)==='0')return 0;
    const n=Number(localStorage.getItem(strength));
    if([1,2,3].includes(n))return n;
  }catch{}
  return 2;
}
let level=current(),last=-Infinity;
globalThis.addEventListener?.('storage',e=>{
  if(!e.key||e.key===pref||e.key===strength)level=current();
});
globalThis.addEventListener?.('qpet-garden-touch',e=>{level=e.detail;});
export function touchLevel(){return level;}
export function setTouchLevel(n){
  if(![0,1,2,3].includes(n))return level;
  level=n;
  try{
    localStorage.setItem(strength,String(n));
    localStorage.setItem(pref,n?'1':'0');
  }catch{}
  if(globalThis.parent&&parent!==globalThis){
    try{parent.dispatchEvent(new parent.CustomEvent('qpet-garden-touch',{detail:n}));}catch{}
  }
  return level;
}
export function gardenTouch(kind){
  const host=globalThis.QPetSurface;
  if(!level||!cues.has(kind)||typeof host?.gardenTouch!=='function'||globalThis.document?.hidden)return false;
  const now=performance.now(),gap=now-last;
  if(gap<(kind==='water'?88:kind==='snap'?108:62))return false;
  try{
    const wire=level===2?kind:(level===1?'soft.':'firm.')+kind;
    if(host.gardenTouch(wire)===false)return false;
    last=now;return true;
  }catch{return false;}
}

// Store travel on the pointer, not the pet, so a later contact never
// inherits another stroke. Sample hair direction in torso-local space.
export function furTouch(hit,actor,pointer=null,offered=false,now=performance.now()){
  if(!hit?.parent||!actor||actor.touch?.style==='dodge'||actor.mods?.sleeping)return false;
  const part=hit.part,s=actor.stroke;
  if(offered)return gardenTouch('paw');
  const soft=['chin','ear','belly'].includes(part)?part:null;
  if(!pointer)return gardenTouch(soft||(part==='rump'?'rump':'pat'));
  if(!pointer.touch)return false;
  const prev=pointer.fur;
  const travel=pointer.travel||0;
  const against=!!(part==='body'&&s?.rough>.12&&actor.ambientTime-s.tangled<.25);
  const step=against?12:part==='ear'?36:23;
  if(prev&&(travel-prev.travel<step||now-prev.time<(against?78:108)))return false;
  const kind=soft||(against?'grain':'stroke');
  if(!gardenTouch(kind))return false;
  pointer.fur={time:now,travel};
  return true;
}

export function contactBeat(pointer,actor,now=performance.now()){
  if(!pointer?.touch||!pointer.stroking||!pointer.fur||!actor||!pointer.onFur||
     actor.touch?.style==='dodge'||actor.mods?.sleeping||now-pointer.fur.time<190)return;
  const dog=actor.rig?.S?.dog;
  if(dog?!['nuzzle','rub','lean','cuddle'].includes(actor.action):!(actor.purr>.12))return;
  if(now-(pointer.beat??-Infinity)<(dog?1300:640))return;
  if(gardenTouch(dog?'nuzzle':'purr'))pointer.beat=now;
}
