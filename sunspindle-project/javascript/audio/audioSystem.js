(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});

  /**
   * Self-contained procedural Web Audio synthesizer for Sunspindle.
   */
  class AudioSystem {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.8;
      this.onMuteChange = null;
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, Number(val)));
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (typeof this.onMuteChange === 'function') this.onMuteChange(this.muted);
      return this.muted;
    }

    tone(freq, dur = 0.2, type = 'sine', vol = 0.08, slide = null, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), now + dur);

      const effVol = Math.max(0.0001, vol * this.volume);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(effVol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    playBoost() {
      this.tone(240, 0.24, 'triangle', 0.085, 620);
      this.tone(480, 0.16, 'sine', 0.04, 860, 0.03);
    }

    playJump(isDouble = false) {
      if (isDouble) this.tone(360, 0.16, 'triangle', 0.055, 680);
      else this.tone(250, 0.14, 'sine', 0.05, 510);
    }

    playLand(intensity = 0.6) {
      const vol = 0.025 + Math.min(1, intensity) * 0.045;
      this.tone(135, 0.11, 'triangle', vol, 62);
    }

    playGrapple() {
      this.tone(520, 0.11, 'square', 0.045, 780);
    }

    playRelease() {
      this.tone(360, 0.18, 'sine', 0.055, 680);
    }

    playGate(combo) {
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
      const f = scale[Math.min(combo, scale.length - 1)];
      this.tone(f, 0.3, 'triangle', 0.075, f * 1.05);
      this.tone(f * 1.5, 0.22, 'sine', 0.035, null, 0.04);
    }

    playCargo() {
      this.tone(440, 0.18, 'sine', 0.07);
      this.tone(659.25, 0.24, 'triangle', 0.06, null, 0.06);
    }

    playHurt() {
      this.tone(190, 0.3, 'sawtooth', 0.075, 70);
    }

    playClear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.065, null, i * 0.085));
    }
  }

  Sunspindle.AudioSystem = AudioSystem;
})();
