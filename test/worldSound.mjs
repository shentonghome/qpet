import {PetSound} from '../renderer/sound.js';
import {effectsGain,outputBus,purrBus} from '../renderer/mix.js';
const platform=(await import('../shared/platform.js')).default??globalThis.QPetPlatform;
const prefs=platform.preferences({volume:100,quietNight:false});
const surfaces=['wood','grass','stone','fabric','sand'];
const jobs=['build','store','turn','paint','finish','plant','water','harvest','weave','cook','wear','serve','bounce'];
function meter(samples,trim=1){
  let peak=0,sum=0,edge=0,prev=0;
  for(const x of samples){
    peak=Math.max(peak,Math.abs(x));sum+=x*x;edge+=(x-prev)**2;prev=x;
  }
  return {peak:peak*trim,rms:Math.sqrt(sum/samples.length)*trim,edge:edge/sum};
}
function mixer(ctx,settings=prefs){
  const sound=new PetSound();
  sound.configure(settings);
  sound.ctx=ctx;
  sound.master=ctx.createGain();
  sound.master.gain.value=effectsGain(sound.volume);
  return sound;
}

if(typeof window==='undefined'){
  const {default:assert}=await import('node:assert/strict');
  const node=()=>({connect(to){this.output=to;return to;},disconnect(){this.output=null;}});
  const ctx={
    currentTime:0,state:'running',
    createBuffer(ch,n,rate){
      const data=new Float32Array(n);
      return {getChannelData:()=>data,duration:n/rate};
    },
    createGain:()=>({...node(),gain:{value:1,setValueAtTime(v){this.value=v;},
      setTargetAtTime(v){this.value=v;},linearRampToValueAtTime(v,t){this.value=v;this.end=t;}}}),
    createBufferSource:()=>({...node(),playbackRate:{},start(t){this.startTime=t;},stop(t){this.stopped=t;}})
  };
  const sound=mixer(ctx);
  function play(kind,opts={}){
    ctx.currentTime+=1;
    assert.ok(sound.foley(kind,opts),kind);
    const [cue]=sound.worldSounds.active;
    const {source,gain}=cue;
    assert.equal(source.output,gain);assert.equal(gain.output,sound.master);
    const samples=source.buffer.getChannelData(0);
    const m=meter(samples,gain.gain.value*sound.master.gain.value);
    assert.equal(samples[0],0);
    assert.ok(Math.abs(samples.at(-1))<1e-5);
    assert.ok(m.rms>.004&&m.rms<.09&&m.peak<.39,kind+' '+JSON.stringify(m));
    assert.ok(!sound.foley(kind,opts),'duplicate contact on the same frame');
    source.onended();
    assert.equal(sound.worldSounds.active.size,0);
    return {...m,rate:source.playbackRate.value,samples};
  }
  // Two different paws can arrive on a single slow frame. Both are audible
  // in order, with a debounce for each individual paw.
  assert.ok(sound.foley('step',{paw:3}));
  assert.ok(sound.foley('step',{paw:1}));
  assert.equal(sound.foley('step',{paw:3}),false);
  const pair=[...sound.worldSounds.active];
  assert.equal(pair.length,2);
  const delay=pair[1].source.startTime-pair[0].source.startTime;
  assert.ok(delay>0&&delay<.03);
  for(const cue of pair)cue.source.onended();
  const feet={};
  for(const surface of surfaces){
    const params={surface,paw:0,speed:1};
    const cat=play('step',params),dog=play('step',{...params,dog:true});
    const landing=play('land',params),big=play('land',{...params,dog:true});
    assert.ok(dog.rms>cat.rms*1.45&&dog.rms<cat.rms*2.6,surface);
    assert.ok(landing.rms>cat.rms&&big.rms>dog.rms,surface);
    feet[surface]={cat,dog};
  }
  assert.ok(feet.grass.cat.edge>feet.sand.cat.edge&&feet.sand.cat.edge>feet.fabric.cat.edge);
  assert.ok(feet.stone.dog.edge>feet.wood.dog.edge&&feet.wood.dog.edge>feet.fabric.dog.edge);
  assert.ok(feet.wood.dog.rms>feet.fabric.dog.rms);
  assert.ok(play('step',{dog:true,breed:'yorkie'}).rate>play('step',{dog:true,breed:'husky'}).rate);
  assert.ok(play('step',{speed:.1,paw:3}).rms<play('step',{speed:1,paw:0}).rms);
  for(const kind of jobs)play(kind);
  assert.ok(play('place',{surface:'fabric'}).rms<play('place',{surface:'wood'}).rms);
  play('place',{surface:'stone'});
  play('place',{surface:'sand'});
  assert.equal(sound.nextAuto,0);assert.equal(sound.cues.size,0);
  assert.equal(sound.foley('__proto__'),false);
  const size=sound.worldSounds.cache.size;
  for(let i=0;i<100;i++)play('step',{surface:surfaces[i%5],speed:i/100,paw:i%4,breed:'unknown'+i});
  assert.ok(sound.worldSounds.cache.size<=size+5);
  sound.configure({...prefs,volume:40});
  const lower=sound.master.gain.value;
  assert.ok(sound.foley('water'));
  sound.configure(prefs);
  assert.ok(lower>0&&lower<sound.master.gain.value&&sound.worldSounds.active.size===1);
  sound.stop();
  for(const [policy,quiet,docked] of [[{sound:false}],[{volume:0}],[{},true],[{},false,true]]){
    sound.configure({...prefs,voice:false,autoVoice:false});
    ctx.currentTime++;
    assert.ok(sound.foley('water'));
    const [cue]=sound.worldSounds.active;
    sound.configure({...prefs,...policy},quiet,docked);
    assert.ok(!sound.foley('land')&&!sound.foley('build'));
    assert.equal(sound.worldSounds.active.size,0);
    assert.ok(cue.source.stopped>cue.gain.gain.end&&cue.gain.gain.end>ctx.currentTime);
    assert.equal(cue.gain.gain.value,0);
  }
  sound.configure(prefs);
  ctx.state='suspended';
  assert.equal(sound.foley('step'),false);
  ctx.state='running';ctx.currentTime++;
  assert.ok(sound.foley('step')&&sound.foley('land'));
  assert.equal(sound.worldSounds.active.size,1);
  assert.equal(sound.foley('step'),false);
  sound.stop();

  // Drive the same dispatchers as the room UI. Failed or cancelled edits
  // must not give audible confirmation. A drag has just one drop sound.
  const H=(await import('../shared/habitat.js')).default;
  globalThis.window={QPetHabitat:H,QPetLocale:{register(){}},qpetI18n:{t:x=>x}};
  globalThis.matchMedia=()=>({matches:true});
  const {Decorate}=await import('../mobile/decorate.js');
  const {GardenBook}=await import('../mobile/gardenBook.js');
  const heard=[],ui={foley:(kind,opts)=>heard.push([kind,opts?.surface]),toast(){}};
  const world={setLayout(){},position(){},select(){},pick:()=>edit.selection,homePoint:(x,z)=>({x:x/10,z:z/10})};
  const edit=Object.assign(Object.create(Decorate.prototype),{
    ui,world,open:true,areaId:0,history:[],draft:{items:[],floor:0,walls:0},
    freeSpot:f=>f,select(f){this.selection=f;},tab(){},$:()=>({}),fits:()=>true
  });
  edit.add('table');edit.turn();edit.paint('color',1);edit.paint('color',1);
  const pad={setPointerCapture(){}};
  edit.bind(pad);
  function drag(type,x){
    const e={pointerId:1,clientX:0,clientY:0};
    pad.onpointerdown(e);
    pad.onpointermove({...e,clientX:x});
    pad.onpointermove({...e,clientX:x+2});
    pad.onpointerup({...e,type});
  }
  drag('pointercancel',6);drag('pointerup',8);
  edit.fits=()=>false;drag('pointerup',10);
  edit.store();edit.add('rug');edit.undo();
  edit.add('ball');edit.add('litter');
  edit.freeSpot=()=>null;edit.add('bed');
  assert.deepEqual(heard.map(([kind])=>kind),['build','turn','paint','place','store','place','store','bounce','place']);
  assert.equal(heard[5][1],'fabric');
  assert.equal(heard[8][1],'sand');
  let saved=false;
  edit.draft=H.fresh();
  edit.api={saveLayout:async()=>saved,homeLayout:()=>edit.draft};
  edit.home={walk:{setFloor(){},space:{radius:.36}},recenter(){}};
  edit.discard=()=>{};
  await edit.save();
  assert.equal(heard.length,9);
  saved=true;
  await edit.save();
  assert.equal(heard[9][0],'finish');
  heard.length=0;
  const book=Object.assign(Object.create(GardenBook.prototype),{
    sheet:{open:true,setAttribute(){},removeAttribute(){}},selection:{},render(){},close(){},
    status:{dataset:{}},home:{layout:{items:[]},ui,gardenInfo:()=>({crops:[]}),
      gardenAct:async({id,op})=>({ok:id!=='bad',close:op==='place'})}
  });
  for(const pair of [['plant','bad'],['plant'],['water'],['harvest'],['craft','gardenMeal'],['craft','wreath'],
    ['wear','wreath'],['serve'],['place','hammock']]){
    await book.act(...pair);
    clearTimeout(book.clearMessage);
  }
  book.home.layout.items.push({type:'hammock'});
  await book.act('place','hammock');
  assert.deepEqual(heard.map(([kind])=>kind),['plant','water','harvest','cook','weave','wear','serve','place']);
  console.log('World sound: paws, surface levels, landings, muted fades, caching, decor and garden contacts passed.');
}

// Chrome, project served at the origin. No audio is sent to a device.
export async function offlineWorldMix(){
  const rows=[];
  for(const rate of [44100,48000]){
    const cases=surfaces.flatMap(surface=>[false,true].flatMap(dog=>['step','land'].map(id=>({id,surface,dog}))));
    const drops=['wood','stone','fabric','sand'].map(surface=>({id:'place',surface}));
    for(const test of [...cases,...drops,...jobs.map(id=>({id})),{id:'muted'},{id:'cold'},{id:'mix'}]){
      const mixed=test.id==='mix',cold=test.id==='cold';
      const ctx=new OfflineAudioContext(2,Math.floor(rate*(mixed?7:1.4)),rate);
      const graph=new Proxy(ctx,{get(target,key){
        if(key==='state')return 'running';
        const value=Reflect.get(target,key,target);
        return typeof value==='function'?value.bind(target):value;
      }});
      const m=mixer(graph,{...prefs,sound:test.id!=='muted',musicVolume:100,ambianceVolume:100,purrVolume:100});
      const out=outputBus(graph);
      m.master.connect(out);
      let done;
      if(mixed){
        m.purrBus=purrBus(graph,m.master,m.prefs);
        m.music.attach(graph,out);
        await Promise.all([m.buffer('purr'),m.buffer('rainroom')]);
        const start=m.music.start.bind(m.music);
        let track;
        m.music.start=(...args)=>track=start(...args);
        m.scene({action:'loaf'},{pet:{breed:'siamese'},stats:{mood:75,energy:80}},
          {immersive:true,purr:true,weather:'rain',welcome:true,previewTrack:'theme_siamese'});
        if(!await track||!m.breath.bus||!m.room.bus)throw Error('Incomplete stress mix');
        const pause=ctx.suspend(4.4);
        done=ctx.startRendering();
        await pause;
        if(!m.foley('build')||!m.foley('land',{surface:'stone',dog:true,speed:1})||!m.foley('water'))
          throw Error('Missing room contacts');
        await ctx.resume();
      }else if(cold){
        m.foley('step',{speed:1});
        done=ctx.startRendering();
      }else{
        // Measure steady walking after the compressor's startup ramp. A
        // separate cold case protects against a pop on the very first tap.
        const pause=ctx.suspend(.65);
        done=ctx.startRendering();
        await pause;
        const active=m.foley(test.id==='muted'?'step':test.id,{...test,speed:1});
        if(active===(test.id==='muted'))throw Error('Unexpected mute state');
        await ctx.resume();
      }
      const buffer=await done;
      const {rms,peak}=meter(buffer.getChannelData(0).subarray(mixed||cold?0:Math.floor(rate*.65)));
      const row={...test,rate,rms,peak};
      if(test.id==='muted'?peak!==0:cold?peak<.003||peak>.2:
        peak>(mixed?.93:.5)||rms<(mixed?.05:.003))throw Error(JSON.stringify(row));
      rows.push(row);
    }
  }
  return rows;
}
