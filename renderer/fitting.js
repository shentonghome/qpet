import * as T from './three.js';
import {buildPet,disposePet} from './petModel.js';
import {PetAnimator} from './animator.js';
import {lightProps} from './accessories.js';

export function createFitting(canvas) {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1/1.15,.1,45);
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.06;
  renderer.setSize(360,414,false);
  lightProps(scene);
  let pet,yaw=0,origin,key;
  function draw() {
    camera.position.set(10*Math.sin(yaw),3.1,10*Math.cos(yaw));
    camera.lookAt(0,2,.3);
    renderer.render(scene,camera);
  }
  canvas.onpointerdown=e=>{origin=e.clientX-yaw*60;canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw=(e.clientX-origin)/60;draw();}};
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
    dispose(){clear();renderer.dispose();}
  };
}
