import {
  TAU,
  clamp,
  easeInExpo,
  easeOutExpo,
  electricalSnap,
  hash1,
  lerp,
} from '../core/math';
import { rgba, type ThemePalette } from '../core/theme';
import { type Camera3D, projectPlane, projectPoint } from '../core/zEngine';

export interface SpacetimeParams {
  /** Timeline clock in seconds */
  t: number;
  /** World Z position of the spacetime tunnel camera */
  tunnelZ: number;
  /** Instantaneous Z speed (drives dynamic dash stretching & speed streaks) */
  warpVelocity: number;
  /** Overall visibility intensity (1.0 during Stage 1, restrained ~0.24 during Stage 2/3) */
  tunnelIntensity: number;
  /** Scroll progress [0..1+] */
  scrollP: number;
  /** Reduced motion flag */
  reducedMotion: boolean;
}

/**
 * STAGE 1 · DASHED-LINE SPACETIME WARP (0.0s – 1.8s) + Persistent Depth Field
 *
 * Pure Swiss graphic constructivist warp through 16 true-3D Z-depth dashed geometric gates:
 *  - Dashed concentric circles
 *  - Dashed nested squares
 *  - 10-division dashed vernier scale rings
 *  - 8 dashed 1-point perspective rails shooting from vanishing point to canvas corners/edges
 *  - 1-2 signature International Klein Blue coordinate frames sweeping past the lens
 */
export function renderSpacetimeLayer(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  palette: ThemePalette,
  params: SpacetimeParams
): void {
  const { t, tunnelZ, warpVelocity, tunnelIntensity, scrollP, reducedMotion } = params;
  const { width, height, cx, cy } = cam;

  // 1. HORIZONTAL ORIGIN BASELINE HAIRLINE (ignites at t=0.0s, gently recedes as aperture locks)
  const baselineIgnition = reducedMotion ? 1 : electricalSnap(t, 0.02);
  const baselineExpand = reducedMotion ? 1 : easeOutExpo(clamp(t / 0.34));
  const baselineAlpha =
    t < 1.8
      ? lerp(0.55, 0.22, clamp((t - 0.35) / 1.4))
      : lerp(0.22, 0.12, clamp((t - 1.8) / 1.2)) * clamp(1 - scrollP * 1.1);

  if (baselineIgnition > 0 && baselineAlpha > 0.008) {
    const vp = projectPlane(4.6, cam);
    const halfSpan = width * 0.44 * baselineExpand;
    ctx.save();
    ctx.strokeStyle = rgba(palette.fgRgb, baselineAlpha * baselineIgnition);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(vp.cx - halfSpan, Math.round(vp.cy) + 0.5);
    ctx.lineTo(vp.cx + halfSpan, Math.round(vp.cy) + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small vertical calibration ticks on baseline during early Stage 1
    if (t < 1.9 && !reducedMotion) {
      const tickFade = clamp(1 - (t - 1.2) / 0.7);
      ctx.strokeStyle = rgba(palette.fgRgb, 0.42 * tickFade * baselineIgnition);
      const ticks = 10;
      for (let i = -ticks / 2; i <= ticks / 2; i++) {
        if (i === 0) continue;
        const tx = Math.round(vp.cx + (i / (ticks / 2)) * halfSpan * 0.85) + 0.5;
        const h = i % 2 === 0 ? 6 : 3.5;
        ctx.beginPath();
        ctx.moveTo(tx, vp.cy - h);
        ctx.lineTo(tx, vp.cy + h);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Tunnel gate activation (electrical snap right after star origin)
  const warpIgnition = reducedMotion ? 1 : electricalSnap(t, 0.14);
  if (warpIgnition <= 0 || tunnelIntensity <= 0.005) return;

  // 2. EIGHT DASHED 1-POINT PERSPECTIVE RAILS (Vanishing point -> corners & cardinal edges)
  drawDashedPerspectiveRails(
    ctx,
    cam,
    palette,
    tunnelZ,
    warpVelocity,
    tunnelIntensity * warpIgnition,
    reducedMotion
  );

  // 3. SIXTEEN 3D Z-DEPTH DASHED GEOMETRIC GATES (Back-to-Front Painter's Order)
  const gateCount = 16;
  const zSpacing = 0.92;
  const maxDepth = gateCount * zSpacing;
  const baseIdx = Math.floor(tunnelZ / zSpacing);

  // Dynamic dash stretch factor driven by warp speed
  const speedNorm = clamp(warpVelocity / 11.5);
  const dashStretch = 1 + speedNorm * 2.2;

  // Create a local virtual camera whose camZ is tunnelZ for the spacetime gate field
  const gateCam: Camera3D = {
    ...cam,
    camZ: tunnelZ,
  };

  for (let k = gateCount; k >= 0; k--) {
    const worldIdx = baseIdx + k;
    const wz = worldIdx * zSpacing + 0.55;
    const dz = wz - tunnelZ;
    if (dz <= 0.16 || dz > maxDepth + 0.6) continue;

    const plane = projectPlane(wz, gateCam);
    if (!plane.visible) continue;

    // Smooth optical depth fog (far fade-in + near lens pass-through fade)
    const farFade = clamp(1 - dz / maxDepth);
    const nearFade = clamp((dz - 0.16) / 0.28);
    const depthAlpha = Math.pow(farFade, 0.82) * nearFade;
    if (depthAlpha <= 0.01) continue;

    // Determine if this gate is one of the 1-2 signature International Klein Blue coordinate sweeps
    // Indexed so a Klein Blue coordinate frame sweeps dramatically past the lens around t=0.9s and t=1.5s!
    const isKleinGate = !reducedMotion && t < 2.1 && (worldIdx === 4 || worldIdx === 9 || worldIdx === 14);
    const gateType = ((worldIdx % 3) + 3) % 3;

    const baseR = 340; // world radius
    const r = baseR * plane.scale;
    if (r < 6 || r > Math.max(width, height) * 1.95) continue;

    const strokeAlpha = isKleinGate
      ? clamp(depthAlpha * 1.2, 0, 0.98) * clamp(tunnelIntensity * 1.35, 0, 1) * warpIgnition
      : depthAlpha * lerp(0.68, 0.92, speedNorm) * tunnelIntensity * warpIgnition;

    const strokeColor = isKleinGate
      ? rgba(palette.accentRgb, strokeAlpha)
      : rgba(palette.fgRgb, strokeAlpha);

    // Subtle twist progression along Z
    const twist = cam.roll + worldIdx * 0.065 + (reducedMotion ? 0 : Math.sin(t * 0.8 - worldIdx * 0.25) * 0.03);

    ctx.save();
    ctx.translate(plane.cx, plane.cy);
    ctx.rotate(twist);

    if (isKleinGate) {
      drawKleinCoordinateGate(ctx, r, dz, worldIdx, strokeColor, palette, strokeAlpha, dashStretch);
    } else if (gateType === 0) {
      drawDashedConcentricCircleGate(ctx, r, dz, strokeColor, dashStretch, speedNorm);
    } else if (gateType === 1) {
      drawDashedNestedSquareGate(ctx, r, dz, strokeColor, dashStretch, worldIdx);
    } else {
      drawDashedVernierRingGate(ctx, r, dz, strokeColor, dashStretch, worldIdx, strokeAlpha);
    }

    ctx.restore();
  }

  // 4. HIGH-SPEED DASHED PERSPECTIVE VELOCITY STREAKS (active during Stage 1 acceleration & scroll warp)
  if (!reducedMotion && (speedNorm > 0.08 || scrollP > 0.05)) {
    const streakEnergy = Math.max(speedNorm, clamp(scrollP * 0.55));
    drawVelocityStreaks(ctx, cam, palette, tunnelZ, streakEnergy, tunnelIntensity * warpIgnition);
  }

  // Suppress unused variable warnings
  void cx;
  void cy;
  void easeInExpo;
}

/**
 * 8 Dashed 1-Point Perspective Rails shooting from vanishing point to corners & cardinal edges.
 */
function drawDashedPerspectiveRails(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  palette: ThemePalette,
  tunnelZ: number,
  warpVelocity: number,
  intensity: number,
  reducedMotion: boolean
): void {
  const { width, height } = cam;
  const vp = projectPlane(5.2, cam);
  const maxR = Math.hypot(width, height) * 0.85;
  const speedNorm = clamp(warpVelocity / 11.0);

  // 4 diagonal corner rays + 4 cardinal axes
  const cornerAngle = Math.atan2(height * 0.5, width * 0.5);
  const angles = [
    cornerAngle,
    Math.PI - cornerAngle,
    Math.PI + cornerAngle,
    TAU - cornerAngle,
    0,
    Math.PI * 0.5,
    Math.PI,
    Math.PI * 1.5,
  ];

  const dashLen = lerp(6, 26, speedNorm);
  const gapLen = lerp(10, 22, speedNorm);
  const dashOffset = reducedMotion ? 0 : -(tunnelZ * 62);

  ctx.save();
  ctx.lineWidth = 1;
  ctx.setLineDash([dashLen, gapLen]);
  ctx.lineDashOffset = dashOffset;

  for (let i = 0; i < angles.length; i++) {
    const a = angles[i] + cam.roll;
    const isDiagonal = i < 4;
    const innerR = isDiagonal ? 26 : 38;
    const alpha = (isDiagonal ? 0.36 : 0.22) * intensity;

    ctx.strokeStyle = rgba(palette.fgRgb, alpha);
    ctx.beginPath();
    ctx.moveTo(vp.cx + Math.cos(a) * innerR, vp.cy + Math.sin(a) * innerR);
    ctx.lineTo(vp.cx + Math.cos(a) * maxR, vp.cy + Math.sin(a) * maxR);
    ctx.stroke();
  }

  ctx.setLineDash([]);
  ctx.restore();
}

/** Gate Type 0: Dashed Concentric Circle Gate */
function drawDashedConcentricCircleGate(
  ctx: CanvasRenderingContext2D,
  r: number,
  dz: number,
  strokeColor: string,
  dashStretch: number,
  speedNorm: number
): void {
  const lw = clamp(1.15 / Math.sqrt(dz), 0.75, 1.5);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lw;

  const d1 = clamp(5 * dashStretch * (1.2 / Math.sqrt(dz)), 3, 22);
  const g1 = clamp(7 * dashStretch * (1.2 / Math.sqrt(dz)), 4, 24);
  ctx.setLineDash([d1, g1]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();

  // Secondary inner fine dashed ring
  ctx.setLineDash([d1 * 0.45, g1 * 1.25]);
  ctx.lineWidth = lw * 0.75;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, TAU);
  ctx.stroke();

  // 4 sharp cardinal registration ticks on the circle
  ctx.setLineDash([]);
  const tickLen = clamp((6 + speedNorm * 8) / Math.sqrt(dz), 3, 16);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.moveTo(ca * (r - tickLen), sa * (r - tickLen));
    ctx.lineTo(ca * (r + tickLen), sa * (r + tickLen));
  }
  ctx.stroke();
}

/** Gate Type 1: Dashed Nested Square Gate */
function drawDashedNestedSquareGate(
  ctx: CanvasRenderingContext2D,
  r: number,
  dz: number,
  strokeColor: string,
  dashStretch: number,
  worldIdx: number
): void {
  const size = r * 1.56;
  const half = size * 0.5;
  const lw = clamp(1.15 / Math.sqrt(dz), 0.75, 1.5);
  const d = clamp(6 * dashStretch * (1.15 / Math.sqrt(dz)), 3, 24);
  const g = clamp(6.5 * dashStretch * (1.15 / Math.sqrt(dz)), 3.5, 24);

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lw;
  ctx.setLineDash([d, g]);
  ctx.strokeRect(-half, -half, size, size);

  // Inner counter-rotated dashed diamond/square
  ctx.save();
  ctx.rotate(worldIdx % 2 === 0 ? Math.PI / 4 : Math.PI / 16);
  const innerSize = size * 0.72;
  const ih = innerSize * 0.5;
  ctx.lineWidth = lw * 0.75;
  ctx.setLineDash([d * 0.5, g * 1.3]);
  ctx.strokeRect(-ih, -ih, innerSize, innerSize);
  ctx.restore();

  // Crisp solid corner L-brackets
  ctx.setLineDash([]);
  const bLen = clamp(10 / Math.sqrt(dz), 4, 18);
  ctx.beginPath();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.moveTo(sx * half, sy * (half - bLen));
      ctx.lineTo(sx * half, sy * half);
      ctx.lineTo(sx * (half - bLen), sy * half);
    }
  }
  ctx.stroke();
}

/** Gate Type 2: 10-Division Dashed Vernier Scale Ring */
function drawDashedVernierRingGate(
  ctx: CanvasRenderingContext2D,
  r: number,
  dz: number,
  strokeColor: string,
  dashStretch: number,
  worldIdx: number,
  alpha: number
): void {
  const lw = clamp(1.1 / Math.sqrt(dz), 0.75, 1.45);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lw;

  // Fine dashed circumference
  const d = clamp(3.5 * dashStretch, 2.5, 14);
  const g = clamp(5.5 * dashStretch, 4, 18);
  ctx.setLineDash([d, g]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.96, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);

  // 10 major vernier divisions + 50 minor subdivisions
  const divisions = 10;
  const majorTick = clamp(14 / Math.sqrt(dz), 4, 22);
  const minorTick = majorTick * 0.42;

  ctx.beginPath();
  for (let i = 0; i < divisions * 5; i++) {
    const a = (i / (divisions * 5)) * TAU;
    const isMajor = i % 5 === 0;
    const len = isMajor ? majorTick : minorTick;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    ctx.moveTo(ca * (r * 0.96 - len * 0.5), sa * (r * 0.96 - len * 0.5));
    ctx.lineTo(ca * (r * 0.96 + len * 0.5), sa * (r * 0.96 + len * 0.5));
  }
  ctx.stroke();

  // Micro coordinate index on close vernier gates
  if (dz < 4.5 && alpha > 0.2) {
    const fontSize = clamp(Math.round(11 / Math.sqrt(dz)), 8, 13);
    ctx.fillStyle = strokeColor;
    ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const label = `0${((worldIdx % 10) + 10) % 10}`;
    ctx.fillText(label, r * 0.96 + majorTick + 5, 0);
  }
}

/** Signature International Klein Blue Coordinate Frame sweeping past the camera */
function drawKleinCoordinateGate(
  ctx: CanvasRenderingContext2D,
  r: number,
  dz: number,
  worldIdx: number,
  strokeColor: string,
  palette: ThemePalette,
  alpha: number,
  dashStretch: number
): void {
  const size = r * 1.48;
  const half = size * 0.5;
  const lw = clamp(1.85 / Math.sqrt(dz), 1.1, 2.8);

  // Dashed Klein Blue primary frame
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lw;
  ctx.setLineDash([clamp(10 * dashStretch, 6, 34), clamp(6 * dashStretch, 4, 18)]);
  ctx.strokeRect(-half, -half, size, size);

  // Companion Klein Blue dashed circle inscribed
  ctx.lineWidth = lw * 0.65;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.74, 0, TAU);
  ctx.stroke();

  // Solid precision corner L-brackets
  ctx.setLineDash([]);
  ctx.lineWidth = lw * 1.25;
  const bLen = clamp(22 / Math.sqrt(dz), 8, 34);
  ctx.beginPath();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.moveTo(sx * half, sy * (half - bLen));
      ctx.lineTo(sx * half, sy * half);
      ctx.lineTo(sx * (half - bLen), sy * half);
    }
  }
  ctx.stroke();

  // Sharp Z-coordinate tag on top-right corner
  if (dz < 6.5 && alpha > 0.18) {
    const fontSize = clamp(Math.round(12 / Math.sqrt(dz)), 9, 15);
    ctx.fillStyle = rgba(palette.accentRgb, clamp(alpha * 1.1, 0, 1));
    ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`Z-${String(worldIdx).padStart(2, '0')} // ✦`, half, -half - 6);
  }
}

/** Radial dashed speed streaks rushing past periphery during warp */
function drawVelocityStreaks(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  palette: ThemePalette,
  tunnelZ: number,
  energy: number,
  intensity: number
): void {
  const streakCount = 24;
  const zSpan = 7.5;
  const streakCam: Camera3D = { ...cam, camZ: 0 };

  ctx.save();
  for (let i = 0; i < streakCount; i++) {
    const angle = hash1(i * 19.7 + 3.1) * TAU;
    const speed = 1.25 + hash1(i * 31.3) * 0.95;
    const zNear = (((hash1(i * 53.7) * zSpan - tunnelZ * speed) % zSpan) + zSpan) % zSpan + 0.22;
    const zFar = zNear + 0.35 + energy * 0.95;

    const worldR = 360 + hash1(i * 13.9) * 260;
    const wx = Math.cos(angle) * worldR;
    const wy = Math.sin(angle) * worldR;

    const p0 = projectPoint(wx, wy, zNear, streakCam);
    const p1 = projectPoint(wx, wy, zFar, streakCam);
    if (!p0.visible || !p1.visible) continue;

    const fade = clamp(1 - zNear / zSpan) * clamp((zNear - 0.2) / 0.35);
    const isBlue = i % 11 === 0;
    const alpha = fade * energy * intensity * (isBlue ? 0.72 : 0.42);
    if (alpha < 0.015) continue;

    ctx.strokeStyle = isBlue ? rgba(palette.accentRgb, alpha) : rgba(palette.fgRgb, alpha);
    ctx.lineWidth = isBlue ? 1.4 : 1;
    ctx.setLineDash([4 + energy * 8, 5]);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p0.sx, p0.sy);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}
