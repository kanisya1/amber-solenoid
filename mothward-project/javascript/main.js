(() => {
  'use strict';

  const { byId } = window.Mothward.Helpers;

  document.addEventListener('DOMContentLoaded', () => {
    const ui = {
      canvas: byId('game-canvas'),
      hud: byId('hud'),
      hearts: byId('hearts'),
      oilBar: byId('oil-bar'),
      chain: byId('chain-value'),
      stageBadge: byId('stage-badge'),
      mothProgress: byId('moth-progress'),
      pylonProgress: byId('pylon-progress'),
      score: byId('score-value'),
      muteBtn: byId('mute-btn'),
      pauseBtn: byId('pause-btn'),
      bestScore: byId('best-score'),

      clearEyebrow: byId('clear-eyebrow'),
      clearTitle: byId('clear-title'),
      clearSubtitle: byId('clear-subtitle'),
      clearScore: byId('clear-score'),
      clearBonus: byId('clear-bonus'),
      nextStageBtn: byId('next-stage-btn'),

      victoryScore: byId('victory-score'),
      victoryBest: byId('victory-best'),
      gameoverSubtitle: byId('gameover-subtitle'),
      gameoverScore: byId('gameover-score'),
      gameoverBest: byId('gameover-best'),

      startBtn: byId('start-btn'),
      resumeBtn: byId('resume-btn'),
      restartPauseBtn: byId('restart-pause-btn'),
      menuPauseBtn: byId('menu-pause-btn'),
      retryBtn: byId('retry-btn'),
      gameoverMenuBtn: byId('gameover-menu-btn'),
      victoryMenuBtn: byId('victory-menu-btn'),
      endlessBtn: byId('endless-btn'),

      overlays: {
        title: byId('title-screen'),
        pause: byId('pause-screen'),
        stageClear: byId('stage-clear-screen'),
        victory: byId('victory-screen'),
        gameover: byId('gameover-screen'),
      },
    };

    window.Mothward.instance = new window.Mothward.GameEngine(ui);
  });
})();
