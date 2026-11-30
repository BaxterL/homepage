export const TAU = Math.PI * 2;

export function clamp(v: number, lo = 0, hi = 1): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function invLerp(a: number, b: number, v: number): number {
  if (a === b) return 0;
  return clamp((v - a) / (b - a));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent exponential smoothing */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * Math.min(dt, 0.1)));
}

/** High-craft Swiss architectural easings — no generic ease-in-out */
export function easeOutExpo(x: number): number {
  const c = clamp(x);
  return c >= 1 ? 1 : c <= 0 ? 0 : 1 - Math.pow(2, -10 * c);
}

export function easeInExpo(x: number): number {
  const c = clamp(x);
  return c <= 0 ? 0 : c >= 1 ? 1 : Math.pow(2, 10 * (c - 1));
}

export function easeOutQuart(x: number): number {
  const c = clamp(x);
  return 1 - Math.pow(1 - c, 4);
}

export function easeOutCubic(x: number): number {
  const c = clamp(x);
  return 1 - Math.pow(1 - c, 3);
}

/** Mechanical detent elastic overshoot */
export function easeOutBack(x: number, overshoot = 1.65): number {
  const c = clamp(x) - 1;
  return 1 + (overshoot + 1) * c * c * c + overshoot * c * c;
}

/**
 * Electrical ignition snap: 0 -> 1 -> 0.2 -> 1
 * Replaces soft opacity fades with crisp optical/relay switch-on.
 */
export function electricalSnap(t: number, triggerTime: number): number {
  const dt = t - triggerTime;
  if (dt < 0) return 0;
  if (dt < 0.032) return 1.0;
  if (dt < 0.068) return 0.2;
  if (dt < 0.102) return 1.0;
  if (dt < 0.125) return 0.58;
  return 1.0;
}

/**
 * Restrained rhythmic elastic beat pulse [1 -> 0]
 */
export function beatPulse(t: number, period = 0.6, decay = 0.14): number {
  if (t < 0) return 0;
  const local = ((t % period) + period) % period;
  return Math.exp(-local / decay);
}

/** Deterministic pseudo-random hash in [0, 1) */
export function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Draw a razor-sharp 4-point Swiss coordinate star ✦ */
export function drawStar4(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  color: string,
  rotation = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}
