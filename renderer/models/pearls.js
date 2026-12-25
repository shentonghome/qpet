import * as T from '../three.js';

// Two graduated strands use a single draw call. Their centre follows the
// existing pendant joint, so changing outfits also takes the chain off.
function polish(gem) {
  return new T.ShaderMaterial({
    uniforms:{gem:{value:gem}},
    vertexShader:`
      varying vec3 n;
      void main(){
        vec4 p=vec4(position,1.);
        n=normalize(normalMatrix*normal);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 n;
      uniform bool gem;
      void main(){
        vec3 N=normalize(n);
        float d=clamp(dot(N,normalize(vec3(-.42,.77,.65))),0.,1.);
        float rim=pow(1.-abs(N.z),2.);
        float glint=pow(max(0.,dot(N,normalize(vec3(-.33,.47,.81)))),33.);
        vec3 pearl=mix(vec3(.39,.28,.33),vec3(1.,.985,.89),.21+.78*d);
        vec3 ruby=mix(vec3(.29,.003,.052),vec3(1.,.064,.218),.08+.8*d);
        ruby+=vec3(.72,.026,.105)*pow(max(0.,dot(N,normalize(vec3(.34,-.62,.74)))),7.);
        vec3 surface=gem?ruby:pearl;
        gl_FragColor=vec4(surface+vec3(.41,.35,.33)*rim+glint*.79,1.);
        #include <colorspace_fragment>
      }`
  });
}

export function pearlNecklace({mesh,oval,gold,tube,smoothMat},wear,bell) {
  const count=48;
  const geometry=new T.SphereGeometry(1,14,9);
  const material=polish(false);
  const pearls=new T.InstancedMesh(geometry,material,count+17);
  const matrix=new T.Matrix4();
  let index=0;
  for(let strand=0;strand<2;strand++){
    const end=strand?8:count-1;
    for(let i=strand?-8:0;i<=end;i++){
      const u=i*2*Math.PI/count;
      const k=Math.max(0,Math.cos(u));
      const r=.828+.014*strand;
      const drop=strand?.138*Math.cos(u*1.54):0;
      const size=(.055+.015*k)*(strand?.86:1);
      matrix.makeScale(size,size,size);
      matrix.setPosition(r*Math.sin(u),.064-.102*k*k-drop,(r+.025)*Math.cos(u));
      pearls.setMatrixAt(index++,matrix);
    }
  }
  pearls.computeBoundingSphere();
  wear.add(pearls);
  for(const dir of [-1,1]){
    const x=dir*.425;
    oval(wear,x,-.162,.764,.055,.062,.048,0xffb445,gold,16,12);
    oval(wear,x,-.166,.794,.039,.046,.036,0xec184b,smoothMat,16,12);
  }
  const border=Array.from({length:42},(_,i)=>{
    const a=i*Math.PI/21;
    return [.139*Math.sin(a)*(1-.34*Math.cos(a)),.179*Math.cos(a)-.033,.033];
  });
  tube(bell,border,.023,0xffc55a,gold,56,9,true);
  for(let i=0;i<border.length;i+=3){
    const [x,y,z]=border[i];
    oval(bell,x,y,z+.013,.021,.021,.021,0xffdc83,gold,10,7);
  }
  const cut=new T.SphereGeometry(1,10,6);
  const p=cut.attributes.position;
  for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(1-.34*p.getY(i)));
  const stone=mesh(bell,cut,polish(true),0,-.032,.022);
  stone.scale.set(.129,.175,.08);
  oval(bell,-.049,.021,.095,.014,.032,.01,0xffeced,smoothMat,14,9).rotation.z=-.47;
}
