import * as T from './three.js';
import {V,lerp,smooth} from './math.js';
import {fade,discard} from './miniatures.js';
import {makeLovie} from './lovies.js';

// One soft toy per pet. Calculate attachment points after the sleep,
// breathing and limb solvers have run, in the animal's own coordinates.
export class ComfortToy {
  constructor(root) { this.root=root; }
  update(actor) {
    const {rig,lastPose:p,breed}=actor;
    if(!p?.lovie || p.lovie<.005) {
      if(this.toy)this.toy.visible=false;
      return;
    }
    if(this.breed!==breed){
      discard(this.toy);
      this.breed=breed;
      this.toy=makeLovie(breed);
      this.height=new T.Box3().setFromObject(this.toy).max.y;
      this.root.add(this.toy);
    }
    const toy=this.toy, carry=p.carryToy;
    const size=rig.root.scale.x, side=p.sideRest, flip=smooth(.15,1.1,Math.abs(p.flip));
    // A toy left on the mat stays put when the pet turns in its sleep.
    if(p.besideToy){
      toy.scale.setScalar(size);
      toy.position.set(-1.21,this.height+.02,1.68).multiplyScalar(size);
      toy.rotation.set(-.18,.39,-.11,'YXZ');
      fade(toy,p.lovie);
      return;
    }
    const factor=lerp(1.047,.87,Math.max(side,flip));
    const h=this.height*factor;
    const breathing=.013*Math.sin(2.1*actor.ambientTime);
    const at=V(0,h+.016,1.879);
    if(p.lovieTap)at.x+=.134*p.lovieTap;
    // In a curl the muzzle rests over one paw. A face-covering sleeper
    // keeps both wrists free, with the toy in the crook of the near arm.
    at.lerp(V(1.22,h+.018,1.264),p.nest);
    at.lerp(V(1.79+.135*p.dropPaw,h+.022,.951+.122*p.dropPaw),side);
    const angle=new T.Euler(-.221,1.06*p.nest+1.254*side,-.09+.168*side,'YXZ');
    if(p.lovieTap)angle.z-=.394*p.lovieTap;
    rig.kit.updateMatrix();
    if(flip){
      const mid=V();
      for(const leg of rig.legs)if(leg.front)mid.addScaledVector(leg.foot.position,.5);
      // The cushion follows the chest on the back and the lower paw on
      // the side. Do not rotate the floor attachment through the body.
      const back=p.bellyUp;
      mid.y-=.215+.303*back+breathing;
      mid.z+=.116-.94*back;
      at.lerp(mid.applyMatrix4(rig.kit.matrix),flip);
      angle.y=-.68*flip;
      angle.x-=.53*flip;
      angle.z-=.59*flip;
    }
    toy.quaternion.setFromEuler(angle);
    if(carry) {
      const head=rig.head;
      head.updateMatrix();
      const lip=rig.face.lip.clone().applyMatrix4(head.matrix);
      lip.add(V(0,-h*.706,.011).applyQuaternion(head.quaternion));
      at.lerp(lip,carry);
      toy.quaternion.slerp(head.quaternion,carry);
      toy.rotateZ(.132*carry*Math.sin(8*actor.ambientTime));
    }
    at.y=Math.max(h,at.y);
    toy.position.copy(rig.root.localToWorld(at));
    toy.quaternion.premultiply(rig.root.quaternion);
    toy.scale.setScalar(factor*size);
    toy.scale.y*=1+breathing*(1-carry);
    fade(toy,p.lovie);
  }
}
