(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});
  const { STATES } = Sunspindle.Config;

  /**
   * Formal game state machine coordinating overlays and HUD visibility.
   */
  class GameStateManager {
    constructor(overlays, hudEl) {
      this.current = STATES.TITLE;
      this.overlays = overlays;
      this.hudEl = hudEl;
      this.listeners = new Set();
    }

    is(stateName) {
      return this.current === stateName;
    }

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    transition(nextState) {
      if (!Object.values(STATES).includes(nextState)) {
        throw new Error(`Invalid Sunspindle state: ${nextState}`);
      }
      if (nextState === this.current) return;
      const prev = this.current;
      this.current = nextState;
      this.syncUI();
      for (const fn of this.listeners) fn(nextState, prev);
    }

    togglePause() {
      if (this.current === STATES.PLAYING) this.transition(STATES.PAUSED);
      else if (this.current === STATES.PAUSED) this.transition(STATES.PLAYING);
    }

    syncUI() {
      Object.values(this.overlays).forEach((el) => el && el.classList.add('hidden'));
      const showHud = this.current === STATES.PLAYING || this.current === STATES.PAUSED;
      this.hudEl.classList.toggle('hidden', !showHud);

      const map = {
        [STATES.TITLE]: this.overlays.title,
        [STATES.DASHBOARD]: this.overlays.dashboard,
        [STATES.LEVEL_SELECT]: this.overlays.levelSelect,
        [STATES.SHOP]: this.overlays.shop,
        [STATES.INSTRUCTIONS]: this.overlays.instructions,
        [STATES.SETTINGS]: this.overlays.settings,
        [STATES.PAUSED]: this.overlays.pause,
        [STATES.SECTOR_CLEAR]: this.overlays.clear,
        [STATES.VICTORY]: this.overlays.victory,
        [STATES.GAME_OVER]: this.overlays.gameover,
        [STATES.EXIT]: this.overlays.exit,
      };
      if (map[this.current]) map[this.current].classList.remove('hidden');
    }
  }

  Sunspindle.GameStateManager = GameStateManager;
})();
