import * as T from './three.js';
import { smooth, clamp } from './math.js';
import { mount, group, discard, fade, glow, bead, stem, star } from './miniatures.js';
import { weatherKind } from './ambience.js';
const {sin,cos,PI}=Math;
const quiet=new Set(['idle','daze','stand','sit','loaf','loaf_paws','lie','company','chin_rest','listen','look','sunbathe']);

// A frosted, scalloped skylight, with a far, unlit forest and lit cottages.
// The foreground props and precipitation move independently of the glass.
function skylight(layer,snow){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=768;
  const c=canvas.getContext('2d');
  c.scale(2,2);
  function rounded(x,y,w,h,r,fill){
    c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function grad(y,to,...colors) {
    const g=c.createLinearGradient(0,y,0,to);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function hill(y,k,a,color) {
    c.fillStyle=color;c.beginPath();c.moveTo(0,390);
    for(let x=0;x<=390;x+=6)c.lineTo(x,y+a*sin(.018*x+k)-6*cos(.043*x-k));
    c.lineTo(390,390);c.fill();
  }
  function glowDot(x,y,r,tint) {
    const g=c.createRadialGradient(x,y,1,x,y,r);
    g.addColorStop(0,tint);g.addColorStop(1,'#f7b68100');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  const shape=[168,168,35,35];
  rounded(9,9,366,320,shape,grad(10,327,'#fff4d5','#dc9f77','#87472c'));
  rounded(14,14,356,312,shape,grad(10,327,'#ca865e','#ffdfac','#ba6533'));
  rounded(23,22,338,305,shape,'#633747');
  c.save();
  c.beginPath();c.roundRect(25,26,334,299,shape);c.clip();
  const sky=snow?grad(17,265,'#324076','#7384c3','#e3cde0','#f4dabb')
    :grad(17,265,'#485781','#8299be','#b2c4c9','#fed3a9');
  c.fillStyle=sky;c.fillRect(0,0,384,354);
  glowDot(243,77,53,'#ffedafc4');
  c.fillStyle='#fff0c4';c.beginPath();c.arc(243,77,16,0,2*PI);c.fill();
  hill(140,0,30,snow?'#a9bbdc':'#758da6');
  hill(164,2.97,19,snow?'#829dcb':'#597487');
  const tree=(x,y,h,dark)=>{
    for(let layer=0;layer<3;layer++){
      const w=h*(.132+.04*layer),top=y-h+layer*h*.224;
      c.fillStyle=dark?'#334564':'#4a637f';
      c.beginPath();c.moveTo(x,top);c.lineTo(x-w,top+.48*h);c.quadraticCurveTo(x,top+.56*h,x+w,top+.48*h);c.fill();
      if(snow){
        c.fillStyle='#d1e3f5';c.beginPath();c.moveTo(x,top-.03*h);c.lineTo(x-w*.75,top+.31*h);
        c.quadraticCurveTo(x,top+.22*h,x+w*.64,top+.32*h);c.fill();
      }
    }
  };
  for(let i=0;i<19;i++)tree(23+i*19,180+12*sin(6*i),43+24*cos(i*2),i%3===0);
  hill(169,1.64,19,snow?'#dbe2f8':'#527284');
  function house(x,y,s){
    c.save();c.translate(x,y);c.scale(s,s);
    rounded(-23,-11,46,38,3,'#b86848');
    rounded(11,-34,6,21,2,'#74464d');
    c.fillStyle=snow?'#f3f6fe':'#634a57';c.beginPath();c.moveTo(-31,-6);c.lineTo(0,-37);
    c.lineTo(31,-6);c.fill();
    for(const i of [-13,7]){
      rounded(i-2,-3,13,19,1,'#633346');rounded(i,0,9,13,1,'#ffdf93');glowDot(i+4,6,27,'#ffc772b2');
    }
    c.restore();
  }
  house(68,142,.69);house(299,155,.87);
  hill(185,2.2,14,snow?'#b5ceef':'#496170');
  tree(343,251,136,true);tree(36,236,101,true);
  hill(235,1.3,14,snow?'#e0e3f4':'#3b505e');
  c.fillStyle=grad(150,352,'#be876600','#ffc271a0','#ffd58c');c.fillRect(0,100,384,242);
  for(const x of [111,267]){
    rounded(x,-11,8,337,3,'#825045');rounded(x+2,-11,6,337,3,'#f4c089');
  }
  rounded(0,108,384,8,1,'#814535');rounded(0,109,384,5,1,'#ffcca4');
  c.strokeStyle='#fff7e447';c.lineWidth=11;
  for(let x=0;x<350;x+=152)for(let j=0;j<2;j++){
    c.beginPath();c.moveTo(x+49+20*j,2);c.lineTo(x-27+20*j,138);c.stroke();
  }
  c.restore();
  rounded(1,308,382,26,13,grad(308,335,'#fff4cd','#f8be7c','#ca774e'));
  rounded(7,331,370,24,12,grad(331,359,'#b46544','#e4956055'));
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  const panel=new T.Mesh(new T.PlaneGeometry(1.99,1.99),new T.MeshBasicMaterial({
    map:tex,transparent:true,depthWrite:false,toneMapped:false
  }));
  panel.renderOrder=-16;
  layer.add(panel);
  return tex;
}
function fireBowl(layer) {
  const base=group(layer,-.714,-.531,.28);
  base.scale.setScalar(.92);
  const light=glow(base,0xff8841,0,.164,-.02,.608,.836,.73);
  const logs=group(base);
  for(const s of [-1,1]){
    const log=bead(logs,[0x6b342d,0xcd8953],.016*s,.01,.019*s,.16,.048,.044);
    log.rotation.z=s*.32;
    const end=bead(logs,0xffbc7a,s*.138,.05,.05,.033,.038,.017);
    end.rotation.z=s*.4;
  }
  const flames=[-1,1,0].map((s,i)=>{
    const fire=bead(base,i===2?[0xffc22f,0xfff5b2]:[0xfa5426,0xffb536],s*.05,.133,.018*i,.06,.107,.054,p=>{
      p.x=p.x*(.92-.42*p.y)+.34*p.y*p.y;
    });
    fire.material.emissive.setHex(i===2?0xe6770c:0xa72409);
    return fire;
  });
  bead(base,[0x5c3340,0xac5750],0,-.034,.034,.188,.089,.085);
  bead(base,[0xa04332,0xcd7252],0,.01,.072,.199,.024,.094);
  for(const s of [-1,1]){
    bead(base,0x7d4947,.117*s,-.116,.012,.03,.039,.028).rotation.z=s*.28;
    bead(base,0xe99b4d,.133*s,-.027,.116,.017);
  }
  for(let i=0;i<3;i++)bead(base,0xffbb53,.042*(i-1),-.052,.125,.013,.021,.006).material.emissive.set(0xe96b19);
  return t=>{
    light.scale.x=.632+.049*sin(6.4*t);
    flames.forEach((f,i)=>{
      f.rotation.z=.145*sin(6.65*t+i*2.4)-.156*i;
      f.scale.y=.112+.018*sin(t*8+i*7)+.011*cos(17*t+i);
    });
  };
}
function lantern(layer) {
  const holder=group(layer,.757,-.467,.22);
  const light=glow(holder,0xffaf4b,0,0,.01,.513,.611,.8);
  stem(holder,0x995d3a,[[-.034,.098,0],[-.054,.182,0],[0,.213,0],[.054,.182,0],[.034,.098,0]],.01);
  const bulb=bead(holder,[0xffad57,0xffef96],0,0,0,.087,.128,.064);
  bulb.material.emissive.setHex(0xd67620);
  for(const s of [-1,1])bead(holder,0xba5340,0,.107*s,.014,.107,.032,.096);
  star(holder,0,0,.036,0xffe79e).position.z=.077;
  return t=>light.scale.y=.57+.065*sin(2.9*t);
}
function umbrella(layer){
  const root=group(layer,0,.798,0);
  // Six arched silk panels sharing the same ribs and scalloped hem.
  const surface=(s,u,v)=>{
    const a=(s+u-3)*PI/6;
    const r=.398*sin(1.38*v);
    return new T.Vector3(r*sin(a),.111-.19*(1-cos(v*1.51))+.034*sin(u*PI)*v**3,.41*r*cos(a));
  };
  for(let s=0;s<6;s++){
    const positions=[],triangles=[];
    for(let i=0;i<=8;i++)for(let j=0;j<=9;j++){
      positions.push(...surface(s,i/8,j/9).toArray());
      const k=i*10+j;
      if(i&&j)triangles.push(k-11,k-1,k,k-11,k,k-10);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setIndex(triangles);g.computeVertexNormals();
    const cloth=new T.MeshPhongMaterial({color:s%2?0xffb026:0xff7541,side:T.DoubleSide,
      shininess:13,emissive:0x532108,transparent:true,depthWrite:false,toneMapped:false});
    root.add(new T.Mesh(g,cloth));
    const rim=Array.from({length:9},(_,j)=>surface(s,j/8,1).toArray());
    stem(root,0xffeca5,rim,.006);
    const [x,y,z]=rim[0];
    bead(root,0xffec9a,x,y,z,.012);
    stem(root,0xffda84,Array.from({length:9},(_,j)=>surface(s,0,j/8).toArray()),.003);
  }
  bead(root,0xe18a36,0,.119,0,.021,.032,.022);
  const drips=[-1,1].map(s=>bead(root,[0x69a9db,0xe9fcff],s*.394,-.096,0,.017,.022,.018));
  return t=>{
    root.rotation.z=.078*sin(2.54*t);
    root.position.x=.066*sin(1.39*t);
    drips.forEach((d,i)=>{
      const f=(t*1.56+.58*i)%1;
      d.position.y=-.09-.179*f*f;
      d.visible=f<.91;
    });
  };
}
function flakes(layer,snow){
  const n=snow?62:57;
  const rain=new T.InstancedMesh(new T.SphereGeometry(1,6,5),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,color:snow?0xfffcf3:0xcdecff,toneMapped:false
  }),n);
  rain.material.userData.level=snow?.83:.52;
  rain.frustumCulled=false;
  layer.add(rain);
  const p=new T.Object3D();
  p.rotation.z=snow?0:-.168;
  return t=>{
    for(let i=0;i<n;i++){
      const y=.86-((t*(snow?.139+.041*sin(i):1.98+.278*cos(i))+i*.41779)%1.421);
      const w=Math.min(.81,Math.sqrt(Math.max(.002,1-(y-.065)**2))-.051);
      const x=(i*.66861%1-.5)*1.67+(snow?.046*sin(i+t*2):.142*y);
      const f=clamp((w-Math.abs(x))*35)*clamp((.855-y)*20)*clamp((y+.56)*17);
      const size=(.0085+.0046*cos(i*5.13))*f;
      p.scale.set(snow?size:size*.326,snow?size:.053*f,size*.4);
      p.position.set(x,y,.042);
      p.updateMatrix();
      rain.setMatrixAt(i,p.matrix);
    }
    rain.instanceMatrix.needsUpdate=true;
  };
}
function room(scene,kind,brief) {
  const snow=kind==='snow';
  const back=group(scene), front=group(scene);
  const texture=skylight(back,snow);
  const anim=[flakes(back,snow),lantern(back)];
  if(snow)anim.push(fireBowl(back));
  if(!snow && brief)anim.push(umbrella(front));
  if(!brief){
    const print=group(back,-.374,.641,.056);
    print.rotation.z=.28;
    for(const [x,y,r] of [[0,0,.041],[-.059,.04,.016],[-.022,.066,.018],[.022,.066,.018],[.059,.04,.016]]){
      const dot=bead(print,0xfff9eb,x,y,0,r*1.05,r,.009);
      dot.material.userData.level=.54;
    }
    anim.push(t=>print.scale.setScalar(.84*smooth(8,10,t%97)*smooth(16,13,t%97)));
  }
  return {kind,brief,
    draw(t,camera,w){
      mount(back,camera,28);
      mount(front,camera,3);
      for(const fn of anim)fn(t);
      fade(back,w*(brief?.78:.974));
      fade(front,w);
    },
    dispose(){texture.dispose();discard(back);discard(front);}
  };
}
export class WeatherRoom {
  constructor(scene,clock=()=>performance.now()/1000){
    this.scene=scene;
    this.now=clock;
    this.pinned='';
  }
  configure(config) {
    // The same WebView can move straight to the tiny overlay without
    // pausing. Dispose the old host's window before its first frame.
    if(!!config?.floating!==!!this.config?.floating){
      this.clear();
      this.checked=0;
    }
    this.config=config;
  }
  cancel() {
    this.pinned='';
    this.briefUntil=0;
    this.toneUntil=0;
  }
  clear(){
    this.cancel();
    this.current?.dispose();
    this.current=null;
    this.weight=0;
  }
  pin(kind){
    this.pinned=kind;
    this.toneUntil=this.briefUntil=0;
    if(kind)this.pending=null;
  }
  advance(actor,dt,blocked=false,muted=false) {
    const now=this.now();
    if(!this.checked||now>this.checked){
      const kind=weatherKind(this.config);
      if(this.outside!==kind){
        this.outside=kind;
        this.pending=kind&&!this.pinned?kind:null;
        this.toneUntil=this.briefUntil=0;
      }
      this.checked=now+1.5;
    }
    const eligible=actor && quiet.has(actor.action)&&!actor.layer&&!actor.mods?.sleeping&&!actor.drag?.active&&!actor.flight;
    // Keep the forecast for lighting and behaviour, but save automatic
    // rain/snow scenes for the next time the full window is visible.
    if(this.pending&&!this.config?.floating&&!blocked&&eligible&&!muted&&!this.pinned){
      this.pending=null;
      this.briefUntil=now+7.36;
      this.toneUntil=now+22;
      actor.triggerNotice(.09,-.692,true);
    }
    if(!eligible||muted)this.briefUntil=0;
    const requested=this.pinned||((now<this.briefUntil&&!blocked)?this.outside:'');
    const same=this.current?.kind===requested&&this.current?.brief===!this.pinned;
    this.weight=clamp((this.weight||0)+Math.min(dt,.1)*(same?1.19:-1.33));
    if(!same&&!this.weight){
      this.current?.dispose();
      this.current=requested?room(this.scene,requested,!this.pinned):null;
      this.start=now;
    }
    if(actor)actor.skylight=this.weight*(this.current?.brief&&this.current.kind==='rain'?1:.39);
    return {weather:this.pinned||this.outside,weatherBrief:now<this.toneUntil,immersive:!!this.pinned};
  }
  draw(camera){
    this.current?.draw(this.now()-this.start,camera,this.weight);
  }
}
