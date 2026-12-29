(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});

  /**
   * Reusable pure math, vector, DOM, particle, and persistence helpers.
   */
  Sunspindle.Helpers = {
    clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    },

    dist(ax, ay, bx, by) {
      return Math.hypot(bx - ax, by - ay);
    },

    rand(min, max) {
      return min + Math.random() * (max - min);
    },

    normalize(x, y) {
      const len = Math.hypot(x, y);
      if (len === 0) return { x: 0, y: 0, length: 0 };
      return { x: x / len, y: y / len, length: len };
    },

    byId(id) {
      return document.getElementById(id);
    },

    loadNumber(key, fallback = 0) {
      try {
        const n = Number(localStorage.getItem(key));
        return Number.isFinite(n) ? n : fallback;
      } catch {
        return fallback;
      }
    },

    saveNumber(key, value) {
      try {
        localStorage.setItem(key, String(Math.floor(value)));
      } catch {
        // Ignore storage errors
      }
    },

    burstParticles(list, x, y, count, color, sMin = 50, sMax = 190) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = sMin + Math.random() * (sMax - sMin);
        const life = 0.25 + Math.random() * 0.4;
        list.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: 2 + Math.random() * 2.5,
          life,
          max: life,
          color,
        });
      }
    },

    addPopup(list, x, y, text, color = '#fff7e8') {
      list.push({ x, y, text, color, life: 0.95, max: 0.95 });
    },
  };
})();
