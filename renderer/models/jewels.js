import { TAU, smooth } from '../math.js';
const {sin,cos}=Math;

// All shapes live under the moving socket so they inherit head, coat and
// floor clearance. The narrow highlights are real surfaces in side views.
function workshop({oval,tube,gold,smoothMat,mix,rgb},parent) {
  function pearl(x,y,z,r,scale=1) {
    return oval(parent,x,y,z,r,r*scale,r,
      p=>mix(rgb(0xc48592),rgb(0xfff8eb),.25+.75*smooth(-r,r*.42,p.y-p.x*.54)),smoothMat,12,9);
  }
  function gem(x,y,z,w,h,depth,lo,hi,tilt=0) {
    const body=oval(parent,x,y,z,w,h,depth,p=>mix(rgb(lo),rgb(hi),
      .11+.77*smooth(-h,h,p.y-.5*p.x)+.11*cos(p.x/w*7+p.y/h*5)),smoothMat,16,11);
    body.rotation.z=tilt;
    const pt=a=>[x+w*cos(a)*cos(tilt)-h*sin(a)*sin(tilt),
      y+w*cos(a)*sin(tilt)+h*sin(a)*cos(tilt),z+.012*depth];
    tube(parent,Array.from({length:20},(_,i)=>pt(TAU*i/20)),Math.min(.014,.19*w),0xffcc76,gold,24,6,true);
    const [a,b]=pt(2.24);
    oval(parent,(x+a)*.5,(y+b)*.5,z+.89*depth,.116*w,.167*h,.092*depth,0xfff5ef,smoothMat,10,7).rotation.z=tilt-.43;
  }
  function thread(pts,w=.009) {
    return tube(parent,pts,w,0xffce65,gold,16,6);
  }
  return {pearl,gem,thread};
}

export function newPendant(studio,bell,id) {
  const {oval,gold}=studio;
  const {pearl,gem,thread}=workshop(studio,bell);
  if(id==='sapphire') {
    for(let i=0;i<8;i++){
      const a=TAU*i/8,k=i%2?.142:.16;
      oval(bell,k*sin(a),k*cos(a),.014,.032,i%2?.045:.055,.025,
        0xffdb85,gold,14,10,p=>{p.x*=1-6*p.y;}).rotation.z=-a;
      pearl(.151*sin(a),.151*cos(a),.037,.016);
    }
    gem(0,0,.034,.112,.13,.066,0x20215e,0x6abaff);
    for(const s of [-1,1])oval(bell,.026,.008,.101,s===1?.031:.006,
      s===1?.006:.043,.005,0xfff6cd,studio.smoothMat,10,6);
  } else if(id==='honey') {
    for(const dir of [-1,1]){
      gem(.115*dir,.045,.012,.067,.1,.029,0xd89192,0xffefd9,-dir*.86);
      thread([[dir*.045,.06,.053],[dir*.041,.127,.049],[dir*.079,.15,.051]]);
      pearl(dir*.079,.15,.051,.018);
    }
    gem(0,-.047,.038,.088,.116,.061,0xa44618,0xffda52);
    for(let j=0;j<2;j++){
      const y=-.029-j*.063;
      thread([[-.079,y,.059],[0,y-.018,.102-j*.009],[.079,y,.059]],.011);
    }
    pearl(0,.079,.034,.058);
  } else {
    for(let i=0;i<8;i++){
      const a=TAU*i/8;
      const petal=oval(bell,.094*sin(a),.094*cos(a),.017,.074,.088,.04,
        p=>studio.mix(studio.rgb(0xb61e52),studio.rgb(0xff9e8b),smooth(-.064,.12,p.y)),studio.smoothMat,16,11);
      petal.rotation.set(.15,.18,-a+.17);
      pearl(.159*sin(a),.159*cos(a),.043,.014);
    }
    for(let i=0;i<5;i++){
      const a=TAU*i/5+.4;
      oval(bell,.061*sin(a),.061*cos(a),.056,.045,.067,.033,
        0xea416b,studio.smoothMat,14,10).rotation.z=-a+.46;
    }
    pearl(0,0,.068,.055);
  }
}

export function adornPendant(studio,bell,id) {
  const {pearl,gem,thread}=workshop(studio,bell);
  if(id==='bell') {
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const a=side*(.37+.32*i);
      pearl(.139*sin(a),.043,.139*cos(a),.014);
    }
  } else if(id==='bone') {
    for(const side of [-1,1]){
      pearl(.151*side,.05,.057,.019);
      pearl(.151*side,-.05,.057,.019);
    }
    gem(0,0,.049,.061,.044,.022,0x9a3c40,0xff9771);
  } else if(id==='fish') {
    thread([[.036,.072,.033],[.011,.008,.066],[.048,-.067,.044]]);
    for(let i=0;i<3;i++)pearl(-.042,.039-i*.039,.061,.012);
  } else if(id==='clover') {
    for(const x of [-1,1])for(const y of [-1,1])pearl(.083*x,.083*y,.059,.023);
  } else if(id==='moon') {
    for(let i=0;i<6;i++){
      const a=1.79+i*.61;
      pearl(.133*cos(a),.13*sin(a),.061+.052*sin((i+1)*Math.PI/7),.014);
    }
  } else if(id==='star') {
    gem(0,0,.084,.067,.064,.032,0x863b87,0xfba5dd);
    for(let i=0;i<5;i++)pearl(.128*sin(i*TAU/5),.128*cos(i*TAU/5),.057,.018);
  }
}

export function hairJewels(studio,base,id) {
  const {pearl,gem,thread}=workshop(studio,base);
  if(id==='tiara'){
    const arc=[[-.431,-.072,-.069],[-.215,-.021,.022],[0,0,.066],[.215,-.021,.022],[.431,-.072,-.069]];
    thread(arc,.027);
    thread(arc.map(([x,y,z])=>[x,y+.058,z]),.015);
    for(let j=-2;j<=2;j++){
      const x=j*.154,y=.106-.014*j*j,z=.07-.019*j*j;
      thread([[x-.084,y-.067,z],[x,y+.103,z],[x+.084,y-.067,z]],.016);
      pearl(x,y+.111,z,.034);
      if(j)pearl(x,y-.035,z+.016,.039,1.25);
    }
    gem(0,.081,.088,.06,.09,.037,0x793d9e,0xffafdc);
  } else if(id==='butterfly'){
    for(const d of [-1,1]){
      gem(d*.157,.096,.035,.119,.196,.051,0x55409d,0xb7bffa,-.81*d);
      gem(d*.132,-.105,.032,.099,.12,.038,0xab457e,0xffb798,.67*d);
      thread([[d*.018,.091,.069],[d*.04,.158,.069],[d*.096,.21,.057]]);
      pearl(d*.096,.21,.057,.019);
      for(let i=0;i<3;i++)pearl(d*(.19+.041*i),.19-.052*i,.071,.014);
    }
    for(let i=-1;i<=1;i++)pearl(0,i*.089,.076,.048,1.12);
  } else if(id==='bow'){
    gem(0,0,.126,.044,.047,.019,0xbf3d69,0xffadc2);
    for(const d of [-1,1])for(let j=0;j<3;j++)pearl(d*(.163+j*.057),-.021,.104-.009*j,.016);
  } else if(id==='flower'){
    for(let i=0;i<7;i++)pearl(.079*sin(TAU*i/7),.079*cos(TAU*i/7),.108,.016);
  }
}
