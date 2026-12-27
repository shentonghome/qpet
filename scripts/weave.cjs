'use strict';
// Regenerate the seamless surface maps with node scripts/weave.cjs.
// RG are tangent-space normals, B is micro-colour. No third party inputs.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const size=256,pi=Math.PI*2;
const word=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b;};
function crc32(bytes){
  let sum=-1;
  for(const b of bytes){
    sum^=b;
    for(let k=0;k<8;k++)sum=(sum>>>1)^(sum&1?0xedb88320:0);
  }
  return ~sum;
}
function chunk(name,data=Buffer.alloc(0)){
  const block=Buffer.concat([Buffer.from(name),data]);
  return Buffer.concat([word(data.length),block,word(crc32(block))]);
}
function png(name,pixels){
  const scan=Buffer.alloc(size*size*3+size);
  for(let y=0;y<size;y++)pixels.copy(scan,y*(size*3+1)+1,y*size*3,(y+1)*size*3);
  fs.mkdirSync(path.resolve(__dirname,'../mobile/textures'),{recursive:true});
  fs.writeFileSync(path.resolve(__dirname,'../mobile/textures',name+'.png'),Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',Buffer.concat([word(size),word(size),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',zlib.deflateSync(scan,{level:9})),chunk('IEND')
  ]));
}
let seed=7361;
const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)-.5;
const mix=(x,a,b)=>a+x*(b-a);
function field(w,h=w){
  const source=Float32Array.from({length:w*h},noise),at=(x,y)=>source[(x+w*3)%w+w*((y+h*3)%h)];
  return (x,y)=>{
    x*=w;y*=h;
    const i=Math.floor(x),j=Math.floor(y),s=x-i,t=y-j;
    const a=s*s*(3-2*s),b=t*t*(3-2*t);
    return mix(b,mix(a,at(i,j),at(i+1,j)),mix(a,at(i,j+1),at(i+1,j+1)));
  };
}
function paint(id,relief,tone,brush){
  const values=[];
  const at=(x,y)=>values[(x+size)%size+size*((y+size)%size)];
  const p=Buffer.alloc(size*size*3),byte=v=>Math.round(Math.max(0,Math.min(255,v)));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)values.push(brush(x/size,y/size));
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(x+y*size)*3;
    let dx=(at(x-1,y)-at(x+1,y))*relief,dy=(at(x,y-1)-at(x,y+1))*relief;
    const k=126/Math.hypot(dx,dy,1);
    p[i]=byte(128+dx*k);p[i+1]=byte(128+dy*k);p[i+2]=byte(134+tone*at(x,y));
  }
  png(id,p);
}
const slow=field(3,6),bands=field(7,68),fine=field(12,172),grain=field(2,33);
const cloud=field(5),speckle=field(91),turf=field(34);
paint('oak',.59,71,(x,y)=>{
  const knot=(cx,cy)=>Math.exp(-59*(x-cx)**2-269*(y-cy)**2);
  const bend=.035*slow(x,y)+.021*knot(.68,.36)-.034*knot(.29,.76);
  const v=y+bend;
  const ring=Math.sin(pi*(17*v+.044*Math.cos(pi*x)))**7;
  return .43*ring+.44*bands(x,v)+.36*grain(x,v)+.39*fine(x,v)+.14*noise()-.32*knot(.68,.358);
});
paint('linen',.73,79,(x,y)=>{
  const u=x*32*pi,v=y*32*pi;
  const a=Math.sin(u+.11*Math.sin(v)),b=Math.sin(v+.135*Math.sin(u));
  const warp=(1+Math.sin(u/2)*Math.sin(v/2))*.5;
  return .53*mix(warp,a,b)+.17*Math.cos(u+v)+.28*noise()+.19*speckle(x,y);
});
paint('glaze',.63,78,(x,y)=>{
  const r=noise();
  return .14*speckle(x,y)+.06*r+.18*cloud(x,y)-(r>.495?.96:0);
});
paint('grass',.96,104,(x,y)=>{
  const v=y+.053*Math.sin(x*pi);
  return .81*turf(x,v)+.34*speckle(x,v)+.61*cloud(x,y)+.22*noise();
});

// Limestone with soft mineral clouds and small chipped pores, and the
// short, uneven loops of a brushed cushion. Tileable at every mip level.
const marble=field(9),crystal=field(54),loop=field(62),fluff=field(115),flow=field(24);
paint('limestone',1.16,92,(x,y)=>{
  const u=x+.057*cloud(x,y),v=y+.057*marble(x,y);
  const vein=Math.sin(pi*(u*3+v+marble(u,v)*.46));
  const fissure=Math.exp(-vein*vein*130),pore=noise();
  return .41*cloud(x,y)+.32*marble(u,v)+.33*crystal(x,y)+.36*speckle(u,v)-.16*fissure+
    (pore<-.484?-.46:.131*pore);
});
paint('boucle',.83,64,(x,y)=>{
  const u=x+.014*flow(x,y),v=y+.014*flow(y,x);
  const tuft=loop(u,v);
  return .55*Math.sin(6*tuft)+.24*fluff(u,v)+.123*flow(y,x)+.18*noise();
});
