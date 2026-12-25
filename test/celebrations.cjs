// Exercise the actual local calendar -> action mapping in both the headless
// checks and motion studio. No need to adjust the system clock or a save.
const core=require('../shared/petCore.js');
const calendar=require('../shared/calendar.js');
const dates={};
for(let i=0;i<731;i++){
  const noon=+new Date(2027,0,1+i,12);
  const day=calendar.today(noon);
  if(day)dates[day.id]=noon;
}
module.exports=breed=>{
  const sample=(day,pet,owner)=>{
    const state=core.createState(breed);
    Object.assign(state.life,{met:day-86400000,birthday:pet?core.monthDay(day):'',birthYear:2026});
    if(owner)state.ownerDay={date:core.monthDay(day)};
    return core.celebrate(state,day);
  };
  const birthday=+new Date(2027,7,3,12);
  const events={
    petBirthday:sample(birthday,true,false),ownerBirthday:sample(birthday,false,true),
    togetherBirthday:sample(birthday,true,true)
  };
  for(const [id,day] of Object.entries(dates))events[id]=sample(day,false,false);
  return events;
};
