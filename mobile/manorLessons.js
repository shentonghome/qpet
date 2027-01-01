// The page, not a timer, selects a lesson. Keep selectors relative to the
// room so the nook, settings and touch overlay can't supply a hidden double.
const build='build',farm='farm',fishing='fishing',bag='bag';
export const flags={estate:'estateUI',build:'buildUI',farm:'farmUI',bag:'bagUI',fishing:'fishingUI'};
export function panel(h){
  if(h.tools.open)return build;
  if(h.book.open){
    if(h.book.field?.active)return farm;
    return h.book.tab==='bag'&&!h.book.panel?bag:null;
  }
  if(h.riverside.active)return !h.riverside.tankView&&!h.riverside.round&&!h.riverside.guideOpen?fishing:null;
  return 'estate';
}
export function pages(h,chapter){
  if(chapter==='estate')return [
    h.api.desktop?
      ['#findPet','找回伙伴','按右键拖动平移，左键拖动环看。点准星回到我身边。']:
      ['#worldMove','转一转，走一走','单指拖动平移，点这里切换旋转。双指捏合看远近。'],
    ...h.api.desktop?[]:[['#findPet','找回伙伴','点准星回到我身边，拖动就能绕着我看。']],
    ['#overview','看整座家','点这里俯瞰庄园。地图上的小标记能带你去河边、田野和屋里。'],
    ['#viewModes','换个视角','想看看我的世界吗？试试从我的眼睛看，或坐纸飞机兜风。'],
    ['#seedBox','小农场','从这里去田里，或直接点地块。种蔬菜、养花，再用收成做点心。'],
    ['#worldBag','背包','收成和手作都在这里。点一件物品，就能看到它能做什么。'],
    [h.api.desktop?'#furnish':'#places','布置','从这里挑家具、画墙、铺地板。点保存后才会改变我们的家。'],
    ['#quickSwitch','我的伙伴','换一只伙伴，或邀请朋友来家里一起玩。'],
    ['#roomJournal','任务手账','点这里看任务、前往目标，或重看任意一节引导。'],
    ['#worldMode',h.api.desktop?'回到桌面':'回小窝','点这里先离开庄园。下次回来，我们可以接着逛。']
  ];
  if(chapter===farm){
    if(h.book.field.editor)return [['.fe-groups','开垦','选田地种类，在草地上划出新田，确认后就能播种。']];
    return [
      ['.gf-zone','菜地和花圃','点这里换一块地。菜地种食材，花圃种鲜花。'],
      ['.gf-dig','开垦','选田地种类，在草地上划出新田，确认后就能播种。'],
      ['.gf-seed[data-locked="false"]','播种','点一包种子，再从空地上划过。也可以直接把种子拖到地里。'],
      ['.gf-action[data-tool="water"]','浇水','拿起水壶，划过幼苗。已经喝饱水的地不用再浇。'],
      ['.gf-action[data-tool="harvest"]','收获','看到成熟气泡了吗？用镰刀划过就能收进背包。'],
      ['.gf-cook','制作','点这里选食谱。做好小餐后，从背包里拿给我尝尝。']
    ];
  }
  if(chapter===bag)return [
    ['.gb-tabs [data-garden-tab="bag"]','背包','收成和手作都在这里。点一件物品，就能看到它能做什么。'],
    ['.gb-tabs [data-garden-tab="kitchen"]','制作','点这里选食谱。做好小餐后，从背包里拿给我尝尝。'],
    ['.gb-tabs [data-garden-tab="plots"]','还缺材料？','回田里种一茬。采下的花也能插进屋里的花瓶。']
  ];
  if(chapter===build)return [
    ...h.tools.plans.open?[
      ['[data-pencil="wall"]','画出房间','拖动划一条内墙。选门或窗，点墙面预览，再确认安装。'],
      ['#studioLevel','楼上楼下','在一楼画好楼梯，上二楼铺地板。切换楼层查看效果。'],
      ['#planBack','挑件家具','从这里回到家具栏。选一件，拖到喜欢的位置再确认。']
    ]:[
      ['#catalog button','挑件家具','先选一件家具，在场景里点选位置，旋转后点「放这里」。'],
      ['#openBlueprint','画出房间','拖动划一条内墙。选门或窗，点墙面预览，再确认安装。']
    ],
    ['#studioUndo','撤销','放错了可以撤销。退出时取消，会放弃本次改动。'],
    ['#studioSave','保存','给门和过道留点空间。点保存，让我来探索新家。']
  ];
  if(chapter===fishing)return h.riverside.landed?
    [['.river-decision','河畔图鉴','先安置上次的收获。能入缸的鱼，留下就能在鱼缸里见到。']]:
    [
      ['.river-lures','选鱼饵','换一换鱼饵，不同的小鱼会来找你。'],
      ['.river-handle','抛竿','按住拖动瞄准，上下调远近，左右调方向。松手抛竿。'],
      ['.river-handle','等浮漂沉下去','试探时先等等。沉漂后按住收线，线太紧时松一下。'],
      ['.river-guide','河畔图鉴','这里记着你的发现。能入缸的鱼，可以带回家陪我。']
    ];
  return [];
}
