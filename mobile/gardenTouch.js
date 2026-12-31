// This preference belongs to the device, not the pet or a shared save.
const preference='qpet.garden.touch';
const cues=new Set(['plant','water','harvest','root','berry','flower','craft']);
let enabled=true,last=-Infinity;
try{enabled=localStorage.getItem(preference)!=='0';}catch{}
globalThis.addEventListener?.('storage',e=>{
  if(e.key===preference)enabled=e.newValue!=='0';
});
globalThis.addEventListener?.('qpet-garden-touch',e=>{enabled=!!e.detail;});

export function gardenTouchOn(){return enabled;}

export function setGardenTouch(on){
  enabled=!!on;
  if(globalThis.parent&&parent!==globalThis){
    try{parent.dispatchEvent(new parent.CustomEvent('qpet-garden-touch',{detail:enabled}));}catch{}
  }
  try{localStorage.setItem(preference,enabled?'1':'0');}catch{}
  return enabled;
}

export function gardenTouch(kind){
  const host=globalThis.QPetSurface;
  if(!enabled || !cues.has(kind) || typeof host?.gardenTouch!=='function' ||
    globalThis.document?.hidden)return false;
  const now=performance.now(),gap=now-last;
  // A fast swipe can visit several cells in a single frame. Keep the
  // actual harvest immediate and sample the tactile texture independently.
  if(gap<(kind==='water'?88:62))return false;
  try{
    if(host.gardenTouch(kind)===false)return false;
    last=now;
    return true;
  }catch{return false;}
}
