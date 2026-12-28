import assert from 'node:assert/strict';
import G from '../shared/garden.js';
import H from '../shared/habitat.js';
import core from '../shared/petCore.js';

const now=Date.now(), g=G.fresh(now), breed='siamese';
g.stock.bluebell=2;g.stock.cotton=2;
const r=G.recipe('pomBall');
assert.equal(r.kind,'place');
assert.equal(G.reaction(g,breed,'pumpkinMeal',now).action,'knead');
assert.equal(G.reaction(g,breed,'pumpkinMeal',now+1000).action,'slow_blink');
assert.equal(G.reaction(g,breed,'pumpkinMeal',now+130000).action,'knead');
assert.equal(G.reaction(g,'golden','chewMeal',now+260000).action,'welcome_wag');
assert.equal(g.tastings.siamese.pumpkinMeal,now+130000);

const layout=H.fresh('cat');
const info={version:1,stock:g.stock,previous:g.previous,homes:g.homes,rainedAt:0,
  firsts:{pressedFrame:now},tastings:g.tastings};
const cleaned=G.clean(info,now,'cat');
assert.equal(cleaned.firsts.pressedFrame,now);
assert.equal(cleaned.tastings.siamese.pumpkinMeal,now+130000);
assert.ok(layout.items.some(item=>item.type==='box'));
console.log('Lifestyle: recipe reactions, tasting memory, dated keepsakes and legacy garden cleaning passed.');
