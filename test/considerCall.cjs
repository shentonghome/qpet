'use strict';

const assert=require('node:assert/strict');
const core=require('../shared/petCore');
const H=require('../shared/habitat');
const {CallDecider,Link,callDeadline}=require('../shared/modelLink');

async function exercise(){
  const now=Date.now(),latest=()=>now;
  let sent=0;
  const remote=()=>{sent++;throw Error('Movement requests must be local');};
  const statuses=[];
  const llm={enabled:true,model:'deepseek-v4-flash',baseUrl:'https://api.deepseek.com'};
  const link=new Link({config:{llm},now:latest,send:(_,s)=>statuses.push(s),request:remote});
  const decider=new CallDecider(latest);
  assert.equal(callDeadline,0);
  for(const {id,species} of core.BREEDS){
    const state=core.createState(id),layout=H.fresh(species);
    state.pet.name='PRIVATE';
    state.stats.energy=3;
    state.stats.mood=0;
    state.stats.attachment=0;
    for(const patch of [{},{sleeping:true},{sick:true},{doze:{}},{waking:{end:now+1}},{preferences:{quiet:true}}]){
      const sleepy={...state,...patch};
      const before=JSON.stringify(sleepy);
      for(const request of [
        {kind:'spot',room:'garden',recent:10,activity:'moving',leaning:'stay',x:0,z:.4},
        {kind:'place',id:layout.items[0].id,activity:'resting',leaning:'wait',name:'PRIVATE'}
      ]){
        assert.equal(await decider.decide(sleepy,layout,request,llm,remote,()=>true),'come');
        assert.equal(await link.considerCall(sleepy,layout,request,()=>true),'come');
        assert.ok(!link.status.busy);
      }
      assert.equal(JSON.stringify(sleepy),before);
    }
  }
  link.failures=4;
  assert.equal(await link.considerCall({sleeping:true}), 'come');
  assert.equal(sent,0);
  assert.equal(statuses.filter(v=>v?.busy).length,0);
  console.log('Both invitation adapters respond locally with zero provider calls for all '+core.BREEDS.length+' companions.');
}
exercise().catch(error=>{console.error(error);process.exitCode=1;});
