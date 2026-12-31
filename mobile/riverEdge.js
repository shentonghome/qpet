import {clamp} from '../renderer/math.js';
// Fishing stays at the old bridge. Both banks meander around it, so
// aircraft, shaders and the shoreline sample one profile, even at low tide.
export function riverEdge(x){
  const a=Math.abs(x),t=clamp((a-8.65)/5,0,1);
  const head=21.465+t*(.83+.67*Math.cos(.64*x+1.3)+.26*Math.sin(1.26*x));
  const toe=25.795+t*(.35+1.483*Math.sin(.55*x+2.32)+.39*Math.cos(1.09*x));
  const cap=clamp((a-25)/3.5,0,1),r=Math.sqrt(1-cap*cap);
  const center=(head+toe)*.5,span=(toe-head)*.5*r;
  return [center-span,center+span];
}
