import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { gsap } from 'gsap';
import { Environment } from './Environment.js';

export class Stage {
  constructor(canvas) {
    const context = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    });
    if (!context) throw new Error('WebGL 2 unavailable');
    this.renderer = new THREE.WebGLRenderer({ canvas, context, alpha: false });
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x080f25);
    this.scene.fog = new THREE.FogExp2(0x182a72, 0.0022);
    // At z=0 the view is exactly 100 world units tall.
    this.camera = new THREE.PerspectiveCamera((2 * Math.atan(0.5) * 180) / Math.PI, 1, 0.2, 480);
    this.camera.position.z = 100;
    this.sky = new Environment(this.scene);
    this.motion = { x: 0, y: 0, shake: 0 };
    this.dolly = { yaw: 0, lift: 0, push: 0 };
    this.timing = { speed: 1 };
    this.prefs = { brightness: 1 };
    this.clock = new THREE.Clock(false);
    this.ray = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1));
    this.resize();
  }
  resize(ratio = 1) {
    this.width = innerWidth;
    this.height = innerHeight;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.composer?.setPixelRatio(ratio);
    this.composer?.setSize(this.width, this.height);
  }
  project(x, y, z = 0) {
    this.ray.setFromCamera({ x: x * 2 - 1, y: 1 - y * 2 }, this.camera);
    this.plane.constant = -z;
    return this.ray.ray.intersectPlane(this.plane, new THREE.Vector3());
  }
  configure(level, prefs) {
    this.prefs = prefs;
    const enabled =
      level > 0 && prefs.bloom > 0 && this.renderer.extensions.has('EXT_color_buffer_float');
    if (enabled) {
      if (!this.composer) {
        const composer = (this.composer = new EffectComposer(this.renderer));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.55, 0.47, 0.48);
        // Taper each blur kernel before its cutoff so bright pinpricks
        // produce round halos instead of hard edges at the kernel boundary.
        for (const blur of this.bloom.separableBlurMaterials) {
          const weights = blur.uniforms.gaussianCoefficients.value;
          const sigma = weights.length * 0.415;
          for (let i = 0; i < weights.length; i++) weights[i] = Math.exp(-0.5 * (i / sigma) ** 2);
        }
        composer.addPass(new RenderPass(this.scene, this.camera));
        composer.addPass(this.bloom);
        composer.addPass(new OutputPass());
      }
      this.bloom.strength = prefs.bloom * (level === 1 ? 0.55 : 1);
    } else this.freeComposer();
    if (prefs.reduced) this.reset();
  }
  freeComposer() {
    if (!this.composer) return;
    this.bloom.materialHighPassFilter.dispose();
    for (const pass of this.composer.passes) pass.dispose();
    this.composer.dispose();
    this.composer = null;
    this.bloom = null;
  }
  parallax({ x, y }) {
    if (!this.prefs.reduced)
      gsap.to(this.motion, {
        x: (x - 0.5) * 1.45,
        y: (0.5 - y) * 1.05,
        duration: 1.1,
        overwrite: 'auto',
      });
  }
  impact(id, power) {
    if (this.prefs.reduced) return;
    if (this.prefs.shake && power >= 1.1) {
      this.motion.shake = Math.min(0.38, power * 0.17);
      gsap.to(this.motion, { shake: 0, duration: 0.34, ease: 'power2.out', overwrite: 'auto' });
    }
    if (!this.pan && (id >= 6 || power > 1.55)) {
      this.zoom?.kill();
      this.zoom = gsap
        .timeline()
        .to(this.dolly, { push: 5.5, duration: 0.63, ease: 'sine.out' })
        .to(this.dolly, { push: 0, duration: 1.45, ease: 'sine.inOut' });
    }
  }
  show(active) {
    this.pan?.kill();
    this.pan = null;
    this.zoom?.kill();
    this.slow?.kill();
    this.timing.speed = 1;
    gsap.killTweensOf(this.dolly);
    if (active && !this.prefs.reduced) {
      // Orbit a point in the display. Nearby shells move against the far ones
      // while the central subject stays framed, even in portrait orientation.
      this.pan = gsap
        .timeline({ paused: true, defaults: { ease: 'sine.inOut' } })
        .to(this.dolly, { yaw: -0.08, lift: 1, push: 3, duration: 3.4 })
        .to(this.dolly, { yaw: 0.045, lift: -1, push: -3, duration: 3.8 })
        .to(this.dolly, { yaw: -0.115, lift: 2, push: 4, duration: 3.2 })
        .to(this.dolly, { yaw: 0.085, lift: -2, push: 7, duration: 3.2 })
        .to(this.dolly, { yaw: 0.145, lift: 3, push: -4, duration: 3.4 })
        .to(this.dolly, { yaw: -0.12, lift: -1, push: 3, duration: 3.5 })
        .to(this.dolly, { yaw: -0.03, lift: 2, push: -5, duration: 2.7 })
        .to(this.dolly, { yaw: 0.155, lift: -3, push: 6, duration: 3.2 })
        .to(this.dolly, { yaw: -0.09, lift: 2, push: -7, duration: 3.3 })
        .to(this.dolly, { yaw: 0, lift: 0, push: 0, duration: 2.3 });
    } else {
      gsap.to(this.dolly, {
        yaw: 0,
        lift: 0,
        push: 0,
        duration: this.prefs.reduced ? 0 : 1.2,
        ease: 'sine.inOut',
      });
    }
  }
  seekShow(seconds) {
    this.pan?.time(seconds);
  }
  finale(looping = false) {
    if (this.prefs.reduced || !this.prefs.slow) return;
    this.slow?.kill();
    this.slow = gsap
      .timeline()
      .to(this.timing, { speed: 0.42, duration: looping ? 0.32 : 0.55, delay: 0.7 })
      .to(this.timing, { speed: 1, duration: looping ? 0.65 : 1.45, delay: looping ? 0.26 : 1.05 });
  }
  get timescale() {
    return this.timing.speed;
  }
  reset() {
    for (const t of [this.pan, this.zoom, this.slow]) t?.kill();
    this.pan = null;
    gsap.killTweensOf([this.motion, this.dolly]);
    Object.assign(this.dolly, { yaw: 0, lift: 0, push: 0 });
    Object.assign(this.motion, { x: 0, y: 0, shake: 0 });
    this.camera.position.set(0, 0, 100);
    this.camera.rotation.set(0, 0, 0);
    this.camera.updateMatrixWorld();
    this.timing.speed = 1;
    for (const light of this.sky.flash) light.w = 0;
  }
  illuminate(p, c, power, time) {
    this.sky.light(p, c, this.prefs.reduced ? power * 0.32 : power, time);
  }
  draw(time = 0) {
    const m = this.motion;
    const radius = 100 - this.dolly.push;
    const yaw = this.dolly.yaw * Math.min(1, this.camera.aspect);
    this.camera.position.set(radius * Math.sin(yaw), this.dolly.lift, radius * Math.cos(yaw));
    this.camera.lookAt(0, 0, 0);
    this.camera.position.x += m.x + (Math.random() - 0.5) * m.shake;
    this.camera.position.y += m.y + (Math.random() - 0.5) * m.shake;
    this.camera.updateMatrixWorld();
    this.sky.update(time, this.camera, this.prefs.brightness);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.clock.stop();
    this.reset();
    this.sky.dispose();
    this.freeComposer();
    this.scene.traverse((obj) => {
      obj.geometry?.dispose();
      obj.material?.dispose();
    });
    this.renderer.dispose();
  }
}
