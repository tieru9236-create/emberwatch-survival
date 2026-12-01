// EMBERWATCH — Procedural Web Audio Synthesizer (Zero external audio files)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, endFreq, duration, type = 'triangle', gainVal = 0.12) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playGather() {
    this.tone(240, 120, 0.09, 'square', 0.08);
    setTimeout(() => this.tone(420, 560, 0.07, 'triangle', 0.06), 35);
  }

  playBuild() {
    this.tone(180, 320, 0.12, 'triangle', 0.11);
    setTimeout(() => this.tone(360, 520, 0.11, 'sine', 0.09), 70);
  }

  playHit() {
    this.tone(150, 55, 0.11, 'sawtooth', 0.13);
  }

  playShoot() {
    this.tone(680, 220, 0.1, 'triangle', 0.08);
  }

  playHurt() {
    this.tone(130, 62, 0.18, 'sawtooth', 0.15);
  }

  playVictory() {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      setTimeout(() => this.tone(n, n * 1.01, 0.32, 'triangle', 0.12), idx * 110);
    });
  }
}

export const sound = new SoundEngine();
