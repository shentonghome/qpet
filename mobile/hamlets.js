// Small silhouettes for the outermost part of the miniature. Everything is
// written into the same buffer as the meadow, including windows and sails.
// Coordinates are relative to the middle of the garden, in metres.
export function villages({point,I,L,lathe,shade,random,ground,coast}){
  const {sin,cos,atan2,hypot,PI}=Math;
  const hill=[[1,0,.63],[.98,.28,.79],[.9,.61,.91],[.72,.94],[.62,1],[.01,1]];
  const sphere=[[.01,0,.6],[.91,.26,.9],[1,.56],[.7,.91,1.07],[.01,1,1.14]];
  const dome=[[1,0,.8],[.99,.25],[.81,.59],[.49,.86,1.1],[.01,1,1.19]];
  const grass=[[1,0,.78],[.93,.63],[.87,1],[.01,1]];
  const sides=[-1,1],sea=-5.34;
  const villages=[],boats=[];
  function frame(x,z,yaw,scale=1,phase=null){
    const c=cos(yaw)*scale,s=sin(yaw)*scale;
    const site=(u,v)=>[x+c*u+s*v,z-s*u+c*v];
    const vert=([u,y,v],color,kind,light)=>{
      const n=point(x+c*u+s*v,y,z-s*u+c*v,color,phase===null||kind===3?kind:5,light);
      if(phase!==null)L[n]=phase;
      return n;
    };
    function face(points,color,k=2,light=1,twoSided=false){
      const f=points.map(q=>vert(q,color,k,light));
      for(let i=2;i<f.length;i++){
        I.push(f[0],f[i-1],f[i]);
        if(twoSided)I.push(f[0],f[i],f[i-1]);
      }
    }
    function block(u,y,v,w,h,d,color,k=2){
      const a=u-w/2,b=u+w/2,l=v-d/2,r=v+d/2,t=y+h*scale;
      face([[a,y,r],[b,y,r],[b,t,r],[a,t,r]],color,k);
      face([[b,y,l],[a,y,l],[a,t,l],[b,t,l]],color,k,.85);
      face([[b,y,r],[b,y,l],[b,t,l],[b,t,r]],color,k,.92);
      face([[a,y,l],[a,y,r],[a,t,r],[a,t,l]],color,k,.85);
      face([[a,t,r],[b,t,r],[b,t,l],[a,t,l]],color,k,1.09);
    }
    return {site,face,block};
  }
  function house(x,y,z,yaw,s,accent,tower=false){
    const {block,face}=frame(x,z,yaw,s);
    const wall=coast?0xfff7e1:0xffdd97,oak=coast?accent:0x683e32;
    const top=y+1.59*s;
    // A sunken plinth meets even the steep uphill side of the foundation.
    block(0,y-s,0,2.41,2.59,1.79,wall);
    block(0,y,.91,.459,1.09,.082,oak);
    for(const side of sides){
      block(.751*side,y+.61*s,.931,.49,.566,.104,oak);
      block(.751*side,y+.68*s,.994,.316,.427,.021,coast?0x34679d:0xffb949,3);
      block(1.219*side,y+.55*s,.123,.084,.66,.54,oak);
      block(1.271*side,y+.629*s,.123,.038,.501,.39,coast?0x386faa:0xffbe5c,3);
    }
    if(coast){
      block(0,top,0,2.56,.129,1.905,0xfff4e2);
      block(0,y+1.11*s,1.023,.756,.136,.328,accent);
      if(tower){
        lathe(x,top,z,s*.84,s*.911,wall,2,grass,12);
        lathe(x,top+s*.865,z,s*.866,s*.918,0x1e68bb,2,dome,16);
        lathe(x,top+s*1.742,z,s*.093,s*.26,0xffdd7b,2,sphere,6);
      }else block(-.738,top,.316,.521,.494,.57,wall);
      return;
    }
    const ridge=top+s*1.18;
    face([[-1.21,top,.895],[1.21,top,.895],[0,ridge,.895]],wall);
    face([[1.21,top,-.895],[-1.21,top,-.895],[0,ridge,-.895]],wall);
    for(const side of sides){
      const a=side*1.465;
      const roof=[[a,top-.162*s,1.088],[a,top-.162*s,-1.088],[0,ridge,-1.088],[0,ridge,1.088]];
      face(side>0?roof:roof.reverse(),accent);
      block(a,top-.28*s,0,.13,.142,2.189,oak);
      block(side*1.133,y,.916,.104,1.61,.09,oak);
    }
    block(.619,top,-.361,.38,1.318,.346,0x995748);
    block(.619,top+s*1.318,-.361,.47,.123,.424,0xf5c78e);
    block(0,top+.128*s,.919,.341,.32,.05,0xffac37,3);
  }
  // Small fishing boats rock together at their moorings. A single phase
  // per hull is read by the vertex shader so its mast never separates.
  function sailboat(x,z,yaw,s,i){
    if(ground(x,z)>sea-.34)return;
    const {block,face}=frame(x,z,yaw,s,i*2.163+1);
    const accent=[0xf96939,0x4491be,0xf8b936,0x2a9e8d][i%4];
    const y=a=>sea+a*s;
    block(0,y(-.07),0,1.966,.344,.68,0x805240);
    block(0,y(.128),0,2.111,.182,.744,0xffe6af);
    block(0,y(.244),0,.058,2.607,.06,0x914c38);
    const tip=[.041,y(2.615),0],a=[.041,y(.476),0],b=[1.082,y(.476),0],p=[.402,y(1.048),.19];
    for(const [u,v] of [[a,b],[b,tip],[tip,a]])face([u,v,p],0xfffbea,2,1,true);
    face([[-.04,y(.612),0],[-.962,y(.612),0],[-.04,y(2.19),0]],accent,2,1,true);
    face([[0,y(2.494),0],[0,y(2.876),0],[-.665,y(2.679),0]],accent,2,1,true);
    shade(x,z,1.72*s,1.129*s,.61);
    boats.push([x,z,1.47*s]);
  }
  function liner(x,z,yaw,s,phase){
    const {block,face}=frame(x,z,yaw,s,phase);
    const y=a=>sea+s*a;
    // Red waterline, a deep blue bow, stacked passenger decks and funnels.
    for(const [height,depth,tint] of [[-.15,.47,0xb9472e],[.31,.772,0x204d6a],[1.08,.19,0xffd394]]){
      block(0,y(height),0,7.7,depth,2.157,tint);
      for(const side of sides){
        const bow=[[3.85,y(height),1.079*side],[5.48,y(height),0],
          [5.48,y(height+depth),0],[3.85,y(height+depth),1.079*side]];
        face(side>0?bow:bow.reverse(),tint);
      }
    }
    face([[3.846,y(1.27),1.08],[5.48,y(1.27),0],[3.846,y(1.27),-1.08]],0xd29a61);
    for(let j=0;j<2;j++){
      const h=1.271+.589*j;
      block(.14*j,y(h),0,6.42-j*.81,.586,1.837-j*.291,0xfff4d4);
      for(const v of sides)for(let k=-5;k<=5;k++){
        block(k*(.55-j*.058)+.14*j,y(h+.17),v*(.931-.1455*j),.33,.267,.035,0x315677,3);
      }
    }
    for(const u of [-1.41,.579]){
      block(u,y(2.441),0,.784,1.087,.827,0xe15030);
      block(u,y(3.501),0,.814,.229,.888,0x263d50);
    }
    block(2.37,y(2.4),0,.049,1.627,.056,0x664630);
    face([[2.38,y(4.04),0],[2.38,y(3.599),0],[1.491,y(3.784),0]],0xf54430,2,1,true);
    shade(x,z,5.36*s,2.947*s,.52);
    boats.push([x,z,5.6*s]);
  }
  function beacon(x,z,s){
    const pole=[[1,0],[.98,1]],cap=[[1,0,.71],[1,.28],[.018,1]];
    lathe(x,sea-1.2,z,3.19*s,2.12*s,0xd1a879,2,hill,10);
    const y=sea-1.2+s*2.12;
    lathe(x,y-.176,z,s*2.04,.338,0x9bb353,2,grass,12);
    for(let i=0;i<5;i++)lathe(x,y+i*s*1.12,z,(1.14-.099*i)*s,s*1.13,
      i%2?0xe54a31:0xfff4d2,2,[[1,0],[.905,1]],12);
    lathe(x,y+s*5.6,z,s*1.043,s*.236,0x314e59,2,pole,12);
    lathe(x,y+s*5.823,z,s*.643,s*1.021,0xffcb6f,3,pole,12);
    lathe(x,y+s*6.81,z,s*.923,s*.845,0xcd4631,2,cap,12);
    lathe(x,y+s*7.521,z,s*.092,s*.413,0x785532,2,pole,6);
    shade(x,z,4.55*s,4.51*s,1);
    villages.push([x,z,s*3.5]);
  }
  function harbour(x,z,w,town){
    const yaw=atan2(-x,-z),{site,block}=frame(x,z,yaw,w);
    villages.push([x,z,w+1.02]);
    shade(x,z,w*1.612,w*1.561,1);
    if(!town){
      // Broken limestone headlands. The outcrops recede into the haze
      // instead of repeating the round, flat-topped village platforms.
      const pale=0xe3be8b,dark=0xba9971;
      const rift=[[1,0,.62],[.954,.35,.77],[.816,.72,.915],[.47,.88],[.29,1],[.01,.98]];
      for(let i=-2;i<=2;i++){
        const [a,b]=site(i*.336,.156*sin(i+z));
        const r=w*(.42+.197*random()),h=w*(.15+.273*random())*(1.21-.19*Math.abs(i));
        lathe(a,sea-1.11,b,r,h+1.11,i%2?pale:dark,2,rift,9,r*(.63+.57*random()));
        lathe(a,sea+h-.36,b,r*.486,.447,0x73a86a,2,grass,8,r*.459);
        for(let j=-1;j<=1;j++){
          const d=j*.114*r;
          lathe(a+d,sea+h-.161,b-d,r*(.107+.056*random()),w*(.079+.18*random()),
            (i+j)%2?0x1c775d:0x76a851,1,sphere,6);
        }
      }
      return;
    }
    lathe(x,sea-1.38,z,w,w*.59+1.38,0xdca66e,2,hill,17);
    const base=sea+.59*w;
    lathe(x,base-.37,z,w*.79,.47,0xc7c26e,2,grass,15);
    for(let i=0;i<12;i++){
      if(i===0)continue;
      const a=PI*2*i/12,r=w*(.15+.193*random());
      const [u,v]=site(.799*sin(a),.799*cos(a));
      lathe(u,sea-.89,v,r,r*1.741+.36,i%3?0xdfb17d:0xffdc9d,2,hill,8,r*.843);
    }
    // The dome sits on the highest terrace. Offset the lanes and shutters
    // to keep each cluster readable when it is only a few pixels across.
    const blue=0x2876ba;
    for(const [u,v,k,s,paint] of [[0,-.245,.352,.258,blue],[-.371,-.028,.148,.209,0x3b9db2],
      [.39,-.08,.077,.211,blue],[-.123,.265,0,.205,0x2e89ad],[.256,.317,-.059,.136,0xe47043]]){
      const [a,b]=site(u,v);
      if(k>0)block(u,base-.34,v,.594,k+.089,.488,0xe5bc8b);
      house(a,base+k*w,b,yaw+(random()-.5)*.47,w*s,paint,k>.3);
    }
    for(const side of sides){
      const [u,v]=site(side*.561,.12);
      lathe(u,base-.12,v,w*.057,w*.38,0x347653,1,sphere,7);
      for(let j=0;j<4;j++){
        const [a,b]=site(side*(.338+.067*j),.346-.043*j);
        lathe(a,base-.16,b,w*.091,w*.179,j%2?0x4e9d50:0xec6686,1,sphere,7);
      }
    }
    block(0,sea-.083,1.077,.169,.061,.748,0xb88146);
    for(const side of sides)for(const q of [.919,1.182,1.41])
      block(side*.081,sea-.245,q,.034,.147,.049,0x89573b);
    for(let j=0;j<8;j++)block(0,base-w*.085*(j+1),.511+.061*j,.182,.116,.077,0xf9d8a6);
  }
  if(coast){
    for(const [x,z,w,town] of [[49,-6,6.36,true],[-49,4,7.39,true],[11,-41,7.07,true],[-8,42,6.18,true],
      [-38,-36,7.7],[41,37,7.64],[-25,38,4.77],[54,-27,9.84],[9,52,8.15],[62,5,4.38],[-2,-35,3.58],
      [-56,-31,9.8],[36,-60,13.11],[-59,31,8.82],[-22,-62,13.11],[63,41,9.1]])
      harbour(x,z,w,town);
    beacon(-10.74,-33.8,1.14);
    beacon(12,34.61,1.21);
    beacon(43.57,15.15,1.32);
    liner(25.76,-36.44,.14,1.49,1.371);
    liner(-32.55,49.63,-.19,1.8,5.291);
    for(const [i,[x,z,s]] of [[42.87,2,1.3],[-43,-5,.91],[6.7,-30.6,1.04],[-2.31,33,1.14],
      [46,22,1.42],[-41.68,18,1.53],[24,-28,.94],[-45,11,.91],[4,40,1.18]].entries())
      sailboat(x,z,.27+PI*random(),s,i);
  }else{
    // The fork from the front gate joins both bends of the woodland lane.
    for(const [n,[x,z,s]] of [[-40.87,2,1.19],[-41.11,-1.92,.91],[36.19,-7,1.24],[41.85,-9.87,1.17],
      [-7.71,30.24,1.21],[-11.76,30.8,.97],[12,-28.66,1.21],[8,-32.88,.897],[18,26,1.24],
      [21.86,30.22,.938],[-44,14.6,1.41],[46.6,8.79,1.218]].entries()){
      const y=ground(x,z);
      shade(x,z,2.52*s,2.23*s,.91);
      villages.push([x,z,2.15*s]);
      house(x,y,z,atan2(-x,-z)+(random()-.5)*.691,s,[0xb03a27,0x277774,0xf49a34,0xe4602f][n%4]);
    }
  }
  return (x,z,r)=>[villages,boats].some(list=>list.some(([a,b,w])=>hypot(a-x,b-z)<w+r));
}
