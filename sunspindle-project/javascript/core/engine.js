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
      this.runCredits = 0;
      this.combo = 1;
      this.comboTimer = 0;
      this.elapsed = 0;
      this.shake = 0;
      this.camX = 0;
      this.camY = 0;
      this.lastTs = performance.now();

      this.save = this.loadSave();
      this.settings = this.loadSettings();
      this.settingsReturn = STATES.TITLE;
      this.audio.setVolume(this.settings.volume / 100);
      if (!this.settings.sfx && !this.audio.muted) this.audio.toggleMute();

      this.keys = new Set();
      this.particles = [];
      this.popups = [];

      this.audio.onMuteChange = (muted) => {
        this.ui.muteBtn.classList.toggle('muted', muted);
        this.ui.muteBtn.textContent = muted ? '✕' : '♪';
        this.settings.sfx = !muted;
        if (this.ui.settingSfx) this.ui.settingSfx.checked = !muted;
        this.persistSettings();
      };

      this.bindEvents();
      this.level.loadSector(0, this.getDiff(), false);
      this.syncMetaUI();
      this.updateHUD();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    loadSave() {
      try {
        const raw = localStorage.getItem(Sunspindle.Config.SAVE_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          return {
            credits: Number(p.credits) || 0,
            gatesTotal: Number(p.gatesTotal) || 0,
            cargoTotal: Number(p.cargoTotal) || 0,
            flights: Number(p.flights) || 0,
            clearedSectors: Number(p.clearedSectors) || 0,
            upgrades: Object.assign({ extraSail: 0, gustBonus: 0, grappleRange: 0, timeExtend: 0 }, p.upgrades || {}),
          };
        }
      } catch {}
      return { credits: 0, gatesTotal: 0, cargoTotal: 0, flights: 0, clearedSectors: 0, upgrades: { extraSail: 0, gustBonus: 0, grappleRange: 0, timeExtend: 0 } };
    }

    persistSave() {
      try { localStorage.setItem(Sunspindle.Config.SAVE_KEY, JSON.stringify(this.save)); } catch {}
    }

    loadSettings() {
      try {
        const raw = localStorage.getItem(Sunspindle.Config.SETTINGS_KEY);
        if (raw) {
          const s = JSON.parse(raw);
          return { volume: clamp(Number(s.volume ?? 80), 0, 100), sfx: s.sfx !== false, shake: s.shake !== false, popups: s.popups !== false };
        }
      } catch {}
      return { volume: 80, sfx: true, shake: true, popups: true };
    }

    persistSettings() {
      try { localStorage.setItem(Sunspindle.Config.SETTINGS_KEY, JSON.stringify(this.settings)); } catch {}
    }

    getDiff() {
      const base = DIFFICULTIES[this.diffKey] || DIFFICULTIES.normal;
      const gustMult = 1 + (this.save.upgrades.gustBonus || 0) * 0.25;
      const timeBonus = base.timeBonus + (this.save.upgrades.timeExtend || 0) * 8;
      return { ...base, gustRegen: base.gustRegen * gustMult, timeBonus };
    }

    getMaxSails() {
      return PLAYER.MAX_SAILS + (this.save.upgrades.extraSail || 0);
    }

    syncMetaUI() {
      const s = this.save;
      this.ui.bestVal.textContent = String(this.bestScore);
      if (this.ui.menuCredits) this.ui.menuCredits.textContent = String(s.credits);
      if (this.ui.hudCredits) this.ui.hudCredits.textContent = String(s.credits);
      if (this.ui.shopCredits) this.ui.shopCredits.textContent = String(s.credits);
      if (this.ui.dashCredits) this.ui.dashCredits.textContent = String(s.credits);
      if (this.ui.dashBest) this.ui.dashBest.textContent = String(this.bestScore);
      if (this.ui.dashGates) this.ui.dashGates.textContent = String(s.gatesTotal);
      if (this.ui.dashCargo) this.ui.dashCargo.textContent = String(s.cargoTotal);
      if (this.ui.dashFlights) this.ui.dashFlights.textContent = String(s.flights);
      if (this.ui.dashProgressText) {
        const c = Math.min(SECTORS.length, s.clearedSectors);
        this.ui.dashProgressText.textContent = `${c} / ${SECTORS.length} Sectors Freed`;
        if (this.ui.dashProgressBar) this.ui.dashProgressBar.style.width = `${Math.round((c / SECTORS.length) * 100)}%`;
      }
      if (this.ui.dashRank) {
        this.ui.dashRank.textContent = `Rank: ${s.clearedSectors >= 3 ? 'Spire Captain' : s.gatesTotal >= 12 ? 'Tailwind Ace' : 'Breeze Runner'}`;
      }

      Object.keys(Sunspindle.Config.UPGRADES).forEach((key) => {
        const cfg = Sunspindle.Config.UPGRADES[key];
        const lvl = s.upgrades[key] || 0;
        const lvlEl = document.getElementById(`lvl-${key}`);
        if (lvlEl) lvlEl.textContent = `Lv ${lvl} / ${cfg.maxLevel}`;
        const btn = document.querySelector(`.buy-upgrade-btn[data-upgrade="${key}"]`);
        if (btn) {
          if (lvl >= cfg.maxLevel) { btn.textContent = 'Maxed'; btn.disabled = true; }
          else {
            const cost = cfg.costs[lvl];
            btn.textContent = `Buy · ${cost} CR`;
            btn.disabled = s.credits < cost;
          }
        }
      });
    }

    navigate(key) {
      this.syncMetaUI();
      if (key === 'settings') this.settingsReturn = this.states.is(STATES.PAUSED) ? STATES.PAUSED : STATES.TITLE;
      const map = {
        title: STATES.TITLE,
        dashboard: STATES.DASHBOARD,
        levels: STATES.LEVEL_SELECT,
        shop: STATES.SHOP,
        instructions: STATES.INSTRUCTIONS,
        settings: STATES.SETTINGS,
        exit: STATES.EXIT,
      };
      this.states.transition(map[key] || STATES.TITLE);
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
      this.runCredits = 0;
      this.save.flights += 1;
      this.persistSave();
      this.combo = 1;
      this.comboTimer = 0;
      this.particles = [];
      this.popups = [];
      this.player.reset(true);
      this.player.setGrappleBonus(this.save.upgrades.grappleRange || 0);
      this.player.sails = this.getMaxSails();
      this.level.loadSector(sectorIndex, this.getDiff(), endless);
      this.player.x = this.level.spawnX;
      this.player.y = this.level.spawnY;
      this.camX = this.player.x;
      this.camY = this.player.y - 80;
      this.states.transition(STATES.PLAYING);
      this.syncMetaUI();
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
      this.player.x = this.level.spawnX;
      this.player.y = this.level.spawnY;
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
        this.save.clearedSectors = Math.max(this.save.clearedSectors, SECTORS.length);
        this.save.credits += 60;
        this.runCredits += 60;
        this.persistSave();
        this.ui.victoryScore.textContent = String(Math.floor(this.score));
        this.ui.victoryBest.textContent = String(this.bestScore);
        if (this.ui.victoryCredits) this.ui.victoryCredits.textContent = `+${this.runCredits}`;
        if (this.ui.victorySails) this.ui.victorySails.textContent = String(this.player.sails);
        this.states.transition(STATES.VICTORY);
      } else {
        if (!this.level.endlessMode) {
          this.save.clearedSectors = Math.max(this.save.clearedSectors, this.level.sectorIndex + 1);
        }
        this.save.credits += 40;
        this.runCredits += 40;
        this.persistSave();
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
      this.persistSave();
      this.ui.goCopy.textContent = `Reached ${this.level.getLabel()}`;
      this.ui.goScore.textContent = String(Math.floor(this.score));
      this.ui.goBest.textContent = String(this.bestScore);
      if (this.ui.goCredits) this.ui.goCredits.textContent = `+${this.runCredits}`;
      if (this.ui.goGates) this.ui.goGates.textContent = String(this.level.gatesCleared);
      this.states.transition(STATES.GAME_OVER);
    }

    update(dt) {
      this.elapsed += dt;
      this.level.updateAmbient(dt);

      if (this.states.is(STATES.TITLE)) {
        this.camX = Math.sin(this.elapsed * 0.25) * 90;
        this.camY = 120 + Math.cos(this.elapsed * 0.2) * 20;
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

      this.player.update(dt, this.keys, diff, this.level.thermals, this.level.platforms, {
        onJump: (isDouble) => {
          this.audio.playJump(isDouble);
          burstParticles(this.particles, this.player.x, this.player.y - 2, isDouble ? 10 : 6, isDouble ? '#8afff5' : '#fff5e0', 25, 95);
        },
        onLand: (impact) => {
          this.audio.playLand(impact);
          burstParticles(this.particles, this.player.x, this.player.y, Math.round(5 + impact * 7), '#f5d9b2', 25, 95 + impact * 45);
        },
      });

      // Subtle running dust puffs
      if (this.player.animState === 'run' && Math.random() < 0.22) {
        this.particles.push({
          x: this.player.x - this.player.facing * 6,
          y: this.player.y - 2,
          vx: -this.player.facing * (18 + Math.random() * 28),
          vy: -10 - Math.random() * 20,
          r: 2 + Math.random() * 1.5,
          life: 0.28,
          max: 0.28,
          color: '#f5d9b2',
        });
      }

      const pc = this.player.getCenter();

      // Wind-Gates
      for (const g of this.level.gates) {
        g.rot += dt * 1.4;
        if (!g.cleared && dist(pc.x, pc.y, g.x, g.y) < g.r + 18) {
          g.cleared = true;
          this.level.gatesCleared += 1;
          this.save.gatesTotal += 1;
          this.save.credits += 15;
          this.runCredits += 15;
          this.persistSave();
          this.combo = Math.min(8, this.combo + 1);
          this.comboTimer = 4.5;
          this.player.gust = Math.min(PLAYER.MAX_GUST, this.player.gust + 35);
          const pts = Math.round(140 * this.combo * diff.scoreMult);
          this.score += pts;
          this.audio.playGate(this.combo);
          burstParticles(this.particles, g.x, g.y, 18, '#34dfd2', 60, 210);
          addPopup(this.popups, g.x, g.y - 26, `GATE ×${this.combo} +${pts}`, '#8afff5');
          if (this.level.isSectorComplete()) {
            addPopup(this.popups, pc.x, pc.y - 44, 'EXIT ARCH OPEN!', '#ffe5a3');
          }
        }
      }

      // Cargo Satchels
      for (const c of this.level.cargos) {
        c.bob += dt * 3;
        if (!c.collected && dist(pc.x, pc.y, c.x, c.y + Math.sin(c.bob) * 6) < 36) {
          c.collected = true;
          this.level.cargoCleared += 1;
          this.save.cargoTotal += 1;
          this.save.credits += 20;
          this.runCredits += 20;
          this.persistSave();
          const pts = Math.round(110 * this.combo * diff.scoreMult);
          this.score += pts;
          this.audio.playCargo();
          burstParticles(this.particles, c.x, c.y, 14, '#f5c16c', 45, 160);
          addPopup(this.popups, c.x, c.y - 22, `CARGO +${pts}`, '#ffe4a3');
          if (this.level.isSectorComplete()) {
            addPopup(this.popups, pc.x, pc.y - 44, 'EXIT ARCH OPEN!', '#ffe5a3');
          }
        }
      }

      // Brass Way-Flag Checkpoints
      for (const cp of this.level.checkpoints) {
        if (!cp.reached && dist(pc.x, pc.y, cp.x, cp.y - 22) < 42) {
          cp.reached = true;
          this.level.spawnX = cp.x;
          this.level.spawnY = cp.y;
          this.audio.playCargo();
          burstParticles(this.particles, cp.x, cp.y - 38, 16, '#34dfd2', 40, 150);
          addPopup(this.popups, cp.x, cp.y - 54, `${cp.label.toUpperCase()} SAVED`, '#8afff5');
        }
      }

      // Ground Storm-Bramble obstacles
      for (const ob of this.level.obstacles) {
        const hitX = this.player.x + 11 > ob.x && this.player.x - 11 < ob.x + ob.w;
        const hitY = this.player.y > ob.y - ob.h + 4 && this.player.y - this.player.height < ob.y;
        if (hitX && hitY) {
          this.hurtPlayer('BRAMBLE HIT');
          if (this.player.sails > 0) {
            this.player.x = this.level.spawnX;
            this.player.y = this.level.spawnY;
            this.player.vx = 0;
            this.player.vy = -120;
          }
          break;
        }
      }

      // Reachable Sun-Arch Exit Portal
      if (this.level.exitPortal && this.level.isSectorComplete()) {
        const ex = this.level.exitPortal;
        if (dist(pc.x, pc.y, ex.x, ex.y - 36) < ex.r + 22) {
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
          if (h.y < -HALF_H + 40 || h.y > Sunspindle.Config.GROUND_Y - 36) h.vy *= -1;
        } else {
          h.wing += dt * 11;
          if (dist(h.x, h.y, pc.x, pc.y) < 340) {
            const ang = Math.atan2(pc.y - h.y, pc.x - h.x);
            h.vx += Math.cos(ang) * 190 * diff.hazardSpeed * dt;
            h.vy += Math.sin(ang) * 190 * diff.hazardSpeed * dt;
          }
          const hs = Math.hypot(h.vx, h.vy);
          const hMax = 210 * diff.hazardSpeed;
          if (hs > hMax) { h.vx = (h.vx / hs) * hMax; h.vy = (h.vy / hs) * hMax; }
          h.x = clamp(h.x + h.vx * dt, -HALF_W + 30, HALF_W - 30);
          h.y = clamp(h.y + h.vy * dt, -HALF_H + 30, Sunspindle.Config.GROUND_Y - 32);
        }

        if (dist(pc.x, pc.y, h.x, h.y) < h.r + 16) {
          this.hurtPlayer(h.type === 'crow' ? 'IRON-CROW' : 'CINDER-SQUALL');
          const ang = Math.atan2(pc.y - h.y, pc.x - h.x);
          this.player.vx = Math.cos(ang) * 320;
          this.player.vy = Math.sin(ang) * 260;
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
      const totalSails = this.getMaxSails();
      for (let i = 0; i < totalSails; i++) {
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
      if (this.ui.hudCredits) this.ui.hudCredits.textContent = String(this.save.credits);
      if (this.ui.pauseScore) this.ui.pauseScore.textContent = String(Math.floor(this.score));
      if (this.ui.pauseTime) this.ui.pauseTime.textContent = `${Math.max(0, Math.ceil(this.level.timeLeft))}s`;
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
        shake: this.settings.shake ? this.shake : 0,
        elapsed: this.elapsed,
        particles: this.particles,
        popups: this.settings.popups ? this.popups : [],
      });
      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }

    bindEvents() {
      window.addEventListener('resize', () => this.renderer.resize());
      window.addEventListener('blur', () => {
        this.keys.clear();
        this.toggleGrapple(false);
        document.querySelectorAll('.touch-btn.pressed').forEach((b) => b.classList.remove('pressed'));
      });
      this.states.subscribe((next) => {
        if (next !== STATES.PLAYING) {
          this.keys.clear();
          this.player.releaseGrapple();
          document.querySelectorAll('.touch-btn.pressed').forEach((b) => b.classList.remove('pressed'));
        }
      });

      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
        this.audio.unlock();
        const fresh = !this.keys.has(e.code);
        this.keys.add(e.code);
        if (fresh && (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp')) {
          if (this.states.is(STATES.PLAYING)) this.player.queueJump(this.keys);
        }
        if (fresh && e.code === 'KeyF') this.triggerBoost();
        if (fresh && (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) this.toggleGrapple(true);
        if (fresh && e.code === 'KeyM') this.audio.toggleMute();
        if (fresh && (e.code === 'KeyP' || e.code === 'Escape')) this.states.togglePause();
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
        if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') this.player.releaseJump();
        if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.toggleGrapple(false);
      });

      // Mobile touch controls (multi-touch safe via Pointer Events)
      const bindHoldKey = (el, keyCode) => {
        if (!el) return;
        const press = (e) => {
          e.preventDefault();
          this.audio.unlock();
          el.classList.add('pressed');
          if (el.setPointerCapture) {
            try { el.setPointerCapture(e.pointerId); } catch {}
          }
          this.keys.add(keyCode);
        };
        const release = (e) => {
          e.preventDefault();
          el.classList.remove('pressed');
          this.keys.delete(keyCode);
        };
        el.addEventListener('pointerdown', press);
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
        el.addEventListener('pointerleave', release);
      };

      bindHoldKey(this.ui.touchLeft, 'ArrowLeft');
      bindHoldKey(this.ui.touchRight, 'ArrowRight');
      bindHoldKey(this.ui.touchDown, 'ArrowDown');

      if (this.ui.touchJump) {
        const el = this.ui.touchJump;
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.audio.unlock();
          el.classList.add('pressed');
          if (el.setPointerCapture) {
            try { el.setPointerCapture(e.pointerId); } catch {}
          }
          if (this.states.is(STATES.PLAYING)) this.player.queueJump(this.keys);
        });
        const releaseJumpTouch = (e) => {
          e.preventDefault();
          el.classList.remove('pressed');
          this.player.releaseJump();
        };
        el.addEventListener('pointerup', releaseJumpTouch);
        el.addEventListener('pointercancel', releaseJumpTouch);
      }

      if (this.ui.touchInteract) {
        const el = this.ui.touchInteract;
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.audio.unlock();
          el.classList.add('pressed');
          if (el.setPointerCapture) {
            try { el.setPointerCapture(e.pointerId); } catch {}
          }
          this.toggleGrapple(true);
        });
        const releaseGrappleTouch = (e) => {
          e.preventDefault();
          el.classList.remove('pressed');
          this.toggleGrapple(false);
        };
        el.addEventListener('pointerup', releaseGrappleTouch);
        el.addEventListener('pointercancel', releaseGrappleTouch);
      }

      if (this.ui.touchBoost) {
        const el = this.ui.touchBoost;
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.audio.unlock();
          el.classList.add('pressed');
          this.triggerBoost();
        });
        const clearBoost = () => el.classList.remove('pressed');
        el.addEventListener('pointerup', clearBoost);
        el.addEventListener('pointercancel', clearBoost);
        el.addEventListener('pointerleave', clearBoost);
      }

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
      if (this.ui.navExitBtn) {
        this.ui.navExitBtn.addEventListener('click', () => {
          this.persistSave();
          this.persistSettings();
          this.navigate('exit');
        });
      }
      if (this.ui.exitMenuBtn) this.ui.exitMenuBtn.addEventListener('click', () => this.navigate('title'));
      if (this.ui.exitPlayBtn) this.ui.exitPlayBtn.addEventListener('click', () => this.startRun(0, false));
      if (this.ui.dashPlayBtn) this.ui.dashPlayBtn.addEventListener('click', () => this.startRun(0, false));
      if (this.ui.instPlayBtn) this.ui.instPlayBtn.addEventListener('click', () => this.startRun(0, false));
      this.ui.resumeBtn.addEventListener('click', () => this.states.togglePause());
      this.ui.restartBtn.addEventListener('click', () => this.startRun(this.level.sectorIndex, this.level.endlessMode));
      if (this.ui.pauseSettingsBtn) this.ui.pauseSettingsBtn.addEventListener('click', () => this.navigate('settings'));
      this.ui.menuBtn.addEventListener('click', () => this.navigate('title'));
      this.ui.retryBtn.addEventListener('click', () => this.startRun(this.level.sectorIndex, this.level.endlessMode));
      this.ui.goMenuBtn.addEventListener('click', () => this.navigate('title'));
      this.ui.victoryMenuBtn.addEventListener('click', () => this.navigate('title'));
      this.ui.nextBtn.addEventListener('click', () => this.advanceSector(false));
      this.ui.endlessBtn.addEventListener('click', () => this.advanceSector(true));

      document.querySelectorAll('[data-nav]').forEach((btn) => {
        btn.addEventListener('click', () => this.navigate(btn.dataset.nav));
      });

      document.querySelectorAll('.launch-sector-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.sector;
          if (val === 'endless') this.startRun(SECTORS.length, true);
          else this.startRun(Number(val) || 0, false);
        });
      });

      document.querySelectorAll('.buy-upgrade-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.upgrade;
          const cfg = Sunspindle.Config.UPGRADES[key];
          if (!cfg) return;
          const lvl = this.save.upgrades[key] || 0;
          if (lvl >= cfg.maxLevel) return;
          const cost = cfg.costs[lvl];
          if (this.save.credits < cost) return;
          this.save.credits -= cost;
          this.save.upgrades[key] = lvl + 1;
          if (key === 'grappleRange') this.player.setGrappleBonus(this.save.upgrades.grappleRange);
          this.persistSave();
          this.audio.playGate(3);
          this.syncMetaUI();
        });
      });

      if (this.ui.settingVolume) {
        this.ui.settingVolume.value = String(this.settings.volume);
        this.ui.settingVolume.addEventListener('input', (e) => {
          this.settings.volume = clamp(Number(e.target.value), 0, 100);
          this.audio.setVolume(this.settings.volume / 100);
          this.persistSettings();
        });
      }
      if (this.ui.settingSfx) {
        this.ui.settingSfx.checked = this.settings.sfx;
        this.ui.settingSfx.addEventListener('change', (e) => {
          this.settings.sfx = e.target.checked;
          if (this.audio.muted === this.settings.sfx) this.audio.toggleMute();
          this.persistSettings();
        });
      }
      if (this.ui.settingShake) {
        this.ui.settingShake.checked = this.settings.shake;
        this.ui.settingShake.addEventListener('change', (e) => {
          this.settings.shake = e.target.checked;
          this.persistSettings();
        });
      }
      if (this.ui.settingPopups) {
        this.ui.settingPopups.checked = this.settings.popups;
        this.ui.settingPopups.addEventListener('change', (e) => {
          this.settings.popups = e.target.checked;
          this.persistSettings();
        });
      }
      if (this.ui.settingsDoneBtn) {
        this.ui.settingsDoneBtn.addEventListener('click', () => {
          this.persistSettings();
          this.states.transition(this.settingsReturn || STATES.TITLE);
        });
      }
      if (this.ui.resetSaveBtn) {
        this.ui.resetSaveBtn.addEventListener('click', () => {
          this.bestScore = 0;
          saveNumber(STORAGE_KEY, 0);
          this.save = { credits: 0, gatesTotal: 0, cargoTotal: 0, flights: 0, clearedSectors: 0, upgrades: { extraSail: 0, gustBonus: 0, grappleRange: 0, timeExtend: 0 } };
          this.player.setGrappleBonus(0);
          this.persistSave();
          this.syncMetaUI();
        });
      }
      this.ui.muteBtn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.toggleMute();
      });
      this.ui.pauseBtn.addEventListener('click', () => this.states.togglePause());
    }
  }

  Sunspindle.GameEngine = GameEngine;
})();
