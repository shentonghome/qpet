// Snapshot primitive values even when the mobile session reuses a state object.
export function careSample(s){
  return s?.pet && s.stats ? {breed:s.pet.breed,adopted:s.pet.adoptedAt,
    meal:s.lastMealAt,drink:s.lastDrinkAt,food:s.stats.fullness,water:s.stats.hydration} : null;
}
export function careGains(prev,next){
  if(!prev||!next||prev.breed!==next.breed||prev.adopted!==next.adopted)return [];
  const gains=[];
  for(const [stamp,key,icon] of [['meal','food','feed'],['drink','water','water']]){
    if(!(next[stamp]>prev[stamp])||!(next[key]>prev[key]))continue;
    // Match the rounded numbers in the status panel.
    const amount=Math.round(next[key])-Math.round(prev[key]);
    if(amount>0&&amount<=100)gains.push({icon,amount});
  }
  return gains;
}
