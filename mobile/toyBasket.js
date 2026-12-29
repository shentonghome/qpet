import {makeFurniture} from './furnishings.js';
import {release} from './craft.js';

const H=globalThis.QPetHabitat;
const toss={fetchBird:'bird',fetchBall:'ball',fetchDisc:'disc'};
export const basketIcon='<svg aria-hidden="true" viewBox="0 0 28 28" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle fill="#f89c86" cx="9" cy="10" r="6"/><path d="M4 8q5 1 7-4M6 12q6-1 8-5"/><circle cx="19.5" cy="9" r="5" fill="#98dad3"/><path d="M18 5q3 3 0 9"/><path d="M3 13h22l-2 9q-.6 2-3 2H8q-2 0-3-2Z" fill="#f2c380"/><path d="M10 17l.6 3M14 17v3M18 17l-.6 3"/><rect x="2" y="12" width="24" height="3.5" rx="1.7" fill="#ffdfaa"/></svg>';
const types=['fetchBird','fetchDisc','fetchBall','ball','wool','pomBall'];
const signs={
  fetchBird:'<path fill="#ea9563" d="M7 27 2 14l16 3q6-13 17-7l6 5c5 19-27 21-34 12"/><path fill="#ffd77e" d="m39 13 8 4-8 2"/><path fill="#f9c98b" d="M25 24Q16 12 9 19q9 16 16 5"/><circle cx="32" cy="14" r="1.6" fill="#623725"/>',
  fetchDisc:'<ellipse cx="24" cy="22" rx="21" ry="11" fill="#32779b"/><ellipse cx="24" cy="18" rx="21" ry="11" fill="#7ed4e7"/><ellipse cx="24" cy="18" rx="15" ry="7" fill="#4898bf" stroke="#fff9d3"/><ellipse cx="24" cy="18" rx="8" ry="4" fill="#ffcb6d"/>',
  fetchBall:'<circle cx="24" cy="20" r="16" fill="#f17772"/><path d="M13 9q17 10 3 24M33 7q-12 17 2 24" fill="none" stroke="#fff0ce" stroke-width="3"/><path d="M21 8l4-1" stroke="white"/>',
  ball:'<circle cx="24" cy="20" r="16" fill="#6fc3e0"/><path d="M10 13Q18 23 39 16Q35 5 24 4Q14 6 10 13Z" fill="#f6bd5c"/><path d="M15 33Q27 25 39 27Q30 41 15 33Z" fill="#f49671"/><path d="m16 12 6-3" stroke="white"/>',
  wool:'<circle cx="21" cy="20" r="15" fill="#ee91a0"/><path d="M7 24Q14 9 29 8M11 29Q20 13 34 13M15 33Q22 20 35 18M19 25Q28 29 35 25M16 29Q23 33 30 32M24 36q5-2 13-2t8-6" fill="none" stroke="#a34058"/>',
  pomBall:'<circle cx="24" cy="20" r="16" fill="#ae96e1"/><path d="m25 8 4 7 9 2-6 6v8l-8-4-8 4 1-8-6-6 9-2Z" fill="#ffcf65"/>'};
export function basketMenu(h,basket,add){
  const made=h.gardenInfo()?.stock?.pomBall||h.layout.stored?.some(f=>f.type==='pomBall');
  for(const type of types){
    if(type==='pomBall'&&!made)continue;
    const svg='<svg viewBox="0 0 48 40" aria-hidden="true" stroke="#664236" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">'+signs[type]+'</svg>';
    const btn=add('choose-'+type,svg,H.catalog[type].name,()=>takeToy(h,basket,type));
    const tag=document.createElement('small');
    tag.textContent=toss[type]?'抛出去':'滚一滚';btn.append(tag);btn.classList.add('pick-toy');
  }
}

// Find a launch lane near the actual basket, on the same floor. The
// borrowed toy has no furniture id. Obstacles include the basket itself.
export function station(layout,walk,basket,type,guests=[]){
  const deck=H.deckOf(basket);
  const item={id:0,type,q:0,color:layout.stored?.find(f=>f.type===type)?.color??(type==='ball'?2:1),
    basket:basket.id,...(deck?{deck:1}:{})};
  const from=walk.ground||walk.at;
  const space=walk.space,track=H.toyTrack(layout,item);
  const lanes=[];
  for(const r of [1.02,1.55,2.1,2.82,3.6]){
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      const point={x:basket.x+r*Math.sin(a),z:basket.z+r*Math.cos(a),deck};
      if(!track.free(point)||!space.free(point))continue;
      for(let j=0;j<10;j++){
        const yaw=j*Math.PI/5,s=Math.sin(yaw),c=Math.cos(yaw);
        const pet={x:point.x-.65*s+.22*c,z:point.z-.65*c-.22*s,deck};
        if(!space.free(pet)||!track.clear(point,pet))continue;
        if(guests.some(m=>H.deckOf(m.at)===deck&&(H.gap(m.at,pet)<.77||H.gap(m.at,point)<.52)))continue;
        let extent=.8;
        for(;extent<5;extent+=.48)if(!track.free({x:point.x-extent*s,z:point.z-extent*c,deck}))break;
        const score=extent-r*.54-H.gap(from,pet)*.14+.29*c;
        lanes.push({score,yaw,pet,point});
      }
    }
    if(lanes.some(l=>l.score>4))break;
  }
  for(const {yaw,pet,point} of lanes.sort((a,b)=>b.score-a.score).slice(0,48)){
    const route=space.route(from,pet,.06);
    if(!route||H.gap(route.at(-1)||from,pet)>.09)continue;
    return {item:{...item,x:point.x,z:point.z},pet,route,yaw};
  }
}
function takeToy(h,basket,type){
  const {state:s}=h.ui.snapshot(),nav=h.navigator;
  if(!h.inRoom||!h.layout.items.includes(basket)||h.retrieve?.active||h.game.active||h.walk.airborne||
      s.sick||s.sleeping||s.doze||s.stats.energy<16||h.walk.inTray||h.supper?.swallowing)return nav.tip('先歇一会儿吧');
  const lane=station(h.layout,h.walk,basket,type,h.company?.others);
  if(!lane)return nav.tip('换个空旷的地方再玩吧');
  const {item,route,pet,yaw}=lane;
  const facing=Math.atan2(item.x-pet.x,item.z-pet.z);
  h.interrupt();h.api.homeIntent();
  const launch=()=>{
    if(!h.inRoom||!h.layout.items.includes(basket)||!h.ui.free()||h.tools.open||h.book.open)return;
    if(toss[type]){
      if(!h.retrieve?.open(toss[type],item))nav.tip('换个空旷的地方再玩吧');
      else h.retrieve.teeYaw=yaw;
    }else{
      if(!h.game.start(item))nav.tip('换个空旷的地方再玩吧');
    }
  };
  if(!h.walk.perch&&H.deckOf(h.walk.at)===H.deckOf(pet)&&H.gap(h.walk.at,pet)<.035)launch();
  else if(!h.move(null,pet,launch,true,{route,yaw:facing,swift:true}))nav.tip('路被挡住了，挪开家具后我再过来');
}
export function borrow(h,item){
  if(!item?.basket||!h.layout.items.some(f=>f.type==='basket'&&f.id===item.basket&&H.deckOf(f)===H.deckOf(item)))return;
  const model=makeFurniture(h.world.mats,item);model.position.y=H.baseY(item);
  h.world.group.add(model);
  return {model,return:()=>release(model)};
}
