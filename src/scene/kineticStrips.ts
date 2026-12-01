import { clamp, easeOutExpo, lerp } from '../core/math';
import { rgba, type ThemePalette } from '../core/theme';

export interface StripParams {
  t: number;
  width: number;
  height: number;
  isMobile: boolean;
  reducedMotion: boolean;
}

const TOP_MARQUEE =
  'TENFLAKE.CN  //  01 → ∞  //  凛冬初十  ✦  BAXTERL  //  CONSTRUCTIVE SPACE   ✦   ';
const BOTTOM_MARQUEE =
  'QQ 2954839300  //  MINECRAFT · TOOLS · AI · WEB MOTION  ✦  TENFLAKE.CN  //  CHONGQING UTC+8   ✦   ';

/**
 * Restrained Top & Bottom Edge Kinetic Strips (Stage 2.80s+ -> Persistent Stage 3)
 *  - Top: 1 ultra-thin elastic sine-wave barcode strip + 1 minimal hairline marquee
 *  - Bottom: mirrored hairline marquee + ultra-thin elastic barcode strip
 */
export function renderKineticStrips(
  ctx: CanvasRenderingContext2D,
  palette: ThemePalette,
  params: StripParams
): void {
  const { t, width, height, isMobile, reducedMotion } = params;

  const enterT = reducedMotion ? 1 : clamp((t - 2.8) / 0.65);
  if (enterT <= 0.001) return;

  const wipe = easeOutExpo(enterT);
  const padX = isMobile ? 14 : 36;
  const innerW = Math.max(120, width - padX * 2);
  const topY = isMobile ? 42 : 48;
  const barH = isMobile ? 6 : 7;
  const marqueeH = isMobile ? 18 : 20;
  const gap = 4;
  const bottomBlockH = barH + marqueeH + gap;
  const bottomY = height - (isMobile ? 40 : 46) - bottomBlockH;

  ctx.save();

  drawClippedWipe(ctx, padX, topY, innerW, bottomBlockH, wipe, 'left', () => {
    drawElasticBarcode(ctx, padX, topY, innerW, barH, t, 1, palette, isMobile, reducedMotion);
    drawHairlineMarquee(
      ctx,
      padX,
      topY + barH + gap,
      innerW,
      marqueeH,
      TOP_MARQUEE,
      t,
      1,
      palette,
      isMobile,
      reducedMotion
    );
  });

  drawClippedWipe(ctx, padX, bottomY, innerW, bottomBlockH, wipe, 'right', () => {
    drawHairlineMarquee(
      ctx,
      padX,
      bottomY,
      innerW,
      marqueeH,
      BOTTOM_MARQUEE,
      t,
      -1,
      palette,
      isMobile,
      reducedMotion
    );
    drawElasticBarcode(
      ctx,
      padX,
      bottomY + marqueeH + gap,
      innerW,
      barH,
      t,
      -1,
      palette,
      isMobile,
      reducedMotion
    );
  });

  ctx.restore();
}

function drawClippedWipe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  wipe: number,
  from: 'left' | 'right',
  drawFn: () => void
): void {
  const cw = w * wipe;
  const cx = from === 'left' ? x : x + (w - cw);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx, y - 1, cw, h + 2);
  ctx.clip();
  drawFn();
  ctx.restore();
}

function drawElasticBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  dir: 1 | -1,
  palette: ThemePalette,
  isMobile: boolean,
  reducedMotion: boolean
): void {
  const cols = isMobile ? 34 : Math.max(48, Math.min(84, Math.floor(w / 18)));
  const cellW = w / cols;
  const phaseT = reducedMotion ? 0.5 : t;

  const rawBluePos = (((phaseT * 7.5 * dir) % cols) + cols) % cols;
  const blueIdx = Math.floor(rawBluePos);

  for (let i = 0; i < cols; i++) {
    const wave = 0.5 + 0.5 * Math.sin(i * 0.36 - phaseT * 3.4 * dir);
    const barW = Math.max(1, cellW * lerp(0.14, 0.72, wave));
    const bx = x + i * cellW + (cellW - barW) * 0.5;

    if (i === blueIdx) {
      ctx.fillStyle = palette.accent;
      ctx.fillRect(bx, y, Math.max(barW, 2.5), h);
    } else {
      ctx.fillStyle = rgba(palette.fgRgb, lerp(0.24, 0.62, wave));
      ctx.fillRect(bx, y, barW, h);
    }
  }
}

function drawHairlineMarquee(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  t: number,
  dir: 1 | -1,
  palette: ThemePalette,
  isMobile: boolean,
  reducedMotion: boolean
): void {
  ctx.strokeStyle = rgba(palette.fgRgb, 0.16);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, Math.round(y) + 0.5);
  ctx.lineTo(x + w, Math.round(y) + 0.5);
  ctx.moveTo(x, Math.round(y + h) + 0.5);
  ctx.lineTo(x + w, Math.round(y + h) + 0.5);
  ctx.stroke();

  const fontSize = isMobile ? 9.5 : 10.5;
  ctx.font = `500 ${fontSize}px "JetBrains Mono", "Noto Sans SC", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(palette.fgRgb, 0.58);

  const tw = ctx.measureText(text).width;
  if (tw <= 1) return;

  const speed = isMobile ? 28 : 34;
  const scrollOffset = reducedMotion ? 0 : (t * speed * dir) % tw;
  const startX = x + (((scrollOffset % tw) + tw) % tw) - tw;
  const midY = y + h * 0.54;

  for (let px = startX; px < x + w + tw; px += tw) {
    ctx.fillText(text, px, midY);
  }
}
