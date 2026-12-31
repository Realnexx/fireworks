import * as THREE from 'three';
import { mediaURL } from '../media.js';

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=vec4(position.xy,1.,1.);
  }
`;
const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D bay;
  uniform float loaded, now, aspect, brightness;
  uniform vec4 flash[5];
  uniform vec3 shade[5];
  uniform vec2 offset;
  float hash(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  vec3 city(vec2 uv) {
    float h=uv.y-.124;
    vec3 sky=mix(vec3(.075,.042,.32),vec3(.001,.002,.018),smoothstep(0.,.6,h));
    vec2 q=uv*vec2(88.,110.);
    float height=hash(vec2(floor(q.x),.7))*.142+.025;
    if (h<height) {
      float lights=step(.78,hash(floor(q*vec2(3.,1.))));
      sky=vec3(.002,.004,.027)+lights*step(.55,fract(q.x*3.))*step(.62,fract(q.y))*vec3(.72,.46,.18);
    }
    if(h<0.) sky=vec3(.003,.006,.049);
    return sky;
  }
  float stars(vec2 p, float freq) {
    vec2 grid=p*freq, cell=floor(grid), f=fract(grid)-.5;
    float n=hash(cell);
    vec2 q=f+vec2(hash(cell+19.),hash(cell+53.))*.76-.38;
    float d=length(q);
    float twinkle=.64+.33*sin(n*4923.+now*(1.+n*3.));
    float r=.013+.025*hash(cell+6.);
    float spark=exp(-d*d/(r*r))+.023*exp(-d*d*130.);
    if(n>.995) spark+=.42*exp(-min(abs(q.x),abs(q.y))*95.-d*10.);
    return step(.745,n)*spark*twinkle;
  }
  void main(){
    vec2 uv=vUv;
    // Retain both shores on wide viewports. On phones frame the ferris wheel.
    float span=clamp(aspect/1.52,.38,1.);
    vec2 back=vec2(uv.x*span+(1.-span)*.904,uv.y);
    vec3 col=loaded>.5?texture2D(bay,back).rgb:city(back);
    vec2 p=(uv+offset)*vec2(aspect,1.);
    float star=stars(p,39.)*.65+stars(p,18.)*.73;
    col+=vec3(.54,.69,1.)*star*smoothstep(.23,.36,uv.y);
    float horizon=exp(-pow(abs((uv.y-.24)*10.),2.));
    col+=vec3(.006,.01,.035)*horizon;
    col*=brightness;
    float grain=hash(floor(uv*vec2(124.,570.))+floor(now*13.));
    for(int i=0;i<5;i++){
      vec2 d=(uv-flash[i].xy)*vec2(aspect,1.);
      float dt=now-flash[i].z;
      float intensity=exp(-dt*2.75)*flash[i].w;
      vec3 glow=shade[i]*intensity;
      col+=glow*(.079*exp(-dot(d,d)*21.)+.31*exp(-dot(d,d)*166.));
      if(uv.y<.124) {
        float row=hash(vec2(floor(uv.y*610.),float(i)));
        float ripple=sin(uv.y*930.+now*3.)*.017+(grain-.5)*.05+(row-.5)*.081;
        float glint=exp(-abs(d.x+ripple)*24.)*pow(grain,3.);
        float spread=exp(-abs(d.x+ripple)*7.)*.14;
        float shine=flash[i].w*exp(-dt*1.52)*(.55+row);
        col+=shade[i]*shine*(glint*1.21+spread);
      }
    }
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }
`;
export class Environment {
  constructor(scene) {
    this.slot = 0;
    this.flash = Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 0, 0));
    this.sources = this.flash.map(() => new THREE.Vector3());
    this.projected = new THREE.Vector3();
    this.shade = Array.from({ length: 5 }, () => new THREE.Color());
    const tex = (this.tex = new THREE.TextureLoader().load(mediaURL('assets/images/manila.png'), () => {
      if (!this.closed) this.uniforms.loaded.value = 1;
      else tex.dispose();
    }));
    tex.colorSpace = THREE.SRGBColorSpace;
    this.uniforms = {
      bay: { value: tex },
      loaded: { value: 0 },
      now: { value: 0 },
      aspect: { value: 1 },
      brightness: { value: 1 },
      flash: { value: this.flash },
      shade: { value: this.shade },
      offset: { value: new THREE.Vector2() },
    };
    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: this.uniforms,
        depthWrite: false,
        depthTest: false,
      }),
    );
    quad.frustumCulled = false;
    quad.renderOrder = -5;
    scene.add(quad);
  }
  light(p, c, power, time) {
    this.sources[this.slot].copy(p);
    this.flash[this.slot].set(0, 0, time, power);
    this.shade[this.slot].set(c);
    this.slot = (this.slot + 1) % this.flash.length;
  }
  update(time, camera, brightness) {
    // Follow each burst as the camera orbits, including its reflection.
    for (let i = 0; i < this.flash.length; i++) {
      const light = this.flash[i];
      if (!light.w) continue;
      if (time - light.z > 4) {
        light.w = 0;
        continue;
      }
      const pos = this.projected.copy(this.sources[i]).project(camera);
      light.x = pos.x * 0.5 + 0.5;
      light.y = pos.y * 0.5 + 0.5;
    }
    this.uniforms.now.value = time;
    this.uniforms.aspect.value = camera.aspect;
    this.uniforms.brightness.value = brightness;
    this.uniforms.offset.value.set(camera.position.x * 0.002, camera.position.y * 0.002);
  }
  dispose() {
    this.closed = true;
    this.tex.dispose();
  }
}
