import {clamp,V} from '../renderer/math.js';
import {pullAim} from './toss.js';

const t=label=>globalThis.qpetI18n?.t(label)||label;
const {hypot,PI}=Math;
const storageKey='qpet.world.throw-angle';
const set=(o,key,value)=>o.setAttribute(key,String(value));
const point=(e,p)=>{set(e,'cx',p.x);set(e,'cy',p.y);};
const angleWeight=n=>clamp(Math.round(n),0,66);
export function rememberAngle(store,value){
  try{
    if(Number.isFinite(value))store?.setItem(storageKey,angleWeight(value));
    const n=store?.getItem(storageKey);
    if(n!=null&&n!==''&&Number.isFinite(+n))return angleWeight(+n);
  }catch{}
  return Number.isFinite(value)?angleWeight(value):29;
}
globalThis.QPetLocale?.register(`
向后拉，松手弹出 · 轻点传球|Pull back to launch · Tap to pass|引いて離すと発射・タップでパス|당겨서 놓기 · 톡 눌러 패스|Tira y suelta · Toca para pasar|Tire et relâche · Touche pour passer
向后拉，松手弹出 · 轻点抛出|Pull back to launch · Tap to toss|引いて離すと発射・タップで投げる|당겨서 놓기 · 톡 눌러 던지기|Tira y suelta · Toca para lanzar|Tire et relâche · Touche pour lancer
拖动调节仰角|Drag to set the launch angle|ドラッグで角度を調整|드래그하여 각도 조절|Arrastra para ajustar el ángulo|Glisse pour régler l’angle
拖到这里取消|Drag here to cancel|ここへドラッグして中止|여기로 끌어 취소|Arrastra aquí para cancelar|Glisse ici pour annuler
松手取消|Release to cancel|離して中止|놓아서 취소|Suelta para cancelar|Relâche pour annuler
玩具卡住啦|The toy got stuck|おもちゃが引っかかったよ|장난감이 끼었어요|El juguete se atascó|Le jouet est coincé
收回玩具|Recall toy|おもちゃを戻す|장난감 회수|Recuperar|Récupérer
藏一下再还你|One more second…|もうちょっとだけ…|조금만 더…|Un momento más…|Encore un instant…
球又弹回来了|It bounced back!|跳ね返った！|공이 튀어 왔어요!|¡Ha rebotado!|Ça rebondit !
`);

// Input and rendering are deliberately separate. Pointer events only
// update the desired pull. The next animation frame runs one simulation.
// Releasing without moving again uses precisely the plan on screen.
export class Sling{
  constructor(controls){
    this.ctrl=controls;
    this.abort=new AbortController();
    const signal=this.abort.signal;
    const on=(node,name,fn,capture=false)=>node.addEventListener(name,fn,{capture,signal});
    if(!document.querySelector('link[data-sling]')){
      const style=document.createElement('link');
      style.rel='stylesheet';style.dataset.sling='';
      style.href=new URL('./slingshot.css',import.meta.url).href;
      document.head.append(style);
    }
    const root=this.root=document.createElement('div');
    root.className='toy-sling';root.hidden=true;
    root.innerHTML='<svg class="sling-preview" aria-hidden="true">'+
      '<path class="sling-shadow"/><path class="sling-path"/>'+
      '<circle class="sling-impact" r="5"/><ellipse class="sling-zone" rx="20" ry="9"/>'+
      '<path class="sling-string"/><circle class="sling-pocket" r="8"/>'+
      '</svg><button type="button" class="sling-cancel"></button>'+
      '<button type="button" class="sling-angle" role="slider" aria-valuemin="0" aria-valuemax="66">'+
        '<svg viewBox="0 0 61 51" aria-hidden="true"><path d="M5 42H54 M54 42 A49 49 0 0 0 25 0" fill="none" stroke="#c58e5f" stroke-width="2" stroke-dasharray="2 5"/>'+
          '<path d="M5 42H54" stroke="#a37457" stroke-width="2.5" stroke-linecap="round"/>'+
          '<g><path d="M5 42H54" stroke="#317b7f" stroke-width="3.2" stroke-linecap="round"/>'+
          '<circle cx="54" cy="42" r="5" fill="#ef834b" stroke="#fff2cb" stroke-width="2"/></g></svg>'+
         '<b></b></button><span class="sling-power"></span>';
    document.body.append(root);
    for(const key of ['preview','path','shadow','impact','zone','string','pocket','angle','cancel','power']){
      this[key+'El']=root.querySelector('.sling-'+key);
    }
    this.p=V();
    this.pad=controls.pad;
    try{this.store=globalThis.localStorage;}catch{}
    this.degrees=rememberAngle(this.store);
    this.dial();
    on(this.pad,'pointerdown',e=>this.start(e));
    // Some WebViews can report the pressed mouse button only on the
    // first move. Their pointerdown accepts capture without actually
    // delivering it. Still consume the matching stream outside the pad.
    on(window,'pointermove',e=>{
      if(e.pointerId!==this.pointer?.id)return;
      e.stopPropagation();this.move(e);
    },true);
    on(window,'pointerup',e=>{
      if(e.pointerId!==this.pointer?.id)return;
      e.stopPropagation();this.end(e);
    },true);
    on(window,'pointercancel',e=>{if(e.pointerId===this.pointer?.id)this.cancel();},true);
    on(this.cancelEl,'click',()=>this.cancel());
    const angle=this.angleEl;
    on(angle,'pointerdown',e=>{
      if(this.pulling||this.turn||e.isPrimary===false||e.button!==0)return;
      this.turn={id:e.pointerId,angle:this.degrees,y:e.clientY};
      angle.setPointerCapture(e.pointerId);
      e.preventDefault();e.stopPropagation();
    });
    on(angle,'pointermove',e=>{
      if(this.turn?.id!==e.pointerId)return;
      this.degrees=angleWeight(this.turn.angle+(this.turn.y-e.clientY)*.54);this.dial();
    });
    on(angle,'pointerup',e=>{
      if(this.turn?.id!==e.pointerId)return;
      if(Math.abs(this.turn.y-e.clientY)<5)this.degrees=this.degrees>=54?0:this.degrees<9?29:56;
      this.turn=null;
      rememberAngle(this.store,this.degrees);this.dial();
    });
    on(angle,'keydown',e=>{
      const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,Home:-66,End:66}[e.key];
      if(!delta)return;
      this.degrees=angleWeight(this.degrees+delta);
      rememberAngle(this.store,this.degrees);this.dial();e.preventDefault();e.stopPropagation();
    });
    for(const el of [this.pad,angle]){
      for(const type of ['pointercancel','lostpointercapture']){
        on(el,type,e=>{if(this.pointer?.id===e.pointerId||this.turn?.id===e.pointerId)this.cancel();});
      }
    }
    // A second fingertip, rotated viewport or system interruption must
    // never translate into a last-moment throw on the first pointer's up.
    on(window,'pointerdown',e=>{
      if(!this.pointer&&!this.turn)return;
      if(e.pointerId===this.pointer?.id||e.pointerId===this.turn?.id)return;
      this.cancel();e.preventDefault();e.stopImmediatePropagation();
    },true);
    on(window,'keydown',e=>{
      if(e.key!=='Escape'||!this.pulling&&!this.turn)return;
      this.cancel();e.preventDefault();e.stopImmediatePropagation();
    },true);
    for(const type of ['blur','resize','pagehide'])on(window,type,()=>this.cancel());
    on(document,'visibilitychange',()=>{if(document.hidden)this.cancel();});
  }
  dial(){
    this.angleEl.querySelector('g').setAttribute('transform','rotate('+(-this.degrees)+' 5 42)');
    this.angleEl.querySelector('b').textContent=this.degrees+'°';
    set(this.angleEl,'aria-valuenow',this.degrees);
    this.angleEl.title=t('拖动调节仰角');
    set(this.angleEl,'aria-label',this.angleEl.title);
  }
  show(on){
    if(!on)this.cancel();
    this.root.hidden=!on;
    if(on){
      this.degrees=rememberAngle(this.store);this.dial();
      this.cancelEl.textContent=t('拖到这里取消');
    }
  }
  get pulling(){return !!this.pointer;}
  start(e){
    if(this.root.hidden||!this.ctrl.ready()||this.turn||this.pointer||e.isPrimary===false||e.button!==0)return;
    e.preventDefault();e.stopPropagation();
    const world=this.ctrl.world();
    this.pointer={x:e.clientX,y:e.clientY,id:e.pointerId,yaw:this.ctrl.yaw(),moved:false};
    this.pad.setPointerCapture(e.pointerId);
    this.packet=null;this.pending=null;
    if(this.ctrl.fixed?.())this.shot=this.ctrl.fixed();
    else if(world?.eye&&world.aim)this.shot={target:world.aim.clone(),yaw:this.pointer.yaw,pitch:world.pitch,distance:world.range};
    this.ctrl.hold?.(true);
  }
  move(e){
    const p=this.pointer;
    if(!p||p.id!==e.pointerId)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(dx===p.dx&&dy===p.dy)return;
    p.dx=dx;p.dy=dy;
    if(!p.moved&&hypot(dx,dy)<11)return;
    if(!p.moved){
      p.moved=true;
      this.root.classList.add('pulled');
      document.body.classList.add('sling-drawing');
      // Leave the full backward pull clear, especially on short screens.
      // Pin the cancel zone to the opposite corner for this gesture.
      this.root.classList.toggle('cancel-left',p.x>innerWidth*.5);
      p.bin=this.cancelEl.getBoundingClientRect();
    }
    const b=p.bin,x=e.clientX,y=e.clientY;
    p.canceled=hypot(dx,dy)<11||x>=b.left-9&&x<=b.right+9&&y>=b.top-9&&y<=b.bottom+9;
    this.root.classList.toggle('discard',p.canceled);
    this.cancelEl.textContent=t(p.canceled?'松手取消':'拖到这里取消');
    if(p.canceled){this.pending=this.packet=null;return;}
    this.pending=pullAim(dx,dy,p.yaw,innerWidth,innerHeight,this.degrees);
    this.powerEl.textContent=Math.round(this.pending.strength*100)+'%';
    const px=clamp(x<97?x+68:x-71,42,innerWidth-42),py=clamp(y-47,60,innerHeight-40);
    this.powerEl.style.transform='translate('+px+'px,'+py+'px) translate(-50%,-50%)';
    point(this.pocketEl,{x,y});
  }
  predict(){
    if(!this.pending)return;
    const aim=this.pending;
    this.pending=null;
    this.packet=this.ctrl.preview(aim);
    const w=this.ctrl.world(),frames=this.packet?.plan?.frames;
    if(!this.shot||!w?.camera||!frames?.length)return;
    // Keep the toy near the initial fingertip, even if the first contact
    // reverses the ball. Solve the four frustum margins for the distance,
    // preserving yaw and leaving the pet and arc both in view.
    const from=frames[0],m=this.shot,p=this.pointer,pet=this.packet.actor;
    const bottom=this.packet.bottom||.04,originY=(from.deck===1?3:0)+bottom+from.y;
    const end=frames.at(-1);
    m.landing={x:end.x,y:(end.deck===1?3:0)+end.y+bottom,z:end.z};
    const u=clamp(p.x*2/innerWidth-1,-.32,.32),v=clamp(1-p.y*2/innerHeight,-.29,.23);
    if(m.firstPerson)return;
    m.pitch=.694;
    const half=Math.tan(w.camera.fov*PI/360),wide=half*w.camera.aspect;
    const s=Math.sin(m.yaw),c=Math.cos(m.yaw),sp=Math.sin(m.pitch),cp=Math.cos(m.pitch);
    let d=Math.max(.82/wide,.93/half);
    const fit=(x,y,z,r)=>{
      const dx=x-from.x,dz=z-from.z,dy=y-bottom-from.y;
      const tangent=dx*c-dz*s,towards=dx*s+dz*c;
      const up=dy*cp-towards*sp,depth=dy*sp+towards*cp+r;
      d=Math.max(d,((tangent+r)/wide+.89*depth)/(.89-u),
        ((-tangent+r)/wide+.89*depth)/(.89+u),
        ((up+r)/half+.71*depth)/(.71-v),((-up+r)/half+.75*depth)/(.75+v));
    };
    for(const f of frames)fit(f.x,f.y+bottom,f.z,bottom);
    if(pet){
      fit(pet.x,0,pet.z,.29);
      fit(pet.x,pet.height||.58,pet.z,.25);
    }
    m.distance=d;
    m.target.set(from.x-d*(u*wide*c-v*half*sp*s),originY-d*v*half*cp,from.z+d*(u*wide*s+v*half*sp*c));
  }
  end(e){
    if(this.pointer?.id!==e.pointerId)return;
    this.move(e);
    const p=this.pointer;
    if(!p||p.canceled||!this.ctrl.ready()){this.cancel();return;}
    this.predict();
    const packet=this.packet;
    if(packet)packet.shot=this.shot;
    this.cancel();
    if(!p.moved)this.ctrl.tap();
    else if(packet)this.ctrl.launch(packet);
  }
  cancel(){
    const p=this.pointer,turn=this.turn;
    this.pointer=this.turn=this.pending=this.packet=this.shot=null;
    if(turn){
      this.degrees=turn.angle;this.dial();
      if(this.angleEl.hasPointerCapture(turn.id))this.angleEl.releasePointerCapture(turn.id);
    }
    if(!p)return;
    if(this.pad.hasPointerCapture(p.id))this.pad.releasePointerCapture(p.id);
    this.root.classList.remove('pulled','discard');
    document.body.classList.remove('sling-drawing');
    this.ctrl.hold?.(false);
  }
  frame(camera){
    if(!this.pointer?.moved||this.pointer.canceled)return;
    this.predict();
    const world=this.ctrl.world(),plan=this.packet?.plan;
    if(!world||!plan)return;
    const {frames,events}=plan;
    const w=innerWidth/2,h=innerHeight/2;
    const bottom=(frames[0].deck===1?3:0)+(this.packet.bottom||.04);
    world.group.updateWorldMatrix(true,false);
    const project=f=>{
      const p=this.p.set(f.x,f.y+bottom,f.z);
      p.applyMatrix4(world.group.matrixWorld).project(camera);
      return {visible:Math.abs(p.z)<=1&&Number.isFinite(p.x+p.y),x:Math.round((1+p.x)*w),y:Math.round((1-p.y)*h)};
    };
    const a=project(frames[0]),finger=this.pointer;
    const x=finger.x+finger.dx,y=finger.y+finger.dy;
    const n=Math.max(1,hypot(x-a.x,y-a.y)),ox=(a.y-y)*7/n,oy=(x-a.x)*7/n;
    set(this.stringEl,'d','M'+(a.x+ox)+' '+(a.y+oy)+'L'+x+' '+y+'L'+(a.x-ox)+' '+(a.y-oy));
    let path='',pen=false;
    for(let i=0;i<frames.length;i+=4){
      const p=project(frames[i]);
      if(p.visible)path+=(pen?'L':'M')+p.x+' '+p.y;
      pen=p.visible;
    }
    const final=project(plan.final);
    if(final.visible)path+=(pen?'L':'M')+final.x+' '+final.y;
    set(this.pathEl,'d',path);set(this.shadowEl,'d',path);
    const impact=events.length&&frames[events[0].frame];
    const first=impact&&project(impact);
    this.impactEl.style.display=first?.visible?'':'none';
    if(first?.visible)point(this.impactEl,first);
    this.zoneEl.style.display=final.visible?'':'none';
    if(final.visible)point(this.zoneEl,final);
  }
  dispose(){
    this.cancel();this.abort.abort();this.root.remove();
  }
}
