import {lessonOpen,showLesson} from '../renderer/lesson.js';
import {flags,pages,panel} from './manorLessons.js';
import {ManorTrail} from './manorTrail.js';
import './journeyLabels.js';

// Owning a house, seeing a lesson and completing an activity are separate
// facts. Never infer one from the others or from a random pet invitation.
export class GardenGuide {
  constructor(h,show=showLesson){
    this.h=h;this.show=show;
    this.trail=new ManorTrail(h,replayed=>{
      if(!replayed){
        this.mark('tour');
        this.finishSummer();
      }
      this.resume=false;
    });
  }
  get goal(){
    // Block idle wandering during a lesson or a supervised walk, but not
    // when a player pauses the tour to explore independently.
    const g=this.trail.goal;
    return this.lesson||g&&!g.paused&&g;
  }
  get seen(){return this.h.ui.guide?.learned;}
  mark(id){this.h.ui.guide?.mark(id);}
  enter(){
    if(this.entered)return;
    this.entered=true;
    this.resume=true;
    if(!this.h.layout.moveIn||this.seen?.has('estate'))return;
    // The host's "fresh" bit is the final guard against resetting old saves.
    this.preparing=true;
    this.summer=Promise.resolve(this.h.api.saveConfig({firstSummer:'begin'}))
      .catch(()=>false).finally(()=>{this.preparing=false;});
  }
  finishSummer(){
    if(!this.summer&&!this.seen?.has('estate'))return;
    const ready=this.summer;
    this.summer=null;
    Promise.resolve(ready).then(()=>this.h.api.saveConfig({firstSummer:'finish'})).catch(()=>{});
  }
  movedIn(){
    this.mark('estate');
    this.resume=true;
    // Opening "Move in" from the handbook before a house exists uses the
    // real chooser. It already played the tour, so don't open a second one.
    if(this.request==='estate')this.request=null;
    if(this.seen?.has('skipAll')||this.seen?.has('tour'))this.finishSummer();
  }
  dismiss(){
    if(this.lesson?.chapter==='estate')this.h.root.classList?.remove('learning-estate');
    this.lesson?.handle?.close();
    this.lesson=null;
  }
  cancel(){
    this.dismiss();
    this.trail.stop();
    this.resume=this.entered=false;
    this.request=null;
    if(!this.h.layout.moveIn&&this.summer)this.finishSummer();
  }
  suspend(){
    this.dismiss();
    this.trail.pause();
    this.trail.box.hidden=true;
  }
  replay(chapter,stop){
    if(!Object.hasOwn(flags,chapter)&&chapter!=='tour')return false;
    this.dismiss();
    this.trail.stop();
    this.request=chapter;
    this.destination=stop;
    this.resume=false;
    return true;
  }
  openRequested(){
    const h=this.h,chapter=this.request;
    if(chapter==='estate'){
      this.request=null;
      h.tools.plans.showChooser(h.layout.kind,false,true);
      return;
    }
    if(chapter==='tour'){
      this.request=null;
      this.trail.start(true,this.destination);
      return;
    }
    if(chapter==='fishing')h.riverside.open();
    else if(chapter==='build')h.tools.begin();
    else h.openPouch(chapter==='bag'?'bag':'plots');
    if(panel(h)!==chapter&&!h.walk.moving){
      this.request=null;
      h.ui.toast?.('请先关闭当前界面');
    }
  }
  explain(chapter,replay=false){
    const h=this.h;
    h.navigator?.wake();
    h.ui.hideHud?.();
    const lesson=this.lesson={chapter};
    if(chapter==='estate')h.root.classList?.add('learning-estate');
    const rows=pages(h,chapter);
    const finish=(all=false)=>{
      if(this.lesson!==lesson)return;
      this.dismiss();
      // An unseen chapter opened from the guide book has now been shown.
      // Remember only the explanation. This is not an action receipt.
      if(!replay||!this.seen.has(flags[chapter]))this.mark(all?'skipAll':flags[chapter]);
      if(all){
        this.trail.stop();
        this.resume=false;
        this.finishSummer();
      }
    };
    const show=i=>{
      if(this.lesson!==lesson)return;
      if(i>=rows.length)return finish();
      const [selector,title,text]=rows[i];
      lesson.handle=this.show({
        target:h.root.querySelector(selector),title,text,step:(i+1)+' / '+rows.length,
        primary:i<rows.length-1?'下一步':chapter==='estate'&&!replay?'跟我来呀':'知道了',
        secondary:'跳过本节',onNext:()=>show(i+1),onSkip:()=>finish(),
        ...!replay?{extra:'跳过全部',onExtra:()=>finish(true)}:{}
      });
    };
    show(0);
  }
  // Called from the rendering stage even while editing, in a modal, during
  // a welcome, or on an evening visit. None of those is an idle behaviour.
  update(){
    const h=this.h,seen=this.seen;
    if(!seen||!h.inRoom||document.hidden||h.ui.snapshot().config.settingsOpen||
        h.world.homecoming||h.layout.moveIn||this.preparing||!h.visible||!h.ui.ready()){
      if(this.lesson||!this.trail.box.hidden)this.suspend();
      return;
    }
    const chapter=panel(h);
    if(this.lesson){
      if(chapter===this.lesson.chapter){
        h.navigator?.wake();
        return;
      }
      this.dismiss();
    }
    const blocked=h.tools.tray||h.photo?.active||h.game.active||h.lenses?.immersive||h.observing||
      h.navigator?.openPanel||h.navigator?.atlas?.active||h.company?.menu?.visible||h.navigator?.lapsing||
      h.retrieve?.active||lessonOpen();
    if(this.trail.goal)this.trail.tick(chapter!=='estate'||blocked);
    if(blocked||!chapter)return;
    if(this.request){
      if(this.request==='review'&&chapter==='estate'){
        this.request=null;
        return this.explain('estate',true);
      }
      if(chapter===this.request&&chapter!=='estate'){
        this.request=null;
        return this.explain(chapter,true);
      }
      if(chapter==='estate')this.openRequested();
      return;
    }
    if(seen.has('skipAll'))return;
    if(chapter!=='estate'){
      if(!seen.has(flags[chapter]))this.explain(chapter);
      return;
    }
    if(!this.resume||this.trail.goal)return;
    if(!seen.has('estateUI'))return this.explain('estate');
    this.resume=false;
    if(!seen.has('tour'))this.trail.start();
  }
}
