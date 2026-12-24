import {Vector3} from './three.js';
import {icon} from './icons.js';
const labels={paw:'击个掌',hold:'握握手',ball:'接住玩具',feed:'打开喂饭菜单',water:'打开喝水菜单'};
const paw='<svg viewBox="0 0 32 32" fill="currentColor"><path d="M5.6 23c.2-3.3 4-9.7 10.4-9.7S26.2 19.7 26.4 23c.4 7.1-6.6 4.4-10.4 4.4S5.2 30.1 5.6 23Z"/><ellipse cx="5" cy="12" rx="3.2" ry="4.4" transform="rotate(-22 5 12)"/><ellipse cx="11.6" cy="6.6" rx="3.1" ry="4.6"/><ellipse cx="20.4" cy="6.6" rx="3.1" ry="4.6"/><ellipse cx="27" cy="12" rx="3.2" ry="4.4" transform="rotate(22 27 12)"/></svg>';
const ball='<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#ed916a"/><path d="M10 3C5 13 18 22 28 22M5 23C15 11 19 16 23 4" stroke="#fff3c8" stroke-width="3" fill="none"/></svg>';
export function offeredPaw(actor){
  if(!actor || actor.touch?.style==='handshake'||!['flex_paw','shake_hands'].includes(actor.action)||
      !(actor.lastPose?.give>.32))return null;
  const side=actor.lastPose.offerSide>0?1:-1;
  return actor.rig.legs.find(l=>l.front&&l.s===side)?.foot;
}
const point=new Vector3();
export class Invitation {
  constructor(onAccept){
    this.button=document.createElement('button');
    this.button.id='invitation';
    this.button.type='button';
    this.button.hidden=true;
    this.target=document.createElement('i');
    this.target.id='touchSpark';
    this.target.hidden=true;
    document.body.append(this.button,this.target);
    this.button.onclick=e=>{
      e.stopPropagation();
      if(this.button.hidden||!this.item||performance.now()>this.item.until)return;
      const request=this.item;
      this.end();
      onAccept(request.kind);
    };
  }
  end(){
    this.button.hidden=this.target.hidden=true;
    this.item=null;
  }
  observe(event,actor) {
    this.end();
    const id=event.actionId;
    if(!actor||!id||event.touch)return;
    let kind=id==='shake_hands'?'hold':id==='flex_paw'?'paw':['invite','bring_gift'].includes(id)?'ball':null;
    if(!kind&&['reminder','local','system'].includes(event.source)){
      if(['🍖','🍚','🍽️'].includes(event.emote))kind='feed';
      if(event.emote==='💧')kind='water';
    }
    if(!kind)return;
    this.item={kind,id,start:actor.start,until:performance.now()+Math.min(7800,event.dur||3200)};
    this.button.innerHTML=kind==='ball'?ball:['hold','paw'].includes(kind)?paw:icon(kind);
    this.button.dataset.kind=kind;
    this.button.setAttribute('aria-label',labels[kind]);
    this.button.title=labels[kind];
  }
  frame(actor,camera,props,blocked){
    if(!this.item)return;
    const {kind,id,start,until}=this.item;
    if(blocked||!actor||actor.start!==start||actor.action!==id||performance.now()>=until)return this.end();
    const foot=offeredPaw(actor);
    const ball=props?.items?.offer?.g;
    if((kind==='hold'||kind==='paw')&&!foot || kind==='ball'&&(!ball?.visible||actor.motionU<.242||actor.motionU>.931)){
      if(!this.button.hidden)this.end();
      return;
    }
    const head=actor.rig.head;
    head.getWorldPosition(point).project(camera);
    const x=(point.x+1)*innerWidth/2, y=(1-point.y)*innerHeight/2;
    const side=x>innerWidth*.58?-1:1;
    this.button.hidden=false;
    this.button.style.left=Math.round(Math.max(24,Math.min(innerWidth-24,x+side*innerWidth*.37)))+'px';
    this.button.style.top=Math.round(Math.max(25,Math.min(innerHeight-25,y-innerHeight*.202)))+'px';
    if(foot||kind==='ball'){
      (foot||ball).getWorldPosition(point).project(camera);
      this.target.hidden=false;
      this.target.style.left=(1+point.x)*innerWidth/2+'px';
      this.target.style.top=(1-point.y)*innerHeight/2+'px';
    }
  }
}
