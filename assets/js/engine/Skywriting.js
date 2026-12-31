import * as THREE from 'three';
import { wish } from '../data/paputok.js';

// Only the glyph mask is rasterized, once. The sky contains individual sparks,
// each with its own flight path, glint and release time.
function sampleLetters() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 310;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const targets = [],
    properties = [];
  function dot(x, y, step, line) {
    targets.push(x, y, Math.random());
    properties.push(step, line, Math.random(), Math.random());
  }
  function line(text, center, width, font, step, row) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = font;
    ctx.textAlign = 'center';
    const m = ctx.measureText(text);
    const zoom = (2 * width) / m.width;
    const h = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * zoom;
    ctx.save();
    ctx.translate(768, 155);
    ctx.scale(zoom, zoom);
    ctx.fillText(text, 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    ctx.restore();
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let y = -h / 4 - 1; y <= h / 4 + 1; y += step) {
      for (let x = -width / 2; x <= width / 2; x += step) {
        const dx = x + (Math.random() - 0.5) * step * 0.46;
        const dy = y + (Math.random() - 0.5) * step * 0.46;
        const ix = Math.round(768 + dx * 2),
          iy = Math.round(155 + dy * 2);
        if (pixels[(iy * canvas.width + ix) * 4 + 3] > 92) dot(dx, center - dy, step, row);
      }
    }
  }
  line('HAPPY', 92, 372, '800 120px Inter, sans-serif', 2.95, 0);
  line('NEW YEAR!', -4, 716, '800 120px Inter, sans-serif', 3.15, 1);
  line(wish, -105, 636, '700 72px Space, sans-serif', 1.34, 2);
  // Two shooting stars and tapered trails flank the first word.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * (4 + 14 * Math.pow(Math.abs(Math.cos(2 * a)), 10));
      dot(side * (230 + r * Math.cos(a)), 92 + r * Math.sin(a), 2.3, 0);
      dot(side * (248 + i * 0.62), 92 + (Math.random() - 0.5) * (6 - i * 0.035), 2.1, 0);
    }
  }
  return { targets: new Float32Array(targets), properties: new Float32Array(properties) };
}

const vertexShader = /* glsl */ `
  attribute vec4 spark;
  uniform vec3 source;
  uniform float age, unit, center, pixelScale, still, bloom;
  varying vec3 tint;
  varying float alpha, flare;
  void main(){
    float a=position.z, b=spark.z, c=spark.w;
    float x=position.x/720.+.5;
    float quote=step(1.5,spark.y);
    float delay=quote*(.8+.52*x)+.14*spark.y+.14*b;
    float t=clamp((age-delay)/(.91+.43*c-.23*quote),0.,1.);
    float flight=1.-pow(1.-t,2.4);
    float drop=max(0.,age-4.82-.59*x-.46*a);
    vec3 target=vec3(position.xy*unit+vec2(0.,center),-100.);
    vec3 start=(modelViewMatrix*vec4(source,1.)).xyz;
    vec3 p=mix(start,target,mix(flight,1.,still));
    float arc=sin(t*3.141593)*(1.-still);
    p+=vec3((b-.5)*48.,(c-.28)*42.,(a-.5)*66.)*arc;
    p.xy+=unit*vec2(sin(age*4.+a*180.),cos(age*3.+b*180.))*(.55-.35*quote)*(1.-still);
    p+=vec3((c-.5)*25.*drop,(b-.3)*11.*drop-29.*drop*drop,(a-.5)*31.*drop)*(1.-still);
    gl_Position=projectionMatrix*vec4(p,1.);
    float twinkle=sin(age*(5.+7.*a)+b*220.);
    float wave=1.-smoothstep(0.,.12,abs(x-(age-2.12)*.65));
    float shine=(smoothstep(.965,1.,twinkle)*step(.91,c)+wave*.29)*(1.-still);
    float gold=clamp(.72*a+.21*t+.18*twinkle,0.,1.);
    tint=mix(vec3(1.,.14,.009),vec3(1.,.83,.245),gold);
    tint=mix(tint,mix(vec3(.16,.58,1.),vec3(.88,1.,1.),a),quote);
    tint=mix(tint,vec3(1.,.58,.085),smoothstep(.0,.6,drop));
    flare=shine*step(.88,b)*(1.-quote*.78);
    alpha=smoothstep(.01,.19,t)*(.12+.88*smoothstep(.18,.92,t));
    alpha*=1.-smoothstep(.14,.83+.39*b,drop);
    alpha*=(.8+.28*twinkle*(1.-still)+shine*.68);
    alpha*=mix(1.,.54-.09*quote,bloom);
    float size=spark.x*pixelScale*(2.1+.83*b+quote*.48);
    gl_PointSize=clamp(size*(.78+.22*t+flare*1.7)*100./max(35.,-p.z),1.75,56.);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 tint;
  varying float alpha, flare;
  void main(){
    vec2 p=abs(gl_PointCoord*2.-1.);
    float r=dot(p,p);
    if(r>1.) discard;
    float streak=exp(-min(p.x,p.y)*24.)*(1.-sqrt(r))*flare;
    vec3 light=tint*(1.55*exp(-9.*r)+.26*exp(-3.7*r));
    light+=vec3(1.,.94,.78)*(.57*exp(-43.*r)+streak);
    gl_FragColor=vec4(light,alpha);
    #include <colorspace_fragment>
  }
`;

export class Skywriting {
  constructor(stage) {
    Object.assign(this, sampleLetters());
    this.stage = stage;
    this.active = false;
    stage.writing = this;
    if (!stage.scene) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.targets, 3));
    geometry.setAttribute('spark', new THREE.BufferAttribute(this.properties, 4));
    const uniforms = (this.uniforms = {
      source: { value: new THREE.Vector3() },
      age: { value: 0 },
      unit: { value: 1 },
      center: { value: 0 },
      pixelScale: { value: 1 },
      still: { value: 0 },
      bloom: { value: 0 },
    });
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    stage.scene.add(this.points);
  }
  start(event) {
    this.active = true;
    this.event = event;
    this.phase = 0;
    if (this.points) {
      this.points.visible = true;
      this.uniforms.source.value.copy(event.p);
    }
  }
  update(now, home, reduced, ratio, sound) {
    const age = (this.age = now - this.event.at);
    if (age >= 6.65) return false;
    if (this.phase === 0 && age >= 0.9) {
      sound?.(this.event.spot, false);
      this.phase++;
    }
    if (this.phase === 1 && age >= 4.94) {
      sound?.(this.event.spot, true);
      this.phase++;
    }
    const { width: w, height: h } = this.stage;
    this.zoom = Math.min(w * 0.93, h * (home && h < 500 ? 0.87 : 1.05), 1120) / 720;
    this.center = home ? (h < 500 ? 0.365 : 0.33) : 0.41;
    this.reduced = reduced;
    if (this.uniforms) {
      const u = this.uniforms;
      u.age.value = age;
      u.center.value = (0.5 - this.center) * 100;
      u.unit.value = (this.zoom * 100) / h;
      u.pixelScale.value = this.zoom * ratio;
      u.still.value = reduced ? 1 : 0;
      u.bloom.value = Math.min(1, (this.stage.bloom?.strength || 0) * 1.8);
    }
    return true;
  }
  drawLite(ctx) {
    if (!this.active) return;
    const { width: w, height: h } = this.stage,
      { targets: p, properties: s, age } = this;
    const origin = this.event.spot;
    for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
      const a = p[i + 2],
        b = s[j + 2],
        c = s[j + 3],
        row = s[j + 1],
        quote = row === 2;
      const x = p[i] / 720 + 0.5,
        delay = (quote ? 0.8 + 0.52 * x : 0) + 0.14 * row + 0.14 * b;
      if (age < delay) continue;
      const t = Math.min(1, (age - delay) / (0.91 + 0.43 * c - (quote ? 0.23 : 0)));
      const f = this.reduced ? 1 : 1 - (1 - t) ** 2.4;
      const arc = this.reduced ? 0 : Math.sin(t * Math.PI);
      const d = Math.max(0, age - 4.82 - 0.59 * x - 0.46 * a),
        fall = this.reduced ? 0 : d;
      const px =
        w * (origin.x * (1 - f) + 0.5 * f) +
        p[i] * this.zoom * f +
        h * ((b - 0.5) * 0.48 * arc + (c - 0.5) * 0.25 * fall);
      const py =
        h * (origin.y * (1 - f) + this.center * f) -
        p[i + 1] * this.zoom * f +
        h * ((0.28 - c) * 0.42 * arc + 0.29 * fall * fall);
      const size = Math.max(1, s[j] * this.zoom * (quote ? 1.23 : 0.93));
      const glow = this.reduced ? 1 : 0.84 + 0.16 * Math.sin(7 * age + 120 * c);
      ctx.globalAlpha = Math.min(1, t * t * 1.3) * Math.max(0, 1 - d) * glow;
      ctx.fillStyle = quote ? '#b4ecff' : a < 0.4 ? '#ffab30' : '#ffec86';
      ctx.fillRect(px, py, size, size);
    }
    ctx.globalAlpha = 1;
  }
  stop() {
    this.active = false;
    if (this.points) this.points.visible = false;
  }
}
