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
  const table = new Map(), formats = [];
  function register(source) {
    for (const line of source.trim().split('\n')) {
      const row = line.trimStart().split('|');
      if (!row[0]) continue;
      if (row.length !== codes.length || row.some(s=>!s)) throw new Error('Incomplete locale row '+row[0]);
      table.set(row[0],row);
      if (!/\{\d+\}/.test(row[0])) continue;
      const parts = row[0].split(/\{\d+\}/g).map(s=>s.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&'));
      formats.push([new RegExp('^'+parts.join('(.{1,120}?)')+'$','u'),row]);
    }
    formats.sort((a,b)=>b[1][0].length-a[1][0].length);
  }
  function translate(input,lang) {
    const index = codes.indexOf(lang);
    if(index<1 || typeof input!=='string' || !/[\u3400-\u9fff]/.test(input))return input;
    const key=input.trim().replace(/ {2,}/g,' ');
    let value = table.get(key)?.[index];
    if(!value)for(const [pattern,row] of formats){
      const match = pattern.exec(key);
      if(!match)continue;
      const preserve=/(我是|带「|的声音|^\{0\} · \{1\}$)/.test(row[0]);
      value=row[index].replace(/\{(\d+)\}/g,(_,i)=>{
        const raw=match[Number(i)+1];
        if(preserve&&!(row[0]==='{0} · {1}'&&i==='0'))return raw;
        return table.get(raw)?.[index]??raw;
      });
      break;
    }
    if(value)return input.replace(input.trim(),()=>value);
    if(key.includes(' · ')){
      const parts=key.split(' · ');
      const text=parts.map(part=>table.get(part)?.[index]||part).join(' · ');
      if(text!==key)return input.replace(input.trim(),()=>text);
    }
    return input;
  }
  return Object.freeze({names,register,translate});
});
