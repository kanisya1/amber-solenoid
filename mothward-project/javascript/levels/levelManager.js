(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});
  const { HALF_W, HALF_H, HEARTH_RADIUS, STAGES } = Mothward.Config;
  const { clamp, dist, rand } = Mothward.Helpers;

  /**
   * Manages level progression, Endless Dusk scaling, environment props,
   * Chime-Pylons, Glow-Moths, and enemy spawning.
   */
  class LevelManager {
    constructor() {
      this.stageIndex = 0;
      this.endlessMode = false;
      this.currentStage = STAGES[0];
      this.bankedMoths = 0;
      this.spawnTimer = 1.6;
      this.mothSpawnTimer = 0.8;

      this.pylons = [];
      this.moths = [];
      this.enemies = [];
      this.lilies = [];
      this.dustMotes = [];

      this.buildAmbientEnvironment();
    }

    getConfigForStage(index) {
      if (index < STAGES.length) return STAGES[index];
      const extra = index - STAGES.length + 1;
      return {
        name: `ENDLESS DUSK ${extra}`,
        eyebrow: `WAVE ${extra} CLEARED`,
        subtitle: 'The lantern burns steadily through the deep night.',
        mothGoal: 18 + extra * 4,
        pylonCount: 5,
        pylonRadius: 430,
        spawnInterval: Math.max(1.25, 2.0 - extra * 0.14),
        maxEnemies: Math.min(14, 9 + extra),
        allowWeavers: true,
        oilDrainRate: Math.min(3.0, 2.25 + extra * 0.15),
        palette: { bgA: '#07111e', bgB: '#121d33', stone: '#1e2c42', rim: 'rgba(127, 240, 225, 0.25)' },
      };
    }

    buildAmbientEnvironment() {
      this.lilies = [];
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = rand(180, 620);
        this.lilies.push({
          x: Math.cos(a) * r,
          y: Math.sin(a) * r * 0.78,
          size: rand(14, 28),
          rot: rand(0, Math.PI * 2),
          glow: Math.random() > 0.55,
        });
      }

      this.dustMotes = [];
      for (let i = 0; i < 70; i++) {
        this.dustMotes.push({
          x: rand(-HALF_W, HALF_W),
          y: rand(-HALF_H, HALF_H),
          r: rand(1.1, 2.6),
          vx: rand(-9, 9),
          vy: rand(-14, -4),
          phase: rand(0, Math.PI * 2),
        });
      }
    }

    updateAmbient(dt) {
      for (const d of this.dustMotes) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y < -HALF_H) d.y = HALF_H;
        if (d.x < -HALF_W) d.x = HALF_W;
        if (d.x > HALF_W) d.x = -HALF_W;
      }
    }

    loadStage(index, endless = false) {
      this.stageIndex = index;
      this.endlessMode = endless;
      this.currentStage = this.getConfigForStage(index);
      this.bankedMoths = 0;
      this.spawnTimer = 1.6;
      this.mothSpawnTimer = 0.6;

      this.pylons = [];
      for (let i = 0; i < this.currentStage.pylonCount; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / this.currentStage.pylonCount;
        this.pylons.push({
          x: Math.cos(a) * this.currentStage.pylonRadius,
          y: Math.sin(a) * this.currentStage.pylonRadius * 0.8,
          charge: 0,
          lit: false,
          pulsePhase: rand(0, Math.PI * 2),
          safeRadius: 122,
        });
      }

      this.moths = [];
      this.enemies = [];
      for (let i = 0; i < 6; i++) this.spawnMoth(0, 115);
    }

    spawnMoth(playerX, playerY) {
      if (this.moths.filter((m) => !m.collected).length >= 8) return;
      let x = 0;
      let y = 0;
      for (let attempt = 0; attempt < 15; attempt++) {
        const a = rand(0, Math.PI * 2);
        const r = rand(180, this.currentStage.pylonRadius + 140);
        x = clamp(Math.cos(a) * r, -HALF_W + 90, HALF_W - 90);
        y = clamp(Math.sin(a) * r * 0.82, -HALF_H + 90, HALF_H - 90);
        if (dist(x, y, playerX, playerY) > 120 && dist(x, y, 0, 0) > HEARTH_RADIUS + 80) break;
      }
      this.moths.push({
        x,
        y,
        vx: 0,
        vy: 0,
        collected: false,
        wing: rand(0, Math.PI * 2),
        hue: Math.random() > 0.3 ? 'mint' : 'pearl',
        wanderAngle: rand(0, Math.PI * 2),
      });
    }

    spawnEnemy(diff) {
      const maxCount = Math.max(2, this.currentStage.maxEnemies + diff.maxEnemiesBonus);
      if (this.enemies.length >= maxCount) return;

      const a = rand(0, Math.PI * 2);
      const r = rand(520, 680);
      const x = clamp(Math.cos(a) * r, -HALF_W + 40, HALF_W - 40);
      const y = clamp(Math.sin(a) * r * 0.8, -HALF_H + 40, HALF_H - 40);

      const anyLit = this.pylons.some((p) => p.lit);
      const isWeaver = this.currentStage.allowWeavers && anyLit && Math.random() < 0.28;

      this.enemies.push({
        x,
        y,
        vx: 0,
        vy: 0,
        type: isWeaver ? 'weaver' : 'lurker',
        radius: isWeaver ? 22 : 14,
        hp: isWeaver ? 2 : 1,
        stun: 0,
        phase: rand(0, Math.PI * 2),
      });
    }

    getLitPylonCount() {
      return this.pylons.filter((p) => p.lit).length;
    }

    isStageComplete() {
      return this.getLitPylonCount() >= this.pylons.length && this.bankedMoths >= this.currentStage.mothGoal;
    }

    isFinalCampaignStage() {
      return !this.endlessMode && this.stageIndex === STAGES.length - 1;
    }

    getStageLabel() {
      return this.endlessMode
        ? this.currentStage.name
        : `STAGE ${this.stageIndex + 1} · ${this.currentStage.name}`;
    }
  }

  Mothward.LevelManager = LevelManager;
})();
