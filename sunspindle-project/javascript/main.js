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
      bestVal: byId('best-val'),
      muteBtn: byId('mute-btn'),
      pauseBtn: byId('pause-btn'),

      clearEyebrow: byId('clear-eyebrow'),
      clearTitle: byId('clear-title'),
      clearScore: byId('clear-score'),
      clearBonus: byId('clear-bonus'),
      nextBtn: byId('next-btn'),

      victoryScore: byId('victory-score'),
      victoryBest: byId('victory-best'),
      goCopy: byId('go-copy'),
      goScore: byId('go-score'),
      goBest: byId('go-best'),

      startBtn: byId('start-btn'),
      resumeBtn: byId('resume-btn'),
      restartBtn: byId('restart-btn'),
      menuBtn: byId('menu-btn'),
      retryBtn: byId('retry-btn'),
      goMenuBtn: byId('go-menu-btn'),
      victoryMenuBtn: byId('victory-menu-btn'),
      endlessBtn: byId('endless-btn'),

      overlays: {
        title: byId('title-screen'),
        pause: byId('pause-screen'),
        clear: byId('clear-screen'),
        victory: byId('victory-screen'),
        gameover: byId('gameover-screen'),
      },
    };

    window.Sunspindle.instance = new window.Sunspindle.GameEngine(ui);
  });
})();
