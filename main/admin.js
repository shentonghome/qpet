'use strict';
// This unlocks a local test profile only. The current session is never
// inferred from a save, a debug preference, an IPC role or an environment flag.
const {pbkdf2,timingSafeEqual}=require('node:crypto');
const {promisify}=require('node:util');
const derive=promisify(pbkdf2);

async function matches(password,verifier) {
  if(typeof password!=='string'||password.length>80)return false;
  const normalized=password.replace(/[\s-]/g,'').toUpperCase();
  if(!/^[A-HJ-NP-Z2-9]{24}$/.test(normalized))return false;
  const salt=Buffer.from(verifier.salt,'base64');
  const expected=Buffer.from(verifier.digest,'base64');
  if(salt.length!==16||expected.length!==32||verifier.iterations!==600000)return false;
  const bytes=Buffer.from(normalized,'ascii');
  try {
    const result=await derive(bytes,salt,verifier.iterations,32,'sha256');
    try { return timingSafeEqual(result,expected); }
    finally { result.fill(0); }
  } finally { bytes.fill(0); }
}

function createGate(verifier=require('../assets/admin-verifier.json'),clock=Date.now) {
  let failures=0,until=0,busy=false;
  return async password=>{
    if(busy||clock()<until)return {ok:false,reason:'wait'};
    busy=true;
    try {
      if(await matches(password,verifier)) {
        failures=until=0;
        return {ok:true};
      }
      if(++failures>=5) {
        failures=0;
        until=clock()+60000;
        return {ok:false,reason:'wait'};
      }
      return {ok:false,reason:'password'};
    } finally { busy=false; }
  };
}
module.exports={createGate,matches};
