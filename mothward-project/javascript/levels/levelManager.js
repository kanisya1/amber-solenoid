(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});
  const { HALF_W, HALF_H, GROUND_Y, HEARTH_RADIUS, STAGES } = Mothward.Config;
  const { clamp, dist, rand } = Mothward.Helpers;

  /**
   * Manages level progression, side-view stone platforms, Chime-Pylons,
   * Glow-Moths, ambient dusk particles, and enemy spawning.
   */
  class LevelManager {
    constructor() {
      this.stageIndex = 0;
      this.endlessMode = false;
      this.currentStage = STAGES[0];
      this.bankedMoths = 0;
      this.spawnTimer = 1.6;
      this.mothSpawnTimer = 0.8;

      this.platforms = [];
      this.pylons = [];
      this.moths = [];
      this.enemies = [];
      this.lilies = [];
      this.dustMotes = [];
      this.pillars = [];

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
      // Distant parallax stone arches/towers along the horizon
      this.pillars = [];
      for (let i = -5; i <= 5; i++) {
        this.pillars.push({
          x: i * 195 + rand(-25, 25),
          w: rand(54, 92),
          h: rand(190, 420),
          arch: Math.abs(i) % 2 === 1,
        });
      }

      // Floating glowing dust motes
      this.dustMotes = [];
      for (let i = 0; i < 65; i++) {
        this.dustMotes.push({
          x: rand(-HALF_W, HALF_W),
          y: rand(-HALF_H, GROUND_Y + 80),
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
        if (d.y < -HALF_H) d.y = GROUND_Y + 40;
        if (d.x < -HALF_W) d.x = HALF_W;
        if (d.x > HALF_W) d.x = -HALF_W;
      }
    }

    buildPlatformsForStage(index) {
      const ground = { x: -HALF_W, y: GROUND_Y, w: HALF_W * 2, h: 180, oneWay: false, kind: 'ground' };

      if (index === 0) {
        return [
          ground,
          { x: -560, y: 205, w: 230, h: 24, oneWay: true, kind: 'terrace' },
          { x: -240, y: 120, w: 200, h: 24, oneWay: true, kind: 'terrace' },
          { x: 100, y: 185, w: 220, h: 24, oneWay: true, kind: 'terrace' },
          { x: 380, y: 100, w: 230, h: 24, oneWay: true, kind: 'terrace' },
          { x: -110, y: -10, w: 220, h: 24, oneWay: true, kind: 'terrace' },
        ];
      }

      if (index === 1) {
        return [
          ground,
          { x: -670, y: 215, w: 200, h: 24, oneWay: true, kind: 'terrace' },
          { x: -410, y: 115, w: 190, h: 24, oneWay: true, kind: 'terrace' },
          { x: -150, y: 25, w: 180, h: 24, oneWay: true, kind: 'terrace' },
          { x: 120, y: 140, w: 210, h: 24, oneWay: true, kind: 'terrace' },
          { x: 400, y: 210, w: 220, h: 24, oneWay: true, kind: 'terrace' },
          { x: 440, y: 40, w: 200, h: 24, oneWay: true, kind: 'terrace' },
        ];
      }

      return [
        ground,
        { x: -700, y: 215, w: 190, h: 24, oneWay: true, kind: 'terrace' },
        { x: -460, y: 100, w: 190, h: 24, oneWay: true, kind: 'terrace' },
        { x: -240, y: -25, w: 190, h: 24, oneWay: true, kind: 'terrace' },
        { x: 40, y: 185, w: 180, h: 24, oneWay: true, kind: 'terrace' },
        { x: 260, y: 70, w: 200, h: 24, oneWay: true, kind: 'terrace' },
        { x: 500, y: -35, w: 200, h: 24, oneWay: true, kind: 'terrace' },
        { x: 510, y: 205, w: 210, h: 24, oneWay: true, kind: 'terrace' },
      ];
    }

    loadStage(index, endless = false) {
      this.stageIndex = index;
      this.endlessMode = endless;
      this.currentStage = this.getConfigForStage(index);
      this.bankedMoths = 0;
      this.spawnTimer = 1.6;
      this.mothSpawnTimer = 0.6;

      this.platforms = this.buildPlatformsForStage(index);
      const ledges = this.platforms.filter((p) => p.oneWay);

      // Seat Chime-Pylons cleanly on elevated stone ledges
      this.pylons = [];
      const count = Math.min(this.currentStage.pylonCount, ledges.length);
      for (let i = 0; i < count; i++) {
        const ledgeIdx = Math.floor((i * ledges.length) / count);
        const ledge = ledges[ledgeIdx];
        this.pylons.push({
          x: ledge.x + ledge.w / 2,
          y: ledge.y,
          charge: 0,
          lit: false,
          pulsePhase: rand(0, Math.PI * 2),
          safeRadius: 128,
        });
      }

      this.moths = [];
      this.enemies = [];
      for (let i = 0; i < 6; i++) this.spawnMoth(-120, GROUND_Y);
    }

    spawnMoth(playerX, playerY) {
      if (this.moths.filter((m) => !m.collected).length >= 8) return;
      const ledges = this.platforms.filter((p) => p.oneWay);
      let x = 0;
      let y = GROUND_Y - 70;

      for (let attempt = 0; attempt < 15; attempt++) {
        if (ledges.length > 0 && Math.random() < 0.78) {
          const l = ledges[Math.floor(Math.random() * ledges.length)];
          x = rand(l.x + 28, l.x + l.w - 28);
          y = l.y - rand(46, 98);
        } else {
          x = rand(-HALF_W + 90, HALF_W - 90);
          y = GROUND_Y - rand(58, 120);
        }
        if (dist(x, y, playerX, playerY) > 120 && dist(x, y, 0, GROUND_Y - 32) > HEARTH_RADIUS + 60) break;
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

      const fromLeft = Math.random() < 0.5;
      const x = fromLeft ? -HALF_W + 30 : HALF_W - 30;
      const y = rand(-220, GROUND_Y - 56);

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
