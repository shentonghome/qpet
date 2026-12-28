import * as T from './three.js';
import {buildPet,disposePet} from './petModel.js';
import {PetAnimator} from './animator.js';
import {lightProps} from './accessories.js';

export function createFitting(canvas) {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1/1.15,.1,45);
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.06;
  lightProps(scene);
  let pet,yaw=0,drag,key;
  let drawnDpr=0;
  function draw() {
    const dpr=window.devicePixelRatio||1;
    if(drawnDpr!==dpr){
      // The fitting card has a fixed aspect, but the monitor can change.
      drawnDpr=dpr;
      renderer.setDrawingBufferSize(360,414,Math.max(1,Math.min(2,dpr)));
    }
    camera.position.set(10*Math.sin(yaw),3.1,10*Math.cos(yaw));
    camera.lookAt(0,2,.3);
    renderer.render(scene,camera);
  }
  const refresh=()=>{if(pet)draw();};
  const observer=new ResizeObserver(refresh);
  try{observer.observe(canvas,{box:'device-pixel-content-box'});}
  catch{observer.observe(canvas);}
  window.addEventListener('resize',refresh);
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,yaw};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId||!canvas.hasPointerCapture(e.pointerId))return;
    yaw=drag.yaw+(drag.x-e.clientX)*Math.PI/Math.max(140,canvas.clientWidth);
    draw();
  };
  canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
  // Some WebViews still start a fling after a fast turn, consuming the
  // first tap on a different control. Claim only moves on the turntable.
  const turn=e=>{if(drag&&e.cancelable)e.preventDefault();};
  canvas.addEventListener('touchmove',turn,{passive:false});
  canvas.onkeydown=e=>{
    if(e.key==='Home')yaw=0;
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=(e.key==='ArrowLeft'?1:-1)*Math.PI/9;
    else return;
    e.preventDefault();
    draw();
  };
  function clear(){if(pet)disposePet(pet);pet=null;key='';}
  return {
    tryOn(id,outfit) {
      const next=id+JSON.stringify(outfit);
      if(key===next)return;
      if(pet?.breed!==id)yaw=0;
      clear();
      pet=buildPet(id,.09,outfit);
      scene.add(pet.group);
      let t=0;
      const animator=new PetAnimator(pet.rig,pet,()=>t);
      animator.play('sit',5000);
      t=1.12;
      animator.update(.04);
      key=next;
      draw();
    },
    clear,
    dispose(){
      observer.disconnect();
      window.removeEventListener('resize',refresh);
      canvas.removeEventListener('touchmove',turn);
      canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=canvas.onkeydown=null;
      clear();renderer.dispose();
    }
  };
}
