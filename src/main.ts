import './styles.css';
import { MicroSfxEngine } from './audio/microSfx';
import { clamp, damp, easeInExpo, easeOutBack, easeOutExpo, lerp } from './core/math';
import { PaperTextureEngine } from './core/paperTexture';
import { PALETTES, type ThemeMode } from './core/theme';
import { createResponsiveCamera, type Camera3D } from './core/zEngine';
import { renderKineticStrips } from './scene/kineticStrips';
import {
  renderMechanicalAperture,
  STAGE2_START,
  STAGE3_START,
} from './scene/stageAperture';
import { renderTacticalGuidance } from './scene/stageBoot';
import { renderSpacetimeLayer } from './scene/stageSpacetime';

interface SeekOptions {
  theme?: ThemeMode;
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

class TenflakeSinglePageApp {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private paperEngine = new PaperTextureEngine();
  private sfx = new MicroSfxEngine();

  private width = window.innerWidth;
  private height = window.innerHeight;
  private dpr = Math.min(window.devicePixelRatio || 1, 2);
  private isMobile = window.innerWidth <= 960;

  private colorSchemeMq = window.matchMedia('(prefers-color-scheme: dark)');
  private theme: ThemeMode = 'void';
  private forcedTheme: ThemeMode | null = null;
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Timeline clock:
  //   0.00 -> 0.95s : Stage 0 Arknights Tactical Boot & Calibration Guide
  //   0.95 -> 2.55s : Stage 1 Dashed-Line Spacetime Warp
  //   2.55 -> 4.15s : Stage 2 3D Mechanical Aperture Lock-In & Callout Leaders
  //   4.15s+        : Stage 3 Live Single-Screen Interactive Monument
  private t = 0;
  private lastPerf = performance.now();
  private manualSeekLock = false;
  private heroRevealed = false;

  // Damped 3D pointer/touch/gyro parallax + subtle wheel impulse
  private targetPtrX = 0;
  private targetPtrY = 0;
  private ptrX = 0;
  private ptrY = 0;
  private wheelImpulse = 0;
  private copyResetTimer: number | null = null;

  // DOM references
  private heroStageEl: HTMLElement;
  private hudPhaseEl: HTMLElement | null;
  private hudCoordsEl: HTMLElement | null;
  private hudPointerEl: HTMLElement | null;
  private hudPolarityTextEl: HTMLElement | null;
  private brandReplayBtn: HTMLButtonElement | null;
  private copyQqBtn: HTMLButtonElement | null;
  private qqStateEl: HTMLElement | null;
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
    this.hudPolarityTextEl = document.getElementById('hud-polarity-text');
    this.brandReplayBtn = document.getElementById('brand-replay') as HTMLButtonElement | null;
    this.copyQqBtn = document.getElementById('btn-copy-qq') as HTMLButtonElement | null;
    this.qqStateEl = document.getElementById('qq-state');
    this.themeMetaEl = document.querySelector('meta[name="theme-color"]');

    // Polarity follows system dark/light mode automatically (?theme= only for inspection)
    const urlParams = new URLSearchParams(window.location.search);
    const urlTheme = urlParams.get('theme');
    if (urlTheme === 'paper' || urlTheme === 'void') {
      this.forcedTheme = urlTheme;
      this.applyTheme(urlTheme);
    } else {
      this.applyTheme(this.colorSchemeMq.matches ? 'void' : 'paper');
    }

    if (this.reducedMotion) {
      this.t = 4.6;
      this.setHeroRevealed(true);
    }

    const urlT = urlParams.get('t');
    if (urlT !== null && !Number.isNaN(Number(urlT))) {
      this.manualSeekLock = true;
      this.t = Math.max(0, Number(urlT));
      this.setHeroRevealed(this.t >= 3.65);
    }

    this.resize();
    this.bindEvents();
    this.exposeInspectionHooks();

    this.renderFrame(0.016);
    window.__tenflakeReady = true;
    requestAnimationFrame(this.loop);
  }

  private applyTheme(mode: ThemeMode): void {
    this.theme = mode;
    document.documentElement.setAttribute('data-theme', mode);
    if (this.themeMetaEl) {
      this.themeMetaEl.content = PALETTES[mode].bg;
    }
    if (this.hudPolarityTextEl) {
      this.hudPolarityTextEl.textContent = mode === 'void' ? 'SYS // VOID' : 'SYS // PAPER';
    }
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

    if (this.manualSeekLock) {
      this.renderFrame(0);
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.resize, { passive: true });

    // Live OS Dark / Light Mode sync -> VOID / PAPER automatic inversion
    this.colorSchemeMq.addEventListener('change', (ev) => {
      if (this.forcedTheme) return;
      this.applyTheme(ev.matches ? 'void' : 'paper');
    });

    // Smooth Mouse 3D Parallax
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

    // Subtle elastic Z-breath impulse when user nudges mouse wheel on single screen
    window.addEventListener(
      'wheel',
      (e: WheelEvent) => {
        if (this.manualSeekLock || this.t < STAGE3_START) return;
        this.wheelImpulse = clamp(this.wheelImpulse + Math.sign(e.deltaY) * 0.14, -0.45, 0.55);
      },
      { passive: true }
    );

    // Touch drag 3D parallax on mobile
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

    // Mobile gyroscope 3D parallax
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

    // Reduced motion preference listener
    const rmMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    rmMq.addEventListener('change', (ev) => {
      this.reducedMotion = ev.matches;
      if (this.reducedMotion) {
        this.t = 4.6;
        this.setHeroRevealed(true);
      }
    });

    // Click TENFLAKE.CN brand chip or press R to replay the Arknights intro sequence
    this.brandReplayBtn?.addEventListener('click', () => this.replayIntro());
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        this.replayIntro();
      }
    });

    // Interactive QQ Click-to-Copy with tactile Klein Blue confirmation & audio chime
    this.copyQqBtn?.addEventListener('click', () => {
      void this.copyQqNumber();
    });
    this.copyQqBtn?.addEventListener('mouseenter', () => this.sfx.playHoverTick());

    // Micro hover ticks on links & brand chip
    document.querySelectorAll('[data-sfx-hover], .brand-chip').forEach((el) => {
      el.addEventListener('mouseenter', () => this.sfx.playHoverTick());
    });
  }

  private async copyQqNumber(): Promise<void> {
    const qq = this.copyQqBtn?.dataset.qq || '2954839300';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(qq);
      } else {
        const ta = document.createElement('textarea');
        ta.value = qq;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
    } catch {
      // Fallback silently if clipboard permission denied
    }

    this.sfx.playCopySuccess();
    this.copyQqBtn?.classList.add('is-copied');
    if (this.qqStateEl) {
      this.qqStateEl.textContent = 'COPIED ✓';
    }
    if (this.copyResetTimer !== null) {
      window.clearTimeout(this.copyResetTimer);
    }
    this.copyResetTimer = window.setTimeout(() => {
      this.copyQqBtn?.classList.remove('is-copied');
      if (this.qqStateEl) {
        this.qqStateEl.textContent = 'COPY ✦';
      }
      this.copyResetTimer = null;
    }, 1800);
  }

  private replayIntro(): void {
    this.manualSeekLock = false;
    if (this.reducedMotion) {
      this.t = 4.6;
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
        this.forcedTheme = opts.theme;
        this.applyTheme(opts.theme);
      }
      if (typeof opts?.pointerX === 'number') {
        this.ptrX = opts.pointerX;
        this.targetPtrX = opts.pointerX;
      }
      if (typeof opts?.pointerY === 'number') {
        this.ptrY = opts.pointerY;
        this.targetPtrY = opts.pointerY;
      }
      this.setHeroRevealed(this.t >= 3.65);
      this.renderFrame(0);
    };

    window.__tenflakeState = () => ({
      t: this.t,
      theme: this.theme,
      stage:
        this.t < 0.95
          ? '00-boot'
          : this.t < STAGE2_START
            ? '01-warp'
            : this.t < STAGE3_START
              ? '02-lock'
              : '03-live',
    });
  }

  private computeWarpTrajectory(t: number): {
    tunnelZ: number;
    warpVelocity: number;
    tunnelIntensity: number;
    roll: number;
  } {
    if (this.reducedMotion) {
      return {
        tunnelZ: 13.0,
        warpVelocity: 0,
        tunnelIntensity: 0.2,
        roll: 0,
      };
    }

    // Stage 0 (0.00 -> 0.90s): Boot calibration — tunnel dormant
    if (t < 0.9) {
      return {
        tunnelZ: 0,
        warpVelocity: 0,
        tunnelIntensity: 0,
        roll: 0,
      };
    }

    // Stage 1 (0.90 -> 2.55s): High-velocity dashed-line spacetime warp
    if (t < STAGE2_START) {
      const p = clamp((t - 0.9) / (STAGE2_START - 0.9));
      const tunnelZ = easeInExpo(p) * 9.4 + p * 5.8;
      const dt = 0.01;
      const pNext = clamp((t + dt - 0.9) / (STAGE2_START - 0.9));
      const nextZ = easeInExpo(pNext) * 9.4 + pNext * 5.8;
      const warpVelocity = Math.max(0, (nextZ - tunnelZ) / dt);
      const roll = Math.sin(p * Math.PI) * 0.095;
      return {
        tunnelZ,
        warpVelocity,
        tunnelIntensity: 1.0,
        roll,
      };
    }

    // Stage 2 (2.55 -> 4.15s) & Stage 3 (4.15s+): Elastic settle into calm depth scaffold
    const afterT = t - STAGE2_START;
    const settleP = clamp(afterT / 0.75);
    const lockOvershoot = easeOutBack(settleP, 1.35) * 1.15;
    const idleZDrift = Math.max(0, t - STAGE3_START) * 0.24;
    const tunnelZ = 15.2 + lockOvershoot + idleZDrift;

    const tunnelIntensity = lerp(0.85, 0.22, easeOutExpo(clamp(afterT / 0.9)));
    const roll = lerp(0.02, 0, easeOutExpo(clamp(afterT / 0.45))) + this.ptrX * -0.022;
    return {
      tunnelZ,
      warpVelocity: afterT < 0.45 ? lerp(6.5, 0, easeOutExpo(afterT / 0.45)) : 0.22,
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

      this.ptrX = damp(this.ptrX, this.targetPtrX, 6.2, dt);
      this.ptrY = damp(this.ptrY, this.targetPtrY, 6.2, dt);
      this.wheelImpulse = damp(this.wheelImpulse, 0, 5.5, dt);

      // Reveal Identity & QQ Contact panels via Arknights shutter wipe right after leader lines extend!
      if (!this.heroRevealed && this.t >= 3.65) {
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

    const stage2T = this.reducedMotion ? 10 : Math.max(0, this.t - STAGE2_START);
    const lockDetentZ =
      this.t < STAGE2_START ? 0 : lerp(-0.52, 0, easeOutBack(clamp(stage2T / 0.85), 1.55));

    const parallaxGain = this.reducedMotion
      ? 0.25
      : this.t < STAGE2_START
        ? 0.14
        : lerp(0.14, 1.0, easeOutExpo(clamp(stage2T / 0.9)));

    const maxPan = this.isMobile ? 28 : 54;
    cam.camX = this.ptrX * maxPan * parallaxGain;
    cam.camY = this.ptrY * (maxPan * 0.74) * parallaxGain;
    cam.yaw = this.ptrX * 0.125 * parallaxGain;
    cam.pitch = this.ptrY * 0.095 * parallaxGain;
    cam.camZ = lockDetentZ + this.wheelImpulse;
    cam.roll = warp.roll;

    if (!this.manualSeekLock) {
      this.sfx.updateTimeline(this.t, warp.tunnelZ);
    }

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Bipolar Ground (#060608 VOID / #F2EFE9 PAPER)
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. Stage 1 Dashed-Line Spacetime Warp & Depth Scaffold
    renderSpacetimeLayer(ctx, cam, palette, {
      t: this.t,
      tunnelZ: warp.tunnelZ,
      warpVelocity: warp.warpVelocity,
      tunnelIntensity: warp.tunnelIntensity,
      reducedMotion: this.reducedMotion,
    });

    // 3. Stage 2 & Stage 3 True 3D Z-Axis Mechanical Aperture + Deep Klein Blue ✦ Star
    const pointerEnergy = clamp(Math.hypot(this.ptrX, this.ptrY));
    const telemetry = renderMechanicalAperture(ctx, cam, palette, {
      t: this.t,
      pointerEnergy,
      reducedMotion: this.reducedMotion,
    });

    // 4. Arknights Tactical Boot Calibration, Lock Shockwave & 45° Callout Leaders
    renderTacticalGuidance(ctx, cam, palette, {
      t: this.t,
      isMobile: this.isMobile,
      reducedMotion: this.reducedMotion,
    });

    // 5. Restrained Top & Bottom Edge Kinetic Strips (Barcode + Hairline Marquee)
    renderKineticStrips(ctx, palette, {
      t: this.t,
      width: this.width,
      height: this.height,
      isMobile: this.isMobile,
      reducedMotion: this.reducedMotion,
    });

    // 6. Archival Cotton-Paper Micro-Scratches + 15Hz Fine Print Grain Overlay
    this.paperEngine.apply(ctx, this.width, this.height, this.t, this.theme, this.reducedMotion);

    ctx.restore();

    this.updateTelemetryHud(warp.tunnelZ, telemetry.angleDeg);
  }

  private updateTelemetryHud(tunnelZ: number, angleDeg: number): void {
    if (this.hudPhaseEl) {
      const phaseText =
        this.t < 0.95
          ? '00 // BOOT SYNC'
          : this.t < STAGE2_START
            ? '01 // Z-WARP'
            : this.t < STAGE3_START
              ? '02 // APERTURE LOCK'
              : '03 // LIVE SPACE';
      if (this.hudPhaseEl.textContent !== phaseText) {
        this.hudPhaseEl.textContent = phaseText;
      }
    }

    if (this.hudCoordsEl) {
      const zDisplay = (tunnelZ * 1.25).toFixed(2).padStart(5, '0');
      const degDisplay = angleDeg.toFixed(1).padStart(5, '0');
      this.hudCoordsEl.textContent = `Z +${zDisplay}M  //  θ ${degDisplay}°`;
    }

    if (this.hudPointerEl) {
      const sx = this.ptrX >= 0 ? `+${this.ptrX.toFixed(2)}` : this.ptrX.toFixed(2);
      const sy = this.ptrY >= 0 ? `+${this.ptrY.toFixed(2)}` : this.ptrY.toFixed(2);
      this.hudPointerEl.textContent = `X ${sx}  Y ${sy}`;
    }
  }
}

new TenflakeSinglePageApp();
