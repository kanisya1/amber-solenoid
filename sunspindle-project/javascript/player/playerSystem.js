(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});
  const { HALF_W, HALF_H, PLAYER } = Sunspindle.Config;
  const { dist, normalize } = Sunspindle.Helpers;

  /**
   * Encapsulates Koa's wind-kite flight physics, thermal lift,
   * Silk-Spool grapple pendulum, Gust Boost, scarf ribbon, and Tiko companion.
   */
  class PlayerSystem {
    constructor() {
      this.grappleRange = PLAYER.GRAPPLE_RANGE;
      this.reset(true);
    }

    setGrappleBonus(levels = 0) {
      this.grappleRange = PLAYER.GRAPPLE_RANGE + levels * 55;
    }

    reset(fullReset = false) {
      this.x = 0;
      this.y = 40;
      this.vx = 180;
      this.vy = -20;
      this.angle = 0;
      this.gust = PLAYER.MAX_GUST;
      this.invuln = PLAYER.INVULN_SPAWN;
      this.boostTimer = 0;
      this.grapple = null;
      this.trail = [];
      this.scarf = Array.from({ length: PLAYER.SCARF_SEGMENTS }, () => ({ x: this.x, y: this.y }));
      this.tikoAngle = 0;
      if (fullReset) {
        this.sails = PLAYER.MAX_SAILS;
      }
    }

    update(dt, keys, diff, thermals) {
      this.invuln = Math.max(0, this.invuln - dt);
      this.boostTimer = Math.max(0, this.boostTimer - dt);
      this.tikoAngle += dt * 3;
      this.gust = Math.min(PLAYER.MAX_GUST, this.gust + diff.gustRegen * dt);

      // Steering
      let ix = 0;
      let iy = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
      const input = normalize(ix, iy);
      if (input.length > 0) {
        this.vx += input.x * 780 * dt;
        this.vy += input.y * 760 * dt;
      }

      // Gentle sky gravity
      this.vy += PLAYER.GRAVITY * dt;

      // Thermal updraft lift
      for (const t of thermals) {
        t.phase += dt * 3;
        if (this.x > t.x - t.w / 2 && this.x < t.x + t.w / 2 && this.y < t.y && this.y > t.y - t.h) {
          this.vy -= 560 * dt;
          this.gust = Math.min(PLAYER.MAX_GUST, this.gust + 18 * dt);
        }
      }

      // Silk-Spool pendulum constraint
      if (this.grapple) {
        const a = this.grapple.anchor;
        const dx = this.x - a.x;
        const dy = this.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > this.grapple.length) {
          const nx = dx / d;
          const ny = dy / d;
          this.x = a.x + nx * this.grapple.length;
          this.y = a.y + ny * this.grapple.length;
          const dot = this.vx * nx + this.vy * ny;
          if (dot > 0) {
            this.vx -= dot * nx * 1.15;
            this.vy -= dot * ny * 1.15;
          }
          this.vx += -ny * 45 * dt;
          this.vy += nx * 45 * dt;
        }
      }

      // Drag & speed cap
      const drag = Math.pow(this.boostTimer > 0 ? 0.55 : 0.28, dt);
      this.vx *= drag;
      this.vy *= drag;
      const maxSpd = this.boostTimer > 0 ? 640 : 440;
      const spd = Math.hypot(this.vx, this.vy);
      if (spd > maxSpd) {
        this.vx = (this.vx / spd) * maxSpd;
        this.vy = (this.vy / spd) * maxSpd;
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Sky boundary cushion bounce
      if (this.x < -HALF_W + 26) { this.x = -HALF_W + 26; this.vx = Math.abs(this.vx) * 0.7; }
      if (this.x > HALF_W - 26) { this.x = HALF_W - 26; this.vx = -Math.abs(this.vx) * 0.7; }
      if (this.y < -HALF_H + 26) { this.y = -HALF_H + 26; this.vy = Math.abs(this.vy) * 0.6; }
      if (this.y > HALF_H - 26) { this.y = HALF_H - 26; this.vy = -Math.abs(this.vy) * 0.75; }

      if (spd > 20) this.angle = Math.atan2(this.vy, this.vx);

      // Slipstream & flowing coral scarf
      this.trail.push({ x: this.x, y: this.y, life: 0.35 });
      if (this.trail.length > 26) this.trail.shift();
      for (const tr of this.trail) tr.life -= dt;

      this.scarf[0].x = this.x;
      this.scarf[0].y = this.y;
      for (let i = 1; i < this.scarf.length; i++) {
        const prev = this.scarf[i - 1];
        const seg = this.scarf[i];
        const dx = prev.x - seg.x;
        const dy = prev.y - seg.y;
        const d = Math.hypot(dx, dy);
        if (d > PLAYER.SCARF_SPACING) {
          seg.x = prev.x - (dx / d) * PLAYER.SCARF_SPACING;
          seg.y = prev.y - (dy / d) * PLAYER.SCARF_SPACING;
        }
      }
    }

    tryBoost() {
      if (this.gust < PLAYER.BOOST_COST - 2) return false;
      this.gust = Math.max(0, this.gust - PLAYER.BOOST_COST);
      this.boostTimer = PLAYER.BOOST_DURATION;
      this.vx += Math.cos(this.angle) * 320;
      this.vy += Math.sin(this.angle) * 320;
      return true;
    }

    engageGrapple(anchors) {
      let best = null;
      let bestD = this.grappleRange;
      for (const a of anchors) {
        const d = dist(this.x, this.y, a.x, a.y);
        if (d < bestD) {
          bestD = d;
          best = a;
        }
      }
      if (!best) return null;
      this.grapple = { anchor: best, length: Math.max(85, Math.min(220, bestD * 0.92)) };
      return best;
    }

    releaseGrapple() {
      if (!this.grapple) return false;
      this.grapple = null;
      this.vx *= 1.12;
      this.vy *= 1.12;
      return true;
    }

    takeDamage() {
      if (this.invuln > 0 || this.boostTimer > 0) return false;
      this.sails -= 1;
      this.invuln = PLAYER.INVULN_HIT;
      this.grapple = null;
      return true;
    }

    getTikoPosition() {
      return {
        x: this.x + Math.cos(this.tikoAngle) * 32,
        y: this.y + Math.sin(this.tikoAngle) * 32,
      };
    }
  }

  Sunspindle.PlayerSystem = PlayerSystem;
})();
