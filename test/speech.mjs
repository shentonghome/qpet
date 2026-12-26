import assert from 'node:assert/strict';
import core from '../shared/petCore.js';
import dialogue from '../shared/dialogue.js';
import {bubblePages} from '../renderer/petSpeech.js';

const answer = '种花呀…小铲子我拿不稳呢，爪子会弄乱的。不过你在院子里忙的时候，我可以蹲在旁边陪你，等你忙完我们一起看蝴蝶。';
assert.equal(dialogue.petLine(answer,'siamese'),answer);
assert.equal(dialogue.petLine('作为一个AI，我可以帮助你。','golden').includes('AI'),false);
assert.notEqual(dialogue.petLine('x'.repeat(300),'siamese'),'x'.repeat(300));
assert.equal(core.petText('我们一起去花园吧。'+'喵'.repeat(100)),'我们一起去花园吧。');
assert.equal(core.petText('x'.repeat(15)+'🌼'.repeat(5),20).endsWith('🌼'),true);
assert.equal(Array.from(core.petText('🐾'.repeat(150))).length,90);
assert.ok(core.petText('啦'.repeat(112)).endsWith('…'));
const joined = s=>s.replace(/\s/g,'');
for (const text of [answer,'你在院子里，我就挨着你坐一会儿，不吵你。','🐾❤️👨‍👩‍👧‍👦'.repeat(12),
  'I can sit beside you while you work. I will keep an eye on the butterflies!',
  'Tu peux rester tout près de moi. Regardons les nuages ensemble.',
  'お庭でいっしょに日なたぼっこしよう。そばにいるからね。','오늘은 내가 네 곁에 있을게. 힘내!']) {
  for (const width of [10,14,18,22,56]) {
    const pages=bubblePages(text,width);
    assert.equal(joined(pages.join('')),joined(text));
    assert.ok(pages.every(p=>!/^([、，。！？]|\u200d|\uFE0F)/u.test(p)&&!p.endsWith('\u200d')));
  }
}
assert.ok(bubblePages(answer,12).length>=3);
assert.equal(bubblePages('我来陪你啦。',10).length,1);
console.log('Speech: complete model replies, phrasing, narrow bubbles and emoji clusters passed.');
