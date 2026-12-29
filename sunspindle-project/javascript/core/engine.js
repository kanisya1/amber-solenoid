(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});
  const { HALF_W, HALF_H, STORAGE_KEY, DIFFICULTIES, SECTORS, STATES, PLAYER } = Sunspindle.Config;
  const { clamp, dist, loadNumber, saveNumber, burstParticles, addPopup } = Sunspindle.Helpers;

  /**
   * Coordinates the main loop, input bindings, interactions, scoring, and HUD.
   */
  class GameEngine {
    constructor(ui) {
      this.ui = ui;
      this.audio = new Sunspindle.AudioSystem();
      this.states = new Sunspindle.GameStateManager(ui.overlays, ui.hud);
      this.player = new Sunspindle.PlayerSystem();
      this.level = new Sunspindle.LevelManager();
      this.renderer = new Sunspindle.Renderer(ui.canvas);

      this.diffKey = 'normal';
      this.score = 0;
      this.bestScore = loadNumber(STORAGE_KEY, 0);
      this.combo = 1;
      this.comboTimer = 0;
      this.elapsed = 0;
      this.shake = 0;
      this.camX = 0;
      this.camY = 0;
      this.lastTs = performance.now();

      this.keys = new Set();
      this.particles = [];
      this.popups = [];

      this.audio.onMuteChange = (muted) => {
        this.ui.muteBtn.classList.toggle('muted', muted);
        this.ui.muteBtn.textContent = muted ? '✕' : '♪';
      };

      this.bindEvents();
      this.level.loadSector(0, this.getDiff(), false);
      this.ui.bestVal.textContent = String(this.bestScore);
      this.updateHUD();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    getDiff() {
      return DIFFICULTIES[this.diffKey] || DIFFICULTIES.normal;
    }

    persistBest() {
      if (this.score > this.bestScore) {
        this.bestScore = Math.floor(this.score);
        saveNumber(STORAGE_KEY, this.bestScore);
        this.ui.bestVal.textContent = String(this.bestScore);
      }
    }

    startRun(sectorIndex = 0, endless = false) {
      this.audio.unlock();
      this.score = 0;
      this.combo = 1;
      this.comboTimer = 0;
      this.particles = [];
      this.popups = [];
      this.player.reset(true);
      this.level.loadSector(sectorIndex, this.getDiff(), endless);
      this.camX = this.player.x;
      this.camY = this.player.y;
      this.states.transition(STATES.PLAYING);
      this.updateHUD();
    }

    advanceSector(endless = false) {
      this.audio.unlock();
      const nextIdx = endless ? SECTORS.length : this.level.sectorIndex + 1;
      this.combo = 1;
      this.comboTimer = 0;
      this.particles = [];
      this.popups = [];
      this.player.reset(false);
      this.level.loadSector(nextIdx, this.getDiff(), endless || this.level.endlessMode);
      this.states.transition(STATES.PLAYING);
      this.updateHUD();
    }

    triggerBoost() {
      if (!this.states.is(STATES.PLAYING)) return;
      if (this.player.tryBoost()) {
        this.audio.playBoost();
        this.shake = Math.max(this.shake, 4);
        burstParticles(
          this.particles,
          this.player.x - Math.cos(this.player.angle) * 16,
          this.player.y - Math.sin(this.player.angle) * 16,
          12,
          '#fff1c9',
          40,
          140
        );
      }
    }

    toggleGrapple(engage) {
      if (!this.states.is(STATES.PLAYING)) return;
      if (!engage) {
        if (this.player.releaseGrapple()) this.audio.playRelease();
        return;
      }
      const anchor = this.player.engageGrapple(this.level.anchors);
      if (anchor) {
        this.audio.playGrapple();
        burstParticles(this.particles, anchor.x, anchor.y, 10, '#f5c16c', 30, 110);
      }
    }

    hurtPlayer(label) {
      if (!this.states.is(STATES.PLAYING) || !this.player.takeDamage()) return;
      this.combo = 1;
      this.comboTimer = 0;
      this.shake = 10;
      this.audio.playHurt();
      burstParticles(this.particles, this.player.x, this.player.y, 18, '#ff7359', 60, 210);
      addPopup(this.popups, this.player.x, this.player.y - 26, label, '#ff9885');
      if (this.player.sails <= 0) this.endGame();
      this.updateHUD();
    }

    checkClear() {
      if (!this.states.is(STATES.PLAYING) || !this.level.isSectorComplete()) return;
      this.audio.playClear();
      const bonus = Math.round(this.level.timeLeft * 25 * this.getDiff().scoreMult);
      this.score += bonus;
      this.persistBest();

      if (this.level.isFinalCampaignSector()) {
        this.ui.victoryScore.textContent = String(Math.floor(this.score));
        this.ui.victoryBest.textContent = String(this.bestScore);
        this.states.transition(STATES.VICTORY);
      } else {
        this.ui.clearEyebrow.textContent = `${this.level.currentSector.name} FREED`;
        this.ui.clearTitle.textContent = this.level.endlessMode
          ? `Wave ${this.level.sectorIndex - SECTORS.length + 1} Clear`
          : `Sector ${this.level.sectorIndex + 1} Clear`;
        this.ui.clearScore.textContent = String(Math.floor(this.score));
        this.ui.clearBonus.textContent = `+${bonus}`;
        this.ui.nextBtn.textContent = this.level.endlessMode ? 'Next Wave' : 'Next Sector';
        this.states.transition(STATES.SECTOR_CLEAR);
      }
    }

    endGame() {
      this.persistBest();
      this.ui.goCopy.textContent = `Reached ${this.level.getLabel()}`;
      this.ui.goScore.textContent = String(Math.floor(this.score));
      this.ui.goBest.textContent = String(this.bestScore);
      this.states.transition(STATES.GAME_OVER);
    }

    update(dt) {
      this.elapsed += dt;
      this.level.updateAmbient(dt);

      if (this.states.is(STATES.TITLE)) {
        this.camX = Math.sin(this.elapsed * 0.25) * 90;
        this.camY = Math.cos(this.elapsed * 0.2) * 30;
        return;
      }
      if (!this.states.is(STATES.PLAYING)) return;

      const diff = this.getDiff();
      this.level.timeLeft = Math.max(0, this.level.timeLeft - dt);
      if (this.level.timeLeft <= 0) {
        this.endGame();
        return;
      }

      this.shake = Math.max(0, this.shake - dt * 24);
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 1;
      }

      this.player.update(dt, this.keys, diff, this.level.thermals);

      // Wind-Gates
      for (const g of this.level.gates) {
        g.rot += dt * 1.4;
        if (!g.cleared && dist(this.player.x, this.player.y, g.x, g.y) < g.r + 16) {
          g.cleared = true;
          this.level.gatesCleared += 1;
          this.combo = Math.min(8, this.combo + 1);
          this.comboTimer = 4.5;
          this.player.gust = Math.min(PLAYER.MAX_GUST, this.player.gust + 35);
          const pts = Math.round(140 * this.combo * diff.scoreMult);
          this.score += pts;
          this.audio.playGate(this.combo);
          burstParticles(this.particles, g.x, g.y, 18, '#34dfd2', 60, 210);
          addPopup(this.popups, g.x, g.y - 26, `GATE ×${this.combo} +${pts}`, '#8afff5');
          this.checkClear();
        }
      }

      // Cargo Satchels
      for (const c of this.level.cargos) {
        c.bob += dt * 3;
        if (!c.collected && dist(this.player.x, this.player.y, c.x, c.y + Math.sin(c.bob) * 6) < 34) {
          c.collected = true;
          this.level.cargoCleared += 1;
          const pts = Math.round(110 * this.combo * diff.scoreMult);
          this.score += pts;
          this.audio.playCargo();
          burstParticles(this.particles, c.x, c.y, 14, '#f5c16c', 45, 160);
          addPopup(this.popups, c.x, c.y - 22, `CARGO +${pts}`, '#ffe4a3');
          this.checkClear();
        }
      }

      // Hazards
      for (const h of this.level.hazards) {
        if (h.type === 'squall') {
          h.spin += dt * 4.5;
          h.x += h.vx * diff.hazardSpeed * dt;
          h.y += h.vy * diff.hazardSpeed * dt;
          if (h.x < -HALF_W + 40 || h.x > HALF_W - 40) h.vx *= -1;
          if (h.y < -HALF_H + 40 || h.y > HALF_H - 40) h.vy *= -1;
        } else {
          h.wing += dt * 11;
          if (dist(h.x, h.y, this.player.x, this.player.y) < 340) {
            const ang = Math.atan2(this.player.y - h.y, this.player.x - h.x);
            h.vx += Math.cos(ang) * 190 * diff.hazardSpeed * dt;
            h.vy += Math.sin(ang) * 190 * diff.hazardSpeed * dt;
          }
          const hs = Math.hypot(h.vx, h.vy);
          const hMax = 210 * diff.hazardSpeed;
          if (hs > hMax) { h.vx = (h.vx / hs) * hMax; h.vy = (h.vy / hs) * hMax; }
          h.x = clamp(h.x + h.vx * dt, -HALF_W + 30, HALF_W - 30);
          h.y = clamp(h.y + h.vy * dt, -HALF_H + 30, HALF_H - 30);
        }

        if (dist(this.player.x, this.player.y, h.x, h.y) < h.r + 14) {
          this.hurtPlayer(h.type === 'crow' ? 'IRON-CROW' : 'CINDER-SQUALL');
          const ang = Math.atan2(this.player.y - h.y, this.player.x - h.x);
          this.player.vx = Math.cos(ang) * 320;
          this.player.vy = Math.sin(ang) * 320;
        }
      }

      // Particles & popups
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        this.popups[i].life -= dt;
        this.popups[i].y -= 36 * dt;
        if (this.popups[i].life <= 0) this.popups.splice(i, 1);
      }

      const maxCamX = Math.max(0, HALF_W - this.renderer.vw * 0.45);
      const maxCamY = Math.max(0, HALF_H - this.renderer.vh * 0.45);
      this.camX += (clamp(this.player.x, -maxCamX, maxCamX) - this.camX) * Math.min(1, dt * 6);
      this.camY += (clamp(this.player.y, -maxCamY, maxCamY) - this.camY) * Math.min(1, dt * 6);

      this.updateHUD();
    }

    updateHUD() {
      this.ui.sailHearts.innerHTML = '';
      for (let i = 0; i < PLAYER.MAX_SAILS; i++) {
        const d = document.createElement('span');
        d.className = `sail-dot${i < this.player.sails ? '' : ' lost'}`;
        this.ui.sailHearts.appendChild(d);
      }
      this.ui.gustBar.style.width = `${clamp(this.player.gust, 0, 100)}%`;
      this.ui.comboVal.textContent = `×${this.combo}`;
      this.ui.sectorBadge.textContent = this.level.getLabel();
      this.ui.gateVal.textContent = `${this.level.gatesCleared} / ${this.level.currentSector.gates}`;
      this.ui.cargoVal.textContent = `${this.level.cargoCleared} / ${this.level.currentSector.cargo}`;
      this.ui.timerVal.textContent = `${Math.max(0, Math.ceil(this.level.timeLeft))}s`;
      this.ui.timerChip.classList.toggle('urgent', this.level.timeLeft <= 12);
      this.ui.scoreVal.textContent = String(Math.floor(this.score));
    }

    loop(ts) {
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.update(dt);
      this.renderer.render({
        level: this.level,
        player: this.player,
        camX: this.camX,
        camY: this.camY,
        shake: this.shake,
        elapsed: this.elapsed,
        particles: this.particles,
        popups: this.popups,
      });
      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }

    bindEvents() {
      window.addEventListener('resize', () => this.renderer.resize());
      window.addEventListener('blur', () => {
        this.keys.clear();
        this.toggleGrapple(false);
      });
      this.states.subscribe((next) => {
        if (next !== STATES.PLAYING) {
          this.keys.clear();
          this.player.releaseGrapple();
        }
      });

      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        this.audio.unlock();
        const fresh = !this.keys.has(e.code);
        this.keys.add(e.code);
        if (fresh && e.code === 'Space') this.triggerBoost();
        if (fresh && (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) this.toggleGrapple(true);
        if (fresh && e.code === 'KeyM') this.audio.toggleMute();
        if (fresh && (e.code === 'KeyP' || e.code === 'Escape')) this.states.togglePause();
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
        if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.toggleGrapple(false);
      });

      this.ui.canvas.addEventListener('mousedown', (e) => {
        this.audio.unlock();
        if (!this.states.is(STATES.PLAYING)) return;
        if (e.button === 0) this.triggerBoost();
        if (e.button === 2) this.toggleGrapple(true);
      });
      window.addEventListener('mouseup', (e) => {
        if (e.button === 2) this.toggleGrapple(false);
      });
      this.ui.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      document.querySelectorAll('.diff-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.diffKey = btn.dataset.diff;
        });
      });

      this.ui.startBtn.addEventListener('click', () => this.startRun(0, false));
      this.ui.resumeBtn.addEventListener('click', () => this.states.togglePause());
      this.ui.restartBtn.addEventListener('click', () => this.startRun(this.level.sectorIndex, this.level.endlessMode));
      this.ui.menuBtn.addEventListener('click', () => this.states.transition(STATES.TITLE));
      this.ui.retryBtn.addEventListener('click', () => this.startRun(this.level.sectorIndex, this.level.endlessMode));
      this.ui.goMenuBtn.addEventListener('click', () => this.states.transition(STATES.TITLE));
      this.ui.victoryMenuBtn.addEventListener('click', () => this.states.transition(STATES.TITLE));
      this.ui.nextBtn.addEventListener('click', () => this.advanceSector(false));
      this.ui.endlessBtn.addEventListener('click', () => this.advanceSector(true));
      this.ui.muteBtn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.toggleMute();
      });
      this.ui.pauseBtn.addEventListener('click', () => this.states.togglePause());
    }
  }

  Sunspindle.GameEngine = GameEngine;
})();
