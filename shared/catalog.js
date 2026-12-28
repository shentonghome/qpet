// IDs are permanent save keys. "family" identifies a compatible motion library;
// every pet has its own proportions, fur map, responses and signature gesture.
(function(root,factory) {
  if(typeof module==='object' && module.exports)module.exports=factory();
  else root.QPetCatalog=factory();
})(typeof self!=='undefined'?self:this, function(){
  'use strict';
  const rows=[
    // id, family, name, nickname, temperament, description, collar, charm, throw, feature
    ['siamese','siamese','暹罗猫','图图','clingy','粘人可爱 · 重点色 · 蓝眼 · 爱撒娇','#567fa9','bell','雾蓝小月亮','glass_high'],
    ['british','british','英国短毛猫','端端','tsundere','高傲优雅 · 圆脸厚毛 · 琥珀眼','#a33451','moon','薰衣草格纹','soft_knead'],
    ['orange','orange','橘猫','橘饼','glutton','贪吃慵懒 · 虎斑 · 胖乎乎','#355381','fish','奶油小橘子','sniff_food'],
    ['american','american','美国短毛猫','银豆','mischievous','机灵调皮 · 银色经典虎斑 · 黄绿眼','#557298','clover','薄荷星星','bat_ball'],
    ['husky','husky','哈士奇','雪球','goofy','帅气又憨憨 · 面罩 · 立耳 · 蓬尾','#ca4952','star','北极雪花','talk_back'],
    ['golden','golden','金毛寻回犬','布丁','lively','聪明热情 · 垂耳 · 长毛 · 温柔','#b04d35','bone','蜂蜜小雏菊','bring_gift'],
    ['calico','siamese','三花猫','花花','clingy','爱美黏人 · 浅橄榄眼 · 珍珠红坠 · 会摆好角度等你夸','#d45a71','pearls','樱桃小花','twice_rub'],
    ['tuxedo','american','奶牛猫','墨点','mischievous','聪明搞怪 · 白焰脸 · 戏多，连自己的爪子都要查一查','#c0454b','star','黑白棋盘','pretend'],
    ['ragdoll','british','布偶猫','云朵','lazy','安静慢热 · 海豹双色 · 蓬松围脖 · 爱把下巴搁在身边','#9976c4','moon','暮云星河','pillow_chin'],
    ['devon','american','德文卷毛猫','卷耳','mischievous','好奇敏捷 · 大耳朵 · 卷毛 · 听到动静就探头','#9258a8','fish','紫藤涟漪','ear_scout'],
    ['bichon','golden','比熊犬','糖霜','clingy','爱撒娇 · 棉花糖卷毛 · 开心就原地踏小碎步','#e17585','bell','粉糖圆点','dance_steps'],
    ['collie','husky','边境牧羊犬','小牧','lively','专注体贴 · 半立耳 · 总会观察主人在看哪里','#394e91','bone','山谷羊群','herd_watch'],
    ['samoyed','husky','萨摩耶','初雪','lively','耐心温暖 · 雪色绒毛 · 喜欢歪头对你笑','#619ad2','star','蓝莓初雪','sunny_smile'],
    ['shiba','husky','柴犬','栗子','tsundere','独立傲娇 · 奶白眉 · 背过身也在偷偷听你说话','#8e3f38','moon','枫叶小径','secret_look'],
    ['yorkie','golden','约克夏','桃乐','lively','自信精致 · 奶白金长发 · 喜欢展示今天的发饰','#be4169','clover','莓果丝带','parade']
  ];
  // Seconds of calm between games, cadence, relative activity, ease of
  // waking and four positive choices. These are tendencies, not scripts.
  const habits={
    calico:[[74,125],26,1.04,1.04,.904,['twice_rub','pretty_pose','cheek_fluff','meow','nuzzle'],'再看我一眼嘛，我把这边的毛也理好啦。'],
    tuxedo:[[62,114],24,.958,1.11,.857,['pretend','air_catch','paw_mystery','pounce','tailplay'],'嘘，我在等它露出破绽……哪只爪子？'],
    ragdoll:[[126,181],56,1.154,.651,1.167,['pillow_chin','slow_blink','groom','company'],'慢一点也没关系。我在这儿呢。'],
    devon:[[55,92],22,.872,1.149,.716,['ear_scout','pounce','wave','listen'],'耳朵已经竖好啦！'],
    bichon:[[72,114],25,.934,1.087,.862,['dance_steps','wave','come','play_bow'],'一听见你说话，我就忍不住摇尾巴。'],
    collie:[[82,133],28,.941,1.056,.724,['herd_watch','listen','gaze','play_bow'],'你往哪边看？我跟着你。'],
    samoyed:[[98,153],35,1.056,.907,1.057,['sunny_smile','welcome_wag','rub','stretch'],'来抱抱吧，今天也辛苦啦。'],
    shiba:[[103,175],47,1.105,.794,1.063,['secret_look','sniff','look','head_tilt'],'我才没偷看。你继续说。'],
    yorkie:[[66,113],28,.99,1.02,.794,['parade','head_tilt','come','wink'],'你看，今天的蝴蝶结也很漂亮。']
  };
  // Each entry is a full clip in addition to the original signature move.
  // Descriptions go to the behaviour planner, not into the pet's save.
  const characters={
    calico:'自认是小窝里的大美女，有点臭美，爱撒娇也爱聊天。喜欢把脸颊的毛理齐，把有美人痣的一侧给你看，再等你夸。得到夸奖会更得意，也会凑近蹭你。',
    tuxedo:'脑子转得很快，偏爱一本正经地搞怪。会装作没发现玩具，突然追一只看不见的小虫，或怀疑自己的前爪有秘密，停住偷看你的反应。有时完全没有理由，逗你笑就够了。'
  };
  const personalMoves={
    calico:{pretty_pose:['摆个美人姿',6600],cheek_fluff:['理理脸颊',7200]},
    tuxedo:{air_catch:['扑空气',5900],paw_mystery:['谁动了我的爪',6700]}
  };
  const breeds=rows.map(([id,family,name,nick,temper,desc,color,charm,blanket,signature])=>Object.freeze({
    id,family,name,nick,temper,desc,color,charm,blanket,signature,
    character:characters[id]||'',personalMoves:personalMoves[id]||{},
    species:['golden','husky'].includes(family)?'dog':'cat',
    habits:habits[id],rig:1, slots:['neck','head'], coat:['ragdoll','samoyed','yorkie','golden'].includes(id)?'long':
      ['bichon','devon'].includes(id)?'curl':'short'
  }));
  const byId=Object.freeze(Object.fromEntries(breeds.map(b=>[b.id,b])));
  const map=f=>Object.fromEntries(breeds.map(b=>[b.id,f(b)]));
  const items=Object.entries({
    off:'不戴项圈',plain:'素色项圈',bell:'小金铃',moon:'弯月',fish:'小鱼',star:'星星',clover:'四叶花',bone:'骨头',
    pearls:'珍珠红坠',sapphire:'星海蓝宝石',honey:'琥珀蜜蜂',camellia:'珍珠山茶',
    bow:'蝴蝶结',flower:'小雏菊',wreath:'雏菊花冠',butterfly:'琉璃蝶结',tiara:'月光小冠',none:'不戴头饰'
  }).map(([id,title])=>Object.freeze({id,title,author:'QPet',version:1,license:'MIT',rig:1,
    slot:['none','bow','flower','wreath','butterfly','tiara'].includes(id)?'head':'neck',sound:id==='bell'?'chime':null}));
  function fits(item,b) {
    return !!(item && b && item.rig===b.rig && b.slots.includes(item.slot) &&
      (!item.species||b.species===item.species) && (!item.coats||item.coats.includes(b.coat)));
  }
  function outfit(id,choice) {
    const b=byId[id]||byId.siamese;
    const valid=slot=>items.some(i=>i.slot===slot && i.id===choice?.[slot] && fits(i,b));
    return {
      neck:valid('neck')?choice.neck:b.charm,
      head:valid('head')?choice.head:b.id==='yorkie'?'bow':'none',
      color:typeof choice?.color==='string' && /^#[0-9a-f]{6}$/i.test(choice.color)?choice.color:b.color
    };
  }
  return {breeds,byId,map,items,fits,outfit};
});
