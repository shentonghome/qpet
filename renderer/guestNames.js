const labels=`
飞碟奇遇|Flying saucer|空飛ぶ円盤|비행접시|Platillo volante|Soucoupe volante
纸飞机|Paper plane|紙飛行機|종이비행기|Avión de papel|Avion en papier
飘落的羽毛|Falling feather|舞い落ちる羽|떨어지는 깃털|Pluma al viento|Plume au vent
蝴蝶|Butterfly|ちょうちょ|나비|Mariposa|Papillon
小鸟|Little bird|小鳥|작은 새|Pajarito|Petit oiseau
小瓢虫|Ladybug|てんとう虫|무당벌레|Mariquita|Coccinelle
提灯萤火虫|Lantern firefly|灯りを運ぶホタル|등불 반딧불이|Luciérnaga con farol|Luciole au lampion
小鸡追饼干|Chick chasing a cookie|ひよことクッキー|과자를 쫓는 병아리|Pollito tras la galleta|Poussin et son biscuit
草垛里的田鼠|Vole in the hay|干し草の野ネズミ|건초 속 들쥐|Topillo en el heno|Campagnol dans le foin
青蛙跳荷叶|Frog on a lily pad|ハスの葉のカエル|연잎 위 개구리|Rana en el nenúfar|Grenouille sur un nénuphar
帮松鼠接橡果|Catch an acorn|リスとどんぐり拾い|다람쥐와 도토리 받기|Atrapa la bellota|Attrape le gland
企鹅冰上舞|Penguin ice dance|ペンギンの氷上ダンス|펭귄의 얼음 춤|Pingüino sobre hielo|Manchot sur glace
蝴蝶照相馆|Butterfly portrait|蝶の写真館|나비 사진관|Retrato de mariposa|Portrait de papillon
小鼠偷帽子|Mouse and the missing hat|帽子どろぼうのネズミ|모자 도둑 생쥐|Ratón y el sombrero|Souris et chapeau volé
月光蛾点星星|Moon moth and stars|月夜の蛾と星|달빛 나방과 별|Polilla y estrellas|Papillon de nuit et étoiles
破壳的小恐龙|Hatching dinosaur|卵から出た恐竜|알을 깨는 아기 공룡|Dinosaurio recién nacido|Naissance du dinosaure
蒲公英的喷嚏|Dandelion sneeze|たんぽぽのくしゃみ|민들레 재채기|Estornudo de diente de león|Atchoum du pissenlit
走丢的小羊|Lost lamb|迷子の子羊|길 잃은 아기 양|Corderito perdido|Agneau égaré
雪堆里的小雪狐|Fox in the snow|雪の中の子ギツネ|눈 속의 아기 여우|Zorrito en la nieve|Renardeau dans la neige
枫叶刺猬|Maple hedgehog|もみじのハリネズミ|단풍잎 고슴도치|Erizo entre hojas|Hérisson sous les feuilles
蝴蝶结和小蜜蜂|Bow and bee|リボンとミツバチ|리본과 꿀벌|Lazo y abeja|Nœud et abeille
窗边的珠颈斑鸠|Spotted dove at the window|窓辺のカノコバト|창가의 점박이비둘기|Tórtola en la ventana|Tourterelle à la fenêtre
猫电视 · 小鱼缸|Cat TV · Fish tank|猫テレビ・水槽|고양이 TV · 어항|Tele gatuna · Pecera|Télé féline · Aquarium
餐巾一角|Napkin corner|ナプキンの端|냅킨 모서리|Esquina de servilleta|Coin de serviette
跳动的小光斑|Dancing light|踊る光|춤추는 빛|Luz danzante|Lueur dansante
一颗小橘子|Little tangerine|小さなみかん|작은 귤|Mandarinita|Petite mandarine
鼻尖的雪团|Snow on the nose|鼻先の雪玉|코끝의 눈뭉치|Nieve en la nariz|Neige sur le nez
捡到树枝|Found a stick|拾った小枝|주운 나뭇가지|Una ramita|Brindille trouvée
落花|Falling petal|散る花びら|떨어지는 꽃잎|Pétalo al viento|Pétale au vent
猜猜小球|Find the ball|ボールはどっち|공은 어디에|Encuentra la pelota|Trouve la balle
午后的暖光|Afternoon sunbeam|午後の日だまり|오후 햇살|Sol de la tarde|Soleil de l’après-midi
纸角捉迷藏|Paper hide-and-seek|紙のかくれんぼ|종이 숨바꼭질|Escondite de papel|Cache-cache en papier
吹泡泡|Blow bubbles|シャボン玉|비눗방울 불기|Sopla burbujas|Bulles de savon
两颗毛球|Two pompoms|ふたつの毛玉|털실 공 두 개|Dos pompones|Deux pompons
一片雪花|Snowflake|ひとひらの雪|눈송이|Copo de nieve|Flocon de neige
追枫叶|Chasing maple leaves|もみじ追い|단풍잎 쫓기|Tras las hojas de arce|Course aux feuilles d’érable
丝带和风|Ribbon in the breeze|リボンと風|바람에 날리는 리본|Cinta al viento|Ruban au vent
`;
globalThis.QPetLocale?.register?.(labels);
const names=new Map();
for(const row of labels.trim().split("\n")){
  const values=row.split("|");
  for(const title of values)names.set(title.toLowerCase(),values[0]);
}
// Only the exact title is a command. Conversations about an encounter
// still go to chat without triggering it again.
export function namedGuest(message){
  const title=names.get(message.trim().replace(/[！。!.?？]+$/u,"").toLowerCase());
  if(!title)return;
  return Object.entries(globalThis.QPetPlatform?.guests||{}).find(([,v])=>v===title)?.[0];
}
