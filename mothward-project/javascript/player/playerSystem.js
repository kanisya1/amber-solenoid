(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});
  const { HALF_W, HALF_H, GROUND_Y, HEARTH_RADIUS, PLAYER } = Mothward.Config;
  const { clamp, dist, lerp, angleBetween } = Mothward.Helpers;

  /**
   * Encapsulates Veyra (side-view platformer physics, gravity, acceleration,
   * AABB collision detection, jump/double-jump/dash, animation state machine,
   * cloak ribbon, wick/oil) and Pip companion.
   *
   * Anchor convention: (x, y) is the bottom-center (feet) of Veyra's collider.
   */
  class PlayerSystem {
    constructor() {
      this.width = PLAYER.WIDTH;
      this.height = PLAYER.HEIGHT;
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
      this.x = -120;
      this.y = GROUND_Y;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1; // 1 = right, -1 = left
      this.angle = 0;

      // Grounding & jump physics
      this.onGround = true;
      this.wasOnGround = true;
      this.coyoteTimer = PLAYER.COYOTE_TIME;
      this.jumpBufferTimer = 0;
      this.jumpsRemaining = PLAYER.MAX_JUMPS;
      this.dropThroughTimer = 0;

      // Animation state machine: idle | run | jump | fall | land
      this.animState = 'idle';
      this.animTime = 0;
      this.runCycle = 0;
      this.landTimer = 0;
      this.squashX = 1;
      this.squashY = 1;
      this.justLanded = false;
      this.landImpact = 0;

      // Lantern & combat
      this.oil = this.maxOil;
      this.emptyOilTimer = 0;
      this.invuln = PLAYER.INVULN_SPAWN;
      this.dashCooldown = 0;
      this.dashTimer = 0;
      this.flareCooldown = 0;
      this.pipAngle = 0;
      this.afterimages = [];
      this.cloak = Array.from({ length: PLAYER.CLOAK_SEGMENTS }, () => ({ x: this.x, y: this.y - this.height * 0.55 }));

      if (fullReset) {
        this.hearts = PLAYER.MAX_HEARTS;
      }
    }

    /**
     * Returns the player's axis-aligned bounding box in world coordinates.
     */
    getBounds() {
      const halfW = this.width / 2;
      return {
        left: this.x - halfW,
        right: this.x + halfW,
        top: this.y - this.height,
        bottom: this.y,
      };
    }

    /**
     * Returns the center point of the player body (used for moths, waves, enemies, light).
     */
    getCenter() {
      return { x: this.x, y: this.y - this.height * 0.52 };
    }

    getHorizontalInput(keys) {
      let ix = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      return ix;
    }

    /**
     * Buffers a jump input so pressing slightly before landing feels crisp.
     */
    queueJump(keys) {
      if (this.onGround && keys && (keys.has('KeyS') || keys.has('ArrowDown'))) {
        this.dropThroughTimer = 0.22;
        this.onGround = false;
        this.y += 4;
        this.vy = 120;
        return { jumped: false, dropped: true };
      }
      this.jumpBufferTimer = PLAYER.JUMP_BUFFER;
      return { jumped: false, dropped: false };
    }

    /**
     * Shortens upward jump arc when the jump key is released early.
     */
    releaseJump() {
      if (this.vy < 0 && this.dashTimer <= 0) {
        this.vy *= PLAYER.JUMP_CUT;
      }
    }

    /**
     * Attempts to execute a buffered ground/coyote jump or winged double jump.
     */
    tryConsumeJump() {
      if (this.jumpBufferTimer <= 0) return { jumped: false, isDouble: false };

      if (this.coyoteTimer > 0) {
        this.vy = PLAYER.JUMP_VELOCITY;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.jumpsRemaining = PLAYER.MAX_JUMPS - 1;
        this.landTimer = 0;
        this.squashX = 0.78;
        this.squashY = 1.24;
        return { jumped: true, isDouble: false };
      }

      if (this.jumpsRemaining > 0) {
        this.vy = PLAYER.DOUBLE_JUMP_VELOCITY;
        this.jumpBufferTimer = 0;
        this.jumpsRemaining -= 1;
        this.landTimer = 0;
        this.squashX = 0.82;
        this.squashY = 1.18;
        return { jumped: true, isDouble: true };
      }

      return { jumped: false, isDouble: false };
    }

    update(dt, keys, stage, diff, pylons, platforms, callbacks = {}) {
      this.invuln = Math.max(0, this.invuln - dt);
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.flareCooldown = Math.max(0, this.flareCooldown - dt);
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
      this.pipAngle += dt * 2.4;
      this.justLanded = false;
      this.landImpact = 0;

      // 1. Horizontal acceleration / deceleration physics
      const ix = this.getHorizontalInput(keys);
      if (this.dashTimer <= 0) {
        if (ix !== 0) {
          this.facing = ix > 0 ? 1 : -1;
          const accel = this.onGround ? PLAYER.GROUND_ACCEL : PLAYER.AIR_ACCEL;
          this.vx += ix * accel * dt;
          if (Math.abs(this.vx) > PLAYER.BASE_SPEED) {
            this.vx = Math.sign(this.vx) * PLAYER.BASE_SPEED;
          }
        } else {
          const decel = this.onGround ? PLAYER.GROUND_DECEL : PLAYER.AIR_DECEL;
          if (Math.abs(this.vx) <= decel * dt) {
            this.vx = 0;
          } else {
            this.vx -= Math.sign(this.vx) * decel * dt;
          }
        }
      }

      // 2. Coyote time & buffered jump execution
      if (this.onGround) {
        this.coyoteTimer = PLAYER.COYOTE_TIME;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      const jumpOutcome = this.tryConsumeJump();
      if (jumpOutcome.jumped && typeof callbacks.onJump === 'function') {
        callbacks.onJump(jumpOutcome.isDouble);
      }

      // 3. Gravity integration (paused slightly during horizontal Gale Dash)
      if (this.dashTimer > 0) {
        this.vy = 0;
      } else {
        this.vy = Math.min(PLAYER.MAX_FALL_SPEED, this.vy + PLAYER.GRAVITY * dt);
      }

      // 4. Separate-axis AABB collision detection & resolution
      this.wasOnGround = this.onGround;
      const prevBottom = this.y;
      const prevTop = this.y - this.height;
      const prevVy = this.vy;

      // Horizontal move + solid platform collision
      this.x += this.vx * dt;
      this.resolveHorizontalCollisions(platforms);

      // Clamp to world horizontal boundaries
      const halfW = this.width / 2;
      if (this.x - halfW < -HALF_W + 20) {
        this.x = -HALF_W + 20 + halfW;
        if (this.vx < 0) this.vx = 0;
      } else if (this.x + halfW > HALF_W - 20) {
        this.x = HALF_W - 20 - halfW;
        if (this.vx > 0) this.vx = 0;
      }

      // Vertical move + platform landing / ceiling collision
      this.onGround = false;
      this.y += this.vy * dt;
      this.resolveVerticalCollisions(platforms, prevBottom, prevTop);

      // World ceiling clamp
      if (this.y - this.height < -HALF_H + 20) {
        this.y = -HALF_H + 20 + this.height;
        if (this.vy < 0) this.vy = 0;
      }

      // Safety floor clamp so the player can never fall out of bounds
      if (this.y > GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
      }

      // Landing detection & impact squash
      if (this.onGround && !this.wasOnGround) {
        this.jumpsRemaining = PLAYER.MAX_JUMPS;
        this.justLanded = true;
        this.landImpact = clamp(prevVy / PLAYER.MAX_FALL_SPEED, 0.2, 1.0);
        this.landTimer = PLAYER.LAND_ANIM_DURATION * (0.65 + this.landImpact * 0.55);
        this.squashX = 1 + 0.24 * this.landImpact;
        this.squashY = 1 - 0.22 * this.landImpact;
        if (typeof callbacks.onLand === 'function') {
          callbacks.onLand(this.landImpact);
        }
      }

      this.angle = this.facing === 1 ? 0 : Math.PI;

      // Dash afterimages
      if (this.dashTimer > 0 && Math.random() < 0.8) {
        const c = this.getCenter();
        this.afterimages.push({ x: c.x, y: c.y, r: 12, facing: this.facing, life: 0.22 });
      }
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }

      this.updateAnimation(dt);
      this.updateCloak();
      this.updateOil(dt, stage, diff, pylons, callbacks.onOutOfOil);
    }

    resolveHorizontalCollisions(platforms) {
      if (!platforms) return;
      const halfW = this.width / 2;
      for (const p of platforms) {
        if (p.oneWay) continue;
        const overlapsY = this.y > p.y + 4 && this.y - this.height < p.y + p.h - 4;
        if (!overlapsY) continue;

        if (this.vx > 0 && this.x + halfW > p.x && this.x - halfW < p.x) {
          this.x = p.x - halfW;
          this.vx = 0;
        } else if (this.vx < 0 && this.x - halfW < p.x + p.w && this.x + halfW > p.x + p.w) {
          this.x = p.x + p.w + halfW;
          this.vx = 0;
        }
      }
    }

    resolveVerticalCollisions(platforms, prevBottom, prevTop) {
      if (!platforms) return;
      const halfW = this.width / 2;
      const left = this.x - halfW + 2;
      const right = this.x + halfW - 2;

      for (const p of platforms) {
        const overlapsX = right > p.x && left < p.x + p.w;
        if (!overlapsX) continue;

        if (p.oneWay) {
          if (this.dropThroughTimer > 0) continue;
          if (this.vy >= 0 && prevBottom <= p.y + 10 && this.y >= p.y) {
            this.y = p.y;
            this.vy = 0;
            this.onGround = true;
          }
        } else {
          if (this.vy >= 0 && prevBottom <= p.y + 14 && this.y >= p.y) {
            this.y = p.y;
            this.vy = 0;
            this.onGround = true;
          } else if (this.vy < 0 && prevTop >= p.y + p.h - 14 && this.y - this.height <= p.y + p.h) {
            this.y = p.y + p.h + this.height;
            this.vy = 0;
          }
        }
      }
    }

    updateAnimation(dt) {
      this.animTime += dt;
      this.landTimer = Math.max(0, this.landTimer - dt);

      // Smoothly recover squash & stretch back to (1, 1)
      const relax = Math.min(1, dt * 14);
      this.squashX = lerp(this.squashX, 1, relax);
      this.squashY = lerp(this.squashY, 1, relax);

      if (!this.onGround) {
        this.animState = this.vy < -20 ? 'jump' : 'fall';
      } else if (this.landTimer > 0) {
        this.animState = 'land';
      } else if (Math.abs(this.vx) > 22) {
        this.animState = 'run';
        const speedRatio = clamp(Math.abs(this.vx) / PLAYER.BASE_SPEED, 0.35, 1.35);
        this.runCycle += dt * 12.5 * speedRatio;
      } else {
        this.animState = 'idle';
      }
    }

    updateCloak() {
      const shoulderX = this.x - this.facing * 5;
      const shoulderY = this.y - this.height * 0.62;
      this.cloak[0].x = shoulderX;
      this.cloak[0].y = shoulderY;

      for (let i = 1; i < this.cloak.length; i++) {
        const prev = this.cloak[i - 1];
        const seg = this.cloak[i];
        // Subtle trailing breeze away from movement direction
        seg.x -= this.facing * 0.45;
        seg.y += 0.25 + Math.sin(this.animTime * 6 + i * 0.7) * 0.18;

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
      const center = this.getCenter();
      const inHearth = dist(center.x, center.y, 0, GROUND_Y - 32) <= HEARTH_RADIUS + 26;
      if (inHearth) {
        this.oil = Math.min(this.maxOil, this.oil + 36 * dt);
        this.emptyOilTimer = 0;
        return;
      }

      const nearLitPylon = pylons.some((p) => p.lit && dist(center.x, center.y, p.x, p.y - 36) < p.safeRadius);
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
          if (typeof onOutOfOil === 'function') onOutOfOil();
        }
      } else {
        this.emptyOilTimer = 0;
      }
    }

    tryDash(keys) {
      if (this.dashCooldown > 0) return false;
      const ix = this.getHorizontalInput(keys);
      const dir = ix !== 0 ? (ix > 0 ? 1 : -1) : this.facing;
      this.facing = dir;
      this.vx = dir * PLAYER.DASH_SPEED;
      this.vy = 0;
      this.dashTimer = PLAYER.DASH_DURATION;
      this.dashCooldown = this.dashCooldownDuration;
      this.invuln = Math.max(this.invuln, 0.28);
      this.squashX = 1.28;
      this.squashY = 0.78;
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
      this.vy = -260;
      this.onGround = false;
      this.squashX = 1.2;
      this.squashY = 0.82;
      return true;
    }

    getPipPosition() {
      const c = this.getCenter();
      return {
        x: c.x + Math.cos(this.pipAngle) * 32,
        y: c.y - 16 + Math.sin(this.pipAngle * 1.4) * 14,
      };
    }

    getCompassTarget(pylons, carriedCount, bankedMoths, mothGoal) {
      const c = this.getCenter();
      if (carriedCount >= 3 || (bankedMoths + carriedCount >= mothGoal && carriedCount > 0)) {
        const d = dist(c.x, c.y, 0, GROUND_Y - 36);
        return d > 95 ? { x: 0, y: GROUND_Y - 36, color: '#ff9ab1', angle: angleBetween(c.x, c.y, 0, GROUND_Y - 36) } : null;
      }
      let best = null;
      let bestD = Infinity;
      for (const p of pylons) {
        if (!p.lit) {
          const d = dist(c.x, c.y, p.x, p.y - 36);
          if (d < bestD) {
            bestD = d;
            best = { x: p.x, y: p.y - 36, color: '#ffd98e' };
          }
        }
      }
      return best && bestD > 95 ? { ...best, angle: angleBetween(c.x, c.y, best.x, best.y) } : null;
    }
  }

  Mothward.PlayerSystem = PlayerSystem;
})();
