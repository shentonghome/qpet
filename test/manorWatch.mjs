import {scene,dry,H} from './manorSimulation.mjs';
// Compare ordinary, unforced encounters using identical positions, breed
// combinations, weather, elapsed time and seeded random draws.
export function observe(duration=200){
  let seed=57321;
  const old=Math.random;
  const groups=[
    ['siamese','devon'],['husky','golden'],['tuxedo','shiba'],
    ['american','bichon','devon'],['shiba','siamese','collie']
  ];
  const results=[];
  try{
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(const [breed,...guests] of groups){
      const q=scene(breed,dry,false,false),{h,c,w}=q;
      q.state.stats.energy=79;
      w.at={x:.08,z:11,y:0};
      h.delay=6;
      const visitors=guests.map((id,i)=>{
        const m=q.join(id,{x:i?-1.4:1.65,z:11});
        m.wish=null;m.play('stand');m.due=6+i;m.resident=true;
        return m;
      });
      const info={breeds:[breed,...guests].join(' '),close:0,offered:0,answered:0,declined:0,completed:0,
        repeated:0,types:{},minGap:Infinity,shortestBreak:Infinity};
      let seen,previousKind,previousEnd,near=false;
      while(h.age<duration){
        q.frame();
        const now=c.meeting||c.pair;
        const here=visitors.some(m=>H.deckOf(w.at)===H.deckOf(m.at)&&H.gap(w.at,m.at)<2.8&&w.space.clear(w.at,m.at));
        if(here&&!near)info.close++;
        near=here;
        if(now!==seen){
          if(!now)previousEnd=h.age;
          else{
            if(previousEnd)info.shortestBreak=Math.min(info.shortestBreak,h.age-previousEnd);
            previousEnd=0;
            info.offered++;
            const kind=now.variant||now.kind;
            if(kind===previousKind)info.repeated++;
            previousKind=kind;
            info.types[kind]=(info.types[kind]||0)+1;
          }
          seen=now;
        }
        const party=[w,...visitors.map(m=>m.walk)];
        for(let i=0;i<party.length;i++)for(const other of party.slice(i+1)){
          const p=party[i].at;
          info.minGap=Math.min(info.minGap,Math.hypot(H.gap(p,other.at),p.y-other.at.y));
        }
      }
      for(const record of c.friendships?.values()||[])info.completed+=record.count||0;
      info.completed+=q.social||0;
      info.declined=Object.values(c.tagStats).reduce((n,x)=>n+x.declined,0)+(c.responses?.declined||0);
      info.answered=info.completed+info.declined;
      info.minGap=+info.minGap.toFixed(3);
      info.shortestBreak=Number.isFinite(info.shortestBreak)?+info.shortestBreak.toFixed(1):null;
      results.push(info);
    }
  }finally{Math.random=old;}
  return results;
}
