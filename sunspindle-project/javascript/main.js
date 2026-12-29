(() => {
  'use strict';

  const { byId } = window.Sunspindle.Helpers;

  document.addEventListener('DOMContentLoaded', () => {
    const timerVal = byId('timer-val');
    const ui = {
      canvas: byId('sky-canvas'),
      hud: byId('hud'),
      sailHearts: byId('sail-hearts'),
      gustBar: byId('gust-bar'),
      comboVal: byId('combo-val'),
      sectorBadge: byId('sector-badge'),
      gateVal: byId('gate-val'),
      cargoVal: byId('cargo-val'),
      timerVal,
      timerChip: timerVal.parentElement,
      scoreVal: byId('score-val'),
      hudCredits: byId('hud-credits'),
      bestVal: byId('best-val'),
      menuCredits: byId('menu-credits'),
      muteBtn: byId('mute-btn'),
      pauseBtn: byId('pause-btn'),

      // Mobile touch controls
      touchLeft: byId('touch-left'),
      touchRight: byId('touch-right'),
      touchDown: byId('touch-down'),
      touchJump: byId('touch-jump'),
      touchBoost: byId('touch-boost'),
      touchInteract: byId('touch-interact'),

      // Dashboard
      dashRank: byId('dash-rank'),
      dashCredits: byId('dash-credits'),
      dashBest: byId('dash-best'),
      dashGates: byId('dash-gates'),
      dashCargo: byId('dash-cargo'),
      dashFlights: byId('dash-flights'),
      dashProgressText: byId('dash-progress-text'),
      dashProgressBar: byId('dash-progress-bar'),
      dashPlayBtn: byId('dash-play-btn'),

      // Shop
      shopCredits: byId('shop-credits'),

      // Pause
      pauseScore: byId('pause-score'),
      pauseTime: byId('pause-time'),
      pauseSettingsBtn: byId('pause-settings-btn'),

      // Settings
      settingVolume: byId('setting-volume'),
      settingSfx: byId('setting-sfx'),
      settingShake: byId('setting-shake'),
      settingPopups: byId('setting-popups'),
      resetSaveBtn: byId('reset-save-btn'),
      settingsDoneBtn: byId('settings-done-btn'),

      // Clear / Victory / Game Over
      clearEyebrow: byId('clear-eyebrow'),
      clearTitle: byId('clear-title'),
      clearScore: byId('clear-score'),
      clearBonus: byId('clear-bonus'),
      nextBtn: byId('next-btn'),

      victoryScore: byId('victory-score'),
      victoryBest: byId('victory-best'),
      victoryCredits: byId('victory-credits'),
      victorySails: byId('victory-sails'),

      goCopy: byId('go-copy'),
      goScore: byId('go-score'),
      goBest: byId('go-best'),
      goCredits: byId('go-credits'),
      goGates: byId('go-gates'),

      // Action buttons
      startBtn: byId('start-btn'),
      navExitBtn: byId('nav-exit-btn'),
      exitMenuBtn: byId('exit-menu-btn'),
      exitPlayBtn: byId('exit-play-btn'),
      instPlayBtn: byId('inst-play-btn'),
      resumeBtn: byId('resume-btn'),
      restartBtn: byId('restart-btn'),
      menuBtn: byId('menu-btn'),
      retryBtn: byId('retry-btn'),
      goMenuBtn: byId('go-menu-btn'),
      victoryMenuBtn: byId('victory-menu-btn'),
      endlessBtn: byId('endless-btn'),

      overlays: {
        title: byId('title-screen'),
        dashboard: byId('dashboard-screen'),
        levelSelect: byId('level-select-screen'),
        shop: byId('shop-screen'),
        instructions: byId('instructions-screen'),
        settings: byId('settings-screen'),
        pause: byId('pause-screen'),
        clear: byId('clear-screen'),
        victory: byId('victory-screen'),
        gameover: byId('gameover-screen'),
        exit: byId('exit-screen'),
      },
    };

    window.Sunspindle.instance = new window.Sunspindle.GameEngine(ui);
  });
})();
