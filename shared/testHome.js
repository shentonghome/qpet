// The host calls this only after it has verified the administrator. Neither
// a high level nor anything inside a save grants permission to switch homes.
(function(root,factory) {
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./petCore'),require('./keeper'));
  else root.QPetTestHome=factory(root.QPetCore,root.QPetKeeper);
})(typeof self!=='undefined'?self:this,function(core,keeper) {
  'use strict';
  function prepare(snapshot,first,now=Date.now()) {
    const known=id=>core.BREEDS.some(b=>b.id===id);
    const invalid=()=>{throw Error('管理员测试档与当前版本不兼容');};
    if(snapshot && (snapshot.version!==1||!known(snapshot.state?.pet?.breed)||!snapshot.keeper))invalid();
    const state=snapshot?core.sanitizeState(snapshot.state):core.createState(known(first)?first:'siamese');
    const companions={};
    for(const [id,record] of Object.entries(snapshot?.companions||{})) {
      if(!known(id)||id===state.pet.breed||record?.petState?.pet?.breed!==id)invalid();
      companions[id]={pausedAt:record.pausedAt||now,petState:core.sanitizeState(record.petState)};
    }
    const earned=keeper.open(snapshot?.keeper,state,companions);
    // Add only missing animals on upgrade. A test home is an independent full
    // roster, keeping all gameplay and wardrobe paths identical to normal play.
    earned.xp10=Math.max(earned.xp10,keeper.thresholds.at(-1)*10);
    const full=keeper.open(earned,state,companions);
    for(const {id} of core.BREEDS) {
      if(full.slots.includes(id))continue;
      full.slots[full.slots.indexOf(null)]=id;
      companions[id]={pausedAt:now,petState:core.createState(id)};
    }
    keeper.check(full,[state.pet.breed,...Object.keys(companions)]);
    return {version:1,state,companions,keeper:full};
  }
  return {prepare};
});
