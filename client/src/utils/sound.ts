class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDiceRoll() {
    for (let i = 0; i < 5; i++) {
      this.tone(180 + Math.random() * 140, 0.05, 'triangle', 0.09, i * 0.075);
    }
  }

  playHop(stepIndex = 0) {
    const base = 360 + (stepIndex % 6) * 28;
    this.tone(base, 0.07, 'sine', 0.08, 0, base * 1.25);
  }

  playBuy() {
    this.tone(523.25, 0.12, 'triangle', 0.12, 0);
    this.tone(659.25, 0.14, 'triangle', 0.12, 0.08);
    this.tone(783.99, 0.22, 'triangle', 0.14, 0.16);
  }

  playCash() {
    this.tone(880, 0.09, 'sine', 0.1, 0);
    this.tone(1174.66, 0.18, 'sine', 0.12, 0.07);
  }

  playCard() {
    this.tone(440, 0.1, 'sine', 0.09, 0);
    this.tone(587.33, 0.16, 'sine', 0.1, 0.08);
  }

  playAlert() {
    this.tone(240, 0.18, 'sawtooth', 0.08, 0, 160);
    this.tone(180, 0.25, 'sawtooth', 0.08, 0.16, 120);
  }

  playRentPaid() {
    this.tone(520, 0.12, 'triangle', 0.11, 0, 340);
    this.tone(360, 0.16, 'triangle', 0.11, 0.1, 220);
    this.tone(240, 0.24, 'sawtooth', 0.07, 0.2, 150);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.28, 'triangle', 0.14, i * 0.11));
  }
}

export const soundEngine = new SoundEngine();
