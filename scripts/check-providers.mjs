// Opt-in public checks for Chinese presets. No QPet settings, keys or pet
// data are read. Run separately from offline tests before publishing.
import assert from 'node:assert/strict';
import {providers} from '../renderer/settingsProviders.js';
import pages from '../shared/providerPages.js';
import protocol from '../main/modelProtocol.js';

async function read(url){
  const res=await fetch(url,{signal:AbortSignal.timeout(16000)});
  assert(res.ok&&res.url.startsWith('https:'),url+' HTTP '+res.status);
  const text=await res.text();
  assert(text.length>100,'Empty page: '+url);
  return text;
}

// An old single-page-app route can return the login screen with HTTP 200.
// Compare the actual destinations against current onboarding instructions.
async function checkLink(id,doc){
  const {keys,guide,quota,login}=pages[id];
  const source=await read(doc);
  if(!source.includes(keys)&&id==='minimax'){
    // MiniMax currently links to a redirect from the quick-start guide.
    const fromGuide=source.match(/https:\/\/platform\.minimax\.cn\/user-center\/basic-information\/interface-key\b/);
    assert(fromGuide,'MiniMax key link changed');
    const res=await fetch(fromGuide[0],{redirect:'manual',signal:AbortSignal.timeout(10000)});
    await res.body?.cancel();
    assert.equal(new URL(res.headers.get('location'),res.url).href,keys,'MiniMax key redirect changed');
  }else assert(source.includes(keys),'Official instructions no longer list '+keys);
  if(quota)assert(source.includes(quota),'Quota link changed: '+quota);
  assert(login,'No official sign-in page: '+id);
  for(const url of new Set([keys,guide,quota,login]))if(url&&url!==doc)await read(url);
}

async function gateway(id){
  const p=providers[id];
  const res=await fetch(protocol.endpoint({baseUrl:p.url}),{
    method:'POST',signal:AbortSignal.timeout(15000),redirect:'error',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({model:p.models[0],messages:[{role:'user',content:'OK'}],max_tokens:8})
  });
  assert.equal(res.status,401,'Expected a missing-key response, got HTTP '+res.status);
  const error=await res.json();
  assert.match(error.error?.message||error.message||'',/key|auth|token|身份验证/i);
}

async function siliconPrices(){
  // Public pricing is embedded in the server-rendered page. Parse JSON
  // without evaluating page code. Require both rates for the exact ID.
  const html=await read('https://www.siliconflow.cn/pricing');
  const pending=new Set(providers.siliconflow.free);
  for(const match of html.matchAll(/self\.__next_f\.push\((\[.+?\])\)<\/script>/g)){
    const data=JSON.parse(match[1])[1];
    if(typeof data!=='string')continue;
    for(const line of data.split('\n')){
      if(!line.includes('"pricing"')||!line.includes('"modelName"'))continue;
      JSON.parse(line.slice(line.indexOf(':')+1),(_,entry)=>{
        const model=entry?.modelName;
        if(!pending.has(model))return entry;
        assert.equal(entry.status,'normal',model+' status');
        assert.equal(entry.functionCallSupport,true,model+' action support');
        for(const type of ['prompt','completion']){
          const prices=entry.pricing.filter(x=>x.specification===type);
          assert(prices.length&&prices.every(x=>String(x.price)==='0'),model+' '+type+' is not free');
        }
        pending.delete(model);
        return entry;
      });
    }
  }
  assert.equal(pending.size,0,'Recheck SiliconFlow prices: '+[...pending].join(', '));
}

async function catalog(id,url){
  if(id==='siliconflow')return siliconPrices();
  const data=await read(url);
  if(id==='modelscope'){
    const active=JSON.parse(data).data.map(m=>m.id);
    for(const model of providers[id].models)assert(active.includes(model),model+' missing');
    return;
  }
  for(const model of providers[id].models)
    assert(data.toLowerCase().includes(model.toLowerCase()),model+' missing from '+url);
  if(id==='glm')for(const model of providers.glm.free){
    const row=data.split('\n').find(line=>line.toLowerCase().includes('| '+model+' |'));
    assert(row&&/\|\s*免费\s*\|\s*免费\s*\|/.test(row),model+' price changed');
    const detail=await read('https://docs.bigmodel.cn/cn/guide/models/free/'+model+'.md');
    assert(!/下线|停止服务/.test(detail),model+' retirement notice');
  }
}

const sources={
  glm:[pages.glm.guide+'.md','https://docs.bigmodel.cn/cn/guide/start/pricing.md'],
  siliconflow:[pages.siliconflow.guide],
  doubao:['https://docs.volcengine.com/docs/ark/quick-start?lang=zh','https://docs.volcengine.com/docs/ark/model-list?lang=zh'],
  modelscope:['https://www.modelscope.cn/docs/accounts/token.md',providers.modelscope.url+'/models'],
  bailian:['https://help.aliyun.com/zh/model-studio/get-api-key'],
  minimax:[pages.minimax.guide+'.md','https://platform.minimax.cn/docs/pricing/overview.md'],
  kimi:[pages.kimi.guide+'.md','https://platform.kimi.com/docs/models.md'],
  deepseek:[pages.deepseek.guide,'https://api-docs.deepseek.com/quick_start/pricing/']
};
for(const [id,[doc,list]] of Object.entries(sources)){
  const checks=[checkLink(id,doc),gateway(id)];
  if(id==='bailian'){
    for(const name of providers[id].models)checks.push(read('https://help.aliyun.com/zh/model-studio/'+name)
      .then(html=>assert(html.includes(name)&&html.includes('北京'),name+' not listed for Beijing')));
  }else checks.push(catalog(id,list));
  const results=await Promise.allSettled(checks);
  for(const [i,result] of results.entries()){
    if(result.status==='fulfilled')continue;
    process.exitCode=1;
    console.error(id,['key page','gateway'][i]||'catalog',result.reason.message);
  }
  if(results.every(r=>r.status==='fulfilled'))console.log(id,'official links, model listings and unauthenticated endpoint OK');
}
console.log('Account eligibility, authenticated generation and action quality require separate testing.');
