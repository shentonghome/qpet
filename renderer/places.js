// One illustrated place, a physical souvenir and a local instrumental theme
// for each companion. No network requests or image sequences.
export const places = {
  siamese: { title:'泰国王宫', alt:'曼谷的金塔、重檐与盛开的鸡蛋花', music:'theme_siamese',
    leaf:0x328570, rim:0xffc353, petals:[0xffac3c,0xfff7e5], tint:'#f6dfbc' },
  british: { title:'英伦宫苑', alt:'英式宫殿前的金门和玫瑰拱廊', music:'theme_british',
    leaf:0x70845f, rim:0xffd09a, petals:[0xc64c7d,0xffd0c9], tint:'#e4e5f5' },
  orange: { title:'江南花田', alt:'中国乡村的油菜花田、白墙黛瓦与小石桥', music:'theme_orange',
    leaf:0x6a982d, rim:0xffb928, petals:[0xff9918,0xfff263], tint:'#ffebba' },
  american: { title:'美洲牧场', alt:'美国农场的红谷仓、风车、向日葵和牧草', music:'theme_american',
    leaf:0x568438, rim:0xffc948, petals:[0xe57b17,0xffef65], tint:'#e3f4d5' },
  husky: { title:'极光雪谷', alt:'雪谷里点灯的小木屋和天空中的极光', music:'theme_husky',
    leaf:0x549ccc, rim:0x98f2ff, petals:[0x95d9fe,0xf3fcff], tint:'#d4e8fa' },
  golden: { title:'高地湖畔', alt:'苏格兰高地的湖水、城堡和石墙边的石楠花', music:'theme_golden',
    leaf:0x93813e, rim:0xffb44b, petals:[0xc35122,0xffce68], tint:'#ffe9bf' },
  calico: { title:'海边风铃', alt:'山茶花下的玻璃风铃，远处是一座红白灯塔', music:'theme_calico',
    leaf:0x629465, rim:0xffbf64, petals:[0xcc3d43,0xff9294], tint:'#ffdedb' },
  tuxedo: { title:'月光书店', alt:'弯月下的深蓝色书店，小小的望远镜指向天空', music:'theme_tuxedo',
    leaf:0x7d7bbb, rim:0xffd375, petals:[0x5671bc,0xffeabd], tint:'#dadbf6' },
  ragdoll: { title:'云上花房', alt:'清晨的玻璃花房，云雾和紫色绣球', music:'theme_ragdoll',
    leaf:0x789d94, rim:0xffdfff, petals:[0x9687e2,0xffdcfe], tint:'#efe4fa' },
  devon: { title:'风车海岬', alt:'德文郡海岸旁的茅草小屋和纸风车', music:'theme_devon',
    leaf:0x799841, rim:0xffcf92, petals:[0xe38550,0xffd355], tint:'#f9e3c7' },
  bichon: { title:'奶油甜点铺', alt:'粉白色遮阳篷下的马卡龙和可颂', music:'theme_bichon',
    leaf:0x689352, rim:0xffbd8f, petals:[0xf7958e,0xfff8e5], tint:'#ffe4df' },
  collie: { title:'牧羊山谷', alt:'石屋、木栅栏和苏格兰山坡上一望无际的草场', music:'theme_collie',
    leaf:0x6e983d, rim:0xf6cd79, petals:[0x956bb5,0xf7dcf7], tint:'#e4ebcd' },
  samoyed: { title:'初雪营地', alt:'雪松间的小帐篷和冰湖，木雪橇里一张红毯', music:'theme_samoyed',
    leaf:0x4772ac, rim:0xffe2a4, petals:[0x94bde5,0xfffafa], tint:'#e2eafa' },
  shiba: { title:'枫叶茶庭', alt:'茶屋、石灯笼与小桥，枫树梢掠过秋风', music:'theme_shiba',
    leaf:0xb9642a, rim:0xffb165, petals:[0xc64d1d,0xffbd54], tint:'#ffe0bf' },
  yorkie: { title:'丝带小镇', alt:'约克郡的玫瑰小街，大蝴蝶结装点的丝带店', music:'theme_yorkie',
    leaf:0x6c8c48, rim:0xffdda1, petals:[0xbd335a,0xffb0bf], tint:'#f8d6e2' }
};

export const placeImage=breed=>Object.hasOwn(places,breed)?'url("./places/'+breed+'.webp")':'';
