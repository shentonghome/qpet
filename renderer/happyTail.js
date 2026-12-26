import {clamp,smooth,lerp,TAU} from './math.js';

// Distinguish lasting good spirits from the short burst of being touched.
// Integrate the beat so changing enthusiasm never jumps to a new phase.
export class HappyTail {
  heat=0; joy=0; phase=0; lift=0; tip=0; hips=0; pat=0;
  segments=new Float32Array(8);
  swing=new Float32Array(8);
  stroke(touch,asleep){
    if(!touch)return;
    if(asleep||['dodge','dislike','annoyed','sleep','startle'].includes(touch.style)){
      this.heat=0;this.pat=0;
      return;
    }
    if(!['cuddle','pleased','delighted','shy','comfort'].includes(touch.style))return;
    const add=touch.style==='shy'?.115:touch.style==='cuddle'?.316:.261;
    this.heat=clamp(this.heat+add+.081*(touch.delight||0));
    if(touch.hipPat)this.pat=1;
  }
  update(p,dt,dog,mood,blocked){
    const rest=clamp(Math.max(p.sleep||0, p.lie||0,p.loaf||0,p.curl||0,p.sideRest||0,
      p.lifted||0,p.bellyUp||0,Math.abs(p.flip||0)));
    const still=1-clamp(Math.max(p.walk||0,p.run||0,p.jump||0,p.riseOnHinds||0,p.bow||0));
    const free=blocked?0:1-rest;
    const approach=(a,b,rate)=>lerp(a,b,1-Math.exp(-rate*dt));
    if(blocked){this.heat=0;this.pat=0;}
    this.heat*=Math.exp(-dt/9.6);
    const happy=smooth(55,98,mood);
    this.joy=approach(this.joy,free*clamp(.12*happy+this.heat*(.81+.22*happy)),this.heat>this.joy?3.2:1.15);
    this.phase=(this.phase+TAU*dt*(.76+1.94*this.joy))%TAU;
    // Each joint follows its parent, with greater delay at the free end.
    // Separate the authored wag from the emotional wave to keep both legible.
    const impulse=dog?Math.sin(this.phase)*this.joy:0;
    for(let i=0;i<this.segments.length;i++){
      this.segments[i]=approach(this.segments[i],i?this.segments[i-1]:this.joy,18-i*.85);
      this.swing[i]=approach(this.swing[i],i?this.swing[i-1]:impulse,34-i*1.1);
    }
    p.tailCurve=this.segments;
    p.tailWave=this.swing;
    if(dog){
      const amount=.86*smooth(.02,.94,this.joy)*free;
      p.wag=lerp(p.wag,.77*Math.sin(this.phase),amount);
      p.tailLift=Math.min(p.tailLift,.4)+amount*.08;
    }else{
      this.tip=approach(this.tip,smooth(.065,.43,this.joy),3.1);
      this.lift=approach(this.lift,smooth(.21,.76,this.joy),1.75);
      p.tipCurl=this.tip*free;
      p.happyLift=this.lift*free*still;
      if(this.tip>.01)p.tailLift=Math.min(p.tailLift,.24);
      this.pat*=Math.exp(-dt*2.46);
      this.hips=approach(this.hips,this.pat,6.2);
      p.rumpLift=this.hips*free*still;
    }
  }
}
