// Exact labels, parameterized phrases and native menus share the same lexicon.
// Column order is fixed. Text from a model, a microphone or a user is never a key.
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QPetLocale = api;
})(globalThis, () => {
  'use strict';
  const names = Object.freeze({'zh-CN':'简体中文','en-US':'English','ja-JP':'日本語','ko-KR':'한국어','es-ES':'Español','fr-FR':'Français'});
  const codes = Object.keys(names);
  // Only used for the first meeting. A saved owner's preference always wins.
  function deviceLanguage(preferences) {
    for (const tag of Array.isArray(preferences) ? preferences : [preferences]) {
      const base = typeof tag === 'string' && tag.trim().toLowerCase().split(/[-_]/)[0];
      if (base && base.length === 2) {
        const match = codes.find(code => code.startsWith(base + '-'));
        if (match) return match;
      }
    }
    return 'zh-CN';
  }
  const table = new Map(), formats = [];
  function register(source) {
    for (const line of source.trim().split('\n')) {
      const row = line.trimStart().split('|');
      if (!row[0]) continue;
      if (row.length !== codes.length || row.some(s=>!s)) throw new Error('Incomplete locale row '+row[0]);
      table.set(row[0],row);
      if (!/\{\d+\}/.test(row[0])) continue;
      const parts = row[0].split(/\{\d+\}/g).map(s=>s.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&'));
      // Avoid testing every phrase against every DOM change. Slots that
      // contain a nickname or text supplied by another app stay opaque.
      // Only the first slot is the literal name or private cue. For example,
      // « remember this cue » can be followed by a localized action name.
      const preserve=/(我是|带「|接「|的声音|的生日|^和\{0\}|^好呀，|听到「|^\{0\}在门口)/.test(row[0]);
      const pattern=new RegExp('^'+parts.join('(.{1,160}?)')+'$','u');
      const entry=[pattern,row,row[0].split('{')[0],preserve,row[0].replace(/\{\d+\}/g,'').length];
      const prev=formats.findIndex(other=>other[1][0]===row[0]);
      if(prev<0)formats.push(entry);
      else formats[prev]=entry;
    }
    formats.sort((a,b)=>b[4]-a[4]);
  }
  // Format a known template directly, without constructing a source
  // string from arbitrary data and then trying to parse the result.
  function format(key,lang,...values) {
    const template=table.get(key)?.[codes.indexOf(lang)]||key;
    return template.replace(/\{(\d+)\}/g,(token,index)=>values[index]??token);
  }
  // brief() composes one forecast, one tip and one breed-specific ending.
  // Translate the parts, rather than thousands of possible combinations.
  // Require both a known tip and a known ending before parsing a report.
  function weatherLine(key,index,lang){
    const split=key.indexOf('。');
    if(split<1||split>100)return;
    const rest=key.slice(split+1);
    const tip=/^(出门小心脚滑|出门记得带伞|穿件厚外套|今天风大，注意防风|记得穿暖一点|出门注意防晒|早晚温差大，带件外套|一起晒晒太阳吧|出门路上慢慢走|忙完记得休息)/.exec(rest)?.[0];
    if(!tip)return;
    const ending=rest.slice(tip.length);
    const line=table.get(tip)?.[index],tail=ending==='。'?'':table.get(ending)?.[index];
    if(!line||tail==null)return;
    const [now,...later]=key.slice(0,split).split('，');
    const condition=now.replace(/-?\d+℃$/,'');
    const current=[table.get(condition)?.[index]||condition,now.slice(condition.length)].filter(Boolean).join(' ');
    const forecast=[current,...later.map(part=>translate(part,lang))].join(lang==='ja-JP'?'、':', ');
    return [forecast+(lang==='ja-JP'?'。':'.'),line,tail].filter(Boolean).join(lang==='ja-JP'?'':' ');
  }
  function translate(input,lang) {
    const index = codes.indexOf(lang);
    if(index<1 || typeof input!=='string' || !/[\u3400-\u9fff]/.test(input))return input;
    const key=input.trim().replace(/ {2,}/g,' ');
    let value = table.get(key)?.[index];
    if(!value&&key.includes('。'))value=weatherLine(key,index,lang);
    const combined=key.includes(' · ');
    if(!value)for(const [pattern,row,prefix,preserve] of formats){
      if(prefix&&!key.startsWith(prefix))continue;
      if(combined&&!preserve&&!row[0].includes(' · ')&&!row[0].startsWith('我记得 '))continue;
      const match = pattern.exec(preserve?input.trim():key);
      if(!match)continue;
      value=row[index].replace(/\{(\d+)\}/g,(_,i)=>{
        const raw=match[Number(i)+1];
        if(preserve&&i==='0')return raw;
        if(row[0].startsWith('我记得 ')&&i==='2')return translate(raw,lang);
        return table.get(raw)?.[index]??raw;
      });
      break;
    }
    if(value)return input.replace(input.trim(),()=>value);
    if(combined){
      const parts=key.split(' · ');
      const text=parts.map(part=>translate(part,lang)).join(' · ');
      if(text!==key)return input.replace(input.trim(),()=>text);
    }
    return input;
  }
  return Object.freeze({names,register,translate,format,deviceLanguage});
});
