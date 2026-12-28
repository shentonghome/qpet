// One local mono reel. Adjacent slots are alternate takes, not gait beats.
// See assets/NOTICES.txt for the locations, recordings and CC0 credits.
const stride=.2, count=6, channels=[
  'cat','soft','dog','claw','tile','grass','sand','fabric','catLand','dogLand','light','nails'
];
const rate=24000, length=Math.round(rate*stride);
let bank,pending,retry=0;
export const takes=count;

export function loadPaws(request=fetch){
  if(bank)return Promise.resolve(true);
  if(pending)return pending;
  if(Date.now()<retry)return Promise.resolve(false);
  pending=request(new URL('../assets/sounds/pawsteps.wav',import.meta.url))
    .then(r=>r.ok?r.arrayBuffer():null)
    .then(bytes=>{
      // This bank is a fixed, canonical PCM16 WAVE. Keep the original rate:
      // decodeAudioData would resample each take to the current output device.
      const n=length*channels.length*count;
      if(bytes?.byteLength!==44+n*2)throw Error('Incomplete paw recording');
      const data=new DataView(bytes);
      if(data.getUint32(0)!==0x52494646||data.getUint32(8)!==0x57415645||
          data.getUint16(20,true)!==1||data.getUint16(22,true)!==1||
          data.getUint32(24,true)!==rate||data.getUint16(34,true)!==16||
          data.getUint32(36)!==0x64617461)throw Error('Invalid paw recording');
      // Keep one shared 675 KiB PCM bank, expanding only requested takes.
      bank=Object.fromEntries(channels.map((name,index)=>[name,
        Array.from({length:count},(_,i)=>{
          const start=(index*count+i)*length;
          return new DataView(bytes,44+2*start,2*length);
        })]));
      return true;
    }).catch(()=>{retry=Date.now()+30000;return false;})
    .finally(()=>{pending=null;});
  return pending;
}

// Cut the occasional tap from the actual pad, nail and surrounding material.
// Render once per variation. Even a two-pair landing takes one source node.
export function pawBuffer(ctx,kind,surface,dog,take){
  if(!bank){loadPaws();return null;} // Never replay a late download out of sync.
  const land=kind==='land',hard=surface==='wood'||surface==='stone'||surface==='tile';
  const b=ctx.createBuffer(1,land?rate*.32:rate*.236,rate);
  const dst=b.getChannelData(0);
  function add(channel,slot,t,gain){
    const src=bank[channel][slot%count],start=Math.round(t*rate);
    const scale=gain/32768;
    for(let i=0;i<length;i++)dst[start+i]+=src.getInt16(2*i,true)*scale;
  }
  function step(slot,t,weight,first){
    const claw=hard&&dog;
    const base=first&&land?(dog?'dogLand':'catLand'):dog?'dog':'cat';
    const near=slot%count;
    const accent=[.42,.71,.32,.55,.36,.46][near];
    const pad=land?.93:hard?(dog?.16+.32*accent:accent):surface==='fabric'?.38:.41;
    add(base,slot,t+(claw?.007+.003*(slot%3):0),weight*pad);
    if(claw){
      const nail=surface==='tile'?'tile':'nails';
      const force=[.64,.29,.85,.43,.79,.51][near]*(surface==='tile'?1.1:1);
      add(nail,slot+2,t,weight*force);
      if(near!==3)add(surface==='wood'?'claw':'tile',slot+4,t+.008+.003*near,
        weight*(surface==='stone'?.34:.16));
    }else if(!dog){
      add('soft',slot+1,t+.002,weight*(surface==='wood'?.31:surface==='tile'?.41:.19));
    }
    add('light',slot,t+.012,weight*(hard?(dog?.076:.18):surface==='fabric'?.17:.21));
    if(hard)add('fabric',slot+3,t+.002,weight*(dog?.11:.19));
    else if(surface==='snow'){
      // Preserve each recorded pad impact. Compressed snow takes away
      // the claws' bright edge, then breaks into tiny irregular grains.
      add('fabric',slot+2,t,.52*weight);add('sand',slot+4,t+.014,.47*weight);
      add('grass',slot+1,t+.029,.195*weight);
    }else if(surface==='damp'){
      add('grass',slot+1,t,.62*weight);add('tile',slot+3,t+.014,.179*weight);
    }else add(surface,slot+4,t,weight*(surface==='fabric'?.64:.83));
  }
  step(take,0,1,true);
  if(land)step(take+2,.055+.007*(take%4),.59,false);
  if(surface==='snow'||surface==='damp'){
    let seed=127+take*17+(land?508:0);
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const snow=surface==='snow';
    let lp=0;
    for(let i=0;i<dst.length;i++){lp+=.329*(dst[i]-lp);dst[i]=lp;}
    for(let k=0;k<(snow?32:7);k++){
      const start=Math.floor(rate*(.004+.097*random()**1.32));
      const n=Math.floor(rate*(.002+random()*.017));
      const amp=(.011+.024*random())*(snow?1:1.65);
      const f=1270+2206*random();
      let body=0;
      for(let i=0;i<n;i++){
        const u=i/n;
        body+=.686*(random()*2-1-body);
        const grain=snow?body:Math.sin(f*6.283185*(i/rate)*(1+.61*u));
        dst[start+i]+=grain*amp*Math.min(1,u/.11)*(1-u)**1.53;
      }
    }
    dst[dst.length-1]=0;
  }
  let energy=0,peak=0;
  for(const v of dst){peak=Math.max(peak,Math.abs(v));energy+=v*v;}
  const trim=Math.min(.87/peak,.095/Math.sqrt(energy/dst.length));
  for(let i=0;i<dst.length;i++)dst[i]*=trim;
  return b;
}
