(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});
  const { WORLD_W, HALF_W, HALF_H, GROUND_Y, SECTORS } = Sunspindle.Config;
  const { rand } = Sunspindle.Helpers;

  /**
   * Manages sector progression, Endless Gale waves, clouds, sea stacks,
   * floating sky-island platforms, thermals, brass anchors, Wind-Gates,
   * Cargo Satchels, and hazards.
   */
  class LevelManager {
    constructor() {
      this.sectorIndex = 0;
      this.endlessMode = false;
      this.currentSector = SECTORS[0];
      this.gatesCleared = 0;
      this.cargoCleared = 0;
      this.timeLeft = 65;

      this.platforms = [];
      this.clouds = [];
      this.spires = [];
      this.thermals = [];
      this.anchors = [];
      this.gates = [];
      this.cargos = [];
      this.hazards = [];
      this.obstacles = [];
      this.checkpoints = [];
      this.hints = [];
      this.exitPortal = null;
      this.spawnX = -700;
      this.spawnY = GROUND_Y;

      this.buildScenery();
    }

    buildScenery() {
      this.clouds = [];
      for (let i = 0; i < 18; i++) {
        this.clouds.push({
          x: rand(-HALF_W - 200, HALF_W + 200),
          y: rand(-HALF_H, GROUND_Y + 60),
          w: rand(120, 290),
          h: rand(38, 86),
          speed: rand(8, 22),
          alpha: rand(0.18, 0.42),
        });
      }
      this.spires = [];
      for (let i = -5; i <= 5; i++) {
        this.spires.push({ x: i * 210 + rand(-35, 35), w: rand(44, 105), h: rand(160, 360) });
      }
    }

    updateAmbient(dt) {
      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x - c.w > HALF_W + 260) c.x = -HALF_W - 260;
      }
    }

    getConfig(idx) {
      if (idx < SECTORS.length) return SECTORS[idx];
      const wave = idx - SECTORS.length + 1;
      return {
        name: `ENDLESS GALE ${wave}`,
        gates: 6 + wave,
        cargo: 8 + wave,
        time: Math.max(58, 76 - wave * 2),
        squalls: Math.min(8, 5 + wave),
        crows: Math.min(5, 3 + Math.floor(wave / 2)),
        thermals: 4,
        anchors: 6,
      };
    }

    buildPlatforms(idx) {
      const ground = { x: -HALF_W, y: GROUND_Y, w: WORLD_W, h: 200, oneWay: false, kind: 'ground' };

      if (idx === 0) {
        return [
          ground,
          { x: -640, y: 235, w: 230, h: 24, oneWay: true, kind: 'island' },
          { x: -290, y: 150, w: 210, h: 24, oneWay: true, kind: 'island' },
          { x: 90, y: 220, w: 230, h: 24, oneWay: true, kind: 'island' },
          { x: 420, y: 120, w: 240, h: 24, oneWay: true, kind: 'island' },
          { x: -120, y: 10, w: 240, h: 24, oneWay: true, kind: 'island' },
        ];
      }

      if (idx === 1) {
        return [
          ground,
          { x: -740, y: 240, w: 210, h: 24, oneWay: true, kind: 'island' },
          { x: -450, y: 135, w: 200, h: 24, oneWay: true, kind: 'island' },
          { x: -150, y: 35, w: 210, h: 24, oneWay: true, kind: 'island' },
          { x: 160, y: 165, w: 220, h: 24, oneWay: true, kind: 'island' },
          { x: 450, y: 245, w: 220, h: 24, oneWay: true, kind: 'island' },
          { x: 490, y: 65, w: 210, h: 24, oneWay: true, kind: 'island' },
        ];
      }

      return [
        ground,
        { x: -760, y: 240, w: 200, h: 24, oneWay: true, kind: 'island' },
        { x: -490, y: 120, w: 190, h: 24, oneWay: true, kind: 'island' },
        { x: -240, y: -15, w: 210, h: 24, oneWay: true, kind: 'island' },
        { x: 70, y: 210, w: 200, h: 24, oneWay: true, kind: 'island' },
        { x: 310, y: 90, w: 210, h: 24, oneWay: true, kind: 'island' },
        { x: 560, y: -25, w: 210, h: 24, oneWay: true, kind: 'island' },
        { x: 570, y: 235, w: 220, h: 24, oneWay: true, kind: 'island' },
      ];
    }

    loadSector(idx, diff, endless = false) {
      this.sectorIndex = idx;
      this.endlessMode = endless;
      this.currentSector = this.getConfig(idx);
      this.gatesCleared = 0;
      this.cargoCleared = 0;
      this.timeLeft = Math.max(35, this.currentSector.time + diff.timeBonus);

      this.platforms = this.buildPlatforms(idx);
      const ledges = this.platforms.filter((p) => p.oneWay);

      this.spawnX = -700;
      this.spawnY = GROUND_Y;
      this.obstacles = [];
      this.checkpoints = [];
      this.hints = [];

      // Sector 1: handcrafted introductory level teaching core mechanics left-to-right
      if (idx === 0) {
        this.platforms = [
          { x: -HALF_W, y: GROUND_Y, w: WORLD_W, h: 200, oneWay: false, kind: 'ground' },
          { x: -490, y: 265, w: 200, h: 24, oneWay: true, kind: 'island' },
          { x: -200, y: 195, w: 220, h: 24, oneWay: true, kind: 'island' },
          { x: 110, y: 245, w: 220, h: 24, oneWay: true, kind: 'island' },
          { x: 400, y: 175, w: 230, h: 24, oneWay: true, kind: 'island' },
          { x: 640, y: 115, w: 220, h: 24, oneWay: true, kind: 'island' },
        ];

        this.thermals = [
          { x: 25, y: GROUND_Y, w: 108, h: 360, phase: 0.4 },
          { x: 350, y: GROUND_Y, w: 108, h: 390, phase: 1.8 },
        ];

        this.anchors = [
          { x: -90, y: 65, pulse: 0.2 },
          { x: 220, y: 95, pulse: 1.4 },
          { x: 515, y: 35, pulse: 2.6 },
        ];

        this.gates = [
          { x: -390, y: 195, r: 42, rot: 0.2, cleared: false },
          { x: -90, y: 120, r: 42, rot: 1.1, cleared: false },
          { x: 220, y: 165, r: 42, rot: 2.0, cleared: false },
          { x: 515, y: 105, r: 42, rot: 2.8, cleared: false },
        ];

        this.cargos = [
          { x: -560, y: GROUND_Y - 36, bob: 0.2, collected: false },
          { x: -340, y: 228, bob: 1.0, collected: false },
          { x: -35, y: 158, bob: 1.8, collected: false },
          { x: 185, y: 208, bob: 2.5, collected: false },
          { x: 475, y: 138, bob: 3.1, collected: false },
        ];

        this.obstacles = [
          { x: -610, y: GROUND_Y, w: 44, h: 28 },
          { x: -245, y: GROUND_Y, w: 48, h: 28 },
          { x: 285, y: GROUND_Y, w: 48, h: 28 },
        ];

        this.checkpoints = [
          { x: -90, y: 195, reached: false, label: 'Checkpoint 1' },
          { x: 515, y: 175, reached: false, label: 'Checkpoint 2' },
        ];

        this.exitPortal = {
          x: 750,
          y: 115,
          r: 34,
          pulse: 0,
        };

        this.hints = [
          { x: -690, y: GROUND_Y - 92, text: '[A / D] Run · [Space] Jump' },
          { x: -390, y: 128, text: 'Thread Wind-Gates' },
          { x: -90, y: 15, text: 'Hold [E] near Brass Anchors' },
          { x: 220, y: 286, text: 'Jump over Storm-Brambles' },
          { x: 750, y: 26, text: 'Sun-Arch Exit' },
        ];

        this.hazards = [
          { type: 'squall', x: -160, y: 95, vx: 42, vy: 0, r: 26, spin: 0.5 },
          { type: 'squall', x: 350, y: 80, vx: -40, vy: 20, r: 26, spin: 2.1 },
        ];
        return;
      }

      // Subsequent sectors & Endless Gale
      this.spawnX = 0;
      this.spawnY = GROUND_Y;

      this.thermals = [];
      for (let i = 0; i < this.currentSector.thermals; i++) {
        this.thermals.push({
          x: -HALF_W + 260 + (i * (WORLD_W - 520)) / Math.max(1, this.currentSector.thermals - 1) + rand(-40, 40),
          y: GROUND_Y,
          w: rand(96, 130),
          h: rand(390, 560),
          phase: rand(0, Math.PI * 2),
        });
      }

      this.anchors = [];
      for (let i = 0; i < this.currentSector.anchors; i++) {
        const l = ledges[i % ledges.length];
        this.anchors.push({
          x: l ? l.x + l.w * 0.5 : rand(-500, 500),
          y: l ? l.y - 125 : rand(-140, 120),
          pulse: rand(0, Math.PI * 2),
        });
      }

      this.gates = [];
      for (let i = 0; i < this.currentSector.gates; i++) {
        const l = ledges[i % ledges.length];
        this.gates.push({
          x: l ? rand(l.x + 28, l.x + l.w - 28) : rand(-HALF_W + 170, HALF_W - 170),
          y: l ? l.y - rand(64, 145) : rand(-120, GROUND_Y - 80),
          r: 42,
          rot: rand(0, Math.PI),
          cleared: false,
        });
      }

      this.cargos = [];
      for (let i = 0; i < this.currentSector.cargo; i++) {
        const l = ledges[i % ledges.length];
        this.cargos.push({
          x: l && i < ledges.length ? rand(l.x + 30, l.x + l.w - 30) : rand(-HALF_W + 120, HALF_W - 120),
          y: l && i < ledges.length ? l.y - 36 : GROUND_Y - 38,
          bob: rand(0, Math.PI * 2),
          collected: false,
        });
      }

      this.checkpoints = ledges.slice(0, 2).map((l, i) => ({
        x: l.x + l.w * 0.5,
        y: l.y,
        reached: false,
        label: `Checkpoint ${i + 1}`,
      }));

      const exitLedge = ledges[ledges.length - 1];
      this.exitPortal = exitLedge
        ? { x: exitLedge.x + exitLedge.w * 0.5, y: exitLedge.y, r: 34, pulse: 0 }
        : { x: 640, y: GROUND_Y, r: 34, pulse: 0 };

      this.obstacles = [
        { x: -340, y: GROUND_Y, w: 48, h: 28 },
        { x: 260, y: GROUND_Y, w: 48, h: 28 },
      ];

      this.hazards = [];
      for (let i = 0; i < this.currentSector.squalls; i++) {
        this.hazards.push({
          type: 'squall',
          x: rand(-HALF_W + 140, HALF_W - 140),
          y: rand(-180, GROUND_Y - 110),
          vx: rand(-58, 58),
          vy: rand(-42, 42),
          r: 28,
          spin: rand(0, Math.PI * 2),
        });
      }
      for (let i = 0; i < this.currentSector.crows; i++) {
        this.hazards.push({
          type: 'crow',
          x: rand(-HALF_W + 180, HALF_W - 180),
          y: rand(-200, GROUND_Y - 140),
          vx: rand(-90, 90),
          vy: rand(-45, 45),
          r: 20,
          wing: rand(0, Math.PI * 2),
        });
      }
    }

    isSectorComplete() {
      return this.gatesCleared >= this.currentSector.gates && this.cargoCleared >= this.currentSector.cargo;
    }

    isFinalCampaignSector() {
      return !this.endlessMode && this.sectorIndex === SECTORS.length - 1;
    }

    getLabel() {
      return this.endlessMode
        ? this.currentSector.name
        : `SECTOR ${this.sectorIndex + 1} · ${this.currentSector.name}`;
    }
  }

  Sunspindle.LevelManager = LevelManager;
})();
