'use strict';

const assert = require('node:assert/strict');
const { petBounds, debugBounds, wheelBounds } = require('../main/windowLayout.js');
const { sides, edgeBounds, nearestEdge, alongEdge } = require('../main/edge.js');
const sizes = ['small', 'medium', 'large'];
const typical = { x: 0, y: 0, width: 1920, height: 1032 };
assert.deepEqual(petBounds('medium', typical), { x: 1704, y: 736, width: 192, height: 280 });
assert.deepEqual(
  sizes.map((size) => {
    const b = petBounds(size, typical);
    return [b.width, b.height];
  }),
  [
    [120, 175],
    [192, 280],
    [240, 350]
  ]
);
assert.deepEqual(petBounds('invalid', typical), petBounds('medium', typical));
const old = { x: 172, y: 118 };
const restored = petBounds('medium', typical, old);
assert.equal(restored.x, old.x);
assert.equal(restored.y, old.y);
assert.deepEqual(petBounds('medium', typical, { ...restored, width: 193, height: 281 }), restored);
for (const size of sizes) {
  const next = petBounds(size, typical, restored);
  assert.equal(next.x + next.width / 2, restored.x + restored.width / 2);
  assert.equal(next.y + next.height, restored.y + restored.height);
  assert.deepEqual(petBounds('medium', typical, next), restored);
}

function contained(rect, area) {
  assert.ok(rect && rect.width > 0 && rect.height > 0);
  assert.ok(rect.x >= area.x && rect.y >= area.y);
  assert.ok(rect.x + rect.width <= area.x + area.width && rect.y + rect.height <= area.y + area.height);
}

let cases = 0;
for (const [width, height, dpi] of [
  [640, 480, 1],
  [1024, 600, 1.25],
  [1366, 768, 1.5],
  [1920, 1080, 1],
  [2560, 1440, 1.25],
  [3840, 2160, 2],
  [1080, 1920, 1.75],
  [800, 1280, 1.5]
]) {
  const area = {
    x: -Math.floor(width / dpi),
    y: -136,
    width: Math.floor(width / dpi),
    height: Math.floor(height / dpi) - 48
  };
  let prev = 0;
  for (const size of sizes) {
    const target = petBounds(size, area);
    assert.ok(target.width > prev && Math.abs(target.width - (target.height * 24) / 35) < 1);
    prev = target.width;
    for (const fx of [-2, 0, 0.25, 0.5, 0.75, 1, 2]) {
      for (const fy of [-1, 0, 0.5, 1, 2]) {
        const pet = petBounds(size, area, {
          x: area.x + fx * (area.width - target.width),
          y: area.y + fy * (area.height - target.height)
        });
        for (const point of [
          { x: 0, y: 0 },
          { x: pet.width / 2, y: pet.height / 2 },
          { x: pet.width, y: pet.height }
        ]) {
          const wheel = wheelBounds(pet, area, point);
          contained(wheel, area);
          contained(pet, wheel);
          assert.ok(Math.min(wheel.width, wheel.height) >= Math.min(316, area.width, area.height));
        }
        const panel = debugBounds(pet, area);
        contained(pet, area);
        for (const side of sides) {
          const full = alongEdge(pet, area, side);
          contained(full, area);
          contained(edgeBounds(full, area, side), area);
          contained(edgeBounds(full, area, side, true), area);
          assert.equal(nearestEdge(full,area),null);
          assert.equal(nearestEdge(full,area,true),side);
          const dir=side==='left' ? -1 : 1;
          const shallow={...full,x:full.x+dir*full.width*.49};
          assert.equal(nearestEdge(shallow,area,false,dir*52,0),null);
          const past={...full,x:full.x+dir*full.width*.58};
          assert.equal(nearestEdge(past,area,false,dir*52,0),side);
          const cursor={x:dir<0?area.x:area.x+area.width-1,y:area.y+200};
          assert.equal(nearestEdge(shallow,area,false,dir*52,0,{cursor}),side);
          const neighbours=[{...area,x:area.x+dir*area.width}];
          assert.equal(nearestEdge(past,area,false,dir*52,0,{cursor,neighbours}),null);
          const near=petBounds(size,area,past,.4);
          assert.ok(Math.abs(near.x-full.x)>.36*near.width);
          contained(wheelBounds(near,area,{x:near.width/2,y:30}),area);
          assert.equal(nearestEdge(past,area,false,dir*52,280),null);
          assert.deepEqual(petBounds(size, area, full), full);
        }
        contained(panel, area);
        assert.ok(
          panel.x + panel.width <= pet.x - 10 ||
            pet.x + pet.width <= panel.x - 10 ||
            panel.y + panel.height <= pet.y - 10 ||
            pet.y + pet.height <= panel.y - 10
        );
        cases++;
      }
    }
  }
}
console.log(
  `Window: ${cases} layouts, 3 sizes, DPI, portrait, negative origins, edge placement and debug separation passed.`
);
assert.equal(nearestEdge(petBounds('medium', typical), typical), null);
