import { defaults, fresh } from '../config.js';
const key = 'lintik.v1';
export class StorageManager {
  constructor() {
    this.prefs = { ...defaults };
    this.progress = fresh();
    this.available = true;
    try {
      const data = JSON.parse(localStorage.getItem(key) || '{}');
      for (const [name, value] of Object.entries(data.prefs || {})) {
        if (typeof defaults[name] !== typeof value) continue;
        if (name === 'quality' && !['low', 'medium', 'high', 'auto'].includes(value)) continue;
        this.prefs[name] = value;
      }
      const p = data.progress;
      const size = this.progress.counts.length;
      if (Array.isArray(p?.counts) && p.counts.length <= size && p.counts.every(Number.isSafeInteger)) {
        // Preserve collections saved before Bagong Taon was added.
        p.counts = p.counts.concat(Array(size - p.counts.length).fill(0));
        Object.assign(this.progress, p);
        if (
          !Number.isInteger(p.selected) ||
          p.selected < 0 ||
          p.selected >= size ||
          (p.selected === 7 && !p.secret)
        )
          this.progress.selected = 0;
      }
    } catch {
      this.available = false;
    }
  }
  save() {
    try {
      localStorage.setItem(key, JSON.stringify({ prefs: this.prefs, progress: this.progress }));
      this.available = true;
    } catch {
      this.available = false;
    }
  }
  reset() {
    Object.assign(this.progress, fresh());
    this.save();
  }
}
