// Very short, non-musical backyard sounds. One mono source per event,
// including the reflections and the return strokes of a pair of wings.
// Keep the noise and formants in small cached buffers, never per frame.
const rate=22050,tau=Math.PI*2;
const clips={
  // seconds, level, minimum separation (seconds)
  pigeon:[1.62,.084,2.4],parrot:[.72,.052,2.2],squirrel:[.81,.069,2.2],
  cricket:[1.09,.027,3.2],wings:[.739,.123,.42],finch:[.88,.048,6],
  crackle:[.41,.116,.57],roof:[.361,.058,.24],window:[.47,.081,.33],
  puddle:[.564,.071,.34],canopy:[.782,.079,.41],drip:[.36,.089,.74],
  mill:[.482,.054,2.26],breezeBell:[1.639,.043,7.8],thunder:[3.081,.135,31],
  wind:[3.197,.7,0],spring:[3.408,.56,0]
};
export const visitors=new Set(['pigeon','parrot','squirrel','cricket','wings']);
export const gardenClip=id=>Object.hasOwn(clips,id)?clips[id]:null;

export function gardenBuffer(ctx,id){
  if(!Object.hasOwn(clips,id))return null;
  const buffer=ctx.createBuffer(1,Math.ceil(rate*clips[id][0]),rate);
  const out=buffer.getChannelData(0);
  let seed=1337+Object.keys(clips).indexOf(id)*7919;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function paint(at,dur,amp,func){
    const start=Math.round(at*rate),n=Math.min(out.length-start,Math.round(dur*rate));
    for(let i=0;i<n;i++){
      const tail=Math.min(1,(n-i-1)/45,i/31);
      out[i+start]+=amp*tail*func(i/rate,i/n);
    }
  }
  function filtered(at,dur,gain,lo,hi,attack=.16,power=2){
    let l=0,h=0;
    const lp=1-Math.exp(-tau*lo/rate),hp=1-Math.exp(-tau*hi/rate);
    paint(at,dur,gain,(t,u)=>{
      const s=random()*2-1;
      l+=lp*(s-l);h+=hp*(s-h);
      return (h-l)*(u<attack?u/attack:((1-u)/(1-attack))**power);
    });
  }
  function tone(at,dur,hz,gain,end=hz){
    let phase=0;
    paint(at,dur,gain,(t,u)=>{
      phase+=tau/rate*(hz+(end-hz)*u);
      return Math.sin(phase)*(1-u)**3;
    });
  }
  function throat(at,dur,hz,glide,depth,gain,rasp){
    let phase=0,breath=0;
    paint(at,dur,gain,(t,u)=>{
      const pulsing=Math.sin(tau*(t*(18+hz*.003)-t*t*4.1));
      breath+=.183*(random()*2-1-breath);
      const pitch=hz+glide*u+depth*Math.sin(u*Math.PI)+hz*(.019*pulsing+.045*breath);
      phase+=tau*pitch/rate;
      const body=Math.sin(phase)+.29*Math.sin(phase*2+.8)+rasp*Math.sin(3*phase+.4);
      return Math.sin(Math.PI*u)**1.19*((.78+.19*pulsing)*body+rasp*breath);
    });
  }
  function drop(at,hz,amt){
    filtered(at,.048,amt,460,4650,.112);
    tone(at+.004,.071,hz,.38*amt,hz*1.91);
    tone(at+.016,.039,2.15*hz,.092*amt,2.86*hz);
  }
  switch(id){
    case 'pigeon':
      // Low rolling chest note, distinct from the three notes of the dove.
      throat(0,.296,257,-27,47,.52,.188);
      throat(.285,.619,234,-18,111,.83,.23);
      throat(.847,.516,249,-69,31,.71,.145);
      filtered(.754,.331,.211,350,1280);
      break;
    case 'parrot':
      throat(.01,.225,1350,-293,455,.89,.5);
      throat(.31,.242,1164,378,177,.76,.369);
      filtered(0,.224,.82,674,4510,.069);
      break;
    case 'squirrel':
      for(let i=0;i<4;i++){
        const at=i*.122+.042*random();
        throat(at,.097,2435,-734,324,.41+.19*random(),.29);
        filtered(at+.012,.091,.425,987,5370,.071);
      }
      filtered(.468,.244,.51,320,3960);
      break;
    case 'cricket':
      for(let i=0;i<3;i++)for(let j=0;j<4;j++){
        const t=i*.316+j*.036+random()*.004;
        throat(t,.024,3842+89*random(),97,137,(1-i*.17)*(1-j*.06),.012);
      }
      break;
    case 'finch':
      throat(.007,.134,2890,-1008,668,.358,.032);
      throat(.198,.172,2388,647,532,.416,.038);
      throat(.445,.164,2830,-1121,491,.3,.028);
      break;
    case 'wings':
      for(let i=0;i<6;i++){
        const at=.084*i+.0047*i*i,p=1.-.139*i;
        filtered(at,.107,1.52*p,220,1220,.217);
        filtered(at+.013,.082,.624*p,921,4140,.37);
        filtered(at+.054,.039,.31*p,758,2251,.63);
      }
      break;
    case 'crackle':
      for(let i=0;i<7;i++){
        const t=.006+.286*random(),f=824+3112*random(),p=.28+.72*random();
        filtered(t,.007+.042*random(),1.14*p,420,f,.063);
        tone(t,.031+.012*random(),f*.389,.14*p,f*.29);
      }
      break;
    case 'roof':
      for(let i=0;i<5;i++){
        const t=random()*.214,h=241+random()*430;
        filtered(t,.051,.39,472,3250,.08);tone(t,.072,h,.069,h*.81);
      }
      break;
    case 'window':
      for(const t of [.01,.161,.264]){
        const h=720+random()*448;
        filtered(t,.022,.421,1121,4840,.117);
        tone(t,.096,h,.134);tone(t,.071,h*2.581,.047);
      }
      break;
    case 'puddle':
      for(let i=0;i<6;i++)drop(.396*random(),672+1241*random(),.27+.71*random());
      break;
    case 'canopy':
      filtered(0,.721,.071,588,4147,.291);
      for(let i=0;i<18;i++)filtered(.657*random(),.047,.185,1343,6171,.078);
      break;
    case 'drip':drop(.016,681,.95);drop(.11,1271,.33);break;
    case 'mill':
      filtered(.018,.223,.261,263,1441,.54);
      tone(.031,.223,293,.046,497);
      tone(.163,.152,471,.053,271);
      filtered(.169,.12,.146,236,1964,.163);
      break;
    case 'breezeBell':
      // Inharmonic modes of a single small glass shell.
      for(const [frequency,level] of [[1390,.763],[2057,.3],[3696,.12],[5373,.068]]){
        tone(.01,1.28,frequency,level);
        tone(.348,.927,frequency*1.0019,.371*level);
      }
      filtered(.004,.051,.416,921,6151);
      break;
    case 'thunder':
      for(let i=0;i<14;i++){
        const at=.123*i+.079*random();
        filtered(at,.881+random()*.47,1.-.052*i,43,132+151*random(),.073+.231*random());
        filtered(at+.078,.79,.086,191,561,.052);
      }
      break;
    case 'wind':
    case 'spring':{
      // Aperiodic band-limited air. Cosine overlap at the wrap keeps the
      // hub moving continuously without a gap, timer or extra audio node.
      const spring=id==='spring';
      let a=0,b=0,c=0;
      paint(0,out.length/rate,1,(t,u)=>{
        const s=random()*2-1;
        a+=.028*(s-a);b+=.134*(s-b);c+=.528*(s-c);
        return spring?.261*(c-b):(.53*a+.66*b+.179*(c-b))*(.78+.19*Math.sin(4*Math.PI*u+.7));
      });
      if(spring)for(let i=0;i<82;i++)drop(.02+random()*3.152,913+1350*random(),.021+.142*random());
      const n=Math.round(.094*rate);
      // Offset the seam into continuous noise. Boundary samples join a
      // single run on each side, with equal power through the overlap.
      for(let i=0;i<n;i++){
        const angle=i/n*Math.PI/2;
        const k=out.length-n+i;
        out[k]=out[k]*Math.cos(angle)+out[i]*Math.sin(angle);
      }
      break;
    }
  }
  if(id!=='wind'&&id!=='spring'){
    for(let i=out.length-1;i>=317;i--){
      out[i]+=.149*out[i-317];
      if(i>=833)out[i]+=.103*out[i-833];
      if(i>=1361)out[i]+=.059*out[i-1361];
    }
  }
  let energy=0,peak=0;
  for(const v of out){energy+=v*v;peak=Math.max(peak,Math.abs(v));}
  const rms=id==='wind'?.032:id==='spring'?.026:.115;
  const trim=Math.min(.82/peak,rms/Math.sqrt(energy/out.length));
  for(let i=0;i<out.length;i++)out[i]*=trim;
  return buffer;
}
