'use strict';

const sides = ['left', 'right'];
const clamp = (n, a, b) => Math.round(Math.max(a, Math.min(b, n)));

// Only explicit Hide uses force. Measure overshoot on the intended bounds
// because the OS may already have constrained the native window to the screen.
function nearestEdge(box, area, force = false, dx, dy = 0) {
  const left = box.x - area.x, right = area.x + area.width - box.x - box.width;
  const sign = left < right ? -1 : 1;
  const push = Math.max(26, Math.min(48, box.width * .22));
  if (!force && (Math.min(left, right) > -push ||
    (dx !== undefined && dx * sign <= Math.max(0, Math.abs(dy) * .32)))) return null;
  return sign < 0 ? 'left' : 'right';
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
