import './styles.css';
import { MicroSfxEngine } from './audio/microSfx';
import { renderEditorialSections } from './content/sections';
import { clamp, damp, easeInExpo, easeOutBack, easeOutExpo, lerp } from './core/math';
import { PaperTextureEngine } from './core/paperTexture';
import { PALETTES, type ThemeMode } from './core/theme';
import { createResponsiveCamera, type Camera3D } from './core/zEngine';
import { renderKineticStrips } from './scene/kineticStrips';
import { renderMechanicalAperture } from './scene/stageAperture';
import { renderSpacetimeLayer } from './scene/stageSpacetime';

interface SeekOptions {
  theme?: ThemeMode;
  scrollP?: number;
  pointerX?: number;
  pointerY?: number;
}

declare global {
  interface Window {
    __tenflakeReady?: boolean;
    __tenflakeSeek?: (t: number, opts?: SeekOptions) => void;
    __tenflakeState?: () => { t: number; theme: ThemeMode; stage: string };
  }
}

class TenflakeApp {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private paperEngine = new PaperTextureEngine();
  private sfx = new MicroSfxEngine();

  private width = window.innerWidth;
  private height = window.innerHeight;
  private dpr = Math.min(window.devicePixelRatio || 1, 2);
  private isMobile = window.innerWidth <= 960;

  private theme: ThemeMode = 'void';
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Timeline clock (0.0 -> 1.8s Stage 1, 1.8 -> 3.4s Stage 2, 3.4s+ Stage 3)
  private t = 0;
  private lastPerf = performance.now();
  private manualSeekLock = false;
  private heroRevealed = false;

  // Interactive parallax & scroll state (target vs smoothly damped current)
  private targetPtrX = 0;
  private targetPtrY = 0;
  private ptrX = 0;
  private ptrY = 0;

  private targetScrollP = 0;
  private scrollP = 0;

  // DOM references
  private heroStageEl: HTMLElement;
  private hudPhaseEl: HTMLElement | null;
  private hudCoordsEl: HTMLElement | null;
  private hudPointerEl: HTMLElement | null;
  private hudScrollEl: HTMLElement | null;
  private themeBtn: HTMLButtonElement | null;
  private themeLabelEl: HTMLElement | null;
  private replayBtn: HTMLButtonElement | null;
  private sfxBtn: HTMLButtonElement | null;
  private sfxLabelEl: HTMLElement | null;
  private themeMetaEl: HTMLMetaElement | null;

  constructor() {
    const canvas = document.getElementById('stage-canvas') as HTMLCanvasElement | null;
    if (!canvas) throw new Error('Missing #stage-canvas');
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;

    this.heroStageEl = document.getElementById('hero-stage')!;
    this.hudPhaseEl = document.getElementById('hud-phase');
    this.hudCoordsEl = document.getElementById('hud-coords');
    this.hudPointerEl = document.getElementById('hud-pointer');
    this.hudScrollEl = document.getElementById('hud-scroll');
    this.themeBtn = document.getElementById('btn-theme') as HTMLButtonElement | null;
    this.themeLabelEl = document.getElementById('theme-label');
    this.replayBtn = document.getElementById('btn-replay') as HTMLButtonElement | null;
    this.sfxBtn = document.getElementById('btn-sfx') as HTMLButtonElement | null;
    this.sfxLabelEl = document.getElementById('sfx-label');
    this.themeMetaEl = document.querySelector('meta[name="theme-color"]');

    // Render editorial content sections
    const editorialEl = document.getElementById('editorial-content');
    if (editorialEl) {
      renderEditorialSections(editorialEl, () => this.sfx.playHoverTick());
    }

    // Parse optional URL parameters (?theme=paper, ?t=2.8) for deterministic previews
    const urlParams = new URLSearchParams(window.location.search);
    const urlTheme = urlParams.get('theme');
    if (urlTheme === 'paper' || urlTheme === 'void') {
      this.setTheme(urlTheme, false);
    } else {
      this.setTheme('void', false);
    }

    if (this.reducedMotion) {
      this.t = 4.0;
      this.setHeroRevealed(true);
    }

    const urlT = urlParams.get('t');
    if (urlT !== null && !Number.isNaN(Number(urlT))) {
      this.manualSeekLock = true;
      this.t = Math.max(0, Number(urlT));
      this.setHeroRevealed(this.t >= 3.15);
    }

    this.resize();
    this.bindEvents();
    this.exposeInspectionHooks();

    // Render immediate frame 0 before starting RAF loop
    this.renderFrame(0.016);
    window.__tenflakeReady = true;

    requestAnimationFrame(this.loop);
  }

  private resize = (): void => {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.isMobile = this.width <= 960;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    this.updateTargetScroll();
    if (this.manualSeekLock) {
      this.renderFrame(0);
    }
  };

  private updateTargetScroll = (): void => {
    const vh = Math.max(1, window.innerHeight);
    this.targetScrollP = clamp(window.scrollY / (vh * 1.15), 0, 2.2);
    document.body.classList.toggle('is-scrolled', window.scrollY > 40);
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.resize, { passive: true });
    window.addEventListener('scroll', this.updateTargetScroll, { passive: true });

    // Smooth Mouse & Touch 3D Parallax
    window.addEventListener(
      'pointermove',
      (e: PointerEvent) => {
        if (this.manualSeekLock) return;
        const nx = (e.clientX / Math.max(1, this.width) - 0.5) * 2;
        const ny = (e.clientY / Math.max(1, this.height) - 0.5) * 2;
        this.targetPtrX = clamp(nx, -1, 1);
        this.targetPtrY = clamp(ny, -1, 1);
      },
      { passive: true }
    );

    window.addEventListener('pointerleave', () => {
      if (this.manualSeekLock) return;
      this.targetPtrX = 0;
      this.targetPtrY = 0;
    });

    // Touch drag gentle parallax on mobile
    window.addEventListener(
      'touchmove',
      (e: TouchEvent) => {
        if (this.manualSeekLock || e.touches.length === 0) return;
        const touch = e.touches[0];
        const nx = (touch.clientX / Math.max(1, this.width) - 0.5) * 2;
        const ny = (touch.clientY / Math.max(1, this.height) - 0.5) * 2;
        this.targetPtrX = clamp(nx, -1, 1);
        this.targetPtrY = clamp(ny, -1, 1);
      },
      { passive: true }
    );

    // Optional mobile gyroscope subtle 3D parallax (graceful, non-blocking)
    window.addEventListener(
      'deviceorientation',
      (e: DeviceOrientationEvent) => {
        if (this.manualSeekLock || !this.isMobile) return;
        if (typeof e.gamma === 'number' && typeof e.beta === 'number') {
          this.targetPtrX = clamp(e.gamma / 32, -1, 1);
          this.targetPtrY = clamp((e.beta - 42) / 32, -1, 1);
        }
      },
      { passive: true }
    );

    // Reduced motion live preference changes
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    mq.addEventListener('change', (ev) => {
      this.reducedMotion = ev.matches;
      if (this.reducedMotion) {
        this.t = 4.0;
        this.setHeroRevealed(true);
      }
    });

    // Top-Right Control Tag: VOID / PAPER Instant Polarity Inversion
    this.themeBtn?.addEventListener('click', () => {
      const next: ThemeMode = this.theme === 'void' ? 'paper' : 'void';
      this.setTheme(next, true);
    });

    // Top-Right Control Tag: REPLAY 3.4s Intro Sequence
    this.replayBtn?.addEventListener('click', () => {
      this.replayIntro();
    });

    // Top-Right Control Tag: SFX OFF / ON
    this.sfxBtn?.addEventListener('click', () => {
      const on = this.sfx.toggle();
      this.sfxBtn?.setAttribute('aria-pressed', String(on));
      if (this.sfxLabelEl) {
        this.sfxLabelEl.textContent = on ? 'ON' : 'OFF';
      }
    });

    // Nav & brand hover micro ticks
    document.querySelectorAll('[data-nav], .brand-chip, .swiss-tag').forEach((el) => {
      el.addEventListener('mouseenter', () => this.sfx.playHoverTick());
    });
  }

  private setTheme(mode: ThemeMode, playSound: boolean): void {
    this.theme = mode;
    document.documentElement.setAttribute('data-theme', mode);
    if (this.themeMetaEl) {
      this.themeMetaEl.content = PALETTES[mode].bg;
    }
    if (this.themeLabelEl) {
      this.themeLabelEl.textContent = mode === 'void' ? 'VOID / PAPER' : 'PAPER / VOID';
    }
    if (playSound) {
      this.sfx.playPolarityFlip();
    }
  }

  private replayIntro(): void {
    this.manualSeekLock = false;
    if (window.scrollY > 4) {
      window.scrollTo({ top: 0, behavior: this.reducedMotion ? 'auto' : 'smooth' });
    }
    if (this.reducedMotion) {
      this.t = 4.0;
      this.setHeroRevealed(true);
      return;
    }
    this.t = 0;
    this.setHeroRevealed(false);
    this.sfx.resetIntroTriggers();
    this.sfx.playReplaySweep();
  }

  private setHeroRevealed(revealed: boolean): void {
    if (this.heroRevealed === revealed) return;
    this.heroRevealed = revealed;
    this.heroStageEl.classList.toggle('is-revealed', revealed);
  }

  private exposeInspectionHooks(): void {
    window.__tenflakeSeek = (targetT: number, opts?: SeekOptions) => {
      this.manualSeekLock = true;
      this.t = Math.max(0, targetT);
      if (opts?.theme) {
        this.setTheme(opts.theme, false);
      }
      if (typeof opts?.scrollP === 'number') {
        this.scrollP = opts.scrollP;
        this.targetScrollP = opts.scrollP;
        document.body.classList.toggle('is-scrolled', opts.scrollP > 0.05 || window.scrollY > 40);
      }
      if (typeof opts?.pointerX === 'number') {
        this.ptrX = opts.pointerX;
        this.targetPtrX = opts.pointerX;
      }
      if (typeof opts?.pointerY === 'number') {
        this.ptrY = opts.pointerY;
        this.targetPtrY = opts.pointerY;
      }
      this.setHeroRevealed(this.t >= 3.15);
      this.renderFrame(0);
    };

    window.__tenflakeState = () => ({
      t: this.t,
      theme: this.theme,
      stage: this.t < 1.8 ? '01-warp' : this.t < 3.4 ? '02-lock' : '03-live',
    });
  }

  /**
   * Compute Stage 1 forward Z-warp trajectory + velocity for the dashed spacetime tunnel.
   * Accelerates sharply through 0.14s -> 1.65s, then locks smoothly at 1.80s.
   */
  private computeWarpTrajectory(t: number): {
    tunnelZ: number;
    warpVelocity: number;
    tunnelIntensity: number;
    roll: number;
  } {
    if (this.reducedMotion) {
      return {
        tunnelZ: 12.6 + this.scrollP * 3.8,
        warpVelocity: 0,
        tunnelIntensity: 0.22 * clamp(1 - this.scrollP * 0.65, 0.08, 1),
        roll: 0,
      };
    }

    if (t < 1.8) {
      const p = clamp((t - 0.12) / 1.68);
      // Accelerating forward curve with a crisp mid-flight surge around 0.9s
      const surge = easeInExpo(p) * 9.2 + p * 5.6;
      const tunnelZ = surge;
      const dt = 0.01;
      const pNext = clamp((t + dt - 0.12) / 1.68);
      const nextZ = easeInExpo(pNext) * 9.2 + pNext * 5.6;
      const warpVelocity = Math.max(0, (nextZ - tunnelZ) / dt);

      // Subtle architectural banking roll during warp, snapping cleanly back to 0 at 1.8s
      const roll = Math.sin(p * Math.PI) * 0.095;
      return {
        tunnelZ,
        warpVelocity,
        tunnelIntensity: 1.0,
        roll,
      };
    }

    // Stage 2 (1.8s -> 3.4s) & Stage 3 (3.4s+):
    // Elastic settle into calm background depth tunnel + Scroll-to-Z forward motion!
    const afterT = t - 1.8;
    const settleP = clamp(afterT / 0.75);
    const lockOvershoot = easeOutBack(settleP, 1.35) * 1.15;
    const idleZDrift = Math.max(0, t - 3.4) * 0.24;
    const tunnelZ = 14.8 + lockOvershoot + idleZDrift + this.scrollP * 4.6;

    const tunnelIntensity =
      lerp(0.85, 0.24, easeOutExpo(clamp(afterT / 0.9))) *
      clamp(1 - Math.max(0, this.scrollP - 0.5) * 0.75, 0.12, 1);

    const roll = lerp(0.02, 0, easeOutExpo(clamp(afterT / 0.45))) + this.ptrX * -0.022;
    return {
      tunnelZ,
      warpVelocity: afterT < 0.45 ? lerp(6.5, 0, easeOutExpo(afterT / 0.45)) : 0.25,
      tunnelIntensity,
      roll,
    };
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastPerf) / 1000));
    this.lastPerf = now;

    if (!this.manualSeekLock) {
      if (!this.reducedMotion) {
        this.t += dt;
      }

      // Smooth damped pointer parallax & scroll-to-Z interpolation
      this.ptrX = damp(this.ptrX, this.targetPtrX, 6.2, dt);
      this.ptrY = damp(this.ptrY, this.targetPtrY, 6.2, dt);
      this.scrollP = damp(this.scrollP, this.targetScrollP, 7.5, dt);

      // Reveal hero Swiss typography cleanly right as Stage 2 completes into Stage 3
      if (!this.heroRevealed && this.t >= 3.15) {
        this.setHeroRevealed(true);
      }
    }

    this.renderFrame(dt);
    requestAnimationFrame(this.loop);
  };

  private renderFrame(_dt: number): void {
    const ctx = this.ctx;
    const palette = PALETTES[this.theme];
    const cam: Camera3D = createResponsiveCamera(this.width, this.height, this.isMobile);

    const warp = this.computeWarpTrajectory(this.t);

    // Stage 2 elastic Z-lock detent + Stage 3 Scroll-to-Z forward dive!
    const stage2T = this.reducedMotion ? 10 : Math.max(0, this.t - 1.8);
    const lockDetentZ =
      this.t < 1.8
        ? 0
        : lerp(-0.52, 0, easeOutBack(clamp(stage2T / 0.85), 1.55));

    // Scroll-to-Z drives camZ smoothly forward from 0 -> +4.25 so every 3D layer glides past the lens
    const scrollCamZ = this.scrollP * 3.85;

    // Interactive 3D Mouse/Touch Parallax (enabled smoothly as aperture locks in)
    const parallaxGain = this.reducedMotion
      ? 0.25
      : this.t < 1.8
        ? 0.16
        : lerp(0.16, 1.0, easeOutExpo(clamp(stage2T / 0.9)));

    const maxPan = this.isMobile ? 30 : 54;
    cam.camX = this.ptrX * maxPan * parallaxGain;
    cam.camY = this.ptrY * (maxPan * 0.74) * parallaxGain;
    cam.yaw = this.ptrX * 0.125 * parallaxGain;
    cam.pitch = this.ptrY * 0.095 * parallaxGain;
    cam.camZ = lockDetentZ + scrollCamZ;
    cam.roll = warp.roll;

    // Optional Web Audio micro-SFX during intro playback
    if (!this.manualSeekLock) {
      this.sfx.updateIntro(this.t, warp.tunnelZ);
    }

    // Begin crisp DPR-scaled render pass
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Clean Bipolar Ground (#060608 VOID or #F2EFE9 PAPER)
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Stage 1 Dashed-Line Spacetime Tunnel & Persistent Depth Scaffold
    renderSpacetimeLayer(ctx, cam, palette, {
      t: this.t,
      tunnelZ: warp.tunnelZ,
      warpVelocity: warp.warpVelocity,
      tunnelIntensity: warp.tunnelIntensity,
      scrollP: this.scrollP,
      reducedMotion: this.reducedMotion,
    });

    // 3. Stage 2 & Stage 3 True 3D Z-Axis Mechanical Aperture + Deep Klein Blue ✦ Star
    const pointerEnergy = clamp(Math.hypot(this.ptrX, this.ptrY));
    const telemetry = renderMechanicalAperture(ctx, cam, palette, {
      t: this.t,
      scrollP: this.scrollP,
      pointerEnergy,
      reducedMotion: this.reducedMotion,
    });

    // 4. Restrained Top & Bottom Edge Kinetic Strips (Barcode + Hairline Marquee)
    renderKineticStrips(ctx, palette, {
      t: this.t,
      width: this.width,
      height: this.height,
      isMobile: this.isMobile,
      scrollP: this.scrollP,
      reducedMotion: this.reducedMotion,
    });

    // 5. Archival Cotton-Paper Micro-Scratches + 15Hz Fine Print Grain Overlay
    this.paperEngine.apply(ctx, this.width, this.height, this.t, this.theme, this.reducedMotion);

    ctx.restore();

    // Update crisp live telemetry HUD readouts
    this.updateTelemetryHud(warp.tunnelZ, telemetry.angleDeg);
  }

  private updateTelemetryHud(tunnelZ: number, angleDeg: number): void {
    if (this.hudPhaseEl) {
      const phaseText =
        this.t < 1.8
          ? '01 // Z-WARP'
          : this.t < 3.4
            ? '02 // APERTURE LOCK'
            : this.scrollP > 0.25
              ? '03 // Z-TRANSIT'
              : '03 // LIVE SPACE';
      if (this.hudPhaseEl.textContent !== phaseText) {
        this.hudPhaseEl.textContent = phaseText;
      }
    }

    if (this.hudCoordsEl) {
      const zDisplay = (tunnelZ * 1.25).toFixed(2).padStart(5, '0');
      const degDisplay = angleDeg.toFixed(1).padStart(5, '0');
      this.hudCoordsEl.textContent = `Z +${zDisplay}m  //  θ ${degDisplay}°`;
    }

    if (this.hudPointerEl) {
      const sx = this.ptrX >= 0 ? `+${this.ptrX.toFixed(2)}` : this.ptrX.toFixed(2);
      const sy = this.ptrY >= 0 ? `+${this.ptrY.toFixed(2)}` : this.ptrY.toFixed(2);
      this.hudPointerEl.textContent = `X ${sx}  Y ${sy}`;
    }

    if (this.hudScrollEl) {
      const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.round(clamp(window.scrollY / docH) * 100);
      this.hudScrollEl.textContent = `SCR ${String(pct).padStart(2, '0')}%`;
    }
  }
}

new TenflakeApp();
