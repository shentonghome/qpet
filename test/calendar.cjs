'use strict';
const assert=require('node:assert/strict'),cal=require('../shared/calendar'),core=require('../shared/petCore');
const noon=date=>new Date(date+'T12:00:00').getTime();
const dates={'2026-01-01':'newYear','2026-02-14':'valentine','2026-02-16':'eve','2026-02-17':'spring',
  '2026-03-03':'lantern','2026-04-05':'qingming','2025-04-20':'easter','2026-05-01':'mayDay',
  '2026-06-01':'children','2026-06-19':'dragonBoat','2026-08-19':'qixi','2026-09-25':'moon',
  '2026-10-01':'national','2026-10-18':'doubleNinth','2026-10-31':'halloween','2026-11-26':'thanksgiving',
  '2026-12-24':'christmas','2026-12-25':'christmas'};
assert.equal(new Set(Object.values(dates)).size,Object.keys(cal.festivals).length);
for(const [date,id] of Object.entries(dates))assert.equal(cal.today(noon(date))?.id,id,date);
const zone=process.env.TZ,realNow=Date.now;
try{
  const moment=Date.parse('2026-12-25T00:10:00Z');
  process.env.TZ='America/New_York';
  assert.equal(cal.today(moment).label,'平安夜');
  process.env.TZ='Asia/Shanghai';
  assert.equal(cal.today(moment).label,'圣诞节');
  Date.now=()=>noon('2026-12-25');
  for(const invalid of ['2025-02-29','02-31','2026-12-26','020-10-30','0000-02-01','2026-13-05'])
    assert.equal(cal.parseBirthday(invalid),null,invalid);
  for(const breed of core.BREEDS){
    const s=core.createState(breed.id);
    s.life.met=noon('2025-04-01');
    assert.equal(core.celebrate(s).occasion.id,'christmas');
    assert.equal(core.celebrate(core.sanitizeState(s)),null);
    core.personalize(s,{ownerBirthday:'2000-02-29',birthday:'2024-12-25'});
    const t=core.sanitizeState(s);
    assert.equal(core.lifeSummary(t).birthYear,2024);
    assert.equal(t.ownerDay.year,2000);
    assert.equal(core.celebrate(t).occasion.years,2);
    assert.equal(core.celebrate(t),null);
    assert.equal(core.celebrate(t,noon('2027-02-28')).occasion.id,'ownerBirthday');
    core.personalize(t,{ownerBirthday:'12-25',birthday:'12-25'});
    const u=core.sanitizeState(t);
    assert.equal(u.ownerDay.year,undefined);
    assert.equal(u.life.birthYear,null);
    assert.equal(core.celebrate(u,noon('2027-12-25')).occasion.id,'togetherBirthday');
    assert.equal(core.celebrate(u,noon('2027-12-25')),null);
    core.personalize(u,{ownerBirthday:''});
    assert.ok(!u.ownerDay);
    for(const d of Object.keys(dates)){
      const subject=core.createState(breed.id);
      subject.life.met=noon('2023-01-10');
      subject.life.birthday='01-10';
      subject.preferences={quiet:true};
      assert.equal(core.celebrate(subject,noon(d)),null);
      subject.preferences.quiet=false;
      const event=core.celebrate(subject,noon(d));
      assert.equal(event.occasion.id,dates[d]);
      assert.ok(core.ACTIONS[event.actionId],event.actionId);
      assert.equal(core.celebrate(subject,noon(d)),null);
    }
  }
}finally{
  Date.now=realNow;
  if(zone===undefined)delete process.env.TZ;else process.env.TZ=zone;
}
console.log('Calendar passed',core.BREEDS.length,'pets,',Object.keys(dates).length,'dates, leap years, local time, quiet mode, birthday priority & legacy saves.');
