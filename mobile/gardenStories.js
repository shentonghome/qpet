// A single suggested outing and the keepsakes behind it. The page never
// commits an action: it opens the actual field, bowl, recipe or letter.
import {gardenIcon} from './gardenIcons.js';

globalThis.QPetLocale?.register(`
田间手记|Garden journal|畑の手帳|텃밭 일기|Diario del huerto|Carnet du jardin
看鸟|Birds|野鳥|새 관찰|Aves|Oiseaux
口味|Tastes|味覚|입맛|Gustos|Goûts
野餐|Picnic|ピクニック|소풍|Pícnic|Pique-nique
花艺|Flowers|花飾り|꽃장식|Flores|Fleurs
斑鸠|Dove|キジバト|멧비둘기|Tórtola|Tourterelle
鸽子|Pigeon|ハト|비둘기|Paloma|Pigeon
鹦鹉|Parrot|オウム|앵무새|Loro|Perroquet
小鸟|Bird|小鳥|작은 새|Pajarito|Oiseau
有客来过|A little visitor|小さな来客|작은 손님|Una visita|Une visite
留一穗玉米|Save some corn|トウモロコシを残そう|옥수수 남기기|Reserva maíz|Garde du maïs
谁来吃玉米？|Who likes corn?|だれが食べに来るかな|누가 옥수수를 먹을까?|¿Quién vendrá?|Qui viendra ?
碗里还有玉米，留意拍翅声。|Corn is out. Listen for wings.|餌台に粒が残ってる。羽音を聞いてみよう。|아직 옥수수가 있어요. 날갯소리를 들어 봐요.|Queda maíz. Escucha el aleteo.|Il reste du maïs. Écoute les ailes.
来访已关闭，玉米可以留到下次。|Visits are off. Your corn will keep.|訪問はオフ。次回まで取っておけるよ。|방문이 꺼져 있어요. 옥수수는 나중에 써도 돼요.|Visitas desactivadas. Puedes guardar el maíz.|Visites désactivées. Le maïs se conserve.
给小鸟留一份玉米，看看谁先来。|Leave some corn and see who comes first.|粒を置いて、最初の来客を待とう。|옥수수를 놓고 누가 먼저 오는지 봐요.|Deja maíz y mira quién llega primero.|Dépose du maïs. Qui arrivera en premier ?
再来一次，就有星铃花种。|One more visit brings star bell seeds.|もう一度来たら星のすずの種が届くよ。|한 번 더 오면 별방울꽃 씨앗이 생겨요.|Otra visita trae semillas de campanilla.|Une autre visite, et tu auras des clochettes.
小鸟碗边留过 {0} 次爪印|{0} visits to the feeder|餌台の足あと、計{0}回|모이통에 발자국 {0}번|{0} visitas al comedero|{0} visites à la mangeoire
{0}来吃过玉米|{0} stopped for corn|{0}が粒をついばんだ|{0} 방문, 옥수수를 먹었어요|{0} vino a comer maíz|{0} a picoré le maïs
{0}来过院子|{0} visited the garden|庭に{0}が来た|정원에 온 손님 · {0}|{0} pasó por el jardín|{0} a visité le jardin
尝点新的|A new taste|新しい味|새로운 맛|Un sabor nuevo|Un goût nouveau
再尝一口|One more bite|もうひとくち|한 입 더|Otro bocado|Encore une bouchée
{0}会喜欢吗？|Will {0} like it?|{0}、気に入るかな？|{0}, 좋아할까?|¿Le gustará a {0}?|Ça plaira à {0} ?
尝尝{0}，留意它吃完的小动作。|Offer {0} and watch the little reaction.|{0}をあげた後のしぐさを見てみよう。|{0}을 먹은 뒤 반응을 살펴봐요.|Dale {0} y fíjate en su gesto.|Fais-lui goûter {0} et observe sa réaction.
这是最喜欢的味道，隔阵子再尝一口吧。|A favourite. Save some for next time.|大好物だね。また今度も食べよう。|가장 좋아하는 맛이에요. 다음에도 먹어요.|Su preferido. Guarda un poco para otro día.|Son plat préféré. Gardes-en pour plus tard.
在碗里尝过|Tried from the bowl|器から食べた|그릇에서 먹었어요|Probó del cuenco|Goûté dans la gamelle
亲手喂过|Hand-fed|手から食べた|손으로 줬어요|Le diste a mano|Donné à la main
还想再吃|A favourite|大好物|가장 좋아해요|Su favorito|Son préféré
再聚一次|Meet again|また会おう|다시 만나요|Otra reunión|Se revoir
带什么去野餐？|What shall we pack?|何を持っていく？|소풍에 뭘 가져갈까?|¿Qué llevamos?|On emporte quoi ?
第一次分享会捎来双色雏菊。|The first reply brings two-tone daisies.|最初のお返しは二色のデイジーだよ。|첫 나눔의 답례는 두 빛깔 데이지예요.|La primera carta trae margaritas bicolor.|Le premier courrier apporte des marguerites bicolores.
野餐篮已备好，等朋友来吃吧。|The basket is packed. A guest can help themself.|かごの用意ができたよ。お客さんを待とう。|바구니가 준비됐어요. 친구를 기다려요.|Cesta lista. Espera a que venga una visita.|Panier prêt. Attends un ami pour le partager.
{0}最爱吃{1}|{0} loves {1}|{0}の大好物は{1}|{0}의 최애 메뉴 · {1}|A {0} le encanta {1}|{0} adore {1}
第一次来客用餐，能学会做星月花瓶。|A guest’s first bite unlocks the star vase.|お客さんが食べたら星月の花瓶を作れるよ。|손님이 처음 먹으면 별달 꽃병을 만들 수 있어요.|Cuando coma una visita, podrás crear el jarrón estelar.|Un invité qui goûte débloque le vase étoilé.
用双色雏菊和亚麻做个花瓶，留住野餐的回忆。|Make a vase from two-tone daisies and flax to remember the picnic.|二色のデイジーと亜麻で、思い出の花瓶を作ろう。|두 빛깔 데이지와 아마로 소풍의 추억을 담을 꽃병을 만들어요.|Haz un jarrón con margaritas bicolor y lino para recordar el pícnic.|Un vase en marguerites bicolores et en lin pour se souvenir du pique-nique.
{0}的回信|A letter from {0}|{0}からの返事|{0}의 답장|Carta de {0}|Lettre de {0}
两种花一起开|Two blooms together|二種類の花|꽃 두 종류|Dos flores juntas|Deux floraisons
院里两种花同时盛开，新播的菜会早熟 15%。|Two flowers in bloom outdoors let new vegetables ripen 15% sooner.|庭で二種類の花が咲くと、新しくまく野菜が15%早く実るよ。|마당에 두 종류의 꽃이 피면 새로 심은 채소가 15% 빨리 자라요.|Con dos flores distintas abiertas, las nuevas hortalizas maduran un 15 % antes.|Deux variétés en fleurs au jardin font mûrir les nouveaux légumes 15 % plus tôt.
花正开，趁现在种菜会早熟 15%。|Now in bloom! New vegetables ripen 15% sooner.|花が満開！ 今まく野菜は15%早く実るよ。|꽃이 피었어요! 새로 심는 채소가 15% 빨리 자라요.|¡En flor! Las nuevas hortalizas maduran un 15 % antes.|En fleurs ! Les légumes semés maintenant mûrissent 15 % plus tôt.
给窗边插束花|A windowsill bouquet|窓辺の花束|창가의 꽃다발|Un ramo en la ventana|Un bouquet à la fenêtre
把两种花插进同一只花瓶，试试不同的搭配。|Pair two kinds of flowers in one vase.|一つの花瓶に二種類の花を合わせよう。|한 꽃병에 두 종류의 꽃을 꽂아 봐요.|Combina dos flores distintas en un jarrón.|Réunis deux sortes de fleurs dans un vase.
插进花瓶|In a vase|花瓶に飾った|꽃병에 꽂았어요|En el jarrón|En vase
留下干花|Dried for keeps|ドライフラワーにした|말려서 간직해요|Flor seca|Fleur séchée
花开的日子种下|Sown among blossoms|花咲く日にまいた|꽃이 핀 날 심었어요|Siembra entre flores|Semé parmi les fleurs
这次收获|Harvested|収穫した|수확했어요|Cosecha|Récolte
新做的手作|Handmade|手作り|손수 만들었어요|Hecho a mano|Fait main
留给下次|Next time|次のお楽しみ|다음에 해볼 일|La próxima vez|La prochaine fois
等一等花开|Watch it grow|花を待とう|꽃을 기다려요|Ver crecer|Voir pousser
去田边看|Visit the beds|畑を見る|밭 보러 가기|Ver huerto|Voir le jardin
收获{0}|Pick {0}|{0}を収穫|수확 · {0}|Recoger {0}|Récolter {0}
种一行{0}|Sow {0}|{0}をまく|심기 · {0}|Sembrar {0}|Semer {0}
做一份{0}|Make {0}|{0}を作る|만들기 · {0}|Preparar {0}|Préparer {0}
再收获 {0} 个新品种|Harvest {0} more new varieties|あと{0}種類、初収穫しよう|새로운 품종 {0}종 더 수확|Cosecha {0} variedades nuevas|Récolte encore {0} nouvelles variétés
或再收 {0} 个新品种|or pick {0} new varieties|または新たに{0}種を収穫|또는 새로운 품종 {0}종 수확|o recoge {0} variedades nuevas|ou récolte {0} nouvelles variétés
再收获 1 个新品种|Harvest one new variety|あと一種類、初収穫しよう|새로운 품종 한 종 더 수확|Cosecha una variedad nueva|Récolte une nouvelle variété
或再收 1 个新品种|or pick one new variety|または新たに一種類を収穫|또는 새로운 품종 한 종 수확|o recoge una variedad nueva|ou récolte une nouvelle variété
小鸟来吃玉米|A bird eats corn|鳥が粒を食べる|새가 옥수수를 먹어요|Un ave come maíz|Un oiseau picore
小鸟吃两次玉米|Two visits for corn|鳥が二度食べに来る|새가 옥수수를 두 번 먹어요|Dos visitas por maíz|Deux visites pour le maïs
尝到最爱的菜|Taste a favourite|大好物を味わう|최애 요리 맛보기|Probar su favorito|Goûter son plat préféré
和朋友分享餐食|Share a meal|食事を分ける|친구와 식사 나누기|Compartir comida|Partager un repas
在花瓶里插花|Fill a vase|花を生ける|꽃병에 꽃꽂이|Llenar un jarrón|Garnir un vase
同瓶两种花|Two flowers in one vase|一瓶に二種類|한 병에 두 종류|Dos flores en un jarrón|Deux fleurs en vase
做一枝干花|Dry a flower|花を乾かす|꽃 한 송이 말리기|Secar una flor|Sécher une fleur
`);

const t=key=>globalThis.qpetI18n?.t(key)??key;
const format=(key,...args)=>globalThis.qpetI18n?.format(key,...args)??key.replace(/\{(\d+)\}/g,(_,i)=>args[i]);
const routes={
  bird:['看鸟','corn'],taste:['口味','heart'],picnic:['野餐','shareBasket'],flowers:['花艺','vase']
};
const paths={bird:'小鸟来吃玉米',return:'小鸟吃两次玉米',taste:'尝到最爱的菜',picnic:'和朋友分享餐食',
  vase:'在花瓶里插花',bouquet:'同瓶两种花',dried:'做一枝干花'};
const birds={dove:'斑鸠',pigeon:'鸽子',parrot:'鹦鹉'};
const named=(info,id)=>t((info.supplies.find(c=>c.id===id)||info.recipes.find(r=>r.id===id))?.name||'');
const neighbor=(info,id)=>t(globalThis.QPetCatalog?.byId?.[id]?.nick||info.sharing.neighbors.find(b=>b.id===id)?.name||'附近的伙伴');
const isFlower=(info,id)=>info.crops.some(c=>c.id===id&&c.group==='flower');
const stock=(info,id)=>info.stock[id]||0;
const canSeed=(info,id)=>!info.stories?.locked?.[id];
const findFood=(info,id)=>info.recipes.find(r=>r.id===id);
const missing=(info,r)=>Object.keys(r.cost).find(id=>stock(info,id)<r.cost[id]);
const step=(label,tab,id,icon=id)=>({label,tab,id,icon});

export function seedClue(info,id){
  const rule=info.stories?.locked?.[id];
  if(!rule)return '';
  if(!rule.path)return rule.more===1?t('再收获 1 个新品种'):format('再收获 {0} 个新品种',rule.more);
  const alternate=rule.more===1?t('或再收 1 个新品种'):format('或再收 {0} 个新品种',rule.more);
  return [t(paths[rule.path]),rule.more&&alternate].filter(Boolean).join(' · ');
}

/** The entry stays a single short invitation. It doesn't occupy a second
 * row for unclaimed prizes, unrelated tasks or empty harvest counters. */
export function storyHint(info){
  const s=info.stories,last=s?.memories?.at(-1);
  const hint=(route,label,icon=routes[route][1])=>({route,label:t(label),icon});
  if(info.picnic)return hint('picnic','野餐篮');
  if(info.feeders.some(f=>f.full))return hint('bird','谁来吃玉米？');
  if(last?.op==='peck')return hint('bird','有客来过');
  if(last?.op==='picnic')return hint('picnic','再聚一次','pawLetter');
  if(last?.op==='taste')return hint('taste','再尝一口',last.id);
  if(last?.op==='make'&&findFood(info,last.id)?.kind==='meal')return hint('taste','尝点新的',last.id);
  if(last?.id==='corn'||stock(info,'corn')&&!s?.birds.n)return hint('bird','留一穗玉米');
  if(last&&isFlower(info,last.id))return hint('flowers','给窗边插束花');
  if((s?.blooms.length||0)>=2)return hint('flowers','两种花一起开','daisy');
  return hint('taste',s?.picked.length?'尝点新的':'田间手记',s?.picked.length?'heart':'pawLetter');
}

// Every destination can be reached now. If the preferred variety isn't
// available, find an untried variety already growing or a packet we own.
function field(info,id){
  if(!canSeed(info,id)){
    const fresh=c=>!info.stories.picked.includes(c.id);
    const growing=info.plots.filter(p=>p.id&&fresh(p)).sort((a,b)=>a.remaining-b.remaining);
    id=growing[0]?.id||info.crops.find(c=>fresh(c)&&canSeed(info,c.id))?.id||'pumpkin';
  }
  const rows=info.plots.filter(p=>p.id===id);
  const name=named(info,id);
  const label=rows.some(p=>p.ready)?format('收获{0}',name):rows.length?
    (isFlower(info,id)?t('等一等花开'):t('去田边看')):format('种一行{0}',name);
  return step(label,'plots',id);
}
function prepare(info,r){
  const first=missing(info,r);
  if(first)return field(info,first);
  return step(format('做一份{0}',t(r.name)),'kitchen',r.id);
}
function birdStory(info){
  const s=info.stories,full=info.feeders.find(f=>f.full);
  const last=s.birds;
  const bowl=info.feeders.find(f=>f.item===last.item)||info.feeders[0];
  const text=!s.dropIns?'来访已关闭，玉米可以留到下次。':full?'碗里还有玉米，留意拍翅声。':
    last.n===1&&s.locked.bluebell?'再来一次，就有星铃花种。':'给小鸟留一份玉米，看看谁先来。';
  const next=full||stock(info,'corn')||!s.dropIns?
    step(t('小鸟碗'),'birdBowl',(full||bowl)?.item,'corn'):field(info,'corn');
  const title=last.n?format('小鸟碗边留过 {0} 次爪印',last.n):t('谁来吃玉米？');
  return {title,text:t(text),next};
}
function tasteStory(info){
  const foods=info.recipes.filter(r=>r.kind==='meal'&&r.suitable);
  const liked=foods.find(r=>r.favorite);
  const unknown=foods.filter(r=>!r.tastedAt);
  const choose=unknown.find(r=>stock(info,r.id))||unknown.find(r=>!missing(info,r))||
    unknown.find(r=>Object.keys(r.cost).every(id=>canSeed(info,id)&&id!=='riverFish'));
  const preferred=stock(info,liked.id)||!missing(info,liked)||
    !stock(info,choose?.id)&&Object.keys(liked.cost).every(id=>canSeed(info,id));
  const meal=!liked.tastedAt&&preferred?liked:choose||liked;
  const available=stock(info,meal.id);
  const next=available?step(t(meal.name),'bag',meal.id):prepare(info,meal);
  const name=globalThis.QPetCatalog?.byId?.[info.breed]?.nick;
  const pet=name===info.petName?t(name):info.petName;
  const title=liked.tastedAt?format('{0}最爱吃{1}',pet,t(liked.name)):format('{0}会喜欢吗？',pet);
  const text=meal.tastedAt?t('这是最喜欢的味道，隔阵子再尝一口吧。'):
    next.tab==='plots'&&!canSeed(info,missing(info,meal))?seedClue(info,missing(info,meal)):
      format('尝尝{0}，留意它吃完的小动作。',t(meal.name));
  return {title,text,next};
}
function picnicStory(info){
  const {neighbors,contacts,unlocked,stars}=info.sharing;
  const title=t(unlocked?'再聚一次':'带什么去野餐？');
  if(info.picnic)return {title,text:t('野餐篮已备好，等朋友来吃吧。'),
    next:step(t('野餐篮'),'shareBasket',info.picnic.id,'shareBasket')};
  const vase=findFood(info,'starVase');
  if(stars&&vase&&!vase.claimed&&!stock(info,vase.id))return {
    title:t(vase.name),text:t('用双色雏菊和亚麻做个花瓶，留住野餐的回忆。'),next:prepare(info,vase)};
  // Prefer one familiar friend when a second favourite can bring the vase,
  // then meals already made and ingredients in the basket.
  const options=neighbors.map(n=>{
    const r=findFood(info,n.favorite);
    const score=(stock(info,r.id)?4:!missing(info,r)?3:0)+(contacts[n.id]&&!stars?2:0)+
      (n.id==='tuxedo'&&stock(info,'corn')?.5:0);
    return {n,r,score};
  }).sort((a,b)=>b.score-a.score);
  const {n,r}=options[0];
  const ready=info.recipes.find(x=>x.kind==='meal'&&stock(info,x.id));
  const meal=!stock(info,r.id)&&ready?ready:r;
  const next=stock(info,meal.id)?step(t('分享或装野餐篮'),'share',meal.id,'shareBasket'):prepare(info,meal);
  const text=meal===r||stars?format('{0}最爱吃{1}',neighbor(info,n.id),t(r.name)):
    t(!unlocked?'第一次分享会捎来双色雏菊。':'第一次来客用餐，能学会做星月花瓶。');
  return {title,text,next};
}
function flowerStory(info){
  const blooms=info.stories.blooms;
  const inBag=info.crops.find(c=>c.group==='flower'&&(stock(info,c.id)||info.dried[c.id]));
  // A new dog home has a sunflower already growing before its seed
  // packet is earned. Preserve that bloom instead of pointing the owner
  // at the nearest ripe daisy and undoing their two-flower bonus.
  const growing=info.plots.find(p=>p.group==='flower'&&p.id&&!p.ready&&!blooms.includes(p.id));
  const other=info.crops.find(c=>c.group==='flower'&&!blooms.includes(c.id)&&canSeed(info,c.id));
  const waiting=growing&&!canSeed(info,growing.id);
  const flowerLink=waiting?step(t('等一等花开'),'plots',other?.id||'daisy',growing.id):
    field(info,growing?.id||other?.id||'daisy');
  const empty=info.plots.some(p=>p.group==='crop'&&!p.id);
  const planting={title:t('两种花一起开'),text:t(blooms.length>=2?'花正开，趁现在种菜会早熟 15%。':
    '院里两种花同时盛开，新播的菜会早熟 15%。'),
    next:blooms.length<2?flowerLink:empty?step(format('种一行{0}',named(info,'corn')),'plots','corn'):field(info,'corn')};
  if(!inBag)return planting;
  const arrange=step(t('插花'),'vase',info.vases.find(v=>v.stems.length<5)?.item,'vase');
  if(blooms.length>=2)return {...planting,more:arrange};
  return {title:t('给窗边插束花'),text:t('把两种花插进同一只花瓶，试试不同的搭配。'),
    next:arrange,more:{...planting.next,label:planting.title}};
}

export function storyChapter(info,route){
  const make={bird:birdStory,taste:tasteStory,picnic:picnicStory,flowers:flowerStory};
  const chapter=make[route](info),s=info.stories;
  const notes=[];
  const add=(at,icon,text)=>notes.push({at,icon,text});
  if(route==='bird'){
    if(s.birds.at)add(s.birds.at,'corn',format('{0}来吃过玉米',t(birds[s.birds.visitor]||'小鸟')));
    for(const v of s.visitors){
      if(v.id===s.birds.visitor&&Math.abs(v.at-s.birds.at)<60000)continue;
      add(v.at,'sunflower',format('{0}来过院子',t(birds[v.id])));
    }
  }else if(route==='picnic'){
    for(const l of info.sharing.letters.slice(-3))add(l.at,'pawLetter',
      format('{0}的回信',neighbor(info,l.to))+' · '+named(info,l.id)+' → '+named(info,l.gift));
    if(notes.length)chapter.more=step(t('回礼收藏'),'letters',undefined,'pawLetter');
  }else if(route==='taste'){
    for(const r of info.recipes.filter(r=>r.tastedAt)){
      const event=s.memories.slice().reverse().find(m=>m.breed===info.breed&&m.op==='taste'&&m.id===r.id);
      const details=event?[t(event.bowl?'在碗里尝过':'亲手喂过')]:[];
      if(r.favorite)details.push(t('还想再吃'));
      add(r.tastedAt,r.id,[t(r.name),...details].join(' · '));
    }
  }else{
    const labels={dry:'留下干花',arrange:'插进花瓶',make:'新做的手作',plant:'花开的日子种下',harvest:'这次收获'};
    for(const m of s.memories){
      if(!labels[m.op]||m.op==='plant'&&!m.companions||m.op==='harvest'&&!isFlower(info,m.id)||
        m.op==='make'&&findFood(info,m.id)?.group!=='craft')continue;
      add(m.at,m.id,t(labels[m.op])+' · '+named(info,m.id));
    }
  }
  return {...chapter,notes:notes.sort((a,b)=>b.at-a.at).slice(0,3)};
}

function node(tag,cls,text){
  const el=document.createElement(tag);
  el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
}
function art(id){
  const span=node('span','gs-art');
  span.innerHTML=gardenIcon(id);
  return span;
}
function button(cls,icon,label,click){
  const b=node('button',cls);
  b.type='button';
  b.append(art(icon),node('span','gs-name',label));
  b.addEventListener('click',e=>{e.stopPropagation();click();});
  return b;
}

export function renderGardenStories(host,info,onNavigate,route=storyHint(info).route){
  const sheet=node('section','garden-stories');
  sheet.setAttribute('aria-label',t('田间手记'));
  const nav=node('div','gs-index'),page=node('div','gs-entry');
  const buttons=new Map();
  const jump=(link,cls)=>button(cls,link.icon,link.label,()=>onNavigate(link.tab,link.id));
  function show(id){
    host.dataset.storyRoute=id;
    for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key===id));
    const {title,text,next,notes,more}=storyChapter(info,id);
    const head=node('div','gs-title');
    head.append(node('h3','gs-question',title),node('p','gs-hint',text));
    page.replaceChildren(head,jump(next,'gs-next'));
    if(notes.length){
      const dates=new Intl.DateTimeFormat(globalThis.qpetI18n?.lang,{month:'short',day:'numeric'});
      const list=node('ol','gs-marks');
      for(const row of notes){
        const mark=node('li','gs-note');
        mark.append(art(row.icon),node('span','gs-name',row.text),node('time','gs-date',dates.format(row.at)));
        list.append(mark);
      }
      page.append(list);
    }
    if(more)page.append(jump(more,'gs-more'));
    host.scrollTop=0;
  }
  for(const [id,[label,icon]] of Object.entries(routes)){
    const b=button('gs-tab',icon,t(label),()=>show(id));
    buttons.set(id,b);
    nav.append(b);
  }
  sheet.append(nav,page);
  host.replaceChildren(sheet);
  show(buttons.has(route)?route:storyHint(info).route);
  return host.dataset.storyRoute;
}
