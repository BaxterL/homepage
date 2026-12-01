/**
 * Always-On Arknights × Ryoji Ikeda Micro-SFX Engine (No UI Toggle Needed)
 *
 * - Enabled by default; seamlessly unlocks AudioContext on load (if permitted)
 *   or automatically on the user's first pointer/key gesture.
 * - Tactical boot sync pips (Stage 0)
 * - Dashed-gate micro relay ticks (Stage 1)
 * - Mechanical detent latch + harmonic ping at aperture lock (Stage 2)
 * - Panel shutter confirmation tick + QQ copy 2-tone chime + link hover micro-ticks
 */
export class MicroSfxEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bootTriggered = false;
  private bootMidTriggered = false;
  private warpLaunchTriggered = false;
  private lastGateStep = -1;
  private lockTriggered = false;
  private revealTriggered = false;
  private unlocked = false;

  constructor() {
    // Attempt immediate initialization; if browser blocks autoplay, unlock on first gesture
    this.tryInitAndUnlock();
    const unlockOnce = () => {
      this.tryInitAndUnlock();
      if (this.unlocked) {
        window.removeEventListener('pointerdown', unlockOnce);
        window.removeEventListener('keydown', unlockOnce);
        window.removeEventListener('touchstart', unlockOnce);
      }
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });
    window.addEventListener('touchstart', unlockOnce, { passive: true });
  }

  public tryInitAndUnlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.24;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => {
          if (this.ctx && this.ctx.state === 'running') {
            this.unlocked = true;
          }
        });
      } else if (this.ctx.state === 'running') {
        this.unlocked = true;
      }
    } catch {
      // Ignore if environment has no audio hardware (e.g. headless audit)
    }
  }

  public resetIntroTriggers(): void {
    this.bootTriggered = false;
    this.bootMidTriggered = false;
    this.warpLaunchTriggered = false;
    this.lastGateStep = -1;
    this.lockTriggered = false;
    this.revealTriggered = false;
  }

  private canPlay(): boolean {
    return Boolean(this.ctx && this.master && this.ctx.state === 'running');
  }

  public updateTimeline(t: number, tunnelZ: number): void {
    if (!this.canPlay()) return;

    // Stage 0: Tactical Boot Sync Pips
    if (!this.bootTriggered && t >= 0.06 && t < 0.4) {
      this.bootTriggered = true;
      this.playClick(1760, 0.018, 0.24);
    }
    if (!this.bootMidTriggered && t >= 0.44 && t < 0.8) {
      this.bootMidTriggered = true;
      this.playClick(2240, 0.016, 0.22);
    }

    // Stage 0 -> 1 Launch Sweep at 0.88s
    if (!this.warpLaunchTriggered && t >= 0.88 && t < 1.2) {
      this.warpLaunchTriggered = true;
      this.playSweep(240, 1620, 0.22, 0.14);
    }

    // Stage 1: Crisp micro mechanical ticks as 3D dashed gates sweep past lens
    if (t >= 0.95 && t < 2.55) {
      const gateStep = Math.floor(tunnelZ * 1.12);
      if (gateStep !== this.lastGateStep) {
        this.lastGateStep = gateStep;
        const isKlein = gateStep % 5 === 2;
        const freq = isKlein ? 2680 : 1280 + (gateStep % 4) * 190;
        this.playClick(freq, isKlein ? 0.024 : 0.013, isKlein ? 0.3 : 0.16);
      }
    }

    // Stage 2: 2.55s Mechanical Detent Lock-In
    if (!this.lockTriggered && t >= 2.55) {
      this.lockTriggered = true;
      this.playDetentLock();
    }

    // Stage 3: 3.65s Panel Shutter Reveal Confirmation Ping
    if (!this.revealTriggered && t >= 3.65) {
      this.revealTriggered = true;
      this.playHarmonicPing(1320, 0.16, 0.14);
      setTimeout(() => this.playHarmonicPing(1760, 0.18, 0.11), 65);
    }
  }

  public playReplaySweep(): void {
    this.tryInitAndUnlock();
    if (!this.canPlay()) return;
    this.playSweep(280, 1480, 0.2, 0.14);
  }

  public playHoverTick(): void {
    this.tryInitAndUnlock();
    if (!this.canPlay()) return;
    this.playClick(2460, 0.01, 0.13);
  }

  public playCopySuccess(): void {
    this.tryInitAndUnlock();
    if (!this.canPlay()) return;
    this.playHarmonicPing(1568, 0.11, 0.18);
    setTimeout(() => this.playHarmonicPing(2093, 0.18, 0.16), 72);
  }

  private playClick(freq: number, dur: number, amp: number): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.48, now + dur);

    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.005);
  }

  private playDetentLock(): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(180, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.11);
    sg.gain.setValueAtTime(0.4, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    sub.connect(sg);
    sg.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.15);

    this.playHarmonicPing(1760, 0.16, 0.15);
  }

  private playSweep(f0: number, f1: number, dur: number, amp: number): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  private playHarmonicPing(freq: number, dur: number, amp: number): void {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }
}
