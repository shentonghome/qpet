// Batched stationary toys share the colours and markings of their airborne forms.
const ivory='#fff1cf', blue='#328fc4', coral='#df5b60';
function paw(p,y,s){
  p.e(0,y,-.012*s,.038*s,.005,.029*s,ivory);
  for(const side of [-1,1]){
    p.e(side*.021*s,y,.002*s,.012*s,.005,.016*s,ivory);
    p.e(side*.008*s,y,.013*s,.014*s,.005,.018*s,ivory);
  }
}
export function makeProp(p,item){
  if(item.type==='fetchBall'){
    p.surface='fabric';
    p.e(0,.081,0,.16,.16,.16,coral,0,0,0,true);
    for(const side of [-1,1]){
      const line=[];
      for(let i=0;i<20;i++){
        const a=i*Math.PI/10,theta=.49+.34*Math.sin(a*2),r=.08*Math.cos(theta);
        line.push([r*Math.cos(a),.081+side*.08*Math.sin(theta),r*Math.sin(a)]);
      }
      p.cord(line,.004,ivory,true,28);
    }
    p.e(0,.157,0,.052,.012,.052,'#ffc047');
    paw(p,.163,.68);
  }else if(item.type==='fetchBird'){
    p.surface='fabric';
    p.e(0,.065,0,.156,.125,.108,'#f7ac45',0,0,0,true);
    p.e(.044,.103,0,.095,.093,.096,'#ffce65',0,0,0,true);
    p.e(.092,.098,0,.044,.02,.029,'#ec653d');
    p.cord([[.032,.14,0],[.022,.167,0],[.036,.18,0],[.044,.14,0]],.005,coral);
    for(const d of [-1,1]){
      p.e(-.092,.078,d*.014,.078,.028,.027,coral,0,0,-.48);
      p.e(-.015,.061,d*.049,.094,.052,.025,coral,0,0,-.3);
      for(const side of [-1,1])p.e(.054,.108,d*.047,.007,.018,.005,'#633d32',0,0,side*.78);
      for(let i=-2;i<=2;i++)p.e(-.012+i*.013,.044+.002*i*i,d*.059,.01,.004,.005,ivory);
    }
  }else if(item.type==='fetchDisc'){
    p.e(0,.031,0,.294,.054,.294,blue,0,0,0,true);
    p.ring(0,.026,0,.276,.276,.013,'#2c74a1');
    p.ring(0,.041,0,.267,.267,.0035,ivory);
    p.ring(0,.05,0,.208,.208,.004,'#ffc54e');
    p.e(0,.056,0,.128,.012,.128,'#f7ac38');
    paw(p,.062,1.5);
    for(let i=0;i<12;i++)p.e(.083*Math.cos(i*.524),.055,.083*Math.sin(i*.524),.013,.004,.013,ivory);
  }else if(item.type==='birdBowl'){
    p.surface='wood';
    p.c(0,.055,0,.45,.11,.45,'#ae6642',.82,28);
    p.c(0,.238,0,.16,.29,.16,'#df9e57',.8,18);
    p.ring(0,.16,0,.164,.164,.009,'#e5b258');
    p.surface='ceramic';
    p.c(0,.426,0,.245,.139,.245,'#62aeb4',2.32,40);
    p.ring(0,.494,0,.56,.56,.022,ivory);
    p.e(0,.496,0,.521,.02,.521,'#deaf6a');
    for(let i=0;i<39;i++){
      const r=Math.sqrt((i+1)/40)*.231,a=i*2.39996;
      p.e(Math.cos(a)*r,.502+(.235-r)*.09,Math.sin(a)*r,.056,.039,.042,
        ['#ffcd52','#f3a836',ivory][i%3],0,a);
    }
    for(const d of [-1,1])p.e(d*.279,.51,0,.086,.041,.035,'#e99369',0,0,d*.22);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      p.e(.233*Math.cos(a),.445,.233*Math.sin(a),.036,.039,.036,ivory);
    }
  }
}
