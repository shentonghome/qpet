'use strict';

const sides = ['left', 'right'];
const clamp = (n, a, b) => Math.round(Math.max(a, Math.min(b, n)));

// The projected silhouette excludes the tail, props and transparent margins.
// Use the intended position even when a window manager clamps the real frame.
function nearestEdge(box, area, force=false, dx=0, dy=0, input={}) {
  const left=area.x, right=area.x+area.width;
  if(force)return box.x+box.width*.5<(left+right)*.5?'left':'right';
  if(Math.abs(dx)<=Math.max(2,Math.abs(dy)*.32))return null;
  const l=Number.isFinite(input.from)?Math.max(.03,Math.min(.69,input.from)):.16;
  const r=Number.isFinite(input.to)?Math.max(l+.16,Math.min(.97,input.to)):.84;
  const x=box.x+box.width*l, width=(r-l)*box.width;
  const edge=dx<0?left:right, cursor=input.cursor;
  const fraction=(dx<0?edge-x:x+width-edge)/width;
  const touching=cursor && Math.abs(cursor.x-(dx<0?left:right-1))<=.75 &&
    cursor.y>=area.y && cursor.y<area.y+area.height;
  if(fraction<.57 && !touching)return null;
  // A seam is a path to the next monitor, even when the DPIs differ.
  const y=cursor?.y??box.y+.5*box.height;
  if(input.neighbours?.some(b=>y>=b.y&&y<b.y+b.height &&
    (dx<0 ? b.x<left && b.x+b.width>=left-1 : b.x<=right+1 && b.x+b.width>right)))return null;
  return dx<0?'left':'right';
}

function cornerLook(box, area) {
  if (box.y - area.y > Math.min(80, area.height * .09)) return 0;
  const margin = Math.min(96, area.width * .1);
  if (box.x - area.x <= margin) return 1;
  if (area.x + area.width - box.x - box.width <= margin) return -1;
  return 0;
}

function edgeBounds(pet, area, side, notice = false) {
  const width = Math.min(area.width, notice ? 216 : 43);
  const height = Math.min(area.height, 62);
  return {
    x: side === 'left' ? area.x : area.x + area.width - width,
    y: clamp(pet.y + (pet.height - height) / 2, area.y, area.y + area.height - height),
    width, height
  };
}

// Always save a full footprint, even when a reminder expands the tab.
function alongEdge(pet, area, side) {
  return { ...pet, x: side === 'left' ? area.x : area.x + area.width - pet.width };
}
module.exports = { sides, nearestEdge, edgeBounds, alongEdge, cornerLook };
