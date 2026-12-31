// Exact solution of dv/dt = a - drag*v. The shaders use the same integral.
export function travel(t, drag) {
  return -Math.expm1(-drag * t) / drag;
}

export function positionAt(p, v, a, drag, t) {
  const k = travel(t, drag);
  return p + v * k + (a * (t - k)) / drag;
}

export function launchVelocity(start, end, duration, drag, gravity) {
  const k = travel(duration, drag);
  return [
    (end.x - start.x) / k,
    (end.y - start.y + (gravity * (duration - k)) / drag) / k,
    (end.z - start.z) / k,
  ];
}

export function sphere(i, n) {
  const z = 1 - (2 * (i + 0.5)) / n,
    r = Math.sqrt(1 - z * z);
  const theta = i * Math.PI * (3 - Math.sqrt(5));
  return [r * Math.cos(theta), r * Math.sin(theta), z];
}

// CPU mirror of the shader for secondary spark origins and the Lite renderer.
// Store the result in a reusable object so a trail needs no per-sample allocation.
export function displacement(out, vx, vy, vz, t, drag, gravity, motion, i = 0, life = 1) {
  const k = travel(t, drag);
  if (motion && (motion[i] || motion[i + 1] || motion[i + 2])) {
    let a = k * motion[i],
      c = Math.cos(a),
      s = Math.sin(a);
    const x = c * vx - s * vz;
    vz = s * vx + c * vz;
    a = k * motion[i + 1];
    c = Math.cos(a);
    s = Math.sin(a);
    const y = c * vy - s * vz;
    vz = s * vy + c * vz;
    a = k * motion[i + 2];
    c = Math.cos(a);
    s = Math.sin(a);
    vx = c * x - s * y;
    vy = s * x + c * y;
  }
  out.x = vx * k;
  out.y = vy * k - (gravity * (t - k)) / drag;
  out.z = vz * k;
  if (motion?.[i + 3]) {
    const angle = (Math.PI * t) / life;
    const r = Math.sin(angle) * motion[i + 3];
    out.x += r * Math.sin(4 * angle);
    out.z += r * Math.cos(4 * angle);
  }
  return out;
}
