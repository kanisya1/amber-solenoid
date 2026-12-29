(() => {
  'use strict';

  window.SunAudio = {
    ctx: null,
    muted: false,
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },
    toggle() {
      this.muted = !this.muted;
      return this.muted;
    },
    tone(freq, dur = 0.2, type = 'sine', vol = 0.08, slide = null, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    },
    boost() {
      this.tone(240, 0.24, 'triangle', 0.085, 620);
      this.tone(480, 0.16, 'sine', 0.04, 860, 0.03);
    },
    grapple() {
      this.tone(520, 0.11, 'square', 0.045, 780);
    },
    release() {
      this.tone(360, 0.18, 'sine', 0.055, 680);
    },
    gate(combo) {
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
      const f = scale[Math.min(combo, scale.length - 1)];
      this.tone(f, 0.3, 'triangle', 0.075, f * 1.05);
      this.tone(f * 1.5, 0.22, 'sine', 0.035, null, 0.04);
    },
    cargo() {
      this.tone(440, 0.18, 'sine', 0.07);
      this.tone(659.25, 0.24, 'triangle', 0.06, null, 0.06);
    },
    hurt() {
      this.tone(190, 0.3, 'sawtooth', 0.075, 70);
    },
    clear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.065, null, i * 0.085));
    },
  };
})();
