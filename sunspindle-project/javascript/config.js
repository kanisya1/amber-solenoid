(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});

  Sunspindle.Config = Object.freeze({
    WORLD_W: 1800,
    WORLD_H: 1040,
    HALF_W: 900,
    HALF_H: 520,
    GROUND_Y: 360,
    STORAGE_KEY: 'sunspindle_project_best_v1',
    SAVE_KEY: 'sunspindle_project_save_v2',
    SETTINGS_KEY: 'sunspindle_project_settings_v1',

    STATES: Object.freeze({
      TITLE: 'title',
      DASHBOARD: 'dashboard',
      LEVEL_SELECT: 'levels',
      SHOP: 'shop',
      INSTRUCTIONS: 'instructions',
      SETTINGS: 'settings',
      PLAYING: 'playing',
      PAUSED: 'paused',
      SECTOR_CLEAR: 'clear',
      VICTORY: 'victory',
      GAME_OVER: 'gameover',
      EXIT: 'exit',
    }),

    UPGRADES: Object.freeze({
      extraSail: { maxLevel: 2, costs: [120, 240] },
      gustBonus: { maxLevel: 3, costs: [80, 140, 220] },
      grappleRange: { maxLevel: 3, costs: [90, 155, 235] },
      timeExtend: { maxLevel: 3, costs: [100, 170, 260] },
    }),

    PLAYER: Object.freeze({
      MAX_SAILS: 3,
      MAX_GUST: 100,
      WIDTH: 26,
      HEIGHT: 46,
      BASE_SPEED: 340,
      GROUND_ACCEL: 2600,
      GROUND_DECEL: 2300,
      AIR_ACCEL: 1650,
      AIR_DECEL: 720,
      GRAVITY: 1620,
      MAX_FALL_SPEED: 780,
      JUMP_VELOCITY: -650,
      DOUBLE_JUMP_VELOCITY: -590,
      JUMP_CUT: 0.48,
      COYOTE_TIME: 0.12,
      JUMP_BUFFER: 0.12,
      MAX_JUMPS: 2,
      LAND_ANIM_DURATION: 0.16,
      BOOST_SPEED: 620,
      BOOST_COST: 24,
      BOOST_DURATION: 0.24,
      INVULN_HIT: 1.5,
      INVULN_SPAWN: 1.1,
      GRAPPLE_RANGE: 320,
      SCARF_SEGMENTS: 8,
      SCARF_SPACING: 6,
    }),

    DIFFICULTIES: Object.freeze({
      easy: { label: 'Tradewind', scoreMult: 0.85, timeBonus: 18, hazardSpeed: 0.78, gustRegen: 26 },
      normal: { label: 'Monsoon', scoreMult: 1.0, timeBonus: 0, hazardSpeed: 1.0, gustRegen: 19 },
      hard: { label: 'Tempest', scoreMult: 1.5, timeBonus: -12, hazardSpeed: 1.24, gustRegen: 14 },
    }),

    SECTORS: Object.freeze([
      { name: 'BREEZE CHANNEL', gates: 4, cargo: 5, time: 65, squalls: 3, crows: 0, thermals: 3, anchors: 4 },
      { name: 'BRASS ATOLL', gates: 5, cargo: 7, time: 72, squalls: 4, crows: 2, thermals: 4, anchors: 5 },
      { name: 'SOVEREIGN SPIRE', gates: 6, cargo: 9, time: 78, squalls: 5, crows: 3, thermals: 4, anchors: 6 },
    ]),
  });
})();
