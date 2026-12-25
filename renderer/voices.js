// The first clip of a phrase is this pet's signature. The rest are separate
// performances, chosen for a similar timbre, rather than pitches of one take.
const take=key=>'voice_'+key;
const variations=(...keys)=>keys.map(k=>/\d$/.test(k)?take(k):k);
function profile(breed,pitch,chance,purr,phrases) {
  const pools={};
  for(const [emotion,keys] of Object.entries(phrases)) {
    const clips=keys.split(' ').map(k=>/^\d$/.test(k)?breed+k:k);
    pools[emotion]=variations(...clips);
  }
  return {pitch,chance,purr,pools,calls:[...new Set(Object.values(pools).flat())]};
}

export const voices={
  siamese:profile('siamese',1.035,.72,1.03,{
    reply:'1 mew whisker4 chirrup3', hungry:'2 plead orange2 hello',
    affection:'3 chirrup1 purrup2 purrup4', happy:'4 purrup3 whisker1 chirp',
    sad:'ragdoll2 chirrup4 british2 mellow',curious:'whisker2 whisker3 whisker1 4'
  }),
  british:profile('british',.921,.19,.89,{
    reply:'1 trill chirrup4 mew', hungry:'2 mellow tuxedo2 hello',
    affection:'3 purrup4 purrup2 chirrup1', happy:'4 chirp chirrup3 orange4',
    sad:'american2 ragdoll2 hello chirrup4'
  }),
  orange:profile('orange',.968,.35,.96,{
    reply:'1 chirp whisker4 trill', hungry:'2 hello american2 plead',
    affection:'3 purrup1 purrup4 chirrup1', happy:'4 chirrup3 purrup3 whisker1',
    sad:'mellow british2 ragdoll2 chirrup4'
  }),
  american:profile('american',1.06,.5,1.11,{
    reply:'1 mew whisker1 whisker4', hungry:'2 devon2 hello siamese2',
    affection:'3 purrup1 chirrup1 purrup2', happy:'4 whisker4 chirrup3 purrup3',
    sad:'british2 mellow chirrup4 plead',curious:'whisker3 4 whisker2 chirp'
  }),
  calico:profile('calico',1.092,.82,1.056,{
    reply:'pip mew whisker1 whisker4', hungry:'plead siamese2 hello devon2',
    affection:'chirrup1 purrup2 purrup1 purrup4',happy:'bright chirp purrup3 chirrup3',
    sad:'hello american2 mellow chirrup4'
  }),
  tuxedo:profile('tuxedo',.995,.37,.974,{
    reply:'1 trill chirp whisker1', hungry:'2 american2 mellow hello',
    affection:'3 purrup1 purrup2 purrup4', happy:'4 chirrup4 whisker4 chirrup3',
    sad:'british2 ragdoll2 mellow chirrup4',curious:'whisker2 whisker3 4 whisker4'
  }),
  ragdoll:profile('ragdoll',.948,.26,.918,{
    reply:'1 chirrup4 trill mew', hungry:'2 british2 mellow american2',
    affection:'3 purrup4 purrup2 chirrup1', happy:'4 chirp whisker4 chirrup3',
    sad:'tuxedo2 mellow hello chirrup4'
  }),
  devon:profile('devon',1.107,.64,1.087,{
    reply:'1 whisker1 mew chirrup3', hungry:'2 siamese2 orange2 plead',
    affection:'3 purrup1 purrup2 chirrup1', happy:'4 purrup3 whisker1 chirrup3',
    sad:'ragdoll2 hello chirrup4 american2',curious:'whisker3 4 whisker2 whisker1'
  }),
  husky:profile('husky',.873,.48,null,{
    reply:'1 bigwoof1 talk woop', hungry:'2 samoyed2 collie2 shiba2',
    affection:'3 wiggle2 samoyed3 golden3',happy:'4 bigwoof3 double talk',
    sad:'collie3 samoyed3 golden2 wiggle2',howl:'puppyhowl1 puppyhowl2 puppyhowl3 howl woo'
  }),
  golden:profile('golden',.824,.34,null,{
    reply:'bigwoof1 1 bigwoof2 woop', hungry:'2 samoyed2 shiba2 collie2',
    affection:'3 wiggle2 samoyed3 shiba3',happy:'4 bigwoof3 talk double',
    sad:'wiggle2 collie3 samoyed3 golden2'
  }),
  samoyed:profile('samoyed',.9,.42,null,{
    reply:'bigwoof2 1 woop bigwoof1',hungry:'2 golden2 husky2 collie2',
    affection:'3 golden3 wiggle2 husky3',happy:'4 talk double bigwoof3',
    sad:'shiba3 golden2 wiggle2 collie3'
  }),
  collie:profile('collie',.96,.35,null,{
    reply:'1 ruff bigwoof2 woop',hungry:'2 samoyed2 golden2 shiba2',
    affection:'3 wiggle2 shiba3 golden3',happy:'4 double bigwoof3 talk',
    sad:'golden3 samoyed3 wiggle2 bigwoof4'
  }),
  shiba:profile('shiba',1.018,.28,null,{
    reply:'1 ruff woop woof',hungry:'2 bichon2 collie2 yorkie2',
    affection:'3 wiggle2 collie3 wiggle4',happy:'4 double wiggle3 talk',
    sad:'wiggle2 samoyed3 bigwoof4 golden3'
  }),
  bichon:profile('bichon',1.092,.56,null,{
    reply:'1 ruff woof wiggle4',hungry:'2 yorkie2 shiba2 collie2',
    affection:'3 wiggle2 wiggle3 yorkie3',happy:'4 wiggle4 double yorkie4',
    sad:'yorkie3 wiggle2 shiba3 wiggle3'
  }),
  yorkie:profile('yorkie',1.158,.62,null,{
    reply:'woof bichon1 wiggle4 ruff',hungry:'2 bichon2 shiba2 collie2',
    affection:'3 wiggle3 wiggle2 bichon3',happy:'4 double bichon4 wiggle4',
    sad:'bichon3 wiggle2 wiggle3 shiba3'
  })
};

const cuddles=new Set(['nuzzle','nose_touch','twice_rub','rub','knead','pat','pet']);
const playful=new Set(['giggle','play_bow','dance','welcome_wag','wave','hop','tailplay','pretty_pose']);
export function voiceEmotion(event,state) {
  const id=event.actionId,pose=event.pose||id;
  if(id==='howl'||id==='talk_back')return 'howl';
  if(event.emotion)return event.emotion;
  // A reply to the owner stays short even if a meal happens to be due.
  if(event.chat || id==='reply' && ['ui','command','chat'].includes(event.source))return 'reply';
  if(['hungry','thirsty','food','water'].includes(event.need)||['🍖','💧'].includes(event.emote))return 'hungry';
  if(cuddles.has(pose)||event.touch?.favorite)return 'affection';
  if(event.source==='birthday'||playful.has(pose))return 'happy';
  const stats=state.stats||{};
  if(stats.fullness<38||stats.hydration<30)return 'hungry';
  if(state.sick||stats.mood<42||pose==='sulk'||pose==='shy'||state.feeling?.until>Date.now() ||
     ['pleading','sad'].includes(event.expression))return 'sad';
  if(event.expression==='laugh'||stats.mood>88)return 'happy';
  if(['stalk','look','head_tilt','air_catch','paw_mystery'].includes(pose))return 'curious';
  return 'reply';
}

// Remember what actually played, not failed downloads or muted requests.
// Keep a separate history for each pet and mood, plus the latest sound across
// moods, so a short interjection cannot reset a repeated conversation.
export class CallHistory {
  recent=new Map();
  remember(cue) {
    if(!cue.phrase)return;
    const window=this.recent.get(cue.phrase)||[];
    this.recent.set(cue.phrase,[cue.clip,...window.slice(0,1)]);
    this.last=cue.clip;
  }
}

export function vocalCue(event,state,random=Math.random,history) {
  const breed=state.pet.breed,voice=voices[breed];
  if(!voice)return null;
  let emotion=voiceEmotion(event,state);
  if(emotion==='howl' && breed!=='husky')return null;
  if(!Object.hasOwn(voice.pools,emotion))emotion='reply';
  const phrase=breed+'/'+emotion,pool=voice.pools[emotion];
  const recent=history?.recent?.get(phrase);
  const previous=typeof history==='string'?history:history?.last;
  const available=pool.filter(x=>x!==previous&&!recent?.includes(x));
  const lead=available[0]===pool[0];
  const roll=history instanceof CallHistory&&!recent ? 0 : random();
  // The signature gets a little extra weight once it can be heard again.
  const n=Math.floor(roll*(available.length+(lead?1:0)))-(lead?1:0);
  const clip=available[Math.max(0,n)]||available[0]||pool[0];
  const rate=voice.pitch*({hungry:.986,sad:.918,happy:1.037,affection:.987}[emotion]||1)*(.977+.046*random());
  const level=(voice.purr?.64:.49)*(clip.startsWith('voice_')?1:.73)*
    ({sad:.78,affection:.88,howl:.84,happy:.92}[emotion]||1);
  return {phrase,emotion,clip,rate,level,delay:emotion==='howl'?.36:.1};
}
