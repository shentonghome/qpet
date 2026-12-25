// Render all icons from the actual models. Run from the repo root with npm run portraits.
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs');
const path=require('node:path');
const output=path.resolve('dist/portraits');
fs.mkdirSync(output,{recursive:true});
app.setPath('userData',path.join(output,'profile'));

function icons(frames) {
  const images=[16,24,32,48,64,128,256].map(n=>frames[n]);
  const dir=Buffer.alloc(6+16*images.length);
  dir.writeUInt16LE(1,2);
  dir.writeUInt16LE(images.length,4);
  let offset=dir.length;
  for (let i=0;i<images.length;i++){
    const png=images[i], pos=6+16*i;
    dir[pos]=dir[pos+1]=png.readUInt32BE(16)%256;
    dir.writeUInt16LE(1,pos+4);
    dir.writeUInt16LE(32,pos+6);
    dir.writeUInt32LE(png.length,pos+8);
    dir.writeUInt32LE(offset,pos+12);
    offset+=png.length;
  }
  fs.writeFileSync('build/icon.ico',Buffer.concat([dir,...images]));
  function chunk(type,image){
    const header=Buffer.alloc(8);
    header.write(type,0,4,'ascii');
    header.writeUInt32BE(image.length+8,4);
    return Buffer.concat([header,image]);
  }
  const sizes={icp4:16,icp5:32,icp6:64,ic07:128,ic08:256,ic09:512,ic10:1024,
    ic11:32,ic12:64,ic13:256,ic14:512};
  fs.writeFileSync('build/icon.icns',chunk('icns',Buffer.concat(
    Object.entries(sizes).map(([type,n])=>chunk(type,frames[n]))
  )));
  fs.writeFileSync('assets/icon.png',frames[512]);
}

async function paint() {
  // This renderer is a dedicated, hidden studio; use repeatable poses.
  let seed=632;
  Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const T=await import('../renderer/three.js');
  const {buildPet,disposePet,PET_MODELS}=await import('../renderer/petModel.js');
  const {PetAnimator}=await import('../renderer/animator.js');
  const {framePet}=await import('../renderer/framing.js');
  const core=window.QPetCore;
  const viewer=new T.PerspectiveCamera(26,.9,.1,80);
  const gl = new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
  gl.toneMapping=T.ACESFilmicToneMapping;
  gl.toneMappingExposure=1.02;
  gl.setSize(1024,1024,false);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(19,1,.1,80);
  const sheet=document.createElement('canvas');
  const ids=Object.keys(PET_MODELS);
  sheet.width=192*5;
  sheet.height=192*Math.ceil(ids.length/5);
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#eadec9';
  ctx.fillRect(0,0,sheet.width,sheet.height);
  // A single reference sheet for the README, shot with the live animation
  // rig. The two colourpoint cats sit on different rows for comparison.
  const lineup={
    siamese:['wave',1.62,.089],british:['sit',.98,.056],orange:['sit',1.12,0],
    american:['sit',.999,-.113],calico:['sit',1.042,-.154],
    tuxedo:['sit',1.29,.104],devon:['ear_scout',.833,.16],ragdoll:['sit',1.324,.086],
    husky:['head_tilt',.932,-.134],golden:['flex_paw',1.562,-.162],
    bichon:['sit',1.612,.164],collie:['sit',1.217,.119],samoyed:['sunny_smile',1.164,.026],
    shiba:['sit',1.123,-.075],yorkie:['sit',1.28,-.193]
  };
  const cell=376,row=365;
  const family=document.createElement('canvas');
  family.width=cell*5;family.height=row*3;
  const f=family.getContext('2d');
  f.imageSmoothingQuality='high';
  const colours=[['#f0ddcd','#fff3db','#f9e6cf'],['#ecdaca','#ffefe5','#f2dacf'],['#d7dae9','#e8e8f6','#e1dfea']];
  for(const [i,colors] of colours.entries()){
    const sky=f.createLinearGradient(0,i*row,0,i*row+row);
    sky.addColorStop(0,colors[0]);sky.addColorStop(.67,colors[1]);sky.addColorStop(1,colors[2]);
    f.fillStyle=sky;f.fillRect(0,i*row,family.width,row);
  }
  function sitForPhoto(id,actor,step) {
    const i=Object.keys(lineup).indexOf(id);
    if(i<0)return;
    const [action,at,angle]=lineup[id];
    actor.play(action,core.ACTIONS[action].dur,'',{mode:'once'});
    for(let elapsed=0;elapsed<at;elapsed+=.04){step();actor.update(.04);}
    const eye=new T.PerspectiveCamera(26,cell/315,.1,80);
    const distance=11.8;
    eye.position.set(.146+Math.sin(angle)*distance,3.14,Math.cos(angle)*distance);
    eye.lookAt(.146,2.194,0);
    gl.setSize(2*cell,630,false);
    gl.render(scene,eye);
    const x=i%5*cell,y=Math.floor(i/5)*row;
    f.drawImage(gl.domElement,x,y+3,cell,315);
    const {nick,name}=window.QPetCatalog.byId[id];
    const face=(w,n)=>w+' '+n+'px "Microsoft YaHei UI","PingFang SC","Noto Sans CJK SC",sans-serif';
    f.font=face(600,28);
    const first=f.measureText(nick).width;
    f.font=face(400,24);
    const end=x+(cell+first+f.measureText(name).width+37)/2;
    const begin=2*x+cell-end;
    f.fillStyle='#765043';f.textAlign='end';f.fillText(name,end,y+338);
    f.beginPath();f.fillStyle='#bd8660';f.arc(begin+first+18.5,y+328,3.25,0,Math.PI*2);f.fill();
    f.font=face(600,28);f.textAlign='start';f.fillStyle='#422d2a';f.fillText(nick,begin,y+338);
    gl.setSize(1024,1024,false);
  }
  const records={}, image=document.createElement('canvas');
  function snapshot(n,type='image/png'){
    image.width=image.height=n;
    const g=image.getContext('2d');
    g.imageSmoothingQuality='high';
    g.drawImage(gl.domElement,0,0,n,n);
    return image.toDataURL(type,.958);
  }
  for(const [n,id] of ids.entries()) {
    const pet=buildPet(id,.36);
    scene.add(pet.group);
    let t=0;
    const a=new PetAnimator(pet.rig,pet,()=>t);
    a.nextLight=a.nextBlink=1e6;
    a.hour=20;
    a.nextEar=[1e6,1e6];
    a.play('sit',6000,'',{mode:'hold'});
    for(let i=0;i<20;i++){t+=.05;a.update(.05);}
    // Give a cold jump the same opening pose, lens and growth scale as
    // the live welcome stage while the mesh worker finishes this pet.
    const state=core.createState(id);
    pet.rig.root.scale.setScalar(core.lifeSummary(state).size);
    pet.group.updateMatrixWorld(true);
    framePet(viewer,a,1/60,{});
    gl.setSize(648,720,false);
    gl.render(scene,viewer);
    records[id+'.arrival.webp']=gl.domElement.toDataURL('image/webp',.94);
    pet.rig.root.scale.setScalar(1);
    pet.group.updateMatrixWorld(true);
    gl.setSize(1024,1024,false);
    const {head,kit}=pet.rig;
    const children=[...kit.children,...pet.group.children].filter(o=>o.visible);
    for(const child of kit.children)child.visible=child===head;
    for(const child of pet.group.children)child.visible=child===kit;
    const mid=head.getWorldPosition(new T.Vector3());
    const [dy,dz]=({
      golden:[-.04,11.61],bichon:[-.045,11.11],british:[.11,9.81],devon:[.279,10.26],
      yorkie:[.073,8.72],ragdoll:[.128,10.14],shiba:[.111,9.47],samoyed:[.168,10.12]
    })[id]||[.215,9.85];
    mid.y+=dy;
    cam.position.copy(mid).add(new T.Vector3(id==='british'?-.55:.41,.34,dz));
    cam.lookAt(mid);
    gl.render(scene,cam);
    records[id+'.webp']=snapshot(240,'image/webp');
    records[id+'.png']=snapshot(64);
    if(id==='siamese')for(const size of [16,24,32,48,64,128,256,512,1024])records[size]=snapshot(size);
    ctx.drawImage(gl.domElement,(n%5)*192,Math.floor(n/5)*192,192,192);
    for(const child of children)child.visible=true;
    sitForPhoto(id,a,()=>t+=.04);
    scene.remove(pet.group);
    disposePet(pet);
  }
  records.sheet=sheet.toDataURL();
  records.family=family.toDataURL('image/webp',.932);
  gl.dispose();
  return records;
}
app.whenReady().then(async()=>{
  const win=new BrowserWindow({show:false,webPreferences:{sandbox:true}});
  await win.loadFile(path.resolve('test/studio.html'));
  const records=await win.webContents.executeJavaScript('('+paint.toString()+')()');
  const frames={};
  fs.mkdirSync('assets/tray',{recursive:true});
  fs.mkdirSync('renderer/portraits',{recursive:true});
  fs.mkdirSync('build',{recursive:true});
  for(const [key,url] of Object.entries(records)){
    const bytes=Buffer.from(url.split(',')[1],'base64');
    if(key==='family'){
      fs.mkdirSync('docs',{recursive:true});
      fs.writeFileSync('docs/companions.webp',bytes);
    }
    else if(key==='sheet')fs.writeFileSync(path.join(output,'portraits.png'),bytes);
    else if(key.endsWith('.png'))fs.writeFileSync('assets/tray/'+key,bytes);
    else if(key.endsWith('.webp'))fs.writeFileSync('renderer/portraits/'+key,bytes);
    else frames[key]=bytes;
  }
  if (!process.argv.includes('--keep-icon')) {
    icons(frames);
    fs.copyFileSync('assets/tray/siamese.png','assets/tray.png');
  }
  app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
