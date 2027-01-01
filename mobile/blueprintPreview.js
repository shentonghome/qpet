import * as T from '../renderer/three.js';
import {makeFurniture} from './furnishings.js';
import {release} from './craft.js';
import {guide} from './blueprintBoard.js';

const H=globalThis.QPetHabitat||globalThis.window.QPetHabitat,B=H.blueprint;

// Preview meshes are never entered in the room's furniture or effect maps.
// In particular a preview must not move the real table, its vase or a pet.
export class PlacementModel{
  constructor(world){this.world=world;}
  show(parts,valid){
    const key=parts.map(f=>[f.type,f.color,!!f.on].join('/')).join('|');
    if(this.key!==key){
      this.clear();this.key=key;
      const world=this.world;
      world.previewIds=new Set(parts.map(f=>f.id));
      this.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.61,depthWrite:false});
      this.objects=parts.map(f=>{
        const g=makeFurniture(world.mats,f);
        g.traverse(node=>{
          if(!node.isMesh)return;
          if(node.material===world.mats.ink||!node.geometry.attributes.color)node.visible=false;
          node.material=this.material;node.renderOrder=21;
        });
        world.group.add(g);
        return g;
      });
    }
    this.material.color.set(valid?'#eefffb':'#ff8b87');
    parts.forEach((f,i)=>{
      const g=this.objects[i];
      g.position.set(f.x,H.baseY(f)+H.relief(f.x,f.z)+(f.y||0)+.038,f.z);
      g.rotation.y=f.q*Math.PI/2;
    });
  }
  clear(){
    if(!this.objects)return;
    this.world.previewIds=null;
    for(const obj of this.objects)release(obj);
    this.material.dispose();
    this.key=this.objects=this.material=null;
  }
}

export class BuildGuide{
  constructor(world){
    const canvas=document.createElement('canvas');
    canvas.width=1008;canvas.height=672;
    this.ctx=canvas.getContext('2d');
    this.map=new T.CanvasTexture(canvas);
    this.map.colorSpace=T.SRGBColorSpace;
    this.map.generateMipmaps=false;
    this.map.minFilter=T.LinearFilter;
    this.root=new T.Group();
    const mat=new T.MeshBasicMaterial({map:this.map,transparent:true,depthWrite:false});
    this.plane=new T.Mesh(new T.PlaneGeometry(B.right-B.left,B.front-B.back),mat);
    this.plane.rotation.x=-Math.PI/2;
    this.plane.position.set(0,.045,-2);
    this.plane.renderOrder=17;
    this.solid=new T.BoxGeometry();
    this.paints=['#4ce0c1','#f56543','#ffe389','#c4f8ff'].map((color,i)=>
      new T.MeshBasicMaterial({color,opacity:i===3?.32:i===2?.99:.71,transparent:true,depthTest:false,depthWrite:false}));
    this.marks=new T.Group();
    this.root.add(this.plane,this.marks);world.group.add(this.root);
  }
  clear(){
    this.root.removeFromParent();
    this.plane.geometry.dispose();
    this.plane.material.dispose();
    this.solid.dispose();this.map.dispose();
    for(const mat of this.paints)mat.dispose();
  }
  block(x,z,w,d,y,h,paint=0){
    const box=new T.Mesh(this.solid,this.paints[paint]);
    box.position.set(x,y+h/2,z);box.scale.set(w,h,d);box.renderOrder=19;
    this.marks.add(box);
    return box;
  }
  span(line,a,b,y,h,color=0,r=.18){
    const {x,z}=B.end(line,(a+b)/2),length=b-a;
    this.block(x,z,line.along?length:r,line.along?r:length,y,h,color);
  }
  frame(line,slot,erase=false){
    const {a,b,kind}=slot,base=kind==='door'?.08:1.02,top=2.31;
    const paint=erase?1:2;
    this.span(line,a,b,base,top-base,erase?1:3);
    this.span(line,a-.07,a+.07,base,top-base,paint);
    this.span(line,b-.07,b+.07,base,top-base,paint);
    this.span(line,a-.07,b+.07,top,.12,paint);
    this.span(line,a-.07,b+.07,base,.078,paint);
  }
  draw(plan,deck,tool,preview,points,report){
    this.root.position.y=deck*B.height;
    this.marks.clear();
    const floor=['brush','fill','void','rub'].includes(tool);
    if(plan!==this.plan||deck!==this.deck||floor||this.report!==report||this.floor){
      const c=this.ctx;
      c.setTransform(60,0,0,60,-60*B.left,-60*B.back);
      c.clearRect(B.left,B.back,B.right-B.left,B.front-B.back);
      guide(c,plan,deck,floor?preview:null,report);
      this.map.needsUpdate=true;
      this.plane.material.depthTest=!report;
      this.plan=plan;this.deck=deck;this.report=report;this.floor=floor;
    }
    if(deck&&!plan.stairs)for(const wall of B.segments(plan,1).walls)
      this.block(wall.x,wall.z,wall.w,wall.d,0,2.84,3);
    if(!points?.length||floor)return;
    const p=points.at(-1);
    if(!preview){
      const v=B.snapTo(p,plan.decks[deck].lines);
      this.block(v.x,v.z,.22,.22,0,.23,tool==='wall'?2:1);return;
    }
    if(tool==='erase'){
      if(plan.stairs&&!preview.stairs){
        const b=B.stairBox(plan);
        this.block(b.x,b.z,b.w,b.d,0,.28,1);
      }else{
        const cut=B.target(plan,deck,p);
        if(cut?.slot)this.frame(cut.line,cut.slot,true);
        else if(cut)this.span(cut.line,cut.a,cut.b,0,2.84,1,.21);
      }
    }else if(tool==='stairs'){
      const {x,z,q}=preview.stairs,dir=B.direction(q);
      for(let i=0;i<12;i++){
        const v=(i+.5)/3-2;
        this.block(x+dir.x*v,z+dir.z*v,q%2?.31:1.6,q%2?1.6:.31,(i+1)*.25-.16-this.root.position.y,.15,i%3===2?2:0);
      }
    }else{
      const old=plan.decks[deck].lines;
      for(const line of preview.decks[deck].lines){
        const same=old.find(l=>l.along===line.along&&l.c===line.c&&l.a===line.a&&l.b===line.b);
        if(!same){
          this.span(line,line.a,line.b,0,2.84,0);
          this.span(line,line.a,line.b,2.84,.08,2);
        }else for(const slot of line.slots){
          if(!same.slots.some(s=>s.a===slot.a&&s.b===slot.b&&s.kind===slot.kind))this.frame(line,slot);
        }
      }
    }
  }
}
