// Three separate calls from a perched Spilopelia chinensis, recorded in
// Muzha by Ianbu. See assets/NOTICES.txt for provenance and the CC license.
const rate=16000;
const frames=18880;
export const doveTakes=3;
let bank,pending,retry=0;

export function loadDoves(request=fetch){
  if(bank)return Promise.resolve(true);
  if(pending)return pending;
  if(Date.now()<retry)return Promise.resolve(false);
  pending=request(new URL('../assets/sounds/spotted-dove.wav',import.meta.url))
    .then(r=>r.ok?r.arrayBuffer():null)
    .then(bytes=>{
      if(bytes?.byteLength!==44+2*frames*doveTakes)throw Error('Incomplete dove bank');
      const data=new DataView(bytes);
      if(data.getUint32(0)!==0x52494646||data.getUint32(8)!==0x57415645||
        data.getUint16(20,true)!==1||data.getUint16(22,true)!==1||
        data.getUint32(24,true)!==rate||data.getUint16(34,true)!==16||
        data.getUint32(36)!==0x64617461)throw Error('Invalid dove recording');
      bank=data;
      return true;
    }).catch(()=>{retry=Date.now()+30000;return false;})
    .finally(()=>{pending=null;});
  return pending;
}

export function cooBuffer(ctx,take){
  // Do not replay a late decode once the visitor has taken off.
  if(!bank){loadDoves();return null;}
  const buffer=ctx.createBuffer(1,frames,rate);
  const out=buffer.getChannelData(0);
  const start=44+2*frames*take;
  for(let i=0;i<frames;i++)out[i]=bank.getInt16(start+2*i,true)/32768;
  return buffer;
}

export function dovePosition({distance=2,pan=0,open=1}={}){
  const gap=Number.isFinite(open)?Math.max(0,Math.min(1,open)):1;
  const range=Number.isFinite(distance)?Math.max(0,distance-2):0;
  return {
    pan:Number.isFinite(pan)?Math.max(-.87,Math.min(.87,pan)):0,
    gain:(.41+.59*Math.sqrt(gap))/(1+.13*range+.014*range*range),
    // Closed glass softens upper harmonics and rustling wing tips.
    cutoff:980+gap*7900
  };
}

// Only an active call or flap needs to track the moving camera and sash.
// Filter control-rate changes so a quick camera turn is free of zipper noise.
export function followDove(cue,t){
  if(!cue.follow||t<cue.nextPosition)return;
  cue.nextPosition=t+.065;
  const p=dovePosition(cue.follow());
  for(const [param,value] of [[cue.gain.gain,cue.base*p.gain],[cue.pan?.pan,p.pan],[cue.filter?.frequency,p.cutoff]]){
    if(!param||param.value===value)continue;
    if(param.setTargetAtTime)param.setTargetAtTime(value,t,.047);
    else param.value=value;
  }
}
