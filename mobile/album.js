// The camera only sees the in-game canvas and its backdrop. Never capture
// a WebView, notification, desktop, input field or another application.
export function cropFrame(width,height,mode){
  const ratio=mode==='square'?1:mode==='wide'?16/9:width/height;
  const w=Math.min(width,Math.round(height*ratio)),h=Math.min(height,Math.round(width/ratio));
  return {x:Math.floor((width-w)/2),y:Math.floor((height-h)/2),w,h};
}

function fillBackdrop(ctx,width,height,job){
  const {light,background,frost}=job;
  const shades={dusk:['#d99d74','#ffd3a1','#e5b791'],night:['#273e46','#536467','#614f3b'],
    wet:['#9bbaca','#e5eff0','#aeccac'],day:['#9fcfe0','#ffecc9','#c2d699']};
  const sky=ctx.createLinearGradient(0,0,0,height);
  const palette=job.world?shades[light]||shades.day:['#fffcf2','#fff8e7','#ffedcf'];
  palette.forEach((c,i)=>sky.addColorStop(i*.5,c));
  ctx.fillStyle=sky;
  ctx.fillRect(0,0,width,height);
  if(!background?.naturalWidth)return;
  const blur=frost==='soft'?3.2:frost==='deep'?9:0;
  const k=Math.max(width/background.naturalWidth,height/background.naturalHeight)*(blur===9?1.16:blur?1.06:1);
  const w=background.naturalWidth*k,h=background.naturalHeight*k;
  ctx.save();
  if(blur)ctx.filter='blur('+blur*width/Math.max(innerWidth,1)+'px)';
  ctx.drawImage(background,(width-w)/2,(height-h)*.54,w,h);
  ctx.restore();
  const tint=ctx.createLinearGradient(0,0,0,height);
  const colors={night:['#12283199','#22343973','#382d2366'],wet:['#385c683d','#e6f0f130','#e9e4d824'],
    dusk:['#b9562324','#ffb75029','#65381921'],day:['#ffedc30a','#fff2d62e','#fff1da1c']};
  (colors[light]||colors.day).forEach((c,i)=>tint.addColorStop(.5*i,c));
  ctx.fillStyle=tint;
  ctx.fillRect(0,0,width,height);
}

export function encodePhoto(stage,job){
  // Copy synchronously in the very same animation frame. Requesting a
  // preserved framebuffer for the lifetime of a phone session is expensive.
  const rect=cropFrame(stage.width,stage.height,job.mode);
  const scale=Math.min(1,3840/Math.max(rect.w,rect.h));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(rect.w*scale));
  canvas.height=Math.max(1,Math.round(rect.h*scale));
  const g=canvas.getContext('2d',{alpha:false});
  g.scale(scale,scale);
  g.translate(-rect.x,-rect.y);
  fillBackdrop(g,stage.width,stage.height,job);
  g.drawImage(stage,0,0);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    canvas.width=canvas.height=1;
    if(!blob?.size||blob.type!=='image/jpeg'||blob.size>9*1024*1024)return reject(Error('Frame unavailable'));
    const reader=new FileReader();
    reader.onerror=reject;
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(blob);
  },'image/jpeg',.955));
}

// Photos from before 0.13 stay in their original IndexedDB database. Only
// offer a one-time export to people who have actual, unexported photos.
export async function priorPhotos(){
  if(!globalThis.indexedDB?.databases)return null;
  const stores=await indexedDB.databases();
  if(!stores.some(s=>s.name==='qpet.windowsill'))return null;
  const db=await new Promise((resolve,reject)=>{
    const task=indexedDB.open('qpet.windowsill');
    task.onsuccess=()=>resolve(task.result);
    task.onerror=()=>reject(task.error);
  });
  if(!db.objectStoreNames.contains('photos')){db.close();return null;}
  const read=(method,...args)=>new Promise((resolve,reject)=>{
    const task=db.transaction('photos').objectStore('photos')[method](...args);
    task.onsuccess=()=>resolve(task.result);
    task.onerror=()=>reject(task.error);
  });
  try{
    const keys=(await read('getAllKeys')).filter(id=>!localStorage.getItem('qpet.savedPhoto.'+id));
    if(!keys.length)return null;
    return keys;
  }finally{db.close();}
}

export async function savePriorPhoto(api,id){
  const entry=await new Promise((resolve,reject)=>{
    const task=indexedDB.open('qpet.windowsill');
    task.onerror=()=>reject(task.error);
    task.onsuccess=()=>{
      const db=task.result;
      const get=db.transaction('photos').objectStore('photos').get(id);
      get.onsuccess=()=>resolve(get.result);
      get.onerror=()=>reject(get.error);
      db.close();
    };
  });
  if(!entry?.blob)return false;
  const base64=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=reject;
    reader.readAsDataURL(entry.blob);
  });
  if(!await api.exportPhoto(base64))return false;
  localStorage.setItem('qpet.savedPhoto.'+id,'1');
  return true;
}
