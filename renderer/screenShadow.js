import * as T from './three.js';

// A soft shadow on the screen behind the pet. Reuse the rendered silhouette
// (including moving fur, whiskers and props) without drawing the rig twice.
const vertexShader = `
 varying vec2 vUv;
 void main(){
   vUv=uv;
   gl_Position=vec4(position.xy,0.,1.);
 }`;

const blur = `
 varying vec2 vUv;
 uniform sampler2D image;
 uniform vec2 stepUV;
 void main(){
   float sum=0.;
   for(int i=-6;i<=6;i++){
     float t=float(i)*.4;
     vec2 uv=vUv+stepUV*t;
     #ifdef SILHOUETTE
       // Suppress translucent ground shadows before filtering.
       float coverage=smoothstep(.53,.96,texture2D(image,uv).a);
     #else
       float coverage=texture2D(image,uv).r;
     #endif
     sum+=exp(-.5*t*t)*coverage;
   }
   gl_FragColor=vec4(vec3(sum*.16124),1.);
 }`;

const project = `
 varying vec2 vUv;
 uniform sampler2D image;
 uniform vec2 size;
 uniform float strength;
 void main(){
   // The key light is above and left. Let the cast shadow meet the
   // existing contact shadow near the feet and separate at the ears.
   vec2 xy=vUv*size;
   float height=smoothstep(.12,.68,vUv.y);
   vec2 offset=mix(vec2(7.,-6.),vec2(19.,-21.),height);
   vec2 uv=(xy-offset)/size;
   vec2 margin=min(xy,size-xy);
   float feather=smoothstep(0.,14.,min(margin.x,margin.y));
   float alpha=strength*texture2D(image,uv).r*feather*smoothstep(.095,.24,vUv.y);
   alpha*=smoothstep(0.,.04,min(uv.x,1.-uv.y));
   gl_FragColor=vec4(vec3(.103,.086,.144)*alpha,alpha);
 }`;

// Use the depth buffer that already contains the pet and the balcony.
// Leave the focal plane (bird, feet, corn) untouched. A single colour copy
// feeds both defocus passes, even on a small transparent Android surface.
function defocus(depthFunc) {
  return new T.ShaderMaterial({
    uniforms:{image:{value:null},offset:{value:new T.Vector2()},z:{value:0}},
    vertexShader:`varying vec2 vUv;
      uniform float z;
      void main(){vUv=uv;gl_Position=vec4(position.xy,z,1.);}`,
    fragmentShader:`varying vec2 vUv;
      uniform sampler2D image;
      uniform vec2 offset;
      void main(){
        vec4 col=texture2D(image,vUv);
        float mass=1.;
        vec2 ray=vec2(.911,.412);
        for(int i=1;i<23;i++){
          float r=float(i)/23.;
          float weight=1.-.73*r;
          ray=mat2(-.7374,.6755,-.6755,-.7374)*ray;
          col+=weight*texture2D(image,vUv+ray*sqrt(r)*offset);
          mass+=weight;
        }
        gl_FragColor=col/mass;
      }`,
    depthFunc,depthTest:true,depthWrite:false,toneMapped:false
  });
}

export class ScreenShadow {
  constructor(renderer) {
    this.renderer = renderer;
    this.origin = new T.Vector2();
    this.camera = new T.Camera();
    this.size = new T.Vector2();
    const buffer = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.horizontal = buffer();
    this.vertical = buffer();
    const pass = (image, defines = {}) =>
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader: blur,
        defines,
        depthTest: false,
        depthWrite: false,
        uniforms: { image: { value: image }, stepUV: { value: new T.Vector2() } }
      });
    this.lens=[defocus(T.GreaterDepth),defocus(T.LessDepth)];
    this.across = pass(null, { SILHOUETTE: 1 });
    this.down = pass(this.horizontal.texture);
    this.under = new T.ShaderMaterial({
      vertexShader,
      fragmentShader: project,
      uniforms: { image: { value: this.vertical.texture }, size: { value: this.size }, strength: { value: 0 } },
      depthTest: false,
      depthWrite: false,
      transparent: true,
      // Premultiplied "destination over": keep the antialiased scene intact.
      blending: T.CustomBlending,
      blendSrc: T.OneMinusDstAlphaFactor,
      blendDst: T.OneFactor
    });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.across);
    this.quad.frustumCulled = false;
    this.resize();
  }

  resize() {
    const r = this.renderer;
    r.getSize(this.size);
    const { width, height } = r.domElement;
    if (this.frame?.image.width !== width || this.frame.image.height !== height) {
      this.frame?.dispose();
      this.frame = new T.FramebufferTexture(width, height);
      this.frame.magFilter = this.frame.minFilter = T.LinearFilter;
      this.across.uniforms.image.value = this.frame;
    }
    // Work at half logical resolution, independent of the display DPI.
    const w = Math.ceil(this.size.x / 2),
      h = Math.ceil(this.size.y / 2);
    this.horizontal.setSize(w, h);
    this.vertical.setSize(w, h);
    this.across.uniforms.stepUV.value.set(8.8 / this.size.x, 0);
    this.down.uniforms.stepUV.value.set(0, 8.8 / this.size.y);
  }

  draw(pose,camera) {
    const r = this.renderer;
    r.copyFramebufferToTexture(this.origin, this.frame);
    this.under.uniforms.strength.value = 0.325 * (1 - 0.74 * (pose?.closeUp || 0));
    const auto = r.autoClear;
    r.autoClear = false;
    try {
      const focus=camera?.userData.focus;
      if(focus?.amount>.003){
        const proj=camera.projectionMatrix.elements;
        for(const [i,mat] of this.lens.entries()){
          const d=i===0?focus.near:focus.far;
          const radius=(i===0?.021:.012)*focus.amount*Math.min(this.size.x,this.size.y);
          mat.uniforms.image.value=this.frame;
          mat.uniforms.z.value=-proj[10]+proj[14]/d;
          mat.uniforms.offset.value.set(radius/this.size.x,radius/this.size.y);
          this.quad.material=mat;
          r.render(this.quad,this.camera);
        }
      }
      this.quad.material = this.across;
      r.setRenderTarget(this.horizontal);
      r.render(this.quad, this.camera);
      this.quad.material = this.down;
      r.setRenderTarget(this.vertical);
      r.render(this.quad, this.camera);
      this.quad.material = this.under;
      r.setRenderTarget(null);
      r.render(this.quad, this.camera);
    } finally {
      if (r.getRenderTarget()) r.setRenderTarget(null);
      r.autoClear = auto;
    }
  }

  park(){
    if(!this.frame)return;
    this.frame.dispose();
    this.frame=null;
    this.across.uniforms.image.value=null;
    for(const mat of this.lens)mat.uniforms.image.value=null;
    this.horizontal.setSize(1,1);
    this.vertical.setSize(1,1);
  }

  dispose() {
    this.frame?.dispose();
    this.horizontal.dispose();
    this.vertical.dispose();
    for(const mat of this.lens)mat.dispose();
    this.across.dispose();
    this.down.dispose();
    this.under.dispose();
    this.quad.geometry.dispose();
  }
}
