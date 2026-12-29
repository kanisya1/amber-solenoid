(() => {
  'use strict';

  const { byId } = window.Mothward.Helpers;

  document.addEventListener('DOMContentLoaded', () => {
    const ui = {
      canvas: byId('game-canvas'),
      hud: byId('game-screen'),
      hearts: byId('hearts'),
      oilBar: byId('oil-bar'),
      chain: byId('chain-value'),
      stageBadge: byId('stage-badge'),
      mothProgress: byId('moth-progress'),
      pylonProgress: byId('pylon-progress'),
      score: byId('score-value'),
      hudLumin: byId('hud-lumin'),
      dashBadge: byId('dash-badge'),
      flareBadge: byId('flare-badge'),
      muteBtn: byId('mute-btn'),
      pauseBtn: byId('pause-btn'),

      // Touch controls
      touchLeft: byId('touch-left'),
      touchRight: byId('touch-right'),
      touchDown: byId('touch-down'),
      touchJump: byId('touch-jump'),
      touchDash: byId('touch-dash'),
      touchInteract: byId('touch-interact'),

      bestScore: byId('best-score'),
      menuLumin: byId('menu-lumin'),

      // Dashboard
      dashRank: byId('dash-rank'),
      dashLumin: byId('dash-lumin'),
      dashBest: byId('dash-best'),
      dashMoths: byId('dash-moths'),
      dashPylons: byId('dash-pylons'),
      dashRuns: byId('dash-runs'),
      dashCampaignText: byId('dash-campaign-text'),
      dashCampaignBar: byId('dash-campaign-bar'),
      dashPlayBtn: byId('dash-play-btn'),

      // Shop
      shopLumin: byId('shop-lumin'),

      // Pause
      pauseScore: byId('pause-score'),
      pauseMoths: byId('pause-moths'),
      pauseSettingsBtn: byId('pause-settings-btn'),

      // Stage clear / Victory / Game over
      clearEyebrow: byId('clear-eyebrow'),
      clearTitle: byId('clear-title'),
      clearSubtitle: byId('clear-subtitle'),
      clearScore: byId('clear-score'),
      clearBonus: byId('clear-bonus'),
      nextStageBtn: byId('next-stage-btn'),

      victoryScore: byId('victory-score'),
      victoryBest: byId('victory-best'),
      victoryLumin: byId('victory-lumin'),
      victoryWicks: byId('victory-wicks'),

      gameoverSubtitle: byId('gameover-subtitle'),
      gameoverScore: byId('gameover-score'),
      gameoverBest: byId('gameover-best'),
      gameoverLumin: byId('gameover-lumin'),
      gameoverMoths: byId('gameover-moths'),

      // Buttons
      startBtn: byId('start-btn'),
      navLevelsBtn: byId('nav-levels-btn'),
      navDashboardBtn: byId('nav-dashboard-btn'),
      navShopBtn: byId('nav-shop-btn'),
      navInstructionsBtn: byId('nav-instructions-btn'),
      navSettingsBtn: byId('nav-settings-btn'),
      navExitBtn: byId('nav-exit-btn'),
      settingsDoneBtn: byId('settings-done-btn'),
      reenterBtn: byId('reenter-btn'),
      exitPlayBtn: byId('exit-play-btn'),
      instructionsPlayBtn: byId('instructions-play-btn'),
      resetProgressBtn: byId('reset-progress-btn'),

      resumeBtn: byId('resume-btn'),
      restartPauseBtn: byId('restart-pause-btn'),
      menuPauseBtn: byId('menu-pause-btn'),
      retryBtn: byId('retry-btn'),
      gameoverMenuBtn: byId('gameover-menu-btn'),
      victoryMenuBtn: byId('victory-menu-btn'),
      endlessBtn: byId('endless-btn'),

      // Settings controls
      settingVolume: byId('setting-volume'),
      settingSfx: byId('setting-sfx'),
      settingCompass: byId('setting-compass'),
      settingShake: byId('setting-shake'),
      settingCallouts: byId('setting-callouts'),

      overlays: {
        title: byId('title-screen'),
        dashboard: byId('dashboard-screen'),
        levelSelect: byId('level-select-screen'),
        shop: byId('shop-screen'),
        instructions: byId('instructions-screen'),
        settings: byId('settings-screen'),
        pause: byId('pause-screen'),
        stageClear: byId('stage-clear-screen'),
        victory: byId('victory-screen'),
        gameover: byId('gameover-screen'),
        exit: byId('exit-screen'),
      },
    };

    window.Mothward.instance = new window.Mothward.GameEngine(ui);
  });
})();
