import {
  TAU,
  beatPulse,
  clamp,
  drawStar4,
  easeOutBack,
  easeOutExpo,
  electricalSnap,
  lerp,
} from '../core/math';
import { rgba, type ThemePalette } from '../core/theme';
import { type Camera3D, projectPlane } from '../core/zEngine';

export interface ApertureParams {
  t: number;
  pointerEnergy: number;
  reducedMotion: boolean;
}

export interface ApertureTelemetry {
  angleDeg: number;
}

/** Timeline landmarks matching Stage 0 (Boot) -> Stage 1 (Warp) -> Stage 2 (Aperture Lock) -> Stage 3 (Live) */
export const STAGE2_START = 2.55;
export const STAGE3_START = 4.15;

/**
 * STAGE 2 (2.55s – 4.15s) & STAGE 3 (4.15s+) · TRUE 3D Z-AXIS MECHANICAL APERTURE
 *
 * Layered strictly across real 3D world Z planes (back-to-front painter's order):
 *  1. Deep Core (z = 4.60): International Klein Blue ✦ coordinate star + reticle
 *  2. Inner Layer (z = 4.20 → 2.40): 7 staggered 3D nested square frames with elastic lag
 *  3. Middle Layer (z = 2.16 → 1.62): 4 counter-rotating segmented arc apertures (mono + 1 prominent Klein Blue thick arc)
 *  4. Outer Layer (z = 1.38): Ultra-fine dashed orbital ring + 360° vernier degree ticks + 4 orbital satellite nodes
 */
export function renderMechanicalAperture(
  ctx: CanvasRenderingContext2D,
  cam: Camera3D,
  palette: ThemePalette,
  params: ApertureParams
): ApertureTelemetry {
  const { t, pointerEnergy, reducedMotion } = params;

  const stage2T = reducedMotion ? 10 : Math.max(0, t - STAGE2_START);
  const idleT = reducedMotion ? 0 : Math.max(0, t - STAGE3_START);

  const lockKick =
    reducedMotion || t < STAGE2_START
      ? 0
      : Math.exp(-Math.max(0, t - (STAGE2_START + 0.02)) / 0.24);
  const breath = reducedMotion
    ? 0
    : t < STAGE3_START
      ? beatPulse(stage2T, 0.55, 0.16) * 0.45
      : 0.5 + 0.5 * Math.sin(idleT * 1.45);

  const lockRotP = reducedMotion ? 1 : easeOutBack(clamp(stage2T / 1.25), 1.45);
  const idleDrift = reducedMotion ? 0 : idleT * 0.16;
  const masterAngle = lockRotP * (Math.PI / 4) + idleDrift;

  // ===========================================================================
  // 1. DEEPEST CORE (wz = 4.60): INTERNATIONAL KLEIN BLUE ✦ COORDINATE STAR
  // ===========================================================================
  {
    const coreZ = 4.6;
    const plane = projectPlane(coreZ, cam);
    const starIgnition = reducedMotion ? 1 : electricalSnap(t, 0.0);

    if (plane.visible && starIgnition > 0) {
      const nearFade = clamp((plane.dz - 0.12) / 0.45);
      const baseStarR =
        t < STAGE2_START
          ? lerp(12, 18, clamp((t - 0.9) / 1.65)) *
            (1 + (reducedMotion ? 0 : beatPulse(t, 0.45, 0.1) * 0.16))
          : 46 * plane.scale * (1 + lockKick * 0.22 + breath * 0.05 + pointerEnergy * 0.04);

      const starR = clamp(baseStarR, 8, 28);
      const starRot = reducedMotion ? 0 : t < STAGE2_START ? t * 0.45 : -masterAngle * 0.85;

      ctx.save();
      ctx.globalAlpha = starIgnition * nearFade;

      if (stage2T > 0.05 || reducedMotion) {
        const retP = reducedMotion ? 1 : easeOutExpo(clamp(stage2T / 0.5));
        const retR = starR * 1.85 * retP;
        ctx.strokeStyle = rgba(palette.fgRgb, 0.32);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(plane.cx - retR, plane.cy);
        ctx.lineTo(plane.cx - starR * 1.15, plane.cy);
        ctx.moveTo(plane.cx + starR * 1.15, plane.cy);
        ctx.lineTo(plane.cx + retR, plane.cy);
        ctx.moveTo(plane.cx, plane.cy - retR);
        ctx.lineTo(plane.cx, plane.cy - starR * 1.15);
        ctx.moveTo(plane.cx, plane.cy + starR * 1.15);
        ctx.lineTo(plane.cx, plane.cy + retR);
        ctx.stroke();

        ctx.strokeStyle = rgba(palette.accentRgb, 0.48 * retP);
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.arc(plane.cx, plane.cy, starR * 1.48, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      drawStar4(ctx, plane.cx, plane.cy, starR, starR * 0.25, palette.accent, starRot);
      ctx.restore();
    }
  }

  if (!reducedMotion && t < STAGE2_START) {
    return {
      angleDeg: ((t * 160) % 360 + 360) % 360,
    };
  }

  // ===========================================================================
  // 2. INNER LAYER (Deep Z Planes: wz = 4.20 down to 2.40, 7 Nested Frames)
  // ===========================================================================
  const squareCount = 7;
  for (let i = squareCount - 1; i >= 0; i--) {
    const wz = 2.4 + i * 0.3;
    const plane = projectPlane(wz, cam);
    if (!plane.visible) continue;

    const delay = (squareCount - 1 - i) * 0.055;
    const enterP = reducedMotion ? 1 : easeOutBack(clamp((stage2T - delay) / 0.56), 1.55);
    if (enterP <= 0.01) continue;

    const nearFade = clamp((plane.dz - 0.14) / 0.42);
    const farVisibility = clamp(1 - (plane.dz - 3.8) / 4.2, 0.28, 1);

    const worldSize = lerp(280, 128, i / (squareCount - 1));
    const size = worldSize * plane.scale * enterP * (1 + breath * 0.018 * (1 - i / squareCount));
    if (size < 8 || size > Math.max(cam.width, cam.height) * 2.4) continue;

    const lagWave = reducedMotion
      ? 0
      : Math.sin(t * 1.35 - i * 0.38) * 0.095 + lockKick * (i * 0.045);
    const layerRot = cam.roll + Math.PI / 4 + masterAngle * 0.55 - i * 0.085 + lagWave;

    const isBoldFrame = i % 2 === 0;
    const isDashedEcho = i === 1 || i === 4;
    const frameAlpha = lerp(0.94, 0.52, i / (squareCount - 1)) * nearFade * farVisibility;

    ctx.save();
    ctx.translate(plane.cx, plane.cy);
    ctx.rotate(layerRot);
    ctx.globalAlpha = frameAlpha;

    const half = size * 0.5;
    const lw = isBoldFrame
      ? clamp(lerp(4.2, 1.8, i / (squareCount - 1)) * (plane.scale / 0.62), 1.2, 6.2)
      : clamp(1.3 * (plane.scale / 0.62), 0.85, 2.2);

    ctx.strokeStyle = palette.fg;
    ctx.lineWidth = lw;
    if (isDashedEcho) {
      ctx.setLineDash([6, 5]);
    }
    ctx.strokeRect(-half, -half, size, size);
    ctx.setLineDash([]);

    if (isBoldFrame && size > 42) {
      const pip = clamp(lw * 1.15, 2, 5);
      ctx.fillStyle = i === squareCount - 1 ? palette.accent : palette.fg;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          ctx.fillRect(sx * half - pip * 0.5, sy * half - pip * 0.5, pip, pip);
        }
      }
    }

    ctx.restore();
  }

  // ===========================================================================
  // 3. MIDDLE LAYER (Mid Z Planes: wz = 2.16 down to 1.62)
  // ===========================================================================
  const arcBands = [
    {
      wz: 2.16,
      worldR: 194,
      baseLw: 10.0,
      segs: 3,
      dir: -1,
      speed: 0.28,
      baseDuty: 0.44,
      breathAmp: 0.08,
      isAccent: false,
      delay: 0.14,
      alpha: 0.82,
    },
    {
      wz: 1.98,
      worldR: 204,
      baseLw: 5.5,
      segs: 8,
      dir: 1,
      speed: 0.46,
      baseDuty: 0.38,
      breathAmp: 0.07,
      isAccent: false,
      delay: 0.22,
      alpha: 0.88,
    },
    {
      wz: 1.8,
      worldR: 214,
      baseLw: 16.5,
      segs: 4,
      dir: -1,
      speed: 0.36,
      baseDuty: 0.44,
      breathAmp: 0.1,
      isAccent: true,
      delay: 0.28,
      alpha: 0.98,
    },
    {
      wz: 1.62,
      worldR: 218,
      baseLw: 8.0,
      segs: 6,
      dir: 1,
      speed: 0.24,
      baseDuty: 0.48,
      breathAmp: 0.06,
      isAccent: false,
      delay: 0.36,
      alpha: 0.92,
    },
  ];

  for (let b = 0; b < arcBands.length; b++) {
    const band = arcBands[b];
    const plane = projectPlane(band.wz, cam);
    if (!plane.visible) continue;

    const enterP = reducedMotion ? 1 : easeOutBack(clamp((stage2T - band.delay) / 0.62), 1.48);
    if (enterP <= 0.01) continue;

    const nearFade = clamp((plane.dz - 0.16) / 0.38);
    const r = band.worldR * plane.scale * enterP;
    if (r < 12 || r > Math.max(cam.width, cam.height) * 2.1) continue;

    const lw = clamp(band.baseLw * plane.scale, 2.5, 24);
    const rot =
      cam.roll +
      band.dir * (lockRotP * (Math.PI / 3) * (0.7 + b * 0.18) + idleT * band.speed + b * 0.55);

    const dutyOsc = reducedMotion
      ? 0
      : Math.sin(t * (1.8 + b * 0.35) + b * 1.7) * band.breathAmp + lockKick * 0.08;
    const duty = clamp(band.baseDuty + dutyOsc, 0.16, 0.78);
    const span = TAU / band.segs;

    ctx.save();
    ctx.translate(plane.cx, plane.cy);
    ctx.rotate(rot);
    ctx.globalAlpha = band.alpha * nearFade;
    ctx.strokeStyle = band.isAccent ? palette.accent : palette.fg;
    ctx.lineWidth = lw;
    ctx.lineCap = 'butt';

    for (let s = 0; s < band.segs; s++) {
      const a0 = s * span;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a0 + span * duty);
      ctx.stroke();
    }

    if (band.isAccent) {
      ctx.strokeStyle = rgba(palette.fgRgb, 0.16);
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  // ===========================================================================
  // 4. OUTER LAYER (Near Z Plane: wz = 1.38)
  // ===========================================================================
  const outerZ = 1.38;
  const outerPlane = projectPlane(outerZ, cam);
  const outerEnter = reducedMotion ? 1 : easeOutBack(clamp((stage2T - 0.32) / 0.72), 1.32);

  if (outerPlane.visible && outerEnter > 0.01) {
    const nearFade = clamp((outerPlane.dz - 0.16) / 0.36);
    const rOrbit = 202 * outerPlane.scale * outerEnter;

    if (rOrbit > 16 && rOrbit < Math.max(cam.width, cam.height) * 2.2) {
      const orbitRot = cam.roll + (reducedMotion ? 0 : idleT * 0.12 + lockRotP * 0.25);

      ctx.save();
      ctx.translate(outerPlane.cx, outerPlane.cy);
      ctx.globalAlpha = nearFade;

      ctx.save();
      ctx.rotate(orbitRot);
      ctx.strokeStyle = rgba(palette.fgRgb, 0.56);
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, rOrbit, 0, TAU);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.strokeStyle = rgba(palette.fgRgb, 0.2);
      ctx.beginPath();
      ctx.arc(0, 0, rOrbit + 10, 0, TAU);
      ctx.stroke();

      const tickBase = rOrbit + 10;
      ctx.beginPath();
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * TAU;
        const isCardinal = i % 18 === 0;
        const isMajor = i % 6 === 0;
        const len = isCardinal ? 11 : isMajor ? 7 : 3.5;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        ctx.moveTo(ca * tickBase, sa * tickBase);
        ctx.lineTo(ca * (tickBase + len), sa * (tickBase + len));
      }
      ctx.strokeStyle = rgba(palette.fgRgb, 0.44);
      ctx.lineWidth = 1;
      ctx.stroke();

      if (rOrbit > 96) {
        ctx.font = '500 9px "JetBrains Mono", monospace';
        ctx.fillStyle = rgba(palette.fgRgb, 0.46);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const degLabels = ['000°', '090°', '180°', '270°'];
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 - Math.PI / 2;
          const lr = tickBase + 22;
          ctx.fillText(degLabels[k], Math.cos(a) * lr, Math.sin(a) * lr);
        }
      }

      const satOrbitRot = reducedMotion ? 0 : idleT * 0.26 + lockRotP * (Math.PI * 0.6);
      for (let k = 0; k < 4; k++) {
        const a = satOrbitRot + (k * Math.PI) / 2;
        const sx = Math.cos(a) * rOrbit;
        const sy = Math.sin(a) * rOrbit;
        const isBlue = k % 2 === 0;

        ctx.strokeStyle = isBlue ? rgba(palette.accentRgb, 0.55) : rgba(palette.fgRgb, 0.42);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sx, sy, 8.5, 0, TAU);
        ctx.stroke();

        ctx.fillStyle = isBlue ? palette.accent : palette.fg;
        ctx.beginPath();
        ctx.arc(sx, sy, isBlue ? 3.5 : 3.0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      const calInner = rOrbit + 26;
      const calOuter = rOrbit + 44;
      ctx.strokeStyle = rgba(palette.fgRgb, 0.28);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-calOuter, 0);
      ctx.lineTo(-calInner, 0);
      ctx.moveTo(calInner, 0);
      ctx.lineTo(calOuter, 0);
      ctx.moveTo(0, -calOuter);
      ctx.lineTo(0, -calInner);
      ctx.moveTo(0, calInner);
      ctx.lineTo(0, calOuter);
      ctx.stroke();

      ctx.restore();
    }
  }

  return {
    angleDeg: ((((masterAngle * 180) / Math.PI) % 360) + 360) % 360,
  };
}
