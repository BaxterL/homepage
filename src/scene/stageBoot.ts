import {
  TAU,
  clamp,
  easeInExpo,
  easeOutBack,
  easeOutExpo,
  electricalSnap,
  lerp,
} from '../core/math';
import { rgba, type ThemePalette } from '../core/theme';
import { type Camera3D, projectPlane } from '../core/zEngine';

export interface BootGuideParams {
  t: number;
  isMobile: boolean;
  reducedMotion: boolean;
}

/**
 * ARKNIGHTS-INSPIRED TACTICAL BOOT & TRANSITION GUIDANCE LAYER
 *
 * 1. Stage 0 (0.00s – 0.95s): Tactical Boot & Optical Calibration Sequence
 *    - 4 chamfered corner reticle brackets snap inward via easeOutBack
 *    - Horizontal razor laser sweep + live monochrome progress bar (00% -> 100%)
 *    - Staggered tactical status lines: SYS // TENFLAKE.CN, AUTH // 凛冬初十 [BAXTERL]
 *    - At 0.80s -> 0.95s: brackets kick outward + shutter flash launching Stage 1 Z-Warp!
 *
 * 2. Stage 2 Lock Pulse (2.55s – 3.20s):
 *    - Surgical expanding shockwave reticle ring + vertical alignment laser sweep
 *
 * 3. Stage 2.5 -> Stage 3 Callout Leader Lines (3.35s+):
 *    - Razor-sharp 45° Arknights-style tactical guide lines extending cleanly from
 *      the 3D aperture's outer calibration plane toward the bottom-left Identity Module
 *      and bottom-right QQ Contact Module (desktop).
 */
export function renderTacticalGuidance(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  palette: ThemePalette,
  params: BootGuideParams
): void {
  const { t, isMobile, reducedMotion } = params;

  // ---------------------------------------------------------------------------
  // A. STAGE 0 · ARKNIGHTS TACTICAL BOOT & CALIBRATION (0.00s – 1.05s)
  // ---------------------------------------------------------------------------
  if (!reducedMotion && t < 1.08) {
    renderBootCalibration(ctx, cam, palette, t, isMobile);
  }

  // ---------------------------------------------------------------------------
  // B. STAGE 2 · APERTURE LOCK-IN SHOCKWAVE RING & LASER SWEEP (2.55s – 3.30s)
  // ---------------------------------------------------------------------------
  if (!reducedMotion && t >= 2.55 && t < 3.35) {
    const lt = t - 2.55;
    const p = clamp(lt / 0.72);
    const ep = easeOutExpo(p);
    const fade = clamp(1 - p);

    const plane = projectPlane(1.38, cam);
    if (plane.visible) {
      const rStart = 42 * plane.scale;
      const rEnd = 330 * plane.scale;
      const r = lerp(rStart, rEnd, ep);

      ctx.save();
      // Expanding Klein Blue calibration wave ring
      ctx.strokeStyle = rgba(palette.accentRgb, fade * 0.72);
      ctx.lineWidth = lerp(2.6, 0.8, ep);
      ctx.beginPath();
      ctx.arc(plane.cx, plane.cy, r, 0, TAU);
      ctx.stroke();

      // Secondary crisp dashed echo ring
      ctx.strokeStyle = rgba(palette.fgRgb, fade * 0.36);
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(plane.cx, plane.cy, r * 1.18, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);

      // Razor-thin vertical Arknights scanline sweeping left-to-right across the canvas
      const scanP = easeOutExpo(clamp(lt / 0.52));
      const scanX = Math.round(lerp(cam.width * 0.08, cam.width * 0.92, scanP)) + 0.5;
      const scanA = Math.sin(clamp(lt / 0.52) * Math.PI) * 0.42;
      if (scanA > 0.01) {
        ctx.strokeStyle = rgba(palette.accentRgb, scanA);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(scanX, 56);
        ctx.lineTo(scanX, cam.height - 56);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // C. STAGE 3 · ARKNIGHTS 45° TACTICAL CALLOUT LEADER LINES (3.45s+, Desktop)
  //    Visually guides the eye from the 3D mechanical aperture to the
  //    Identity (bottom-left) and QQ Contact (bottom-right) modules!
  // ---------------------------------------------------------------------------
  if (!isMobile && (reducedMotion || t >= 3.45)) {
    const leadP = reducedMotion ? 1 : easeOutExpo(clamp((t - 3.45) / 0.58));
    renderCalloutLeaders(ctx, cam, palette, leadP);
  }
}

function renderBootCalibration(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  palette: ThemePalette,
  t: number,
  isMobile: boolean
): void {
  const { width, height, cx, cy } = cam;
  const snap = electricalSnap(t, 0.02);
  if (snap <= 0) return;

  // Brackets snap IN (0.04 -> 0.46s), hold & scan (0.46 -> 0.80s), then kick OUT into Z-Warp (0.80 -> 1.05s)
  const inP = easeOutBack(clamp((t - 0.04) / 0.42), 1.45);
  const outP = easeInExpo(clamp((t - 0.8) / 0.25));
  const alpha = snap * clamp(1 - outP * 1.15);
  if (alpha <= 0.01) return;

  const baseHalfW = isMobile ? Math.min(width * 0.36, 138) : 186;
  const baseHalfH = isMobile ? 96 : 112;
  const expand = lerp(1.55, 1.0, inP) + outP * 1.65;
  const hw = baseHalfW * expand;
  const hh = baseHalfH * expand;
  const cornerLen = isMobile ? 16 : 22;

  ctx.save();
  ctx.globalAlpha = alpha;

  // 1. Four Arknights Tactical Calibration Corner Brackets
  ctx.strokeStyle = rgba(palette.fgRgb, 0.78);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x = Math.round(cx + sx * hw) + 0.5;
      const y = Math.round(cy + sy * hh) + 0.5;
      ctx.moveTo(x, y - sy * cornerLen);
      ctx.lineTo(x, y);
      ctx.lineTo(x - sx * cornerLen, y);
    }
  }
  ctx.stroke();

  // Subtle dashed calibration perimeter box
  ctx.strokeStyle = rgba(palette.fgRgb, 0.16);
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 6]);
  ctx.strokeRect(cx - hw, cy - hh, hw * 2, hh * 2);
  ctx.setLineDash([]);

  // 2. Horizontal Optical Scan Sweep across the calibration box
  if (t >= 0.16 && t < 0.86) {
    const scanFrac = clamp((t - 0.16) / 0.62);
    const sy = cy - hh + scanFrac * (hh * 2);
    ctx.strokeStyle = rgba(palette.accentRgb, 0.75 * (1 - outP));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - hw - 18, Math.round(sy) + 0.5);
    ctx.lineTo(cx + hw + 18, Math.round(sy) + 0.5);
    ctx.stroke();

    // Small Klein blue side tick pips riding the scanline
    ctx.fillStyle = palette.accent;
    ctx.fillRect(cx - hw - 22, sy - 2, 4, 4);
    ctx.fillRect(cx + hw + 18, sy - 2, 4, 4);
  }

  // 3. Stepped Calibration Progress Bar & Tactical Telemetry Readout
  const syncP = easeOutExpo(clamp((t - 0.1) / 0.68));
  const pct = Math.min(100, Math.round(syncP * 100));
  const barW = hw * 1.44;
  const barY = cy + hh + 22;
  const barX = cx - barW * 0.5;

  // Bar track hairline
  ctx.fillStyle = rgba(palette.fgRgb, 0.14);
  ctx.fillRect(barX, barY, barW, 2);
  // Active Klein blue progress fill
  ctx.fillStyle = palette.accent;
  ctx.fillRect(barX, barY, barW * syncP, 2);

  // Micro tactical labels above & below calibration frame
  const fs = isMobile ? 9.5 : 10.5;
  ctx.font = `500 ${fs}px "JetBrains Mono", "Noto Sans SC", monospace`;
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(palette.fgRgb, 0.68);
  ctx.fillText('PRTS // NEURAL LINK', cx - hw, cy - hh - 10);

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.accent;
  ctx.fillText(`SYNC ${String(pct).padStart(3, '0')}%`, cx + hw, cy - hh - 10);

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(palette.fgRgb, 0.78);
  const authText = t < 0.42 ? 'VERIFYING IDENTITY...' : 'AUTH // 凛冬初十 [BAXTERL]';
  ctx.fillText(authText, barX, barY + 9);

  ctx.textAlign = 'right';
  ctx.fillStyle = rgba(palette.fgRgb, 0.46);
  ctx.fillText(t < 0.72 ? 'Z-DRIVE INIT' : 'BREACH READY', barX + barW, barY + 9);

  // Brief surgical shutter flash at 0.86s launching into Stage 1 Z-Warp
  if (t >= 0.85 && t < 0.93) {
    const f = 1 - (t - 0.85) / 0.08;
    ctx.strokeStyle = rgba(palette.accentRgb, f * 0.65);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
    ctx.stroke();
  }

  ctx.restore();
  void height;
}

/**
 * Arknights-style 45° chamfered tactical callout leader lines connecting
 * the outer 3D orbital aperture plane to the bottom-left & bottom-right modules.
 */
function renderCalloutLeaders(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  palette: ThemePalette,
  progress: number
): void {
  if (progress <= 0.01) return;
  const outerPlane = projectPlane(1.38, cam);
  if (!outerPlane.visible) return;

  const rOrbit = 202 * outerPlane.scale + 26;
  const { width, height } = cam;

  // Left leader: from 162° on aperture perimeter -> crisp 45° chamfer into open space above Identity module
  const aL = (162 * Math.PI) / 180;
  const sxL = outerPlane.cx + Math.cos(aL) * rOrbit;
  const syL = outerPlane.cy + Math.sin(aL) * rOrbit;
  const midXL = sxL - 34;
  const midYL = Math.min(syL + 34, height - 340);
  const endXL = Math.min(midXL - 44, Math.max(40, width * 0.23));
  const endYL = midYL;

  // Right leader: from 18° on aperture perimeter -> crisp 45° chamfer into open space above QQ Contact module
  const aR = (18 * Math.PI) / 180;
  const sxR = outerPlane.cx + Math.cos(aR) * rOrbit;
  const syR = outerPlane.cy + Math.sin(aR) * rOrbit;
  const midXR = sxR + 34;
  const midYR = Math.min(syR + 34, height - 340);
  const endXR = Math.max(midXR + 44, Math.min(width - 40, width * 0.77));
  const endYR = midYR;

  // Guard against overly tight viewports
  if (midYL > height - 290 || width < 1100) return;

  ctx.save();
  drawAnimatedPolyline(ctx, [
    [sxL, syL],
    [midXL, midYL],
    [endXL, endYL],
  ], progress, palette, 'ID-01');

  drawAnimatedPolyline(ctx, [
    [sxR, syR],
    [midXR, midYR],
    [endXR, endYR],
  ], progress, palette, 'SIG-QQ');
  ctx.restore();
}

function drawAnimatedPolyline(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  progress: number,
  palette: ThemePalette,
  tag: string
): void {
  // Compute segment lengths
  const segs: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(d);
    total += d;
  }
  if (total <= 1) return;

  let rem = total * progress;
  ctx.strokeStyle = rgba(palette.fgRgb, 0.28);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);

  let tipX = pts[0][0];
  let tipY = pts[0][1];
  for (let i = 0; i < segs.length; i++) {
    if (rem <= 0) break;
    const d = segs[i];
    if (rem >= d) {
      tipX = pts[i + 1][0];
      tipY = pts[i + 1][1];
      ctx.lineTo(tipX, tipY);
      rem -= d;
    } else {
      const f = rem / d;
      tipX = lerp(pts[i][0], pts[i + 1][0], f);
      tipY = lerp(pts[i][1], pts[i + 1][1], f);
      ctx.lineTo(tipX, tipY);
      rem = 0;
    }
  }
  ctx.stroke();

  // Origin square pip on aperture perimeter
  ctx.fillStyle = palette.accent;
  ctx.fillRect(pts[0][0] - 2, pts[0][1] - 2, 4, 4);

  // Leading tip pip + micro tag once drawn
  ctx.fillStyle = rgba(palette.fgRgb, 0.7);
  ctx.fillRect(tipX - 1.5, tipY - 1.5, 3, 3);

  if (progress > 0.72) {
    const ta = clamp((progress - 0.72) / 0.28);
    const isLeft = pts[2][0] < pts[0][0];
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.fillStyle = rgba(palette.fgRgb, 0.42 * ta);
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(tag, pts[2][0], pts[2][1] - 4);
  }
}
