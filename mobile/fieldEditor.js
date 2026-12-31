import {Vector3} from '../renderer/three.js';
import {FieldPlan,keyOf} from './fieldPlan.js';
import {glyph} from './roomIcons.js';
import {gardenIcon} from './gardenIcons.js';

const H=globalThis.QPetHabitat;
const t=s=>window.qpetI18n.t(s);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const groups={crop:['菜地','carrot','#ffda82'],flower:['花圃','daisy','#ffabc5'],fiber:['手作园','cotton','#95ddfb']};
const tools={paint:['开垦','shovel'],box:['框选','square-dashed'],move:['搬整片田','move'],
  erase:['恢复草地','eraser'],pan:['平移','hand']};
const reasons={boundary:'超出庄园边界',house:'这里是住宅',obstacle:'这里有树木或山石',route:'给伙伴留一条小路',
  slope:'这里太陡了',occupied:'这里已有物品',overlap:'请与旁边的田对齐',planted:'先把植物移开',pick:'先选一片田',
  limit:'田地已经满了',invalid:'这片地放不下'};
globalThis.QPetLocale?.register(`开垦|Till|耕す|개간|Labrar|Labourer
框选|Rectangle|範囲選択|구역 선택|Rectángulo|Rectangle
搬整片田|Move a bed|畑を移動|밭 옮기기|Mover parcela|Déplacer la parcelle
恢复草地|Erase|草地に戻す|잔디 복원|Borrar|Effacer
清空田地|Clear all beds|畑をすべて片付ける|모든 밭 정리|Quitar parcelas|Retirer les parcelles
带根收好，随时能移栽|Roots kept for replanting|根ごと保管、いつでも植え替え|뿌리째 보관하고 언제든 옮겨 심어요|Raíces guardadas para trasplantar|Racines conservées pour replanter
移栽|Replant|植え替え|옮겨 심기|Trasplantar|Replanter
给伙伴留一条小路|Leave a path for your pet|通り道を残してね|친구가 지나갈 길을 남겨 주세요|Deja paso a tu mascota|Laisse un passage à ton compagnon
这里是住宅|The house is here|おうちがあります|집이 있어요|Aquí está la casa|La maison est ici
这里有树木或山石|Trees or rocks here|木や岩があります|나무나 바위가 있어요|Hay árboles o rocas|Arbres ou rochers ici
这里已有物品|Something is in the way|物が置かれています|이미 물건이 있어요|Hay un objeto aquí|Un objet gêne ici
这里太陡了|Too steep here|急斜面です|너무 가팔라요|Demasiada pendiente|Pente trop raide
超出庄园边界|Outside the estate|敷地の外です|정원 밖이에요|Fuera de la finca|Hors du domaine
请与旁边的田对齐|Line up with the next bed|隣の畑と揃えてね|옆 밭과 맞춰 주세요|Alinea las parcelas|Aligne les parcelles
先选一片田|Pick a bed first|先に畑を選んでね|먼저 밭을 선택해요|Elige una parcela|Choisis une parcelle
先把植物移开|Move the plant first|先に植え替えてね|먼저 식물을 옮겨 주세요|Mueve la planta primero|Déplace la plante d’abord
田地已经满了|All beds used|畑がいっぱいです|밭이 가득 찼어요|No caben más parcelas|Plus de place pour les parcelles
这片地放不下|Not enough room here|ここには置けません|여기는 자리가 부족해요|Aquí no cabe|Pas assez de place ici
田地整理好了|Beds saved|畑を保存しました|밭을 저장했어요|Parcelas guardadas|Parcelles enregistrées
伙伴正在这里|Your pet is here|ここにペットがいます|친구가 여기 있어요|Tu mascota está aquí|Ton compagnon est ici
这一茬快熟|Quick first crop|初回は早育ち|첫 수확은 빨라요|Primera cosecha rápida|Première récolte rapide
花剪|Snips|花ばさみ|꽃가위|Tijeras|Ciseaux
镰刀|Sickle|鎌|낫|Hoz|Faucille
自动选工具|Auto tool|おまかせ道具|자동 도구|Útil automático|Outil automatique
田间工具|Garden tools|畑の道具|농기구|Herramientas|Outils du jardin
浇水后快长三成|Water for 30% less time|水やりで残り時間を30%短縮|물 주면 남은 시간 30% 단축|Riega para reducir el tiempo un 30 %|Arrose pour réduire le temps de 30 %
花伴种|Companion blooms|花の助け|꽃 동반 재배|Flores compañeras|Fleurs compagnes`);

function make(tag,cls,parent){
  const el=document.createElement(tag);el.className=cls;parent.append(el);return el;
}
function button(parent,id,label,art,action,plant=false){
  const b=make('button','fe-btn',parent);b.type='button';b.dataset.fieldTool=id;
  b.title=t(label);b.setAttribute('aria-label',b.title);
  b.innerHTML=plant?gardenIcon(art):glyph(art);
  b.onclick=e=>{e.stopPropagation();action();};
  return b;
}
const v=new Vector3();

// The editable overlay is projected from the live camera. The terrain and
// its saved plants remain untouched until a single successful transaction.
export class FieldEditor{
  constructor(field,group){
    const book=this.book=field.book;
    this.field=field;this.home=book.home;
    this.plan=new FieldPlan(this.home.layout,field.info);
    this.group=group||field.group;
    this.scope={...book.scope};
    const b=field.bed;
    this.focus={x:b.x,z:b.z,w:Math.max(9,Math.min(14,b.w+4)),d:Math.max(7,Math.min(11,b.d+3))};
    const parent=this.root=make('div','fe',field.root);
    this.canvas=make('canvas','fe-map',parent);
    this.ctx=this.canvas.getContext('2d');
    this.top=make('div','fe-top',parent);
    button(this.top,'cancel','取消','x',()=>this.close());
    this.undo=button(this.top,'undo','撤销','undo-2',()=>{this.plan.revert();this.refresh();});
    this.clear=button(this.top,'clear','清空田地','trash-2',()=>{
      if(this.plan.cells.length)this.plan.change([]);
      this.refresh();
    });
    this.roots=button(this.top,'roots','移栽','sprout',()=>{this.tray.hidden=!this.tray.hidden;});
    this.total=make('span','',this.roots);
    this.accept=button(this.top,'save','确认','check',()=>this.save());
    this.tray=make('div','fe-roots',parent);
    this.groups=make('div','fe-groups',parent);
    for(const [id,[label,art]] of Object.entries(groups))button(this.groups,id,label,art,()=>{
      this.group=id;this.choose(this.mode==='box'?'box':'paint');
    },true);
    this.tools=make('div','fe-tools',parent);
    for(const [id,[label,art]] of Object.entries(tools))button(this.tools,id,label,art,()=>this.choose(id));
    this.hint=make('span','fe-hint',parent);
    field.root.classList.add('editing-field');
    this.refresh();
    this.choose('paint');
  }
  refresh(){
    const plan=this.plan,roots=plan.roots;
    if(roots.length>(this.count??Infinity))this.field.say(t('带根收好，随时能移栽'),2000,'pot');
    this.count=roots.length;
    this.undo.disabled=!plan.dirty;this.clear.disabled=!plan.cells.length;
    this.roots.hidden=!roots.length;
    this.total.textContent=String(roots.length);
    this.tray.hidden=true;this.tray.replaceChildren();
    for(const root of roots){
      const label=this.field.info.crops.find(c=>c.id===root.id)?.name;
      const btn=button(this.tray,'root',label,root.id,()=>this.choose('root',root),true);
      make('span','',btn).textContent=t(label);
    }
    if(this.mode==='root')this.choose('paint');
    this.redraw=true;
  }
  choose(mode,root){
    this.mode=mode;this.rootPlant=root;this.tray.hidden=true;
    for(const btn of this.tools.children)btn.setAttribute('aria-pressed',String(mode===btn.dataset.fieldTool));
    for(const btn of this.groups.children)btn.setAttribute('aria-pressed',String(this.group===btn.dataset.fieldTool));
    this.hint.textContent=root?t('移栽')+' · '+t(this.field.info.crops.find(c=>c.id===root.id)?.name):
      t(tools[mode][0])+(['paint','box'].includes(mode)?' · '+t(groups[this.group][0]):'');
    this.redraw=true;
  }
  close(){
    if(this.field.busy)return;
    this.field.cancel();this.dispose();
    if(!this.field.bed.slots.length)this.book.close();
  }
  dispose(){
    this.hideSoil(false);
    this.root.remove();this.field.root.classList.remove('editing-field');
    this.field.editor=null;
    if(this.field.active)this.field.measure();
  }
  hideSoil(hide){
    const ground=this.home.world.crops?.ground;
    if(ground)ground.visible=!hide;
  }
  async save(){
    const field=this.field;
    if(field.busy||this.drag)return;
    if(!this.plan.dirty)return this.close();
    if(this.count>Math.max(H.fieldLimit,this.plan.stored.length))return field.say(t('育苗盘暂时放不下了'),2400,'pot');
    const cells=this.plan.cells;
    const check={...this.home.layout,field:cells};
    const pets=[this.home.walk,...(this.home.company?.others||[]).map(p=>p.walk)];
    for(const walk of pets){
      if(!walk)continue;
      const p=walk.ground||walk.at;
      if(!p||p.deck)continue;
      const r=(walk.space?.radius||.3)+.015;
      if(H.fields(check).cropRows.some(b=>H.gapToBox(b,p.x,p.z)<r*r)&&walk.space?.free(p))
        return field.say(t('伙伴正在这里'),2400,'heart');
    }
    this.root.inert=true;field.busy=true;
    let result;
    try{result=await this.home.gardenAct({...this.scope,op:'editField',cells});}
    catch(error){console.warn('Field edit failed',error);}
    finally{this.root.inert=false;field.busy=false;}
    if(this!==field.editor)return;
    if(result?.ok){
      this.home.ui.foley?.('finish');
      const p=this.lastSite||this.focus;
      this.book.slot=cells.reduce((best,c,i)=>H.gap(c,p)<H.gap(cells[best],p)?i:best,0);
      if(!cells.length)this.book.close();else this.book.render();
    }else field.say(t(result?.message||'没有保存成功，请再试一次'),2700);
    const leave=field.leave;field.leave=null;leave?.();
  }
  start(e){
    if(this.drag||this.field.busy||e.target.closest('button,.fe-roots,.fe-tools,.fe-groups,.fe-top'))return;
    if(!this.tray.hidden){this.tray.hidden=true;return;}
    const p=this.home.world.fieldPoint(e.clientX,e.clientY);
    if(!p)return;
    this.field.root.setPointerCapture(e.pointerId);e.preventDefault();
    this.field.notice.hidden=true;
    this.drag={x:e.clientX,y:e.clientY,pointer:e.pointerId};
    if(this.mode!=='pan')this.plan.begin(p,this.mode,this.group,this.rootPlant);
    this.redraw=true;
  }
  move(e){
    const d=this.drag;
    if(!d||d.pointer!==e.pointerId)return;
    const world=this.home.world,p=world.fieldPoint(e.clientX,e.clientY);
    if(!p)return;
    if(this.mode==='pan'){
      const before=world.fieldPoint(d.x,d.y);
      if(before)this.shift(before.x-p.x,before.z-p.z);
    }else this.plan.extend(p);
    d.x=e.clientX;d.y=e.clientY;
    this.redraw=true;
  }
  end(e){
    if(!this.drag||e.pointerId!==this.drag.pointer)return;
    this.move(e);
    const state=this.plan.preview,reason=state?.invalid.at(-1)?.reason;
    if(this.plan.stroke)this.lastSite=this.plan.stroke.last;
    this.plan.finish();this.drag=null;
    this.refresh();
    if(reason)this.field.say(t(reasons[reason]),1900);
  }
  cancel(){
    this.drag=null;this.plan.cancel();this.redraw=true;
  }
  shift(dx,dz){
    const b=H.bounds,c=this.focus;
    c.x=clamp(c.x+dx,b.l+1,b.r-1);
    c.z=clamp(c.z+dz,b.b+1,b.f-1);
  }
  frame(camera){
    this.hideSoil(true);
    const d=this.drag,f=this.field;
    if(d&&this.mode!=='pan'){
      const velocity=(n,span)=>clamp((n+38-span)/38,0,1)-clamp((38-n)/38,0,1);
      const dx=velocity(d.x,innerWidth),dz=velocity(d.y-f.topOffset,innerHeight-f.topOffset);
      const p=this.home.world.fieldPoint(d.x,d.y);
      if(p&&this.plan.extend(p)!==this.shown)this.redraw=true;
      if(dx||dz){
        const step=Math.min(.05,this.home.dt)*8;
        this.shift(dx*step,dz*step);this.redraw=true;
      }
    }
    const {ctx,canvas}=this,world=this.home.world.group;
    const width=innerWidth,height=innerHeight-f.topOffset;
    const signature=[width,height,...camera.matrixWorld.elements,...camera.projectionMatrix.elements,
      ...world.matrixWorld.elements].map(n=>Math.round(n*10000)).join('/');
    if(!this.redraw&&signature===this.signature)return;
    this.signature=signature;this.redraw=false;this.shown=this.plan.preview;
    const ratio=Math.min(2,devicePixelRatio||1);
    if(canvas.width!==Math.floor(width*ratio)||canvas.height!==Math.floor(height*ratio)){
      canvas.width=Math.floor(width*ratio);canvas.height=Math.floor(height*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
    const point=(x,z)=>{
      v.set(x,H.relief(x,z)+.07,z).applyMatrix4(world.matrixWorld).project(camera);
      return [(v.x+1)*width/2,(1-v.y)*innerHeight/2-f.topOffset];
    };
    const {cellWidth:dx,cellDepth:dz}=H;
    const cells=this.shown?.cells||this.plan.cells;
    for(const [list,bad] of [[cells,false],[this.shown?.invalid||[],true]]){
      for(const c of list){
        const [x,y]=point(c.x,c.z);
        if(x< -90||y< -90||x>width+90||y>height+90)continue;
        const marked=this.shown?.marked.has(keyOf(c)),active=marked||bad;
        const color=bad?'#ff6b63':groups[c.group][2];
        ctx.lineWidth=active?2.6:1.4;ctx.lineJoin='round';ctx.strokeStyle=active?bad?'#ffe7d4':'#fffdd4':color;
        ctx.fillStyle=bad?'#be1b2bb8':marked?'#4eab6ebb':'#753e28aa';
        ctx.beginPath();
        for(const [sx,sz] of [[-1,-1],[1,-1],[1,1],[-1,1]])ctx.lineTo(...point(c.x+sx*dx*.47,c.z+sz*dz*.46));
        ctx.closePath();ctx.fill();ctx.stroke();
        const plant=this.plan.plant(c.source);
        if(!plant?.id&&!bad)continue;
        ctx.fillStyle=color;ctx.lineWidth=2;ctx.strokeStyle=bad?'white':'#544525';
        ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();ctx.stroke();
        ctx.beginPath();
        if(bad){ctx.moveTo(x-3,y-3);ctx.lineTo(x+3,y+3);ctx.moveTo(x-3,y+3);ctx.lineTo(x+3,y-3);}
        else{ctx.moveTo(x,y+4);ctx.lineTo(x,y);ctx.quadraticCurveTo(x-4,y-1,x-3,y-3);ctx.moveTo(x,y);ctx.lineTo(x+3,y-3);}
        ctx.stroke();
      }
    }
  }
}
