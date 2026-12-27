class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('uno_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(value: boolean): void {
    this.muted = value;
    try {
      localStorage.setItem('uno_muted', value ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.12,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCardFlick(): void {
    this.tone(420, 0.07, 'triangle', 0.1, 0, 190);
  }

  playDraw(): void {
    this.tone(240, 0.08, 'sine', 0.08, 0, 340);
  }

  playStackHit(stackSize: number): void {
    const base = Math.min(720, 260 + stackSize * 18);
    this.tone(base, 0.12, 'sawtooth', 0.09, 0, base * 1.35);
    this.tone(base * 1.5, 0.14, 'triangle', 0.08, 0.06, base * 0.9);
  }

  playUno(): void {
    this.tone(587.33, 0.12, 'square', 0.08, 0);
    this.tone(880, 0.22, 'square', 0.09, 0.09);
  }

  playCaught(): void {
    this.tone(330, 0.12, 'sawtooth', 0.1, 0, 220);
    this.tone(220, 0.24, 'sawtooth', 0.1, 0.1, 120);
  }

  playRoulette(): void {
    for (let i = 0; i < 5; i++) {
      this.tone(320 + i * 70, 0.06, 'triangle', 0.08, i * 0.05);
    }
  }

  playKnockout(): void {
    this.tone(180, 0.28, 'sawtooth', 0.16, 0, 55);
    this.tone(120, 0.35, 'square', 0.1, 0.05, 45);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.tone(n, 0.22, 'triangle', 0.12, idx * 0.1));
  }

  playTick(): void {
    this.tone(820, 0.04, 'sine', 0.06);
  }
}

export const sound = new SoundEngine();
