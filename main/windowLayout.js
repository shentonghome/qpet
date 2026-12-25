'use strict';

// Electron's work area and BrowserWindow bounds are in device-independent pixels.
// Use the same scale for all tiers on a short display to keep the choices distinct.
const SIZES = Object.freeze({ small: 0.5, medium: 0.8, large: 1 });
const clamp = (n, low, high) => Math.round(Math.max(low, Math.min(n, high)));

function petBounds(size, area, old, overhang=0) {
  const fit = Math.min(1, Math.max(1, area.width - 16) / 240, Math.max(1, area.height - 16) / 350);
  const scale = (Object.hasOwn(SIZES, size) ? SIZES[size] : SIZES.medium) * fit;
  const width = Math.max(1, Math.round(240 * scale));
  const height = Math.max(1, Math.round(350 * scale));
  const right = area.x + area.width,
    bottom = area.y + area.height;
  // Anchor changes at the feet. Preserve top-left coordinates of pre-size saves.
  // Ignore one-pixel DIP rounding during a restore or move at fractional DPI.
  const dx = (old?.width || width) - width;
  const dy = (old?.height || height) - height;
  const x = Number.isFinite(old?.x) ? old.x + (Math.abs(dx) > 1 ? dx / 2 : 0) : right - width - 24;
  const y = Number.isFinite(old?.y) ? old.y + (Math.abs(dy) > 1 ? dy : 0) : bottom - height - 16;
  return {
    x: clamp(x, area.x-width*overhang, right-width+width*overhang),
    y: clamp(y, area.y, bottom - height),
    width,
    height
  };
}

function debugBounds(pet, area) {
  const gap = 10,
    w = 320,
    h = 380;
  const right = area.x + area.width,
    bottom = area.y + area.height;
  const leftSpace = pet.x - area.x - gap,
    rightSpace = right - pet.x - pet.width - gap;
  const above = pet.y - area.y - gap,
    below = bottom - pet.y - pet.height - gap;
  const span = Math.max(leftSpace, rightSpace);
  const vertical = Math.max(above, below);
  if (span >= w || span / w >= vertical / h) {
    const width = Math.min(w, span),
      height = Math.min(h, area.height);
    if (width < 1) return null;
    return {
      x:
        leftSpace >= rightSpace
          ? Math.min(right, pet.x - gap) - width
          : Math.max(area.x, pet.x + pet.width + gap),
      y: clamp(pet.y + pet.height - height, area.y, bottom - height),
      width,
      height
    };
  }
  const width = Math.min(w, area.width),
    height = Math.min(h, vertical);
  if (height < 1) return null;
  return {
    x: clamp(pet.x + (pet.width - width) / 2, area.x, right - width),
    y: above >= below ? Math.min(bottom, pet.y - gap) - height : Math.max(area.y, pet.y + pet.height + gap),
    width,
    height
  };
}

// Keep the actual pet in place while the round menu borrows enough screen
// space for eleven full-size targets, even with the smallest companion.
function wheelBounds(pet, area, point) {
  const width = Math.min(area.width, Math.max(316, pet.width));
  const height = Math.min(area.height, Math.max(316, pet.height));
  const x = clamp(
    pet.x + point.x - width / 2,
    Math.max(area.x, pet.x + pet.width - width),
    Math.min(pet.x, area.x + area.width - width)
  );
  const y = clamp(
    pet.y + point.y - height / 2,
    Math.max(area.y, pet.y + pet.height - height),
    Math.min(pet.y, area.y + area.height - height)
  );
  return { x:clamp(x,area.x,area.x+area.width-width), y, width, height };
}
module.exports = { SIZES, petBounds, debugBounds, wheelBounds };
