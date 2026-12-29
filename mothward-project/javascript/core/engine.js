(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});
  const { WORLD_W, WORLD_H, HALF_W, HALF_H, GROUND_Y, HEARTH_RADIUS, STORAGE_KEY, DIFFICULTIES, STAGES, STATES, PLAYER } =
    Mothward.Config;
  const { clamp, dist, rand, loadNumber, saveNumber, spawnParticleBurst, addFloatingText } = Mothward.Helpers;

  /**
   * Coordinates game loop, systems, input events, scoring, and HUD updates.
   */
  class GameEngine {
    constructor(ui) {
      this.ui = ui;
      this.audio = new Mothward.AudioSystem();
      this.stateManager = new Mothward.GameStateManager(ui.overlays, ui.hud);
      this.player = new Mothward.PlayerSystem();
      this.level = new Mothward.LevelManager();
      this.renderer = new Mothward.Renderer(ui.canvas);

      this.selectedDiff = 'normal';
      this.bestScore = loadNumber(STORAGE_KEY, 0);
      this.score = 0;
      this.runLumin = 0;
      this.runMoths = 0;
      this.hitstop = 0;
      this.shake = 0;
      this.time = 0;
      this.camX = 0;
      this.camY = 0;
      this.lastTs = performance.now();

      this.progress = this.loadProgress();
      this.settings = this.loadSettings();
      this.settingsReturnState = STATES.TITLE;
      this.audio.setVolume(this.settings.volume / 100);
      if (!this.settings.sfx && !this.audio.muted) this.audio.toggleMute();
      this.player.applyUpgrades(this.progress.upgrades);

      this.keys = new Set();
      this.waves = [];
      this.particles = [];
      this.floatingTexts = [];

      this.audio.onMuteChange = (muted) => {
        this.ui.muteBtn.classList.toggle('muted', muted);
        this.ui.muteBtn.textContent = muted ? '✕' : '♪';
      };

      this.bindEvents();
      this.level.loadStage(0, false);
      this.syncMetaUI();
      this.updateHUD();
      requestAnimationFrame((ts) => this.loop(ts));
    }

    getDifficulty() {
      return DIFFICULTIES[this.selectedDiff] || DIFFICULTIES.normal;
    }

    persistBest() {
      if (this.score > this.bestScore) {
        this.bestScore = Math.floor(this.score);
        saveNumber(STORAGE_KEY, this.bestScore);
        this.ui.bestScore.textContent = String(this.bestScore);
      }
    }

    loadProgress() {
      try {
        const raw = localStorage.getItem(Mothward.Config.SAVE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            lumin: Number(parsed.lumin) || 0,
            mothsTotal: Number(parsed.mothsTotal) || 0,
            pylonsTotal: Number(parsed.pylonsTotal) || 0,
            runsPlayed: Number(parsed.runsPlayed) || 0,
            clearedStages: Number(parsed.clearedStages) || 0,
            upgrades: Object.assign({ oilMax: 0, flareRadius: 0, dashCooldown: 0, extraHeart: 0 }, parsed.upgrades || {}),
          };
        }
      } catch {
        // Fallback to defaults
      }
      return {
        lumin: 0,
        mothsTotal: 0,
        pylonsTotal: 0,
        runsPlayed: 0,
        clearedStages: 0,
        upgrades: { oilMax: 0, flareRadius: 0, dashCooldown: 0, extraHeart: 0 },
      };
    }

    loadSettings() {
      try {
        const raw = localStorage.getItem(Mothward.Config.SETTINGS_KEY);
        if (raw) {
          const s = JSON.parse(raw);
          return {
            volume: clamp(Number(s.volume ?? 80), 0, 100),
            sfx: s.sfx !== false,
            compass: s.compass !== false,
            shake: s.shake !== false,
            callouts: s.callouts !== false,
          };
        }
      } catch {
        // Ignore storage errors
      }
      return { volume: 80, sfx: true, compass: true, shake: true, callouts: true };
    }

    saveSettings() {
      try {
        localStorage.setItem(Mothward.Config.SETTINGS_KEY, JSON.stringify(this.settings));
      } catch {
        // Ignore storage errors
      }
    }

    getFlareRadius(diff) {
      const bonus = (this.progress.upgrades.flareRadius || 0) * (Mothward.Config.UPGRADES.flareRadius?.bonusPerLevel || 22);
      return diff.flareRadius + bonus;
    }

    saveProgress() {
      try {
        localStorage.setItem(Mothward.Config.SAVE_KEY, JSON.stringify(this.progress));
      } catch {
        // Ignore storage errors
      }
    }

    getMaxHearts() {
      return PLAYER.MAX_HEARTS + (this.progress.upgrades.extraHeart || 0);
    }

    syncMetaUI() {
      const p = this.progress;
      this.ui.bestScore.textContent = String(this.bestScore);
      if (this.ui.menuLumin) this.ui.menuLumin.textContent = String(p.lumin);
      if (this.ui.hudLumin) this.ui.hudLumin.textContent = String(p.lumin);
      if (this.ui.shopLumin) this.ui.shopLumin.textContent = String(p.lumin);

      if (this.ui.dashLumin) this.ui.dashLumin.textContent = String(p.lumin);
      if (this.ui.dashBest) this.ui.dashBest.textContent = String(this.bestScore);
      if (this.ui.dashMoths) this.ui.dashMoths.textContent = String(p.mothsTotal);
      if (this.ui.dashPylons) this.ui.dashPylons.textContent = String(p.pylonsTotal);
      if (this.ui.dashRuns) this.ui.dashRuns.textContent = String(p.runsPlayed);
      if (this.ui.dashCampaignText) {
        const cleared = Math.min(STAGES.length, p.clearedStages);
        this.ui.dashCampaignText.textContent = `${cleared} / ${STAGES.length} Terraces Cleared`;
        if (this.ui.dashCampaignBar) {
          this.ui.dashCampaignBar.style.width = `${Math.round((cleared / STAGES.length) * 100)}%`;
        }
      }
      if (this.ui.dashRank) {
        const rank =
          p.clearedStages >= 3 ? 'Keeper of Dawn' : p.mothsTotal >= 25 ? 'Lantern Weaver' : 'Lantern Apprentice';
        this.ui.dashRank.textContent = `Rank: ${rank}`;
      }

      // Sync Shop cards
      const upgradesCfg = Mothward.Config.UPGRADES;
      Object.keys(upgradesCfg).forEach((key) => {
        const cfg = upgradesCfg[key];
        const lvl = p.upgrades[key] || 0;
        const lvlEl = document.getElementById(`lvl-${key}`);
        if (lvlEl) lvlEl.textContent = `Lv ${lvl} / ${cfg.maxLevel}`;
        const btn = document.querySelector(`.buy-btn[data-upgrade="${key}"]`);
        if (btn) {
          if (lvl >= cfg.maxLevel) {
            btn.textContent = 'Maxed';
            btn.disabled = true;
          } else {
            const cost = cfg.costs[lvl];
            btn.textContent = `Buy · ${cost} Lumin`;
            btn.disabled = p.lumin < cost;
          }
        }
      });
    }

    navigate(screenKey) {
      this.syncMetaUI();
      if (screenKey === 'settings' && this.stateManager.is(STATES.PAUSED)) {
        this.settingsReturnState = STATES.PAUSED;
      } else if (screenKey === 'settings') {
        this.settingsReturnState = STATES.TITLE;
      }
      const map = {
        title: STATES.TITLE,
        dashboard: STATES.DASHBOARD,
        levels: STATES.LEVEL_SELECT,
        shop: STATES.SHOP,
        instructions: STATES.INSTRUCTIONS,
        settings: STATES.SETTINGS,
        exit: STATES.EXIT,
      };
      const target = map[screenKey] || STATES.TITLE;
      this.stateManager.transition(target);
    }

    startNewRun(startStageIndex = 0, endless = false) {
      this.audio.unlock();
      this.score = 0;
      this.runLumin = 0;
      this.runMoths = 0;
      this.progress.runsPlayed += 1;
      this.saveProgress();

      this.waves = [];
      this.particles = [];
      this.floatingTexts = [];
      this.player.applyUpgrades(this.progress.upgrades);
      this.player.reset(true);
      this.player.hearts = this.getMaxHearts();
      this.level.loadStage(startStageIndex, endless);
      this.camX = this.player.x;
      this.camY = this.player.y;
      this.stateManager.transition(STATES.PLAYING);
      this.syncMetaUI();
      this.updateHUD();
    }

    advanceStage(endless = false) {
      this.audio.unlock();
      const nextIdx = endless ? STAGES.length : this.level.stageIndex + 1;
      this.waves = [];
      this.particles = [];
      this.floatingTexts = [];
      this.player.reset(false);
      this.level.loadStage(nextIdx, endless || this.level.endlessMode);
      this.camX = this.player.x;
      this.camY = this.player.y;
      this.stateManager.transition(STATES.PLAYING);
      this.updateHUD();
    }

    goToTitle() {
      this.ui.bestScore.textContent = String(this.bestScore);
      this.stateManager.transition(STATES.TITLE);
    }

    triggerFlare() {
      if (!this.stateManager.is(STATES.PLAYING)) return;
      const diff = this.getDifficulty();
      const flareRadius = this.getFlareRadius(diff);
      const center = this.player.getCenter();
      const result = this.player.tryConsumeFlare(diff);
      if (!result.ok) {
        if (result.reason === 'low_oil') {
          addFloatingText(this.floatingTexts, center.x, center.y - 32, 'LOW OIL', '#ff9ab1', 12);
        }
        return;
      }

      this.audio.playFlare();
      this.waves.push({
        x: center.x,
        y: center.y,
        r: 16,
        maxR: flareRadius,
        alpha: 0.95,
        color: '#9df7eb',
      });
      spawnParticleBurst(this.particles, center.x, center.y, 16, '#b8fff5', 70, 210, 0.25, 0.55);
      this.shake = Math.max(this.shake, 4);

      for (const p of this.level.pylons) {
        const py = p.y - 36;
        if (!p.lit && dist(center.x, center.y, p.x, py) <= flareRadius + 36) {
          p.charge = Math.min(100, p.charge + 48);
          spawnParticleBurst(this.particles, p.x, py, 10, '#ffd98e', 40, 120);
          if (p.charge >= 100) this.ignitePylon(p);
        }
      }

      let banished = 0;
      for (let i = this.level.enemies.length - 1; i >= 0; i--) {
        const e = this.level.enemies[i];
        if (dist(center.x, center.y, e.x, e.y) <= flareRadius + e.radius) {
          const ang = Math.atan2(e.y - center.y, e.x - center.x);
          if (e.type === 'weaver' && e.hp > 1) {
            e.hp -= 1;
            e.stun = 1.6;
            e.vx = Math.cos(ang) * 280;
            e.vy = Math.sin(ang) * 280;
            spawnParticleBurst(this.particles, e.x, e.y, 14, '#ffd98e', 60, 180);
            addFloatingText(this.floatingTexts, e.x, e.y - 20, 'STUNNED!', '#ffd98e', 13);
          } else {
            spawnParticleBurst(this.particles, e.x, e.y, 18, e.type === 'weaver' ? '#ffd98e' : '#8da2ff', 50, 200);
            this.level.enemies.splice(i, 1);
            banished++;
          }
        }
      }

      if (banished > 0) {
        const pts = Math.round((banished * 75 + (banished > 1 ? banished * 40 : 0)) * diff.scoreMult);
        this.score += pts;
        this.audio.playBanish();
        this.hitstop = 0.035;
        addFloatingText(
          this.floatingTexts,
          center.x,
          center.y - 38,
          banished > 1 ? `×${banished} BANISHED +${pts}` : `+${pts}`,
          '#9df7eb',
          14
        );
      }
    }

    triggerDash() {
      if (!this.stateManager.is(STATES.PLAYING)) return;
      if (this.player.tryDash(this.keys)) {
        const c = this.player.getCenter();
        this.audio.playDash();
        spawnParticleBurst(this.particles, c.x, c.y, 10, '#fff5e6', 30, 110, 0.18, 0.42);
      }
    }

    /**
     * Context-sensitive interaction (E key / touch E button):
     * - Near an unlit Chime-Pylon: gives an immediate Rekindle surge (free of oil if low).
     * - Anywhere else: fires Flare Pulse to banish shadows & charge nearby pylons.
     */
    triggerInteract() {
      if (!this.stateManager.is(STATES.PLAYING)) return;
      const center = this.player.getCenter();
      let interactedPylon = false;

      for (const p of this.level.pylons) {
        const py = p.y - 36;
        if (!p.lit && dist(center.x, center.y, p.x, py) <= 98) {
          interactedPylon = true;
          p.charge = Math.min(100, p.charge + 52);
          spawnParticleBurst(this.particles, p.x, py, 14, '#ffd98e', 40, 130, 0.25, 0.55);
          this.audio.playMoth(3);
          if (p.charge >= 100) {
            this.ignitePylon(p);
          } else {
            addFloatingText(this.floatingTexts, p.x, py - 26, 'REKINDLING...', '#ffd98e', 12);
          }
          break;
        }
      }

      if (!interactedPylon) {
        this.triggerFlare();
      }
    }

    ignitePylon(p) {
      if (p.lit) return;
      p.lit = true;
      p.charge = 100;
      const py = p.y - 36;
      const bonus = Math.round(250 * this.getDifficulty().scoreMult);
      this.score += bonus;
      this.progress.lumin += 25;
      this.runLumin += 25;
      this.progress.pylonsTotal += 1;
      this.saveProgress();
      this.player.oil = Math.min(this.player.maxOil, this.player.oil + 25);
      this.audio.playPylonLit();
      this.shake = Math.max(this.shake, 7);
      this.hitstop = 0.04;

      this.waves.push({ x: p.x, y: py, r: 18, maxR: 250, alpha: 1, color: '#ffd98e' });
      spawnParticleBurst(this.particles, p.x, py, 28, '#ffd98e', 60, 220, 0.4, 0.9);
      addFloatingText(this.floatingTexts, p.x, py - 40, `PYLON LIT +${bonus}`, '#ffd98e', 16);

      for (let i = this.level.enemies.length - 1; i >= 0; i--) {
        if (dist(p.x, py, this.level.enemies[i].x, this.level.enemies[i].y) < 220) {
          spawnParticleBurst(this.particles, this.level.enemies[i].x, this.level.enemies[i].y, 12, '#9df7eb', 50, 160);
          this.level.enemies.splice(i, 1);
        }
      }
      this.checkStageClear();
    }

    damagePlayer(reason = 'STRUCK') {
      if (!this.stateManager.is(STATES.PLAYING)) return;
      if (!this.player.takeDamage()) return;

      this.shake = 10;
      this.hitstop = 0.055;
      this.audio.playHurt();
      spawnParticleBurst(this.particles, this.player.x, this.player.y, 22, '#ff9ab1', 60, 180, 0.3, 0.7);
      addFloatingText(this.floatingTexts, this.player.x, this.player.y - 28, reason, '#ff9ab1', 15);

      let scattered = 0;
      for (const m of this.level.moths) {
        if (m.collected && scattered < 2) {
          m.collected = false;
          const a = rand(0, Math.PI * 2);
          m.vx = Math.cos(a) * 180;
          m.vy = Math.sin(a) * 180;
          scattered++;
        }
      }

      if (this.player.hearts <= 0) {
        this.persistBest();
        this.saveProgress();
        this.ui.gameoverSubtitle.textContent = `Reached ${this.level.getStageLabel()}`;
        this.ui.gameoverScore.textContent = String(Math.floor(this.score));
        this.ui.gameoverBest.textContent = String(this.bestScore);
        if (this.ui.gameoverLumin) this.ui.gameoverLumin.textContent = `+${this.runLumin}`;
        if (this.ui.gameoverMoths) this.ui.gameoverMoths.textContent = String(this.runMoths);
        this.stateManager.transition(STATES.GAME_OVER);
      }
      this.updateHUD();
    }

    checkStageClear() {
      if (!this.stateManager.is(STATES.PLAYING) || !this.level.isStageComplete()) return;
      this.audio.playStageClear();
      const diff = this.getDifficulty();
      const bonus = Math.round((this.player.hearts * 180 + Math.round(this.player.oil * 3)) * diff.scoreMult);
      this.score += bonus;
      this.progress.lumin += 60;
      this.runLumin += 60;
      if (!this.level.endlessMode) {
        this.progress.clearedStages = Math.max(this.progress.clearedStages, this.level.stageIndex + 1);
      }
      this.saveProgress();
      this.persistBest();

      if (this.level.isFinalCampaignStage()) {
        this.ui.victoryScore.textContent = String(Math.floor(this.score));
        this.ui.victoryBest.textContent = String(this.bestScore);
        if (this.ui.victoryLumin) this.ui.victoryLumin.textContent = `+${this.runLumin}`;
        if (this.ui.victoryWicks) this.ui.victoryWicks.textContent = String(this.player.hearts);
        this.stateManager.transition(STATES.VICTORY);
      } else {
        const cfg = this.level.currentStage;
        this.ui.clearEyebrow.textContent = cfg.eyebrow;
        this.ui.clearTitle.textContent = this.level.endlessMode
          ? `Wave ${this.level.stageIndex - STAGES.length + 1} Complete`
          : `Stage ${this.level.stageIndex + 1} Complete`;
        this.ui.clearSubtitle.textContent = cfg.subtitle;
        this.ui.clearScore.textContent = String(Math.floor(this.score));
        this.ui.clearBonus.textContent = `+${bonus}`;
        this.ui.nextStageBtn.textContent = this.level.endlessMode ? 'Next Wave' : 'Next Terrace';
        this.stateManager.transition(STATES.STAGE_CLEAR);
      }
    }

    update(dt) {
      this.time += dt;
      this.level.updateAmbient(dt);

      if (this.stateManager.is(STATES.TITLE)) {
        this.camX = Math.cos(this.time * 0.22) * 85;
        this.camY = 120 + Math.sin(this.time * 0.18) * 18;
        return;
      }

      if (!this.stateManager.is(STATES.PLAYING)) return;

      if (this.hitstop > 0) {
        this.hitstop -= dt;
        return;
      }

      const diff = this.getDifficulty();
      this.shake = Math.max(0, this.shake - dt * 24);

      this.player.update(dt, this.keys, this.level.currentStage, diff, this.level.pylons, this.level.platforms, {
        onJump: (isDouble) => {
          this.audio.playJump(isDouble);
          spawnParticleBurst(
            this.particles,
            this.player.x,
            this.player.y - 2,
            isDouble ? 10 : 6,
            isDouble ? '#b8fff5' : '#9ec4c8',
            25,
            95,
            0.16,
            0.36
          );
        },
        onLand: (impact) => {
          this.audio.playLand(impact);
          spawnParticleBurst(
            this.particles,
            this.player.x,
            this.player.y,
            Math.round(5 + impact * 7),
            '#a8d6d2',
            25,
            90 + impact * 50,
            0.14,
            0.34
          );
        },
        onOutOfOil: () => this.damagePlayer('OUT OF OIL'),
      });

      // Subtle running footstep dust puffs
      if (this.player.animState === 'run' && Math.random() < 0.22) {
        this.particles.push({
          x: this.player.x - this.player.facing * 6,
          y: this.player.y - 2,
          vx: -this.player.facing * rand(15, 42),
          vy: rand(-28, -6),
          r: rand(1.6, 3.0),
          life: 0.28,
          maxLife: 0.28,
          color: '#a8d6d2',
        });
      }

      const maxCamX = Math.max(0, HALF_W - this.renderer.vw * 0.45);
      const targetCamX = clamp(this.player.x, -maxCamX, maxCamX);
      const targetCamY = clamp(this.player.y - 110, -140, 175);
      this.camX += (targetCamX - this.camX) * Math.min(1, dt * 6.5);
      this.camY += (targetCamY - this.camY) * Math.min(1, dt * 5.0);

      this.updatePylons(dt);
      this.updateMoths(dt, diff);
      this.updateEnemies(dt, diff);
      this.updateEffects(dt);
      this.updateHUD();
    }

    updatePylons(dt) {
      const center = this.player.getCenter();
      for (const p of this.level.pylons) {
        const py = p.y - 36;
        p.pulsePhase += dt * 2.2;
        if (p.lit) continue;
        if (dist(center.x, center.y, p.x, py) <= 82) {
          p.charge = Math.min(100, p.charge + 38 * dt);
          if (Math.random() < 0.35) {
            this.particles.push({
              x: p.x + rand(-20, 20),
              y: py + rand(-20, 20),
              vx: rand(-20, 20),
              vy: rand(-55, -20),
              r: rand(1.5, 3),
              life: 0.45,
              maxLife: 0.45,
              color: '#ffd98e',
            });
          }
          if (p.charge >= 100) this.ignitePylon(p);
        } else {
          p.charge = Math.max(0, p.charge - 4 * dt);
        }
      }
    }

    updateMoths(dt, diff) {
      const center = this.player.getCenter();
      this.level.mothSpawnTimer -= dt;
      if (this.level.mothSpawnTimer <= 0) {
        this.level.spawnMoth(center.x, center.y);
        this.level.mothSpawnTimer = 2.6;
      }

      const collected = [];
      for (const m of this.level.moths) {
        m.wing += dt * (m.collected ? 16 : 9);
        if (m.collected) {
          collected.push(m);
          const target = collected.length === 1 ? center : collected[collected.length - 2];
          const spacing = collected.length === 1 ? 32 : 22;
          const dx = target.x - m.x;
          const dy = target.y - m.y;
          const d = Math.hypot(dx, dy);
          if (d > spacing) {
            m.vx += ((dx / d) * (d - spacing) * 14 - m.vx) * Math.min(1, dt * 8);
            m.vy += ((dy / d) * (d - spacing) * 14 - m.vy) * Math.min(1, dt * 8);
          } else {
            m.vx *= 0.86;
            m.vy *= 0.86;
          }
          m.x += m.vx * dt;
          m.y += m.vy * dt;
        } else {
          m.wanderAngle += rand(-1.8, 1.8) * dt;
          m.vx += Math.cos(m.wanderAngle) * 28 * dt;
          m.vy += Math.sin(m.wanderAngle) * 28 * dt;
          m.vx *= 0.94;
          m.vy *= 0.94;
          m.x = clamp(m.x + m.vx * dt, -HALF_W + 60, HALF_W - 60);
          m.y = clamp(m.y + m.vy * dt, -HALF_H + 60, GROUND_Y - 26);

          if (dist(center.x, center.y, m.x, m.y) <= PLAYER.COLLECT_RADIUS) {
            m.collected = true;
            this.audio.playMoth(collected.length + 1);
            this.score += Math.round(35 * diff.scoreMult);
            spawnParticleBurst(this.particles, m.x, m.y, 10, '#7ff0e1', 35, 110, 0.25, 0.5);
          }
        }
      }

      const inHearth = dist(center.x, center.y, 0, GROUND_Y - 32) <= HEARTH_RADIUS + 28;
      if (inHearth && collected.length > 0) {
        const count = collected.length;
        const mult = Math.min(10, count);
        const pts = Math.round(count * 90 * mult * 0.45 * diff.scoreMult);
        this.score += pts;
        this.progress.lumin += count * 12;
        this.runLumin += count * 12;
        this.progress.mothsTotal += count;
        this.runMoths += count;
        this.saveProgress();
        this.level.bankedMoths += count;
        this.player.oil = Math.min(this.player.maxOil, this.player.oil + Math.min(55, 14 * count));
        this.audio.playBank(count);
        spawnParticleBurst(this.particles, 0, GROUND_Y - 34, 14 + count * 4, '#fff5e6', 50, 210, 0.35, 0.85);
        addFloatingText(
          this.floatingTexts,
          0,
          GROUND_Y - 82,
          count > 1 ? `×${count} SHELTERED +${pts}` : `SHELTERED +${pts}`,
          '#b8fff5',
          16
        );
        this.level.moths = this.level.moths.filter((m) => !m.collected);
        this.checkStageClear();
      }
    }

    updateEnemies(dt, diff) {
      const center = this.player.getCenter();
      this.level.spawnTimer -= dt;
      if (this.level.spawnTimer <= 0) {
        this.level.spawnEnemy(diff);
        this.level.spawnTimer = this.level.currentStage.spawnInterval / diff.spawnRate;
      }

      for (const e of this.level.enemies) {
        e.phase += dt * 3.5;
        if (e.stun > 0) {
          e.stun -= dt;
          e.vx *= 0.92;
          e.vy *= 0.92;
          e.x = clamp(e.x + e.vx * dt, -HALF_W + 24, HALF_W - 24);
          e.y = clamp(e.y + e.vy * dt, -HALF_H + 24, GROUND_Y - 24);
          continue;
        }

        let tx = center.x;
        let ty = center.y;
        if (e.type === 'weaver') {
          let bestD = Infinity;
          for (const p of this.level.pylons) {
            if (p.lit) {
              const py = p.y - 36;
              const d = dist(e.x, e.y, p.x, py);
              if (d < bestD) {
                bestD = d;
                tx = p.x;
                ty = py;
              }
            }
          }
        }

        const ang = Math.atan2(ty - e.y, tx - e.x);
        const speed = (e.type === 'weaver' ? 92 : 112 + this.level.stageIndex * 10) * diff.enemySpeed;
        e.vx += (Math.cos(ang) * speed - e.vx) * Math.min(1, dt * 3.4);
        e.vy += (Math.sin(ang) * speed - e.vy) * Math.min(1, dt * 3.4);

        if (e.type === 'lurker' && dist(e.x, e.y, 0, GROUND_Y - 32) < HEARTH_RADIUS + 34) {
          const push = Math.atan2(e.y - (GROUND_Y - 32), e.x);
          e.vx += Math.cos(push) * 420 * dt;
          e.vy += Math.sin(push) * 420 * dt;
        }

        for (const p of this.level.pylons) {
          if (!p.lit) continue;
          const py = p.y - 36;
          const pd = dist(e.x, e.y, p.x, py);
          if (e.type === 'lurker' && pd < p.safeRadius) {
            const push = Math.atan2(e.y - py, e.x - p.x);
            e.vx += Math.cos(push) * 480 * dt;
            e.vy += Math.sin(push) * 480 * dt;
          } else if (e.type === 'weaver' && pd < 34) {
            p.lit = false;
            p.charge = 25;
            spawnParticleBurst(this.particles, p.x, py, 18, '#6a80ff', 40, 150);
            addFloatingText(this.floatingTexts, p.x, py - 38, 'PYLON DIMMED', '#ff9ab1', 14);
            e.stun = 1.0;
          }
        }

        e.x = clamp(e.x + e.vx * dt, -HALF_W + 24, HALF_W - 24);
        e.y = clamp(e.y + e.vy * dt, -HALF_H + 24, GROUND_Y - 24);

        if (dist(e.x, e.y, center.x, center.y) < e.radius + 16) {
          this.damagePlayer(e.type === 'weaver' ? 'WEAVER HIT' : 'GLOOM HIT');
          const push = Math.atan2(e.y - center.y, e.x - center.x);
          e.vx = Math.cos(push) * 260;
          e.vy = Math.sin(push) * 260;
        }
      }
    }

    updateEffects(dt) {
      for (let i = this.waves.length - 1; i >= 0; i--) {
        const w = this.waves[i];
        w.r += (w.maxR - w.r) * Math.min(1, dt * 8.5) + 120 * dt;
        w.alpha = Math.max(0, 1 - w.r / w.maxR);
        if (w.r >= w.maxR) this.waves.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const t = this.floatingTexts[i];
        t.life -= dt;
        t.y -= 34 * dt;
        if (t.life <= 0) this.floatingTexts.splice(i, 1);
      }
    }

    updateHUD() {
      this.ui.hearts.innerHTML = '';
      const totalHearts = this.getMaxHearts();
      for (let i = 0; i < totalHearts; i++) {
        const span = document.createElement('span');
        span.className = `heart${i < this.player.hearts ? '' : ' empty'}`;
        this.ui.hearts.appendChild(span);
      }

      this.ui.oilBar.style.width = `${clamp((this.player.oil / this.player.maxOil) * 100, 0, 100)}%`;
      this.ui.oilBar.classList.toggle('low', this.player.oil < this.player.maxOil * 0.28);

      const trailing = this.level.moths.filter((m) => m.collected).length;
      this.ui.chain.textContent = trailing > 0 ? `×${trailing}` : '×1';
      this.ui.stageBadge.textContent = this.level.getStageLabel();
      this.ui.mothProgress.textContent = `${Math.min(this.level.bankedMoths, this.level.currentStage.mothGoal)} / ${this.level.currentStage.mothGoal}`;
      this.ui.pylonProgress.textContent = `${this.level.getLitPylonCount()} / ${this.level.pylons.length}`;
      this.ui.score.textContent = String(Math.floor(this.score));
      if (this.ui.hudLumin) this.ui.hudLumin.textContent = String(this.progress.lumin);
      if (this.ui.dashBadge) this.ui.dashBadge.classList.toggle('cooling', this.player.dashCooldown > 0);
      if (this.ui.flareBadge) this.ui.flareBadge.classList.toggle('cooling', this.player.flareCooldown > 0);
      if (this.ui.pauseScore) this.ui.pauseScore.textContent = String(Math.floor(this.score));
      if (this.ui.pauseMoths) {
        this.ui.pauseMoths.textContent = `${Math.min(this.level.bankedMoths, this.level.currentStage.mothGoal)} / ${this.level.currentStage.mothGoal}`;
      }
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
        time: this.time,
        waves: this.waves,
        particles: this.particles,
        floatingTexts: this.settings.callouts ? this.floatingTexts : [],
        showCompass: this.settings.compass,
      });
      requestAnimationFrame((nextTs) => this.loop(nextTs));
    }

    bindEvents() {
      window.addEventListener('resize', () => this.renderer.resize());

      window.addEventListener('blur', () => {
        this.keys.clear();
        document.querySelectorAll('.touch-btn.pressed').forEach((b) => b.classList.remove('pressed'));
      });

      this.stateManager.subscribe((next) => {
        if (next !== STATES.PLAYING) {
          this.keys.clear();
          document.querySelectorAll('.touch-btn.pressed').forEach((b) => b.classList.remove('pressed'));
        }
      });

      window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        this.audio.unlock();
        const isFirstPress = !this.keys.has(e.code);
        this.keys.add(e.code);

        if (isFirstPress && (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp')) {
          if (this.stateManager.is(STATES.PLAYING)) {
            this.player.queueJump(this.keys);
          }
        }
        if (isFirstPress && e.code === 'KeyE') this.triggerInteract();
        if (isFirstPress && e.code === 'KeyF') this.triggerFlare();
        if (isFirstPress && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) this.triggerDash();
        if (isFirstPress && e.code === 'KeyM') this.audio.toggleMute();
        if (isFirstPress && (e.code === 'KeyP' || e.code === 'Escape')) this.stateManager.togglePause();
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
        if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
          this.player.releaseJump();
        }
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
          if (this.stateManager.is(STATES.PLAYING)) {
            this.player.queueJump(this.keys);
          }
        });
        const releaseJumpTouch = (e) => {
          e.preventDefault();
          el.classList.remove('pressed');
          this.player.releaseJump();
        };
        el.addEventListener('pointerup', releaseJumpTouch);
        el.addEventListener('pointercancel', releaseJumpTouch);
      }

      if (this.ui.touchDash) {
        const el = this.ui.touchDash;
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.audio.unlock();
          el.classList.add('pressed');
          this.triggerDash();
        });
        const clearDash = () => el.classList.remove('pressed');
        el.addEventListener('pointerup', clearDash);
        el.addEventListener('pointercancel', clearDash);
        el.addEventListener('pointerleave', clearDash);
      }

      if (this.ui.touchInteract) {
        const el = this.ui.touchInteract;
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.audio.unlock();
          el.classList.add('pressed');
          this.triggerInteract();
        });
        const clearInteract = () => el.classList.remove('pressed');
        el.addEventListener('pointerup', clearInteract);
        el.addEventListener('pointercancel', clearInteract);
        el.addEventListener('pointerleave', clearInteract);
      }

      this.ui.canvas.addEventListener('mousedown', (e) => {
        this.audio.unlock();
        if (!this.stateManager.is(STATES.PLAYING)) return;
        if (e.button === 0) this.triggerFlare();
        if (e.button === 2) this.triggerDash();
      });
      this.ui.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      document.querySelectorAll('.diff-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          this.selectedDiff = btn.dataset.diff;
        });
      });

      this.ui.startBtn.addEventListener('click', () => this.startNewRun(0, false));
      this.ui.resumeBtn.addEventListener('click', () => this.stateManager.togglePause());
      this.ui.restartPauseBtn.addEventListener('click', () => this.startNewRun(this.level.stageIndex, this.level.endlessMode));
      this.ui.menuPauseBtn.addEventListener('click', () => this.goToTitle());
      this.ui.retryBtn.addEventListener('click', () => this.startNewRun(this.level.stageIndex, this.level.endlessMode));
      this.ui.gameoverMenuBtn.addEventListener('click', () => this.goToTitle());
      this.ui.victoryMenuBtn.addEventListener('click', () => this.goToTitle());
      this.ui.nextStageBtn.addEventListener('click', () => this.advanceStage(false));
      this.ui.endlessBtn.addEventListener('click', () => this.advanceStage(true));

      // Main menu navigation buttons
      if (this.ui.navLevelsBtn) this.ui.navLevelsBtn.addEventListener('click', () => this.navigate('levels'));
      if (this.ui.navDashboardBtn) this.ui.navDashboardBtn.addEventListener('click', () => this.navigate('dashboard'));
      if (this.ui.navShopBtn) this.ui.navShopBtn.addEventListener('click', () => this.navigate('shop'));
      if (this.ui.navInstructionsBtn) this.ui.navInstructionsBtn.addEventListener('click', () => this.navigate('instructions'));
      if (this.ui.navSettingsBtn) this.ui.navSettingsBtn.addEventListener('click', () => this.navigate('settings'));
      if (this.ui.navExitBtn) {
        this.ui.navExitBtn.addEventListener('click', () => {
          this.saveProgress();
          this.saveSettings();
          this.navigate('exit');
        });
      }
      if (this.ui.settingsDoneBtn) {
        this.ui.settingsDoneBtn.addEventListener('click', () => {
          this.saveSettings();
          this.stateManager.transition(this.settingsReturnState || STATES.TITLE);
        });
      }
      if (this.ui.reenterBtn) this.ui.reenterBtn.addEventListener('click', () => this.goToTitle());
      if (this.ui.exitPlayBtn) this.ui.exitPlayBtn.addEventListener('click', () => this.startNewRun(0, false));
      if (this.ui.dashPlayBtn) this.ui.dashPlayBtn.addEventListener('click', () => this.startNewRun(0, false));
      if (this.ui.instructionsPlayBtn) this.ui.instructionsPlayBtn.addEventListener('click', () => this.startNewRun(0, false));
      if (this.ui.pauseSettingsBtn) this.ui.pauseSettingsBtn.addEventListener('click', () => this.navigate('settings'));

      // Shared data-nav back/jump buttons
      document.querySelectorAll('[data-nav]').forEach((btn) => {
        btn.addEventListener('click', () => this.navigate(btn.dataset.nav));
      });

      // Level select buttons
      document.querySelectorAll('.play-stage-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.dataset.stage;
          if (val === 'endless') this.startNewRun(STAGES.length, true);
          else this.startNewRun(Number(val) || 0, false);
        });
      });

      // Shop purchase buttons
      document.querySelectorAll('.buy-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.upgrade;
          const cfg = Mothward.Config.UPGRADES[key];
          if (!cfg) return;
          const lvl = this.progress.upgrades[key] || 0;
          if (lvl >= cfg.maxLevel) return;
          const cost = cfg.costs[lvl];
          if (this.progress.lumin < cost) return;
          this.progress.lumin -= cost;
          this.progress.upgrades[key] = lvl + 1;
          this.player.applyUpgrades(this.progress.upgrades);
          this.saveProgress();
          this.audio.playPylonLit();
          this.syncMetaUI();
        });
      });

      // Settings controls — apply immediately and persist to localStorage
      if (this.ui.settingVolume) {
        this.ui.settingVolume.value = String(this.settings.volume);
        this.ui.settingVolume.addEventListener('input', (e) => {
          this.settings.volume = clamp(Number(e.target.value), 0, 100);
          this.audio.setVolume(this.settings.volume / 100);
          this.saveSettings();
        });
      }
      if (this.ui.settingSfx) {
        this.ui.settingSfx.checked = this.settings.sfx;
        this.ui.settingSfx.addEventListener('change', (e) => {
          this.settings.sfx = e.target.checked;
          if (this.audio.muted === this.settings.sfx) this.audio.toggleMute();
          this.saveSettings();
        });
      }
      if (this.ui.settingCompass) {
        this.ui.settingCompass.checked = this.settings.compass;
        this.ui.settingCompass.addEventListener('change', (e) => {
          this.settings.compass = e.target.checked;
          this.saveSettings();
        });
      }
      if (this.ui.settingShake) {
        this.ui.settingShake.checked = this.settings.shake;
        this.ui.settingShake.addEventListener('change', (e) => {
          this.settings.shake = e.target.checked;
          this.saveSettings();
        });
      }
      if (this.ui.settingCallouts) {
        this.ui.settingCallouts.checked = this.settings.callouts;
        this.ui.settingCallouts.addEventListener('change', (e) => {
          this.settings.callouts = e.target.checked;
          this.saveSettings();
        });
      }
      if (this.ui.resetProgressBtn) {
        this.ui.resetProgressBtn.addEventListener('click', () => {
          this.bestScore = 0;
          saveNumber(STORAGE_KEY, 0);
          this.progress = {
            lumin: 0,
            mothsTotal: 0,
            pylonsTotal: 0,
            runsPlayed: 0,
            clearedStages: 0,
            upgrades: { oilMax: 0, flareRadius: 0, dashCooldown: 0, extraHeart: 0 },
          };
          this.saveProgress();
          this.syncMetaUI();
        });
      }

      this.ui.muteBtn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.toggleMute();
      });
      this.ui.pauseBtn.addEventListener('click', () => this.stateManager.togglePause());
    }
  }

  Mothward.GameEngine = GameEngine;
})();
