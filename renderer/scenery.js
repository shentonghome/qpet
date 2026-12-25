import * as T from './three.js';
import { group, bead, glow, star, stem } from './miniatures.js';
import { TAU, smooth } from './math.js';

// One illustrated place, a physical souvenir and a local instrumental theme
// for each companion. No network requests or image sequences.
export const places = {
  siamese: { title:'泰国王宫', alt:'曼谷的金塔、重檐与盛开的鸡蛋花', music:'theme_siamese',
    leaf:0x328570, rim:0xffc353, petals:[0xffac3c,0xfff7e5], tint:'#f6dfbc' },
  british: { title:'英伦宫苑', alt:'英式宫殿前的金门和玫瑰拱廊', music:'theme_british',
    leaf:0x70845f, rim:0xffd09a, petals:[0xc64c7d,0xffd0c9], tint:'#e4e5f5' },
  orange: { title:'江南花田', alt:'中国乡村的油菜花田、白墙黛瓦与小石桥', music:'theme_orange',
    leaf:0x6a982d, rim:0xffb928, petals:[0xff9918,0xfff263], tint:'#ffebba' },
  american: { title:'美洲牧场', alt:'美国农场的红谷仓、风车、向日葵和牧草', music:'theme_american',
    leaf:0x568438, rim:0xffc948, petals:[0xe57b17,0xffef65], tint:'#e3f4d5' },
  husky: { title:'极光雪谷', alt:'雪谷里点灯的小木屋和天空中的极光', music:'theme_husky',
    leaf:0x549ccc, rim:0x98f2ff, petals:[0x95d9fe,0xf3fcff], tint:'#d4e8fa' },
  golden: { title:'高地湖畔', alt:'苏格兰高地的湖水、城堡和石墙边的石楠花', music:'theme_golden',
    leaf:0x93813e, rim:0xffb44b, petals:[0xc35122,0xffce68], tint:'#ffe9bf' },
  calico: { title:'海边风铃', alt:'山茶花下的玻璃风铃，远处是一座红白灯塔', music:'theme_calico',
    leaf:0x629465, rim:0xffbf64, petals:[0xcc3d43,0xff9294], tint:'#ffdedb' },
  tuxedo: { title:'月光书店', alt:'弯月下的深蓝色书店，小小的望远镜指向天空', music:'theme_tuxedo',
    leaf:0x7d7bbb, rim:0xffd375, petals:[0x5671bc,0xffeabd], tint:'#dadbf6' },
  ragdoll: { title:'云上花房', alt:'清晨的玻璃花房，云雾和紫色绣球', music:'theme_ragdoll',
    leaf:0x789d94, rim:0xffdfff, petals:[0x9687e2,0xffdcfe], tint:'#efe4fa' },
  devon: { title:'风车海岬', alt:'德文郡海岸旁的茅草小屋和纸风车', music:'theme_devon',
    leaf:0x799841, rim:0xffcf92, petals:[0xe38550,0xffd355], tint:'#f9e3c7' },
  bichon: { title:'奶油甜点铺', alt:'粉白色遮阳篷下的马卡龙和可颂', music:'theme_bichon',
    leaf:0x689352, rim:0xffbd8f, petals:[0xf7958e,0xfff8e5], tint:'#ffe4df' },
  collie: { title:'牧羊山谷', alt:'石屋、木栅栏和苏格兰山坡上一望无际的草场', music:'theme_collie',
    leaf:0x6e983d, rim:0xf6cd79, petals:[0x956bb5,0xf7dcf7], tint:'#e4ebcd' },
  samoyed: { title:'初雪营地', alt:'雪松间的小帐篷和冰湖，木雪橇里一张红毯', music:'theme_samoyed',
    leaf:0x4772ac, rim:0xffe2a4, petals:[0x94bde5,0xfffafa], tint:'#e2eafa' },
  shiba: { title:'枫叶茶庭', alt:'茶屋、石灯笼与小桥，枫树梢掠过秋风', music:'theme_shiba',
    leaf:0xb9642a, rim:0xffb165, petals:[0xc64d1d,0xffbd54], tint:'#ffe0bf' },
  yorkie: { title:'丝带小镇', alt:'约克郡的玫瑰小街，大蝴蝶结装点的丝带店', music:'theme_yorkie',
    leaf:0x6c8c48, rim:0xffdda1, petals:[0xbd335a,0xffb0bf], tint:'#f8d6e2' }
};

let art;
export async function preparePlace(breed) {
  if (typeof Image === 'undefined' || !Object.hasOwn(places,breed)) return;
  if (art?.breed === breed) return art.ready;
  const image = new Image();
  image.src = new URL('./places/'+breed+'.webp',import.meta.url).href;
  art = {breed,image,ready:image.decode().catch(()=>{})};
  return art.ready;
}

function backdrop(parent, breed, night) {
  if (typeof document === 'undefined') return;
  preparePlace(breed);
  const {image,ready} = art;
  const texture = new T.Texture(image);
  if (image.complete && image.naturalWidth) texture.needsUpdate = true;
  else ready.then(()=>{ if (image.naturalWidth) texture.needsUpdate=true; });
  texture.colorSpace = T.SRGBColorSpace;
  const mat = new T.ShaderMaterial({
    uniforms: {
      photo:{ value:texture }, alpha:{value:0},
      night:{value:night ? 1 : 0}, light:{value:new T.Color(places[breed].rim)}
    },
    transparent:true, depthWrite:false, toneMapped:false,
    vertexShader:`varying vec2 point;
      void main() {
        point=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 point;
      uniform float alpha,night;
      uniform vec3 light;
      uniform sampler2D photo;
      void main() {
        vec2 q=point*2.-1.;
        // Fade to completely clear at the silhouette, including on narrow tablets.
        float r=length(vec2(q.x*(1.-.08*q.y),q.y*1.18));
        float matte=1.-smoothstep(.54, .987, r);
        vec3 rgb=texture2D(photo,vec2(point.x,point.y*.965+.035)).rgb;
        rgb=mix(rgb,light,.09*smoothstep(.5,1.,r));
        rgb*=mix(vec3(1.),vec3(.29,.39,.67),night);
        gl_FragColor=vec4(rgb,alpha*matte);
        #include <colorspace_fragment>
      }`
  });
  mat.userData.level=night ? 0.52 : 0.83;
  mat.addEventListener('dispose',()=>texture.dispose());
  const frame = new T.Mesh(new T.PlaneGeometry(2.27,2.84),mat);
  frame.name='home-'+breed;
  frame.position.set(0,-0.087,-0.546);
  frame.renderOrder=-40;
  parent.add(frame);
}

const {sin,cos} = Math;
function flake(p) {
  for (let i=0; i<6; i++) {
    const ray=group(p);
    ray.rotation.z=i*TAU/6;
    bead(ray,[0x88ceff,0xffffff],0,0.49,0,0.066,0.51,0.048);
    for (const sign of [-1,1])
      bead(ray,0xe2f9ff,0.116*sign,0.616,0,0.05,0.196,0.047).rotation.z=-sign*0.811;
  }
  bead(p,0xffffff,0,0,0,0.175);
}
function maple(p, tones) {
  for(let k=-2; k<=2; k++) {
    const angle = k*0.677;
    const len = 0.56-Math.abs(k)*0.068;
    bead(p,tones,sin(angle)*len*0.79,cos(angle)*len*0.81,k*0.025,0.218,len,0.08,v => {
      v.x*=1-0.83*Math.max(0,v.y);
      v.z+=v.y*v.y*0.62;
    }).rotation.z=-angle;
  }
  stem(p,0x945329,[[0,0.31,0.056],[0,-0.2],[0.18,-0.63]],0.039);
}
function blossom(p,breed,colors) {
  const rose=['british','yorkie','calico'].includes(breed), farm=breed==='american';
  const count=rose?8:farm?12:breed==='orange'?4:5;
  for(let i=0; i<count; i++) {
    const a = i*TAU/count;
    const petal = bead(p,colors,0.535*sin(a),0.535*cos(a),0,
      farm?0.154:rose?0.316:0.358,0.506,0.112,v=>{
        v.x*=1+0.25*v.y;
        v.z+=v.y*v.y*0.8;
      });
    petal.rotation.set(rose?-0.34:0.087,0.107,-a+0.18);
  }
  if (rose) for (let i=0;i<5;i++) {
    const a=i*TAU/5;
    bead(p,[0xde5983,0xff9d92],0.287*sin(a),0.287*cos(a),0.173,0.199,0.324,0.123).rotation.z=-a+0.39;
  }
  bead(p,farm?[0x85452a,0xd88632]:[0xff8a0e,0xffdf49],0,0,0.187,farm?0.427:0.23,farm?0.427:0.237,0.162);
}
function token(parent,breed,x,y,r,side) {
  const flower = group(parent,x,y,0.116);
  flower.scale.setScalar(r);
  const colors=places[breed];
  if (breed==='husky'||breed==='samoyed') flake(flower);
  else if (breed==='golden'||breed==='shiba') maple(flower,colors.petals);
  else if (breed==='tuxedo') {
    star(flower,0,0,1.03,colors.rim);
    stem(flower,0xfcd281,[[-.83,.27],[-.73,-.28],[0,-.8],[.79,-.44],[.84,.36]],.031);
  } else if (breed==='devon') {
    for(let i=0;i<4;i++){
      const blade=group(flower);
      blade.rotation.z=i*TAU/4;
      bead(blade,[i%2?0x408dbc:0xff8869,0xffeaac],.15,.51,0,.283,.565,.184,
        v=>{v.x+=v.y*.45;v.z+=v.x*v.y;});
    }
    bead(flower,0xffbc3a,0,0,.221,.2,.2,.2);
  } else if (breed==='bichon') {
    for(let i=-1;i<=1;i++)bead(flower,i===0?0xfff2db:side===1?colors.petals:[0xa07cca,0xffd5fb],
      0,.249*i,0,.951,i===0?.106:.3,.946);
  } else if (breed==='ragdoll') {
    for(let i=0;i<5;i++){
      const piece=group(flower,.47*sin(i*TAU/5),.47*cos(i*TAU/5),i*.038);
      piece.scale.setScalar(.539);
      blossom(piece,breed,colors.petals);
    }
  }
  else {
    for(let k=0;k<2;k++) {
      const leaf = bead(flower,[colors.leaf,0xb8d771],side*(0.6-k*1.1),-0.487,-0.286,
        0.35,0.872,0.13,v=>{v.x*=1-0.69*Math.abs(v.y);v.z+=0.53*v.y*v.y;});
      leaf.rotation.z=side*(k ? -0.387 : 0.857);
    }
    blossom(flower,breed,colors.petals);
  }
  glow(parent,colors.rim,x,y,-0.107,r*4.6,r*4.6,0.35);
  return flower;
}

// Small Thai brass ornaments hang from two curved chains; their swing is
// independent of the falling frangipani and of the pet's collar.
function garland(layer,side) {
  const strand = group(layer,side*0.845,0.827,-0.041);
  stem(strand,0xfbd373,[[0,0],[-0.037*side,-0.129],[0,-0.244]],0.006);
  for (let j=0;j<3;j++)
    bead(strand,j===1?0x38a492:0xffdc83,0,-0.234-j*0.034,0,0.017,0.021,0.015);
  const lotus=group(strand,0,-0.346);
  for(let k=-2;k<=2;k++) {
    bead(lotus,[0xb37517,0xffeb8c],k*0.025,0.018-Math.abs(k)*0.018,0.013*Math.abs(k),
      0.021,0.063,0.019).rotation.z=-k*0.48;
  }
  bead(lotus,[0xffb34a,0xfffaab],0,-0.057,0.052,0.021,0.033,0.02);
  glow(lotus,0xffcb7c,0,0,-0.02,0.277,0.319,0.57);
  return strand;
}

export function scenery(layer, breed, {welcome=false,stage=false}={}) {
  const {rim,petals}=places[breed];
  if (!welcome) backdrop(layer,breed,stage);
  const accents=[], drifts=[], chains=[], glints=[];
  const frosty=breed==='husky'||breed==='samoyed';
  for (const side of [-1,1]) {
    const y=side>0 ? -0.544 : -0.638;
    accents.push(token(layer,breed,0.735*side,y,side>0 ? 0.112 : 0.137,side));
    if (breed==='siamese') chains.push(garland(layer,side));
    if (frosty) glow(layer,side>0 ? 0x4cffe2:0xbf94ff,side*0.33,0.526,-0.476,1.33,0.46,0.24)
      .rotation.z=0.475*side;
    for(let i=0;i<3;i++) {
      const x=side*(0.49+0.121*i), y=0.678-0.128*i-0.166*(side<0);
      const jewel=star(layer,x,y,i===1?0.045:0.023,rim);
      const light=glow(layer,rim,x,y,-0.069,0.22,0.22,0.53);
      glints.push({jewel,light,y});
    }
  }
  for (let i=0;i<(frosty?21:11);i++) {
    const r=0.016+0.01*cos(i*5.823);
    const obj=bead(layer,petals,0,0,0.03+i*0.01,r,frosty?r:1.72*r,0.46*r);
    obj.material.userData.level=0.88;
    drifts.push({obj,r});
  }
  return t=>{
    accents.forEach((o,i)=>{
      o.rotation.set(0.13+0.2*sin(0.86*t+i),0.17*cos(t+i),breed==='devon'?t*1.721:frosty?t*0.19:0.319*sin(i+1.182*t));
    });
    chains.forEach((o,i)=>{o.rotation.z=0.134*sin(t*1.581+i);});
    glints.forEach(({jewel,light,y},i)=>{
      const s=t*2.27+2.05*i;
      jewel.position.y=light.position.y=y+0.04*sin(s*0.44);
      jewel.scale.setScalar((i%3===1?0.051:0.029)*(0.75+0.24*cos(s)));
      jewel.rotation.z=0.35*sin(s*0.54);
      light.scale.setScalar(0.79+0.31*cos(s));
    });
    drifts.forEach(({obj,r},i)=>{
      const u=(i*0.3819+t*(0.091+0.027*cos(i)))%1;
      const v=smooth(0,0.18,u)*smooth(1,0.764,u);
      obj.position.set((i%2?1:-1)*(0.37+0.435*Math.abs(sin(i*1.28+u*3))+0.093*cos(t+i)),0.94-1.796*u,0.01+i*0.01);
      obj.scale.set(r*v,(frosty?r:r*1.76)*v,0.473*r*v);
      obj.rotation.set(i+t*0.51,i*0.35+t,cos(t*0.84+i*0.536)*1.397);
    });
  };
}
