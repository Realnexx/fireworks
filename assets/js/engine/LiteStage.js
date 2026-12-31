import { Clock, Color } from 'three';
import { displacement } from './Physics.js';
import { mediaURL } from '../media.js';

// Only used when the browser cannot supply a WebGL 2 context.
export class LiteStage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.fallback = true;
    this.clock = new Clock(false);
    this.photo = new Image();
    this.photo.src = mediaURL('assets/images/manila.png');
    this.colors = new Map();
    this.sample = {};
    this.stars = Array.from({ length: 310 }, () => [
      Math.random(),
      Math.random() * 0.73,
      Math.random() * 1.5,
    ]);
  }
  resize(ratio = 1) {
    this.width = innerWidth;
    this.height = innerHeight;
    this.canvas.width = innerWidth * ratio;
    this.canvas.height = innerHeight * ratio;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  configure(level, prefs) {
    this.prefs = prefs;
  }
  project(x, y, z) {
    return { x: ((x - 0.5) * (100 - z) * this.width) / this.height, y: (0.5 - y) * (100 - z), z };
  }
  draw(time, pools) {
    const ctx = this.ctx,
      w = this.width,
      h = this.height;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#060d2d';
    ctx.fillRect(0, 0, w, h);
    if (this.photo.naturalWidth) {
      const full = this.photo.naturalWidth,
        sw = full * Math.min(1, Math.max(0.38, w / h / 1.52));
      ctx.filter = 'brightness(' + this.prefs.brightness + ')';
      ctx.drawImage(this.photo, (full - sw) * 0.904, 0, sw, this.photo.naturalHeight, 0, 0, w, h);
      ctx.filter = 'none';
    } else {
      ctx.fillStyle = '#142054';
      for (let i = 0; i < w; i += 13) ctx.fillRect(i, h * (0.86 - 0.05 * Math.sin(i)), 12, h * 0.18);
    }
    ctx.fillStyle = '#cde0ff';
    for (const [x, y, size] of this.stars) {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 1.8 + x * 400);
      ctx.fillRect(x * w, y * h, size, size);
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const pool of pools) {
      const [o, v, ph, hot, cold, motion] = pool.fields.map((attr) => attr.array);
      for (let i = 0; i < pool.count * 4; i += 4) {
        const age = time - o[i + 3],
          life = v[i + 3],
          kind = cold[i + 3],
          drag = ph[i + 1];
        if (kind === 2 || age < 0) continue;
        const key = hot[i] + 2 * hot[i + 1] + 3 * hot[i + 2];
        if (!this.colors.has(key))
          this.colors.set(key, new Color(hot[i], hot[i + 1], hot[i + 2]).getStyle());
        ctx.fillStyle = ctx.strokeStyle = this.colors.get(key);
        const count = ph[i + 3] > 0 ? 14 : 1;
        const r = Math.max(1, ph[i] * 0.23);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        for (let j = 0; j < count; j++) {
          const t = age - (j / count) * Math.min(age, ph[i + 3]);
          if (t > life) continue;
          const d = displacement(
            this.sample,
            v[i],
            v[i + 1],
            v[i + 2],
            t,
            drag,
            ph[i + 2],
            motion,
            i,
            life,
          );
          const scale = h / Math.max(4, 100 - o[i + 2] - d.z);
          const x = w * 0.5 + (o[i] + d.x) * scale,
            y = h * 0.5 - (o[i + 1] + d.y) * scale;
          if (kind === 3) {
            const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2);
            glow.addColorStop(0, '#fffceb');
            glow.addColorStop(0.25, this.colors.get(key));
            glow.addColorStop(1, 'transparent');
            ctx.globalAlpha = 0.82 * Math.exp((-4 * t) / life);
            ctx.fillStyle = glow;
            ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
            continue;
          }
          if (!j) {
            ctx.globalAlpha = 0.16;
            ctx.beginPath();
            ctx.arc(x, y, 1.55 * r, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.globalAlpha = Math.min(1, (1 - t / life) * 2);
            ctx.fillRect(x - 0.5 * r, y - 0.5 * r, r, r);
          }
          ctx.lineTo(x, y);
        }
        ctx.globalAlpha = kind === 1 ? 0.85 : Math.max(0, (1 - age / life) * 0.65);
        if (count > 1) ctx.stroke();
      }
    }
    this.writing?.drawLite(ctx);
  }
  dispose() {
    this.clock.stop();
    this.colors.clear();
  }
}
