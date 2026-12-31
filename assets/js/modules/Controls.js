const clamp = (x) => Math.max(0, Math.min(1, x));
export class Controls {
  constructor(canvas, action) {
    this.held = new Map();
    this.history = '';
    this.lastTap = null;
    const coords = (e) => ({ x: clamp(e.clientX / innerWidth), y: clamp(e.clientY / innerHeight) });
    const distance = (a, b) => Math.hypot((a.x - b.x) * innerWidth, (a.y - b.y) * innerHeight);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || action.blocked()) return;
      canvas.setPointerCapture(e.pointerId);
      const ring = document.createElement('span');
      ring.className = 'aim';
      ring.hidden = true;
      document.body.append(ring);
      const start = coords(e);
      this.held.set(e.pointerId, {
        start,
        point: start,
        begin: performance.now(),
        drag: false,
        last: 0,
        ring,
      });
    });
    canvas.addEventListener('pointermove', (e) => {
      const point = coords(e);
      if (e.pointerType === 'mouse') action.parallax(point);
      const press = this.held.get(e.pointerId);
      if (!press) return;
      const now = performance.now();
      if (distance(point, press.start) > 15) press.drag = true;
      if (press.drag && distance(point, press.point) > 22 && now - press.last > 115) {
        action.fire(point, 0, false);
        press.last = now;
        press.point = point;
      }
    });
    canvas.addEventListener('pointerleave', () => action.parallax({ x: 0.5, y: 0.5 }));
    canvas.addEventListener('pointerup', (e) => {
      const press = this.held.get(e.pointerId);
      if (!press) return;
      const point = coords(e),
        now = performance.now();
      const double =
        !press.drag &&
        this.lastTap &&
        now - this.lastTap.time < 330 &&
        distance(point, this.lastTap.point) < 45;
      if (!press.drag || now - press.last > 70)
        action.fire(point, clamp((now - press.begin - 150) / 1000), !!double);
      this.lastTap = press.drag || double ? null : { point, time: now };
      this.release(e.pointerId);
    });
    for (const type of ['pointercancel', 'lostpointercapture'])
      canvas.addEventListener(type, (e) => this.release(e.pointerId));
    addEventListener('blur', () => this.cancel());
    addEventListener('keydown', (e) => {
      if (
        e.repeat ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        action.blocked() ||
        e.target.matches('input,select,textarea')
      )
        return;
      if (e.code === 'Space' && e.target.matches('button:focus-visible')) return;
      const key = e.key.toLowerCase();
      const handled =
        [' ', 'r', 'm', 'h', 'escape', 'a', 'p', 'c'].includes(key) || /^[1-9]$/.test(key);
      if (handled) {
        e.preventDefault();
        action.key(key);
      }
      if (/^[a-z]$/.test(key)) {
        this.history = (this.history + key).slice(-7);
        if (this.history.endsWith('lintik') || this.history.endsWith('bossing')) {
          action.secret(this.history.endsWith('lintik') ? 7 : 3);
          this.history = '';
        }
      }
    });
  }
  release(id) {
    this.held.get(id)?.ring.remove();
    this.held.delete(id);
  }
  cancel() {
    for (const id of this.held.keys()) this.release(id);
  }
  update() {
    for (const { begin, point, drag, ring } of this.held.values()) {
      const charge = clamp((performance.now() - begin - 150) / 1000);
      ring.hidden = drag || !charge;
      ring.style.cssText =
        'left:' + point.x * 100 + 'vw;top:' + point.y * 100 + 'vh;--charge:' + charge * 360 + 'deg';
    }
  }
}
