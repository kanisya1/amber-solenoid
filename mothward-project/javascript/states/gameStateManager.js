(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});
  const { STATES } = Mothward.Config;

  /**
   * Manages top-level game states, transitions, and overlay visibility.
   */
  class GameStateManager {
    constructor(overlays, hudEl) {
      this.current = STATES.TITLE;
      this.previous = null;
      this.overlays = overlays;
      this.hudEl = hudEl;
      this.listeners = new Set();
    }

    get state() {
      return this.current;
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
        throw new Error(`Invalid game state: ${nextState}`);
      }
      if (nextState === this.current) return;

      this.previous = this.current;
      this.current = nextState;

      this.syncUI();
      for (const fn of this.listeners) {
        fn(this.current, this.previous);
      }
    }

    togglePause() {
      if (this.current === STATES.PLAYING) {
        this.transition(STATES.PAUSED);
      } else if (this.current === STATES.PAUSED) {
        this.transition(STATES.PLAYING);
      }
    }

    hideAllOverlays() {
      Object.values(this.overlays).forEach((el) => {
        if (el) el.classList.add('hidden');
      });
    }

    syncUI() {
      this.hideAllOverlays();
      const showHud = this.current !== STATES.TITLE;
      this.hudEl.classList.toggle('hidden', !showHud);

      const overlayForState = {
        [STATES.TITLE]: this.overlays.title,
        [STATES.PAUSED]: this.overlays.pause,
        [STATES.STAGE_CLEAR]: this.overlays.stageClear,
        [STATES.VICTORY]: this.overlays.victory,
        [STATES.GAME_OVER]: this.overlays.gameover,
      };

      const target = overlayForState[this.current];
      if (target) target.classList.remove('hidden');
    }
  }

  Mothward.GameStateManager = GameStateManager;
})();
