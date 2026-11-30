import { clamp, easeOutExpo, lerp } from '../core/math';
import { rgba, type ThemePalette } from '../core/theme';

export interface StripParams {
  t: number;
  width: number;
  height: number;
  isMobile: boolean;
  scrollP: number;
  reducedMotion: boolean;
}

const TOP_MARQUEE =
  'TENFLAKE.CN  //  01 → ∞  //  CONSTRUCTIVE SPACE   ✦   DIGITAL CRAFT · CODE & VISUAL SYSTEMS   ✦   ';
const BOTTOM_MARQUEE =
  '01 WORKS  //  02 LAB  //  03 NOTES  //  04 ABOUT  //  TENFLAKE.CN  ✦  Z-AXIS APERTURE  //  ';

/**
 * Restrained Top & Bottom Edge Kinetic Strips (Stage 2.1s+ -> Persistent Stage 3)
 *
 * Strictly minimalist and architectural — never overwhelms the centerpiece aperture:
 *  - Top: 1 ultra-thin elastic sine-wave barcode strip (7px) with 1 flowing Klein Blue cell
 *         + 1 hairline minimal marquee strip (20px)
 *  - Bottom: mirrored hairline marquee strip + ultra-thin elastic barcode strip
 */
export function renderKineticStrips(
  ctx: CanvasRenderingContext2D,
  palette: ThemePalette,
  params: StripParams
): void {
  const { t, width, height, isMobile, scrollP, reducedMotion } = params;

  // Enter crisply during Stage 2 (2.05s -> 2.75s) with easeOutExpo horizontal wipe
  const enterT = reducedMotion ? 1 : clamp((t - 2.05) / 0.65);
  if (enterT <= 0.001) return;

  const wipe = easeOutExpo(enterT);

  // Gracefully fade out as user scrolls past hero so editorial sections stay ultra-clean
  const scrollFade = clamp(1 - scrollP * 2.2);
  if (scrollFade <= 0.01) return;

  const padX = isMobile ? 16 : 36;
  const innerW = Math.max(120, width - padX * 2);
  const topY = isMobile ? 46 : 50;
  const barH = isMobile ? 6 : 7;
  const marqueeH = isMobile ? 19 : 21;
  const gap = 4;
  const bottomBlockH = barH + marqueeH + gap;
  const bottomY = height - (isMobile ? 44 : 48) - bottomBlockH;

  ctx.save();
  ctx.globalAlpha = scrollFade;

  // --- TOP STRIP: Elastic Barcode (above) + Minimal Hairline Marquee (below) ---
  drawClippedWipe(ctx, padX, topY, innerW, bottomBlockH, wipe, 'left', () => {
    drawElasticBarcode(
      ctx,
      padX,
      topY,
      innerW,
      barH,
      t,
      1,
      palette,
      isMobile,
      reducedMotion
    );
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

  // --- BOTTOM STRIP: Minimal Hairline Marquee (above) + Elastic Barcode (below) ---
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

/**
 * Elastic Raster Dynamic Barcode Strip
 * Variable-width vertical bars modulated by traveling sine wave + SINGLE flowing Klein Blue cell!
 */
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

  // Single flowing International Klein Blue cell index traveling cleanly across the strip
  const rawBluePos = ((phaseT * 7.5 * dir) % cols + cols) % cols;
  const blueIdx = Math.floor(rawBluePos);

  for (let i = 0; i < cols; i++) {
    // Traveling sine wave controls bar width (Swiss kinetic raster feel)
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

/**
 * Ultra-restrained hairline-bordered kinetic marquee strip
 */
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
  // Top & bottom 1px architectural hairlines
  ctx.strokeStyle = rgba(palette.fgRgb, 0.16);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, Math.round(y) + 0.5);
  ctx.lineTo(x + w, Math.round(y) + 0.5);
  ctx.moveTo(x, Math.round(y + h) + 0.5);
  ctx.lineTo(x + w, Math.round(y + h) + 0.5);
  ctx.stroke();

  const fontSize = isMobile ? 9.5 : 10.5;
  ctx.font = `500 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = rgba(palette.fgRgb, 0.58);

  const tw = ctx.measureText(text).width;
  if (tw <= 1) return;

  const speed = isMobile ? 28 : 34;
  const scrollOffset = reducedMotion ? 0 : (t * speed * dir) % tw;
  const startX = x + ((scrollOffset % tw) + tw) % tw - tw;
  const midY = y + h * 0.54;

  for (let px = startX; px < x + w + tw; px += tw) {
    ctx.fillText(text, px, midY);
  }
}
