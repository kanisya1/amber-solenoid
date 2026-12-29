(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});

  /**
   * Self-contained procedural Web Audio synthesizer with mute control.
   */
  class AudioSystem {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.8;
      this.onMuteChange = null;
    }

    setVolume(value) {
      this.volume = Math.max(0, Math.min(1, Number(value)));
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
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

    tone(freq, dur = 0.25, type = 'sine', vol = 0.08, slideTo = null, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);

      const effectiveVol = Math.max(0.0001, vol * this.volume);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(effectiveVol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    playMoth(chainCount) {
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const f = pentatonic[Math.min(chainCount, pentatonic.length - 1)];
      this.tone(f, 0.28, 'sine', 0.075, f * 1.03);
      this.tone(f * 2, 0.16, 'triangle', 0.025);
    }

    playBank(count) {
      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((n, i) => this.tone(n, 0.42 + count * 0.02, 'sine', 0.06, null, i * 0.055));
    }

    playFlare() {
      this.tone(240, 0.34, 'triangle', 0.09, 620);
      this.tone(480, 0.28, 'sine', 0.06, 980, 0.02);
    }

    playDash() {
      this.tone(360, 0.18, 'sine', 0.055, 150);
    }

    playJump(isDouble = false) {
      if (isDouble) {
        this.tone(340, 0.16, 'triangle', 0.05, 640);
      } else {
        this.tone(240, 0.14, 'sine', 0.05, 480);
      }
    }

    playLand(intensity = 0.6) {
      const vol = 0.025 + Math.min(1, intensity) * 0.04;
      this.tone(125, 0.11, 'triangle', vol, 58);
    }

    playPylonLit() {
      const chord = [261.63, 392.0, 493.88, 659.25];
      chord.forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.055, null, i * 0.04));
    }

    playBanish() {
      this.tone(680, 0.16, 'sine', 0.05, 220);
    }

    playHurt() {
      this.tone(180, 0.32, 'sawtooth', 0.075, 65);
      this.tone(120, 0.28, 'triangle', 0.07, 50, 0.04);
    }

    playStageClear() {
      const arp = [392.0, 523.25, 659.25, 783.99, 1046.5];
      arp.forEach((f, i) => this.tone(f, 0.65, 'sine', 0.065, null, i * 0.09));
    }
  }

  Mothward.AudioSystem = AudioSystem;
})();
