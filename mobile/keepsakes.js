import {Craft,palette} from './craft.js';

// Hand-made objects share the room material. Only the rolling shell needs
// its own transform, so the contact shadow remains on the floor.
export function keepsake(p,item,mats,ornaments){
  const [main,light,dark,pale]=palette[item.color]||palette[0];
  const {sin,cos,PI}=Math;
  if(item.type==='pumpkinLamp'){
    p.surface='matte';
    for(let j=0;j<11;j++){
      const a=j*PI*2/11;
      p.e(.105*sin(a),.145,.105*cos(a),.157,.28,.21,j%2?'#f9842f':'#ef6b22',0,a);
    }
    p.surface='wood';
    p.stick([0,.248,0],[.039,.346,-.012],.032,'#756033');
    p.blade([.019,.302,0],[-.124,.32,.055],[0,1,0],.109,'#75914b','fan');
    p.surface='bulb';
    for(const s of [-1,1]){
      p.e(.076*s,.163,.188,.064,.083,.035,'#fff0a4',0,s*.36,s*-.24);
      p.e(.071*s,.163,.206,.012,.044,.008,'#782d19',0,s*.36);
    }
    for(let i=-6;i<=6;i++){
      const x=.015*i;
      p.e(x,.092+.026*(i/6)**2,.197-.018*(i/6)**2,.025,.022,.021,'#ffe98d');
    }
    return;
  }
  if(item.type==='strawNest'||item.type==='shareBasket'){
    const bed=item.type==='strawNest',w=bed?1.05:.61,d=bed?.85:.465,h=bed?.158:.23;
    p.surface='cloth';
    const base=bed?.069:h*.824;
    p.c(0,base*.5,0,w*.921,base,d*.921,'#b66c37',1.058,36);
    for(let i=0;i<7;i++){
      const k=.92+.051*sin(PI*i/7);
      p.ring(0,.029+i*h/7,0,w*k,d*k,bed?.022:.018,i%2?'#efbd6d':'#d99848');
    }
    for(let i=0;i<36;i++){
      const a=PI*i/18;
      p.e(.48*w*sin(a),.57*h,.48*d*cos(a),.024,h,.023,'#ffdb93',0,a);
    }
    if(bed){
      p.surface='quilt';
      p.pillow(0,.104,0,w*.86,.074,d*.83,light,pale);
      for(const s of [-1,1])for(let i=-1;i<=1;i++){
        p.e(i*.239,.139,.149*s,.038,.013,.038,main);
      }
      for(const s of [-1,1])p.e(.055*s,.113,.422,.134,.074,.044,main,0,0,s*.33);
      p.e(0,.115,.436,.06,.06,.035,dark);
    }else{
      p.surface='wood';
      p.cord(Array.from({length:19},(_,i)=>[.271*cos(i*PI/18),.212+.232*sin(i*PI/18),0]),.018,'#a05536');
      p.surface='cloth';p.e(0,.209,0,.49,.096,.38,'#e88166');
      p.b(0,.179,.228,.25,.164,.021,'#fff0cc',.011);
      p.e(0,.16,.245,.069,.049,.01,dark);
      for(let i=-1;i<=1;i++)p.e(i*.042,.195-.011*i*i,.245,.026,.03,.01,dark);
    }
    return;
  }
  if(item.type==='berryMat'){
    p.surface='cloth';
    p.b(0,.007,0,1.576,.014,1.172,'#a53356',.006);
    p.b(0,.014,0,1.49,.004,1.094,'#dc6c82');
    for(let i=-3;i<=3;i++)p.b(.215*i,.016,0,.066,.0016,1.087,'#efa0a3');
    for(let i=-2;i<=2;i++)p.b(0,.017,.211*i,1.487,.0016,.064,'#f3b0ab');
    for(const s of [-1,1]){
      for(let i=-8;i<=8;i++)p.b(i*.084,.018,.501*s,.046,.001,.012,'#ffefda');
      for(let i=-9;i<=9;i++)p.b(.776*s,.008,i*.057,.068,.01,.029,i%2?'#f8ccb1':'#fff2ce');
    }
    return;
  }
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
