import * as THREE from 'three';

const vertexShader = /* glsl */ `
  attribute vec4 origin, speed, physics, hot, cold, motion;
  uniform float now, scale, samples, pixels;
  varying vec3 tint;
  varying vec4 beam;
  varying float light, kind, tip;
  float random(float x) {return fract(sin(x*43.14)*4729.68);}
  mat2 turn(float a) {
    float c=cos(a), s=sin(a);
    return mat2(c,s,-s,c);
  }
  void main(){
    float f=position.x/max(1.,samples-1.);
    float age=now-origin.w, life=speed.w, drag=physics.y;
    kind=cold.a;
    float tailTime=min(age,physics.w);
    float t=age-f*tailTime;
    if(t<0. || t>life || (f>0. && physics.w==0.)){
      gl_Position=vec4(3.,3.,3.,1.); gl_PointSize=1.; return;
    }
    float k=(1.-exp(-drag*t))/drag, seed=hot.a;
    float noise=random(seed+position.x);
    vec3 v=speed.xyz;
    // Spin slows with air drag. Gravity always acts in world space.
    if(dot(motion.xyz,motion.xyz)>0.){
      v.xz=turn(motion.x*k)*v.xz;
      v.yz=turn(motion.y*k)*v.yz;
      v.xy=turn(motion.z*k)*v.xy;
    }
    vec3 p=origin.xyz+v*k;
    p.y-=physics.z*(t-k)/drag;
    if(kind==1.){
      float q=t/life;
      p.xz+=vec2(sin(12.56637*q),cos(12.56637*q))*motion.w*sin(3.141593*q);
    }
    // Cooling debris separates from the bright leading star.
    float drift=f*f*(.08+.68*noise)*(kind==1.?1.75:1.);
    p.xy+=drift*vec2(noise-.5,random(seed-position.x*1.9)-.5);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float u=clamp(age/life,0.,1.);
    float fall=1.-smoothstep(.40,1.,u);
    float blink=sin(seed*255.+now*(13.+mod(seed,17.)));
    float glitter=smoothstep(.63,1.,blink)*smoothstep(.36,.89,u);
    float depth=max(2.,-mv.z);
    float perspective=clamp(100./depth,.46,2.4);
    tip=1.-step(.001,f);
    float size=physics.x*perspective*scale;
    float cool=clamp(smoothstep(.28,1.,u)*.95+.27*f,0.,1.);
    tint=mix(hot.rgb,cold.rgb,cool);
    float tail=pow(1.-f,1.48)*(.33+noise*.65);
    light=fall*(tail+tip*(1.44+glitter*3.1))*(.9+.1*blink);
    light*=.09+.91*smoothstep(.015,.3,age);
    float point=size*(.57-.31*f+tip*(.78+glitter*.58));
    if(kind==1.){
      light=(1.-f)*(.38+noise+.95*tip)*(1.-smoothstep(life,life+physics.w,age));
      point=size*(.49+tip*.91);
      tint=mix(hot.rgb,cold.rgb,f);
    }else if(kind==2.){
      light=.049*smoothstep(0.,.13,u)*pow(1.-u,1.55);
      point=size*(.48+u*1.17);
      tint=mix(hot.rgb,cold.rgb,smoothstep(.05,.57,u));
    }else if(kind==3.){
      // Short-lived flare at the break, followed by a smaller luminous core.
      light=1.3*exp(-5.7*u);
      point=size*(.63+.62*u);
    }else if(kind==4.){
      light=fall*(1.1+1.9*glitter)*(.82+.18*blink);
      point=size*(1.12+.4*glitter);
    }
    // Stretch each trail sample along projected velocity. This closes gaps
    // on fast launches without multiplying the particle or draw count.
    float stretch=1.;
    vec2 axis=vec2(1.,0.);
    if(f>0. && kind<2.){
      vec3 velocity=v*(1.-k*drag);
      velocity.y-=physics.z*k;
      vec3 eyeV=mat3(modelViewMatrix)*velocity;
      vec2 tangent=(eyeV.xy+mv.xy*(eyeV.z/depth))*vec2(1.,-1.);
      float len=length(tangent);
      axis=tangent/max(.001,len);
      float gap=len*pixels*tailTime/(depth*max(1.,samples-1.));
      stretch=clamp(2.85*gap/max(point,1.5),1.,4.6);
      light*=mix(1.,.53,smoothstep(1.,4.,stretch));
    }
    beam=vec4(axis,stretch,seed);
    gl_PointSize=clamp(point*stretch,1.55,250.);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 tint;
  varying vec4 beam;
  varying float light,kind,tip;
  float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float cloud(vec2 p){
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    if(beam.z>1.) p=vec2(dot(p,beam.xy),dot(p,vec2(-beam.y,beam.x))*beam.z);
    float r=dot(p,p);
    if(r>1.) discard;
    float halo=exp(-4.8*r);
    vec3 c;
    if(kind==2.){
      vec2 q=p*3.2+beam.w;
      float wisps=cloud(q)*.62+cloud(q*2.6)*.38;
      c=tint*halo*(.16+1.9*smoothstep(.22,.81,wisps));
    }else if(kind==3.){
      c=tint*(halo*.32+exp(-38.*r)*1.4)+vec3(1.,.91,.74)*exp(-145.*r)*2.;
    }else{
      float core=exp(-17.*r);
      c=tint*(core*1.83+halo*.28)+vec3(1.,.91,.78)*tip*.73*exp(-46.*r);
    }
    gl_FragColor=vec4(c,light*(1.-smoothstep(.72,1.,r)));
    #include <colorspace_fragment>
  }
`;
const colors = new Map();
function color(hex) {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex));
  return colors.get(hex);
}

// A dense reusable typed-array pool. Only creation and reclamation change GPU data.
export class ParticlePool {
  constructor(scene, capacity, samples) {
    this.capacity = capacity;
    this.limit = capacity;
    this.count = 0;
    this.expiry = new Float32Array(capacity);
    this.samples = samples;
    const geometry = (this.geometry = new THREE.InstancedBufferGeometry());
    const indices = new Float32Array(samples * 3);
    for (let i = 0; i < samples; i++) indices[3 * i] = i;
    geometry.setAttribute('position', new THREE.BufferAttribute(indices, 3));
    this.fields = ['origin', 'speed', 'physics', 'hot', 'cold', 'motion'].map((key) => {
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
      geometry.setAttribute(key, attr.setUsage(THREE.DynamicDrawUsage));
      return attr;
    });
    this.uniforms = {
      now: { value: 0 },
      scale: { value: 1 },
      samples: { value: samples },
      pixels: { value: 850 },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    geometry.instanceCount = 0;
    scene?.add(this.points);
  }
  add(
    p,
    v,
    birth,
    life,
    size,
    start,
    end,
    drag = 1.25,
    gravity = 9,
    trail = 0.35,
    kind = 0,
    motion = null,
  ) {
    if (this.count >= this.limit) return false;
    const i = this.count++,
      a = color(start),
      b = color(end);
    const [origin, speed, physics, hot, cold, turn] = this.fields;
    origin.setXYZW(i, p.x, p.y, p.z, birth);
    speed.setXYZW(i, ...v, life);
    physics.setXYZW(i, size, drag, gravity, trail);
    hot.setXYZW(i, a.r, a.g, a.b, Math.random() * 256);
    cold.setXYZW(i, b.r, b.g, b.b, kind);
    if (motion) turn.setXYZW(i, ...motion);
    else turn.setXYZW(i, 0, 0, 0, 0);
    this.expiry[i] = birth + life + (kind === 1 ? trail : 0);
    this.dirty = true;
    return true;
  }
  update(time, scale, detail = 1, pixels = 850) {
    for (let i = this.count - 1; i >= 0; --i) {
      if (this.expiry[i] > time && i < this.limit) continue;
      const last = --this.count;
      this.expiry[i] = this.expiry[last];
      for (const attr of this.fields) attr.array.copyWithin(i * 4, last * 4, last * 4 + 4);
      this.dirty = true;
    }
    if (this.dirty) {
      for (const attr of this.fields) {
        attr.clearUpdateRanges();
        if (this.count) attr.addUpdateRange(0, this.count * 4);
        attr.needsUpdate = true;
      }
      this.dirty = false;
    }
    const n = Math.max(1, Math.round(this.samples * detail));
    this.geometry.setDrawRange(0, n);
    this.geometry.instanceCount = this.count;
    this.uniforms.samples.value = n;
    this.uniforms.now.value = time;
    this.uniforms.pixels.value = pixels;
    this.uniforms.scale.value = scale;
  }
  clear() {
    this.count = 0;
    this.geometry.instanceCount = 0;
  }
}
