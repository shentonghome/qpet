'use strict';

const sides = ['left', 'right', 'top', 'bottom'];
const clamp = (n, a, b) => Math.round(Math.max(a, Math.min(b, n)));

function nearestEdge(box, area, force = false) {
  const gaps = [
    box.x - area.x, area.x + area.width - box.x - box.width,
    box.y - area.y, area.y + area.height - box.y - box.height
  ];
  const gap = Math.min(...gaps);
  const side = sides[gaps.indexOf(gap)];
  // A deliberate drag is required. Startup, size changes and wheel expansion
  // never call this function. At a corner select only the closest edge.
  return force || gap < 13 ? side : null;
}

function edgeBounds(pet, area, side, notice = false) {
  const vertical = side === 'left' || side === 'right';
  const width = Math.min(area.width, notice ? 216 : vertical ? 43 : 62);
  const height = Math.min(area.height, notice && !vertical ? 88 : vertical ? 62 : 43);
  const right = area.x + area.width - width;
  const bottom = area.y + area.height - height;
  return {
    x: vertical ? (side === 'left' ? area.x : right) : clamp(pet.x + (pet.width - width) / 2, area.x, right),
    y: vertical ? clamp(pet.y + (pet.height - height) / 2, area.y, bottom) : (side === 'top' ? area.y : bottom),
    width, height
  };
}

// Persist a full-size footprint. Never restore a pet from the 43px tab or
// a transient reminder's bounds, even after a monitor is unplugged.
function alongEdge(pet, area, side) {
  const box = { ...pet };
  if (side === 'left') box.x = area.x;
  if (side === 'right') box.x = area.x + area.width - box.width;
  if (side === 'top') box.y = area.y;
  if (side === 'bottom') box.y = area.y + area.height - box.height;
  return box;
}
module.exports = { sides, nearestEdge, edgeBounds, alongEdge };
