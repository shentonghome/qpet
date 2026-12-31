import {loadPaws,pawBuffer,takes} from '../renderer/pawSounds.js';
import {loadDoves,dovePosition} from '../renderer/doveSounds.js';
import {doveBuffer} from '../renderer/ambience.js';
import {gardenBuffer} from '../renderer/gardenSounds.js';
import {WorldSound} from '../renderer/worldSound.js';
import {PetSound} from '../renderer/sound.js';
import {effectsGain,outputBus,purrBus} from '../renderer/mix.js';
const platform=(await import('../shared/platform.js')).default??globalThis.QPetPlatform;
const prefs=platform.preferences({volume:100,quietNight:false});
const surfaces=['wood','grass','stone','fabric','sand','tile','snow','damp'];
const jobs=['build','store','turn','paint','finish','plant','water','harvest','weave','cook','wear','serve','bounce',
  'throw','disc','chirpToy','fetchDrop','riverCast','riverReel','riverSplash','paperFly','paperTap'];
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
  sound.worldSounds=new WorldSound(ctx,sound.master,()=>.56);
  return sound;
}

if(typeof window==='undefined'){
  const {default:assert}=await import('node:assert/strict');
  const {readFile}=await import('node:fs/promises');
  assert.ok(await loadPaws(async url=>new Response(await readFile(url))));
  assert.ok(await loadDoves(async url=>new Response(await readFile(url))));
  const node=()=>({connect(to){this.output=to;return to;},disconnect(){this.output=null;}});
  const ctx={
    currentTime:0,state:'running',
    createBuffer(ch,n,rate){
      const data=new Float32Array(n);
      return {getChannelData:()=>data,duration:n/rate};
    },
    createStereoPanner:()=>({...node(),pan:{value:0}}),
    createGain:()=>({...node(),gain:{value:1,cancelAndHoldAtTime(){},setValueAtTime(v){this.value=v;},
      setTargetAtTime(v){this.value=v;},linearRampToValueAtTime(v,t){this.value=v;this.end=t;}}}),
    createBufferSource:()=>({...node(),playbackRate:{},start(t){this.startTime=t;},stop(t){this.stopped=t;}})
  };
  const sound=mixer(ctx);
  function play(kind,opts={}){
    ctx.currentTime+=1;
    assert.ok(sound.foley(kind,opts),kind);
    const [cue]=sound.worldSounds.active;
    const {source,gain}=cue;
    assert.equal(source.output,gain);
    if(cue.pan){
      assert.equal(gain.output,cue.pan);assert.equal(cue.pan.output,sound.master);
    }else assert.equal(gain.output,sound.master);
    const samples=source.buffer.getChannelData(0);
    const m=meter(samples,gain.gain.value*sound.master.gain.value);
    assert.equal(samples[0],0);
    assert.ok(Math.abs(samples.at(-1))<1e-5);
    const minimum=kind==='step'?.00018:.004;
    assert.ok(m.rms>minimum&&m.rms<.09&&m.peak<.39,kind+' '+JSON.stringify(m));
    assert.ok(!sound.foley(kind,opts),'duplicate contact on the same frame');
    source.onended();
    assert.equal(sound.worldSounds.active.size,0);
    return {...m,rate:source.playbackRate.value,samples,pan:cue.pan?.pan.value};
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
  // Every cut must start at an actual contact and end cleanly. Assess the
  // average colour across all takes, as in real life no two nails are alike.
  const edge={};
  for(const dog of [false,true])for(const surface of surfaces)for(const kind of ['step','land']){
    const data=Array.from({length:takes},(_,n)=>pawBuffer(ctx,kind,surface,dog,n).getChannelData(0));
    assert.equal(new Set(data.map(arr=>Buffer.from(arr.buffer).toString('base64'))).size,takes);
    const metrics=data.map(samples=>{
      assert.equal(samples[0],0);assert.equal(samples.at(-1),0);
      assert.ok(samples.findIndex(v=>Math.abs(v)>.06)<24*15);
      const m=meter(samples);
      assert.ok(m.rms>.065&&m.rms<.113&&m.peak<.9&&Number.isFinite(m.edge));
      return m;
    });
    if(kind==='step')edge[(dog?'dog':'cat')+surface]=metrics.reduce((n,m)=>n+m.edge,0)/takes;
  }
  assert.ok(edge.catgrass>edge.catsand&&edge.catsand>edge.catfabric);
  assert.ok(edge.dogtile>edge.dogfabric*2&&edge.dogwood>edge.dogfabric*2);
  assert.ok(edge.dogsnow<edge.dogstone&&edge.catsnow<edge.catgrass);
  const print=play('step',{surface:'grass',snow:2,wet:.89});
  assert.ok([...sound.worldSounds.cache].some(([name,clip])=>name.includes('/snow/')&&clip.getChannelData(0)===print.samples));
  const splash=play('step',{surface:'stone',snow:0,wet:.51});
  assert.ok([...sound.worldSounds.cache].some(([name,clip])=>name.includes('/damp/')&&clip.getChannelData(0)===splash.samples));
  const near=play('step',{pan:-.86,distance:2}),far=play('step',{pan:.86,distance:16});
  assert.ok(near.pan<-.5&&far.pan>.5&&near.rms>far.rms*3);
  assert.ok(play('step',{stealth:true}).rms<.35*near.rms);
  assert.ok(play('step',{turn:true}).rms<.8*near.rms);
  const bank=Array.from({length:40},()=>play('step').samples);
  for(let i=2;i<bank.length;i++)assert.notEqual(bank[i],bank[i-2]);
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
  assert.ok(sound.worldSounds.cache.size<=size+5*takes);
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

  // The sill visitor is a different source from the pet. Dismissing the
  // bird and triggering a reproachful glance happen on the same frame.
  const state={pet:{breed:'siamese'},stats:{mood:76,energy:71}};
  const close=dovePosition({distance:2,open:1}),shut=dovePosition({distance:2,open:0});
  assert.ok(shut.gain<close.gain*.5&&shut.cutoff<close.cutoff*.2);
  assert.ok(dovePosition({distance:15}).gain<.3);
  function loudest(data,rate){
    let main=0,energy=0;
    for(let hz=160;hz<900;hz+=5){
      const coeff=2*Math.cos(2*Math.PI*hz/rate);
      let b=0,c=0;
      for(const sample of data){
        const next=sample+coeff*b-c;
        c=b;b=next;
      }
      const power=b*b+c*c-coeff*b*c;
      if(energy<power){main=hz;energy=power;}
    }
    return main;
  }
  const pigeon=loudest(gardenBuffer(ctx,'pigeon').getChannelData(0),22050);
  assert.ok(pigeon>=200&&pigeon<370);
  const pitches=[];
  for(const take of [0,1,2]){
    const data=doveBuffer(ctx,'coo',take).getChannelData(0);
    assert.equal(data.length,18880);
    const rms=(from,to)=>meter(data.subarray(Math.round(from*16000),Math.round(to*16000))).rms;
    assert.ok(rms(.096,.18)>.045&&rms(.26,.366)>.065&&rms(.53,.906)>.112);
    assert.ok(rms(.01,.045)<.004&&rms(1.092,1.18)<.005);
    const strongest=loudest(data,16000);
    assert.ok(strongest>550&&strongest<820&&strongest>pigeon*1.7);
    pitches.push(strongest);
  }
  console.log('Spotted dove peaks (Hz):',pitches,'pigeon:',pigeon);
  const farRight={distance:13,pan:.7,open:0};
  assert.ok(sound.foley('dove-coo',{distance:2,pan:-.64,open:1,follow:()=>farRight}));
  const [left]=sound.cues;
  const nearLevel=left.gain.gain.value;
  assert.ok(left.pan.pan.value<-.6);
  ctx.currentTime+=.09;
  sound.sample({action:'idle'},state);
  assert.ok(left.pan.pan.value>.6&&left.gain.gain.value<nearLevel*.15);
  assert.ok(sound.foley('dove-coo',farRight));
  const [right]=sound.cues;
  assert.notEqual(right.source.buffer,left.source.buffer);
  assert.ok(right.pan.pan.value>.6&&right.gain.gain.value<nearLevel*.15);
  assert.equal(sound.nextAuto,0);
  sound.configure({...prefs,autoVoice:false});
  assert.equal(sound.cues.size,0);
  sound.configure(prefs);
  assert.ok(sound.foley('dove-coo'));
  const [call]=sound.cues;
  assert.ok(sound.foley('dove-wings'));
  assert.equal(call.gain.gain.value,0);
  sound.begin({actionId:'look_back'},state,{direct:true});
  const [flying]=sound.cues;
  assert.equal(flying.clip,'dove-wings');
  sound.configure(prefs,false,false,true);
  assert.equal(sound.cues.size,0);
  assert.equal(sound.worldSounds,null);
  assert.equal(sound.foley('step'),false);
  sound.configure({...prefs,autoVoice:false});
  assert.equal(sound.foley('dove-coo'),false);
  sound.configure(prefs);
  sound.sample({action:'idle'},state,{night:true});
  assert.equal(sound.foley('dove-coo'),false);
  assert.equal(sound.foley('step'),false);
  assert.equal(await sound.play({actionId:'meow',source:'ui'},state),false);
  sound.sample({action:'idle'},state);
  const {touchdown}=await import('../renderer/flight.js');
  const feature={kind:'ufo',visitor:true,preview:true};
  sound.cache.set('saucer',{});
  for(let i=0;i<3;i++)sound.sample({action:'idle'},state,{feature,elapsed:touchdown+.01*i});
  assert.deepEqual([...sound.worldSounds.active].map(c=>c.kind),['land']);
  sound.stop();

  // Drive the same dispatchers as the room UI. Failed or cancelled edits
  // must not give audible confirmation. A drag has just one drop sound.
  const H=(await import('../shared/habitat.js')).default;
  globalThis.QPetHabitat=H;
  globalThis.window={QPetHabitat:H,QPetLocale:{register(){}},qpetI18n:{t:x=>x}};
  globalThis.matchMedia=()=>({matches:true});
  const {Decorate}=await import('../mobile/decorate.js');
  const {GardenBook}=await import('../mobile/gardenBook.js');
  const heard=[],ui={foley:(kind,opts)=>heard.push([kind,opts?.surface]),toast(){}};
  const world={setLayout(){},position(){},select(){},pick:()=>edit.selection,homePoint:(x,z)=>({x:x/10,z:z/10})};
  const edit=Object.assign(Object.create(Decorate.prototype),{
    ui,world,open:true,areaId:0,history:[],redo:[],draft:{items:[],stored:[],floor:0,walls:0},
    home:{walk:{at:{x:0,z:.4},space:{radius:.36}}},
    select(f){this.selection=f;this.pending=null;},syncPlacement(){},tab(){},$:()=>({hidden:true})
  });
  edit.add('table');
  assert.equal(heard.length,0);
  assert.ok(edit.confirmPlace());edit.turn();edit.paint('color',1);edit.paint('color',1);
  const pad={setPointerCapture(){}};
  edit.bind(pad);
  function drag(type,x){
    const e={pointerId:1,clientX:edit.selection.x*10,clientY:edit.selection.z*10};
    pad.onpointerdown(e);
    pad.onpointermove({...e,clientX:e.clientX+x});
    pad.onpointermove({...e,clientX:e.clientX+x+2});
    pad.onpointerup({...e,clientX:e.clientX+x+2,type});
  }
  drag('pointercancel',6);drag('pointerup',8);
  assert.equal(heard.length,3);
  assert.ok(edit.confirmPlace());
  const check=edit.problem;
  edit.problem=()=> 'occupied';drag('pointerup',10);
  assert.equal(edit.confirmPlace(),undefined);
  edit.problem=check;edit.select(edit.draft.items[0]);
  edit.store();edit.add('rug');edit.confirmPlace();edit.undo();
  edit.add('ball');edit.confirmPlace();edit.add('litter');edit.confirmPlace();
  edit.freeSpot=()=>null;edit.add('bed');
  assert.deepEqual(heard.map(([kind])=>kind),['build','turn','paint','place','store','place','store','bounce','place']);
  assert.equal(heard[5][1],'fabric');
  assert.equal(heard[8][1],'sand');
  edit.select(null);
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
  if(!await loadPaws())throw Error('The local contact bank did not load');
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
        peak>(mixed?.93:.5)||rms<(mixed?.05:test.id==='step'?.00062:.003))throw Error(JSON.stringify(row));
      rows.push(row);
    }
  }
  return rows;
}
