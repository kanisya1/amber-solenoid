(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});

  /**
   * Reusable pure utility functions for math, physics, DOM, and persistence.
   */
  Mothward.Helpers = {
    clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    },

    lerp(a, b, t) {
      return a + (b - a) * t;
    },

    dist(ax, ay, bx, by) {
      return Math.hypot(bx - ax, by - ay);
    },

    angleBetween(ax, ay, bx, by) {
      return Math.atan2(by - ay, bx - ax);
    },

    rand(min, max) {
      return min + Math.random() * (max - min);
    },

    normalizeVector(x, y) {
      const len = Math.hypot(x, y);
      if (len === 0) return { x: 0, y: 0, length: 0 };
      return { x: x / len, y: y / len, length: len };
    },

    byId(id) {
      return document.getElementById(id);
    },

    loadNumber(key, fallback = 0) {
      try {
        const value = Number(localStorage.getItem(key));
        return Number.isFinite(value) ? value : fallback;
      } catch {
        return fallback;
      }
    },

    saveNumber(key, value) {
      try {
        localStorage.setItem(key, String(Math.floor(value)));
      } catch {
        // Ignore storage restrictions
      }
    },

    spawnParticleBurst(list, x, y, count, color, speedMin = 30, speedMax = 140, lifeMin = 0.25, lifeMax = 0.7) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speedMin + Math.random() * (speedMax - speedMin);
        const life = lifeMin + Math.random() * (lifeMax - lifeMin);
        list.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: 1.8 + Math.random() * 2.6,
          life,
          maxLife: life,
          color,
        });
      }
    },

    addFloatingText(list, x, y, text, color = '#fff5e6', size = 15, life = 1.05) {
      list.push({ x, y, text, color, size, life, maxLife: life });
    },
  };
})();
