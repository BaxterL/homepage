/**
 * Optional Ultra-Restrained Web Audio Micro-SFX Engine (Default: OFF)
 * Inspired by Ryoji Ikeda × Teenage Engineering precision instrumentation:
 *  - High-frequency micro mechanical relay ticks during Stage 1 warp gates
 *  - Crisp filtered spacetime sweep + mechanical detent lock-in click at 1.80s
 *  - Delicate tactile ticks for VOID/PAPER switch, REPLAY, and navigation hovers
 */
export class MicroSfxEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = false;
  private lastGateStep = -1;
  private lockTriggered = false;
  private readyTriggered = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (!this.enabled) {
      this.ensureContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.enabled = true;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(0.28, this.ctx.currentTime, 0.015);
      }
      this.playClick(1680, 0.025, 0.38);
    } else {
      this.playClick(920, 0.02, 0.22);
      this.enabled = false;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.02);
      }
    }
    return this.enabled;
  }

  public resetIntroTriggers(): void {
    this.lastGateStep = -1;
    this.lockTriggered = false;
    this.readyTriggered = false;
  }

  private ensureContext(): void {
    if (this.ctx) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0;
    this.master.connect(this.ctx.destination);
  }

  /** Called every animation frame during intro playback */
  public updateIntro(t: number, tunnelZ: number): void {
    if (!this.enabled || !this.ctx || !this.master) return;

    // Stage 1: ultra-crisp micro mechanical gate ticks as dashed gates pass the lens
    if (t >= 0.14 && t < 1.8) {
      const gateStep = Math.floor(tunnelZ * 1.15);
      if (gateStep !== this.lastGateStep) {
        this.lastGateStep = gateStep;
        const isKlein = gateStep % 5 === 2;
        const freq = isKlein ? 2640 : 1240 + (gateStep % 4) * 180;
        this.playClick(freq, isKlein ? 0.024 : 0.014, isKlein ? 0.34 : 0.18);
      }
    }

    // Stage 2: 1.80s mechanical detent lock-in thud + high chime ping
    if (!this.lockTriggered && t >= 1.8) {
      this.lockTriggered = true;
      this.playDetentLock();
    }

    // Stage 3: 3.35s quiet harmonic ready confirmation ping
    if (!this.readyTriggered && t >= 3.35) {
      this.readyTriggered = true;
      this.playHarmonicPing(1320, 0.18, 0.16);
    }
  }

  public playPolarityFlip(): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    this.playClick(2100, 0.018, 0.3);
    this.playHarmonicPing(880, 0.09, 0.12);
  }

  public playReplaySweep(): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.24);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playHoverTick(): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    this.playClick(2400, 0.01, 0.14);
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

    // Tactile low-mid mechanical latch impulse
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(175, now);
    sub.frequency.exponentialRampToValueAtTime(52, now + 0.11);
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    sub.connect(sg);
    sg.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.15);

    // Precision quartz overtone
    this.playHarmonicPing(1760, 0.16, 0.15);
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
