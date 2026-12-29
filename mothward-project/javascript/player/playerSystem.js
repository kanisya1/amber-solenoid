(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});
  const { HALF_W, HALF_H, HEARTH_RADIUS, PLAYER } = Mothward.Config;
  const { clamp, dist, angleBetween, normalizeVector } = Mothward.Helpers;

  /**
   * Encapsulates Veyra (movement, cloak, dash, flare, wick/oil) and Pip companion.
   */
  class PlayerSystem {
    constructor() {
      this.maxOil = PLAYER.MAX_OIL;
      this.dashCooldownDuration = PLAYER.DASH_COOLDOWN;
      this.reset(true);
    }

    applyUpgrades(upgrades = {}) {
      const oilBonus = (upgrades.oilMax || 0) * (Mothward.Config.UPGRADES.oilMax?.bonusPerLevel || 18);
      const dashCut = (upgrades.dashCooldown || 0) * (Mothward.Config.UPGRADES.dashCooldown?.bonusPerLevel || 0.14);
      this.maxOil = PLAYER.MAX_OIL + oilBonus;
      this.dashCooldownDuration = Math.max(0.35, PLAYER.DASH_COOLDOWN * (1 - dashCut));
    }

    reset(fullReset = false) {
      this.x = 0;
      this.y = 115;
      this.vx = 0;
      this.vy = 0;
      this.angle = -Math.PI / 2;
      this.oil = this.maxOil;
      this.emptyOilTimer = 0;
      this.invuln = PLAYER.INVULN_SPAWN;
      this.dashCooldown = 0;
      this.dashTimer = 0;
      this.flareCooldown = 0;
      this.pipAngle = 0;
      this.afterimages = [];
      this.cloak = Array.from({ length: PLAYER.CLOAK_SEGMENTS }, () => ({ x: this.x, y: this.y }));
      if (fullReset) {
        this.hearts = PLAYER.MAX_HEARTS;
      }
    }

    getInputVector(keys) {
      let ix = 0;
      let iy = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      return normalizeVector(ix, iy);
    }

    update(dt, keys, stage, diff, pylons, onOutOfOil) {
      this.invuln = Math.max(0, this.invuln - dt);
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.flareCooldown = Math.max(0, this.flareCooldown - dt);
      this.pipAngle += dt * 2.5;

      const input = this.getInputVector(keys);
      if (input.length > 0) {
        const accel = this.dashTimer > 0 ? 420 : 1220;
        this.vx += input.x * accel * dt;
        this.vy += input.y * accel * dt;
        this.angle = Math.atan2(this.vy, this.vx);
      }

      const drag = this.dashTimer > 0 ? 0.94 : Math.pow(0.015, dt);
      this.vx *= drag;
      this.vy *= drag;

      const maxSpeed = this.dashTimer > 0 ? 600 : PLAYER.BASE_SPEED;
      const speed = Math.hypot(this.vx, this.vy);
      if (speed > maxSpeed) {
        this.vx = (this.vx / speed) * maxSpeed;
        this.vy = (this.vy / speed) * maxSpeed;
      }

      this.x = clamp(this.x + this.vx * dt, -HALF_W + 34, HALF_W - 34);
      this.y = clamp(this.y + this.vy * dt, -HALF_H + 34, HALF_H - 34);

      if (this.dashTimer > 0 && Math.random() < 0.75) {
        this.afterimages.push({ x: this.x, y: this.y, r: 12, life: 0.22 });
      }
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }

      this.updateCloak();
      this.updateOil(dt, stage, diff, pylons, onOutOfOil);
    }

    updateCloak() {
      this.cloak[0].x = this.x;
      this.cloak[0].y = this.y;
      for (let i = 1; i < this.cloak.length; i++) {
        const prev = this.cloak[i - 1];
        const seg = this.cloak[i];
        const dx = prev.x - seg.x;
        const dy = prev.y - seg.y;
        const d = Math.hypot(dx, dy);
        if (d > PLAYER.CLOAK_SPACING) {
          seg.x = prev.x - (dx / d) * PLAYER.CLOAK_SPACING;
          seg.y = prev.y - (dy / d) * PLAYER.CLOAK_SPACING;
        }
      }
    }

    updateOil(dt, stage, diff, pylons, onOutOfOil) {
      const inHearth = dist(this.x, this.y, 0, 0) <= HEARTH_RADIUS + 26;
      if (inHearth) {
        this.oil = Math.min(this.maxOil, this.oil + 36 * dt);
        this.emptyOilTimer = 0;
        return;
      }

      const nearLitPylon = pylons.some((p) => p.lit && dist(this.x, this.y, p.x, p.y) < p.safeRadius);
      if (nearLitPylon) {
        this.oil = Math.min(this.maxOil, this.oil + diff.oilRegen * dt);
      } else {
        this.oil = Math.max(0, this.oil - stage.oilDrainRate * diff.oilDrain * dt);
      }

      if (this.oil <= 0.1) {
        this.emptyOilTimer += dt;
        if (this.emptyOilTimer >= 2.2) {
          this.emptyOilTimer = 0;
          this.oil = Math.min(this.maxOil, 35);
          onOutOfOil();
        }
      } else {
        this.emptyOilTimer = 0;
      }
    }

    tryDash(keys) {
      if (this.dashCooldown > 0) return false;
      const input = this.getInputVector(keys);
      const dx = input.length > 0 ? input.x : Math.cos(this.angle);
      const dy = input.length > 0 ? input.y : Math.sin(this.angle);

      this.vx = dx * PLAYER.DASH_SPEED;
      this.vy = dy * PLAYER.DASH_SPEED;
      this.angle = Math.atan2(dy, dx);
      this.dashTimer = PLAYER.DASH_DURATION;
      this.dashCooldown = this.dashCooldownDuration;
      this.invuln = Math.max(this.invuln, 0.28);
      return true;
    }

    tryConsumeFlare(diff) {
      if (this.flareCooldown > 0) return { ok: false, reason: 'cooldown' };
      if (this.oil < diff.oilCostFlare) return { ok: false, reason: 'low_oil' };
      this.oil = Math.max(0, this.oil - diff.oilCostFlare);
      this.flareCooldown = PLAYER.FLARE_COOLDOWN;
      return { ok: true };
    }

    takeDamage() {
      if (this.invuln > 0) return false;
      this.hearts -= 1;
      this.invuln = PLAYER.INVULN_HIT;
      return true;
    }

    getPipPosition() {
      return {
        x: this.x + Math.cos(this.pipAngle) * 28,
        y: this.y + Math.sin(this.pipAngle) * 28,
      };
    }

    getCompassTarget(pylons, carriedCount, bankedMoths, mothGoal) {
      if (carriedCount >= 3 || (bankedMoths + carriedCount >= mothGoal && carriedCount > 0)) {
        return { x: 0, y: 0, color: '#ff9ab1' };
      }
      let best = null;
      let bestD = Infinity;
      for (const p of pylons) {
        if (!p.lit) {
          const d = dist(this.x, this.y, p.x, p.y);
          if (d < bestD) {
            bestD = d;
            best = { x: p.x, y: p.y, color: '#ffd98e' };
          }
        }
      }
      return best && bestD > 95 ? { ...best, angle: angleBetween(this.x, this.y, best.x, best.y) } : null;
    }
  }

  Mothward.PlayerSystem = PlayerSystem;
})();
