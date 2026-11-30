import { hash1 } from './math';
import type { ThemeMode } from './theme';

/**
 * Tactile Archival Cotton-Paper Texture Engine
 * - Subtle vertical print-roller micro-scratches & tiny archival flecks (PAPER mode)
 * - 15Hz ultra-fine deterministic risograph grain (pre-baked tile set, zero GC per frame)
 */
export class PaperTextureEngine {
  private scratchCanvas: HTMLCanvasElement | null = null;
  private scratchW = 0;
  private scratchH = 0;
  private grainFrames: HTMLCanvasElement[] = [];
  private grainPatterns: (CanvasPattern | null)[] = [];
  private readonly grainSize = 256;

  constructor() {
    for (let f = 0; f < 8; f++) {
      this.grainFrames.push(this.buildGrainTile(f));
    }
  }

  private buildGrainTile(seedIndex: number): HTMLCanvasElement {
    const size = this.grainSize;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const data = img.data;

    let s = ((seedIndex + 1) * 987654321) >>> 0;
    for (let i = 0; i < data.length; i += 4) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const v = (s >>> 24) & 0xff;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 20; // ultra-restrained print grain
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  private ensureScratchOverlay(w: number, h: number): void {
    if (this.scratchCanvas && this.scratchW === w && this.scratchH === h) return;
    this.scratchW = w;
    this.scratchH = h;

    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    const ctx = c.getContext('2d')!;

    // Subtle warm cotton-paper radial vignette (low frequency, archival)
    const grad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      Math.min(w, h) * 0.24,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.76, 'rgba(130, 122, 108, 0.025)');
    grad.addColorStop(1, 'rgba(42, 36, 28, 0.068)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Restrained vertical cotton-paper micro-scratches
    const scratchCount = Math.max(24, Math.min(54, Math.round(w / 32)));
    ctx.lineWidth = 0.75;
    for (let i = 0; i < scratchCount; i++) {
      const x = Math.round(hash1(i * 19.3 + 4.1) * w) + 0.5;
      const y0 = hash1(i * 31.7 + 1.2) * h;
      const len = 70 + hash1(i * 47.9) * Math.min(460, h * 0.55);
      const alpha = 0.022 + hash1(i * 11.3) * 0.036;
      ctx.strokeStyle =
        i % 3 === 0 ? `rgba(255, 255, 255, ${alpha * 1.15})` : `rgba(20, 18, 15, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 + len);
      ctx.stroke();
    }

    // Ultra-fine archival fiber flecks
    const fleckCount = Math.max(70, Math.min(150, Math.round((w * h) / 11000)));
    for (let i = 0; i < fleckCount; i++) {
      const x = hash1(i * 73.1 + 2.5) * w;
      const y = hash1(i * 91.7 + 8.1) * h;
      const r = 0.5 + hash1(i * 17.3) * 0.9;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(16, 15, 18, 0.048)' : 'rgba(255, 255, 255, 0.045)';
      ctx.fillRect(x, y, r, r);
    }

    this.scratchCanvas = c;
  }

  public apply(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    mode: ThemeMode,
    reducedMotion: boolean
  ): void {
    const frameIdx = reducedMotion ? 0 : Math.floor(t * 15) % this.grainFrames.length;
    if (this.grainPatterns.length !== this.grainFrames.length) {
      this.grainPatterns = this.grainFrames.map((tile) => ctx.createPattern(tile, 'repeat'));
    }

    ctx.save();
    if (mode === 'paper') {
      this.ensureScratchOverlay(w, h);
      if (this.scratchCanvas) {
        ctx.drawImage(this.scratchCanvas, 0, 0, w, h);
      }
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.36;
      const pat = this.grainPatterns[frameIdx];
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
      }
    } else {
      // VOID mode stays pitch-dark & razor sharp, with an almost imperceptible anti-banding whisper
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.1;
      const pat = this.grainPatterns[frameIdx];
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
      }
    }
    ctx.restore();
  }
}
