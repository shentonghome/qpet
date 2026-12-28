// The host is at the renderer origin. The room translates and rescales
// underneath it, so every other pet needs its own floor, even at rest.
// The node axes are aligned with the room. Heading belongs to the rig.
export function contactFrame(member,lighting=false){
  const {node,actor:{rig}}=member;
  const frame=rig.brush?.contactFrame?.value;
  if(!frame)return;
  node.updateWorldMatrix(true,false);
  const m=node.matrixWorld.elements;
  frame.set(m[12],m[13],m[14],Math.max(.001,Math.abs(m[5])));
  if(lighting){
    // The host can move on a frame when the guest has no animation tick.
    // Rebase the neck occlusion and pendant in the same final space.
    rig.ribbon?.getWorldPosition(rig.throat.value);
    rig.bell?.getWorldPosition(rig.gleam.value);
  }
}
