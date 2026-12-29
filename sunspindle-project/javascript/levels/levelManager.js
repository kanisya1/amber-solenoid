(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});
  const { WORLD_W, HALF_W, HALF_H, SECTORS } = Sunspindle.Config;
  const { rand } = Sunspindle.Helpers;

  /**
   * Manages sector progression, Endless Gale waves, clouds, sea stacks,
   * thermals, brass anchors, Wind-Gates, Cargo Satchels, and hazards.
   */
  class LevelManager {
    constructor() {
      this.sectorIndex = 0;
      this.endlessMode = false;
      this.currentSector = SECTORS[0];
      this.gatesCleared = 0;
      this.cargoCleared = 0;
      this.timeLeft = 65;

      this.clouds = [];
      this.spires = [];
      this.thermals = [];
      this.anchors = [];
      this.gates = [];
      this.cargos = [];
      this.hazards = [];

      this.buildScenery();
    }

    buildScenery() {
      this.clouds = [];
      for (let i = 0; i < 18; i++) {
        this.clouds.push({
          x: rand(-HALF_W - 200, HALF_W + 200),
          y: rand(-HALF_H, HALF_H),
          w: rand(120, 290),
          h: rand(38, 86),
          speed: rand(8, 22),
          alpha: rand(0.18, 0.42),
        });
      }
      this.spires = [];
      for (let i = -5; i <= 5; i++) {
        this.spires.push({ x: i * 210 + rand(-35, 35), w: rand(44, 105), h: rand(140, 320) });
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

    loadSector(idx, diff, endless = false) {
      this.sectorIndex = idx;
      this.endlessMode = endless;
      this.currentSector = this.getConfig(idx);
      this.gatesCleared = 0;
      this.cargoCleared = 0;
      this.timeLeft = Math.max(35, this.currentSector.time + diff.timeBonus);

      this.thermals = [];
      for (let i = 0; i < this.currentSector.thermals; i++) {
        this.thermals.push({
          x: -HALF_W + 280 + (i * (WORLD_W - 560)) / Math.max(1, this.currentSector.thermals - 1) + rand(-60, 60),
          y: HALF_H - 120,
          w: rand(96, 130),
          h: rand(420, 620),
          phase: rand(0, Math.PI * 2),
        });
      }

      this.anchors = [];
      for (let i = 0; i < this.currentSector.anchors; i++) {
        const a = -Math.PI + (i * Math.PI * 2) / this.currentSector.anchors;
        this.anchors.push({
          x: Math.cos(a) * rand(320, 560),
          y: Math.sin(a) * rand(180, 310),
          pulse: rand(0, Math.PI * 2),
        });
      }

      this.gates = [];
      for (let i = 0; i < this.currentSector.gates; i++) {
        this.gates.push({
          x: rand(-HALF_W + 170, HALF_W - 170),
          y: rand(-HALF_H + 130, HALF_H - 130),
          r: 44,
          rot: rand(0, Math.PI),
          cleared: false,
        });
      }

      this.cargos = [];
      for (let i = 0; i < this.currentSector.cargo; i++) {
        this.cargos.push({
          x: rand(-HALF_W + 140, HALF_W - 140),
          y: rand(-HALF_H + 130, HALF_H - 130),
          bob: rand(0, Math.PI * 2),
          collected: false,
        });
      }

      this.hazards = [];
      for (let i = 0; i < this.currentSector.squalls; i++) {
        this.hazards.push({
          type: 'squall',
          x: rand(-HALF_W + 140, HALF_W - 140),
          y: rand(-HALF_H + 140, HALF_H - 140),
          vx: rand(-58, 58),
          vy: rand(-46, 46),
          r: 30,
          spin: rand(0, Math.PI * 2),
        });
      }
      for (let i = 0; i < this.currentSector.crows; i++) {
        this.hazards.push({
          type: 'crow',
          x: rand(-HALF_W + 180, HALF_W - 180),
          y: rand(-HALF_H + 140, HALF_H - 140),
          vx: rand(-90, 90),
          vy: rand(-55, 55),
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
