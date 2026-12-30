import {Vector3} from '../renderer/three.js';

// This label follows the physical entry, even when the camera orbits.
export class HouseholdSign{
  constructor(c){
    this.company=c;
    const b=this.button=document.createElement('button');
    b.id='householdSign';b.type='button';b.hidden=true;
    b.innerHTML='<img alt=""><span><b></b><strong translate="no"></strong></span><small hidden></small>';
    this.name=b.querySelector('strong');this.kind=b.querySelector('b');
    this.img=b.querySelector('img');this.count=b.querySelector('small');
    this.point=new Vector3();
    b.onclick=()=>c.open('mine');
    c.home.root.append(b);
  }
  frame(camera){
    const c=this.company,h=c.home,w=h.world,b=this.button;
    if(!w.exterior||!h.inRoom||h.game.active||h.observing||h.photo?.active||h.tools.open||h.tools.tray||
        h.book.open||h.lenses?.immersive||c.menu.visible||h.navigator?.atlas?.wide||!h.ui.free()){
      b.hidden=true;return;
    }
    // Keep the name on the path below the doorstep, clear of the double
    // doors. Hide it when the camera is behind the house or over the dock.
    if(w.eye?.z<4.1){b.hidden=true;return;}
    const p=w.group.localToWorld(this.point.set(0,0,5.04)).project(camera);
    const anchor=Math.round((1+p.x)*innerWidth/2),y=Math.round((1-p.y)*innerHeight/2);
    const sideDock=!h.api.desktop&&innerWidth>innerHeight&&innerHeight<=520;
    // Reserve half a nameplate to the left of the landscape camera rail.
    const x=sideDock&&y>innerHeight-127?Math.min(anchor,innerWidth-411):anchor;
    if(Math.abs(p.z)>1||x<87||x>innerWidth-87||anchor-x>75||
        y<74||y>innerHeight-(sideDock?65:170)){b.hidden=true;return;}
    const {pet}=h.ui.snapshot().state;
    const members=[pet,...c.cards.filter(f=>f.adopted&&f.pet.breed!==pet.breed&&c.life.residents?.includes(f.pet.breed)).map(f=>f.pet)];
    const label=members[Math.floor(h.age/4)%members.length]||pet;
    const visitors=c.others.filter(m=>!m.resident&&!m.leaving).length;
    const locale=window.qpetI18n,key=[label.breed,label.name,h.layout.kind,locale?.lang,visitors].join('/');
    if(this.key!==key){
      this.key=key;
      this.img.src='./portraits/'+label.breed+'.webp';
      this.name.textContent=label.name;
      this.kind.textContent=h.layout.kind==='dog'?'狗宅':'猫宅';
      this.count.hidden=!visitors;
      this.count.textContent=(locale?.t('来客')||'来客')+' '+visitors;
    }
    if(b.hidden)b.hidden=false;
    b.style.transform='translate3d('+x+'px,'+y+'px,0) translateX(-50%)';
  }
}
