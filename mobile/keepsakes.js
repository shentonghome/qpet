import {Craft,palette} from './craft.js';

// Hand-made objects share the room material. Only the rolling shell needs
// its own transform, so the contact shadow remains on the floor.
export function keepsake(p,item,mats,ornaments){
  const [main,light,dark,pale]=palette[item.color]||palette[0];
  const {sin,cos,PI}=Math;
  if(item.type==='pomBall'){
    const ball=new Craft(mats,'plush');
    ball.e(0,0,0,.29,.29,.29,main,0,0,0,true);
    for(let i=0;i<32;i++){
      const y=1-2*(i+.5)/32,s=Math.sqrt(1-y*y),a=i*2.39996;
      ball.e(.126*s*sin(a),.126*y,.126*s*cos(a),.066,.063,.066,i%5?main:light);
    }
    for(const face of [-1,1]){
      for(let i=0;i<5;i++){
        const a=i*PI*.4;
        ball.e(.033*sin(a),.033*cos(a),.144*face,.038,.083,.014,pale,0,0,-a);
      }
      ball.surface='glaze';
      ball.e(0,0,.151*face,.054,.054,.016,'#e9aa3a');
      ball.surface='plush';
    }
    const obj=ball.group();
    obj.name='rolling';obj.position.y=.155;ornaments.push(obj);
    return;
  }
  if(item.type==='snowMat'){
    const base=item.color?dark:'#456487',tint=item.color?main:'#759dc3';
    p.surface='cloth';
    p.b(0,.007,0,1.54,.014,1.18,base,.006);
    p.b(0,.014,0,1.46,.003,1.1,tint);
    for(const s of [-1,1]){
      p.b(0,.016,.497*s,1.46,.0018,.025,pale);
      for(let j=-10;j<=10;j++){
        p.b(.782*s,.008,j*.053,.053,.01,.024,j%2?pale:light);
      }
    }
    for(const x of [-.464,0,.464]){
      const r=x?.14:.31;
      for(let i=0;i<6;i++){
        const a=i*PI/3;
        const pt=(l,w=0)=>[x+r*(l*sin(a)+w*cos(a)),.0164,r*(l*cos(a)-w*sin(a))];
        p.stick(pt(0),pt(1),.013,pale);
        for(const s of [-1,1])p.stick(pt(.57),pt(.82,.235*s),.011,pale);
      }
      p.e(x,.016,0,.055,.006,.055,light);
    }
    return;
  }
  p.surface='wood';
  p.b(0,.027,0,.412,.054,.244,dark,.009);
  p.b(0,.241,0,.475,.41,.056,main,.016);
  p.b(0,.244,.029,.429,.361,.012,'#deb066',.005);
  p.b(0,.244,.036,.412,.345,.008,'#fff5d6');
  p.surface='leaf';
  for(const [x,y,tint] of [[-.13,.292,'#ce4965'],[-.043,.354,'#f09583'],[.102,.334,'#9c7bbe'],[.137,.214,'#eba044']]){
    p.stick([x*.3,.108,.041],[x,y,.042],.005,'#77824f');
    p.e(x*.72,.14+(y-.14)*.36,.045,.022,.05,.006,'#8a925f',0,0,x>0?.81:-.81);
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      p.e(x+.025*sin(a),y+.025*cos(a),.046,.026,.052,.008,tint,0,0,-a);
    }
    p.e(x,y,.05,.03,.03,.008,'#efac39');
  }
  p.b(0,.109,.047,.131,.021,.009,light);
}
