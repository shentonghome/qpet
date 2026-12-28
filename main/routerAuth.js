'use strict';
// Only the main process holds the verifier, authorization code and key. Bind
// one short-lived loopback listener, not a custom URL handler or WebView.
const http=require('node:http');
const {createHash,randomBytes}=require('node:crypto');
const random=()=>randomBytes(32).toString('base64url');
const done={zh:'请返回 QPet 查看连接结果。',en:'Return to QPet to check your connection.',
  ja:'QPet に戻って接続結果を確認してください。',ko:'QPet으로 돌아가 연결 결과를 확인하세요.',
  fr:'Revenez dans QPet pour vérifier la connexion.',es:'Vuelve a QPet para comprobar la conexión.'};
function authorize({open,signal,language='',timeout=240000,request=fetch}){
  if(signal?.aborted)return Promise.resolve(null);
  const state=random(),verifier=random(),path='/qpet/'+random();
  const controller=new AbortController();
  return new Promise(resolve=>{
    let accepted=false,closed=false,host;
    const server=http.createServer({maxHeaderSize:12288,headersTimeout:4000,requestTimeout:6000},(req,res)=>{
      res.setHeader('Connection','close');
      res.setHeader('Cache-Control','no-store');
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
      res.setHeader('Content-Type','text/plain; charset=utf-8');
      let uri;
      try{ uri=new URL(req.url,'http://'+host); }catch{}
      const code=uri?.searchParams.get('code')||'';
      const denied=!!uri?.searchParams.has('error')&&!code;
      if(accepted||closed||req.method!=='GET'||req.headers.host!==host||uri?.host!==host||
          uri.pathname!==path||(!denied&&(uri.searchParams.get('state')!==state||!code||code.length>2048))){
        res.writeHead(400);res.end('QPet');return;
      }
      accepted=true;
      res.end(done[String(language).slice(0,2)]||done.en);
      server.close();
      if(denied){finish(null);return;}
      exchange(code).then(finish,()=>finish(null));
    });
    async function exchange(code){
      const response=await request('https://openrouter.ai/api/v1/auth/keys',{
        method:'POST',redirect:'error',signal:controller.signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({code,code_verifier:verifier,code_challenge_method:'S256'})
      });
      if(!response.ok)return null;
      const {key}=await response.json();
      return typeof key==='string'&&/^[!-~]{8,4096}$/.test(key)?key:null;
    }
    function cancel(){finish(null);}
    function finish(value){
      if(closed)return;
      closed=true;
      clearTimeout(timer);
      signal?.removeEventListener('abort',cancel);
      controller.abort();
      server.close();
      server.closeAllConnections?.();
      resolve(value);
    }
    const timer=setTimeout(cancel,timeout);
    signal?.addEventListener('abort',cancel,{once:true});
    server.on('error',cancel);
    server.maxConnections=5;
    server.listen(0,'127.0.0.1',()=>{
      if(closed){server.close();return;}
      host='localhost:'+server.address().port;
      const auth=new URL('https://openrouter.ai/auth');
      auth.search=new URLSearchParams({callback_url:'http://'+host+path,state,key_label:'QPet',
        code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'});
      Promise.resolve().then(()=>open(auth.href)).catch(cancel);
    });
  });
}
module.exports={authorize};
