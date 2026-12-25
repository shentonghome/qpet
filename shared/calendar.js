(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.QPetCalendar=factory();
})(typeof self!=='undefined'?self:this,function(){
'use strict';
const festivals={
  newYear:{label:'元旦',say:'新年的第一颗星星，送给你！',emote:'✨'},
  eve:{label:'除夕',say:'今晚守岁，给你留了最暖的位置。',emote:'🧧'},
  spring:{label:'春节',say:'小爪作揖，祝你新春旺旺！',emote:'🧧'},
  lantern:{label:'元宵节',say:'今晚的月亮，像一颗圆圆的汤圆。',emote:'🏮'},
  qingming:{label:'清明',say:'春风吹来啦，我陪你坐一会儿。',emote:'🍃'},
  dragonBoat:{label:'端午节',say:'闻到粽叶香了，愿你端午安康。',emote:'🍃'},
  qixi:{label:'七夕',say:'你在这头，我就从星星那头跑来。',emote:'💗'},
  moon:{label:'中秋节',say:'月亮圆了，我们也团圆啦。',emote:'🌕'},
  national:{label:'国庆节',say:'国庆快乐，一起去看烟花吧！',emote:'🎇'},
  mayDay:{label:'劳动节',say:'今天辛苦的小手，借我枕一下好不好？',emote:'🌼'},
  children:{label:'儿童节',say:'今天你也当小朋友，我陪你玩！',emote:'🎈'},
  doubleNinth:{label:'重阳节',say:'菊花开啦，要不要一起登高看秋天？',emote:'🌼'},
  valentine:{label:'情人节',say:'这一颗小小的心，收好啦。',emote:'💗'},
  easter:{label:'复活节',say:'我找到一颗小彩蛋，快看！',emote:'🥚'},
  halloween:{label:'万圣节',say:'不给摸摸就捣蛋！',emote:'🎃'},
  thanksgiving:{label:'感恩节',say:'谢谢你把我接回家。',emote:'🍂'},
  christmas:{label:'圣诞节',say:'圣诞快乐！我把小星星挂在树尖啦。',emote:'🎄'}
};
const fixed={'1-1':'newYear','2-14':'valentine','5-1':'mayDay','6-1':'children','10-1':'national',
  '10-31':'halloween','12-24':'christmas','12-25':'christmas'};
const chinese={'1-1':'spring','1-15':'lantern','5-5':'dragonBoat','7-7':'qixi','8-15':'moon','9-9':'doubleNinth'};
let lunar;
try{
  const fmt=new Intl.DateTimeFormat('en-u-ca-chinese',{timeZone:'UTC',month:'numeric',day:'numeric'});
  if(fmt.resolvedOptions().calendar==='chinese')lunar=fmt;
}catch{ /* Fixed dates still work in stripped-down WebViews. */ }
function moonDay(y,m,d){
  if(!lunar)return '';
  const parts=lunar.formatToParts(Date.UTC(y,m-1,d,12));
  // "6bis" is a leap month. Never trigger a duplicate holiday.
  return ['month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-');
}
function easter(y){
  const div=Math.floor,a=y%19,b=div(y/100),c=y%100,f=div((b+8)/25);
  const h=(19*a+b-div(b/4)-div((b-f+1)/3)+15)%30;
  const l=(32+2*(b%4)+2*div(c/4)-h-c%4)%7;
  const n=h+l-7*div((a+11*h+22*l)/451)+114;
  return div(n/31)+'-'+(1+n%31);
}
// Approximate the crossing of apparent solar longitude 15° in China.
// Evaluate only around Qingming, never on the animation frame path.
function qingming(y,d){
  function longitude(day){
    const t=(Date.UTC(y,3,day,-8)/86400000-10957.5)/36525;
    const a=(357.52911+35999.05029*t-.0001537*t*t)*Math.PI/180;
    return (280.46646+36000.76983*t+.0003032*t*t+
      (1.914602-.004817*t)*Math.sin(a)+(.019993-.000101*t)*Math.sin(2*a)+
      .000289*Math.sin(3*a)-.00569-.00478*Math.sin((125.04-1934.136*t)*Math.PI/180))%360;
  }
  return longitude(d)<15&&longitude(d+1)>=15;
}
let lastKey='',lastId;
function identify(y,m,d,weekday){
  const key=m+'-'+d;
  if(m===4&&d>=4&&d<=6&&qingming(y,d))return 'qingming';
  const moon=moonDay(y,m,d);
  if(chinese[moon])return chinese[moon];
  if((m===1||m===2)&&moonDay(y,m,d+1)==='1-1')return 'eve';
  if(fixed[key])return fixed[key];
  if(weekday===4&&m===11&&d>=22&&d<=28)return 'thanksgiving';
  if(weekday===0&&(m===3||m===4)&&easter(y)===key)return 'easter';
  return null;
}
function today(now){
  const date=new Date(now),year=date.getFullYear(),m=date.getMonth()+1,d=date.getDate();
  const key=year+'-'+m+'-'+d;
  if(lastKey!==key){lastKey=key;lastId=identify(year,m,d,date.getDay());}
  if(!lastId)return null;
  const result={id:lastId,year,...festivals[lastId]};
  if(lastId==='christmas'&&d===24)Object.assign(result,{label:'平安夜',say:'平安夜，愿你的每个梦都暖暖的。'});
  return result;
}
function parseBirthday(input,t=Date.now()){
  const m=typeof input==='string'&&/^(?:(\d{4})-)?(\d{2}-\d{2})$/.exec(input);
  if(!m||m[1]==='0000')return null;
  const y=Number(m[1]||2000),[month,day]=m[2].split('-').map(Number);
  const check=new Date(0);check.setHours(0,0,0,0);check.setFullYear(y,month-1,day);
  if(check.getMonth()!==month-1||check.getDate()!==day||m[1]&&check.getTime()>t)return null;
  return {date:m[2],year:m[1]?y:undefined};
}
return {today,festivals,parseBirthday};
});
