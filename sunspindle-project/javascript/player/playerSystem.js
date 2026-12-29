(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});
  const { HALF_W, HALF_H, GROUND_Y, PLAYER } = Sunspindle.Config;
  const { clamp, dist } = Sunspindle.Helpers;

  /**
   * Encapsulates Koa's platformer movement physics (gravity, acceleration,
   * deceleration, coyote time, jump buffering, double jump, drop-through,
   * separate-axis AABB collision detection), animation state machine
   * (idle, run, jump, fall, land), Silk-Spool grapple pendulum, Gust Boost,
   * coral scarf ribbon, and Tiko sparrow companion.
   *
   * Anchor convention: (x, y) is the bottom-center (feet) of Koa's collider.
   */
  class PlayerSystem {
    constructor() {
      this.width = PLAYER.WIDTH;
      this.height = PLAYER.HEIGHT;
      this.grappleRange = PLAYER.GRAPPLE_RANGE;
      this.reset(true);
    }

    setGrappleBonus(levels = 0) {
      this.grappleRange = PLAYER.GRAPPLE_RANGE + levels * 55;
    }

    reset(fullReset = false) {
      this.x = 0;
      this.y = GROUND_Y;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1; // 1 = right, -1 = left
      this.angle = 0;

      // Grounding & jumping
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

      // Energy & grapple
      this.gust = PLAYER.MAX_GUST;
      this.invuln = PLAYER.INVULN_SPAWN;
      this.boostTimer = 0;
      this.grapple = null;
      this.trail = [];
      this.scarf = Array.from({ length: PLAYER.SCARF_SEGMENTS }, () => ({ x: this.x, y: this.y - this.height * 0.6 }));
      this.tikoAngle = 0;

      if (fullReset) {
        this.sails = PLAYER.MAX_SAILS;
      }
    }

    getBounds() {
      const halfW = this.width / 2;
      return {
        left: this.x - halfW,
        right: this.x + halfW,
        top: this.y - this.height,
        bottom: this.y,
      };
    }

    getCenter() {
      return { x: this.x, y: this.y - this.height * 0.52 };
    }

    getHorizontalInput(keys) {
      let ix = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      return ix;
    }

    queueJump(keys) {
      if (this.onGround && keys && (keys.has('KeyS') || keys.has('ArrowDown'))) {
        this.dropThroughTimer = 0.22;
        this.onGround = false;
        this.y += 4;
        this.vy = 120;
        return { dropped: true };
      }
      this.jumpBufferTimer = PLAYER.JUMP_BUFFER;
      return { dropped: false };
    }

    releaseJump() {
      if (this.vy < 0 && this.boostTimer <= 0 && !this.grapple) {
        this.vy *= PLAYER.JUMP_CUT;
      }
    }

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

    update(dt, keys, diff, thermals, platforms, callbacks = {}) {
      this.invuln = Math.max(0, this.invuln - dt);
      this.boostTimer = Math.max(0, this.boostTimer - dt);
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
      this.tikoAngle += dt * 3;
      this.gust = Math.min(PLAYER.MAX_GUST, this.gust + diff.gustRegen * dt);
      this.justLanded = false;
      this.landImpact = 0;

      // 1. Horizontal acceleration / deceleration
      const ix = this.getHorizontalInput(keys);
      if (this.boostTimer <= 0) {
        if (ix !== 0) {
          this.facing = ix > 0 ? 1 : -1;
          const accel = this.onGround ? PLAYER.GROUND_ACCEL : PLAYER.AIR_ACCEL;
          this.vx += ix * accel * dt;
          if (Math.abs(this.vx) > PLAYER.BASE_SPEED && !this.grapple) {
            this.vx = Math.sign(this.vx) * Math.max(PLAYER.BASE_SPEED, Math.abs(this.vx) - 420 * dt);
          }
        } else if (!this.grapple) {
          const decel = this.onGround ? PLAYER.GROUND_DECEL : PLAYER.AIR_DECEL;
          if (Math.abs(this.vx) <= decel * dt) this.vx = 0;
          else this.vx -= Math.sign(this.vx) * decel * dt;
        }
      }

      // 2. Coyote time & buffered jump
      if (this.onGround) this.coyoteTimer = PLAYER.COYOTE_TIME;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      const jumpRes = this.tryConsumeJump();
      if (jumpRes.jumped && typeof callbacks.onJump === 'function') {
        callbacks.onJump(jumpRes.isDouble);
      }

      // 3. Gravity & thermal updraft lift
      if (this.boostTimer > 0) {
        this.vy *= Math.pow(0.25, dt);
      } else {
        this.vy = Math.min(PLAYER.MAX_FALL_SPEED, this.vy + PLAYER.GRAVITY * dt);
      }

      const c = this.getCenter();
      for (const t of thermals) {
        t.phase += dt * 3;
        if (c.x > t.x - t.w / 2 && c.x < t.x + t.w / 2 && c.y < t.y && c.y > t.y - t.h) {
          this.vy -= 2150 * dt;
          if (this.vy < -480) this.vy = -480;
          this.gust = Math.min(PLAYER.MAX_GUST, this.gust + 22 * dt);
          this.jumpsRemaining = Math.max(this.jumpsRemaining, 1);
        }
      }

      // 4. Silk-Spool pendulum grapple constraint
      if (this.grapple) {
        const a = this.grapple.anchor;
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > this.grapple.length) {
          const nx = dx / d;
          const ny = dy / d;
          this.x = a.x + nx * this.grapple.length;
          this.y = a.y + ny * this.grapple.length + this.height * 0.52;
          const dot = this.vx * nx + this.vy * ny;
          if (dot > 0) {
            this.vx -= dot * nx * 1.08;
            this.vy -= dot * ny * 1.08;
          }
          this.vx += -ny * 85 * dt;
          this.vy += nx * 85 * dt;
        }
      }

      // 5. Separate-axis AABB collision detection & resolution
      this.wasOnGround = this.onGround;
      const prevBottom = this.y;
      const prevTop = this.y - this.height;
      const prevVy = this.vy;

      this.x += this.vx * dt;
      this.resolveHorizontalCollisions(platforms);

      const halfW = this.width / 2;
      if (this.x - halfW < -HALF_W + 20) {
        this.x = -HALF_W + 20 + halfW;
        if (this.vx < 0) this.vx = 0;
      } else if (this.x + halfW > HALF_W - 20) {
        this.x = HALF_W - 20 - halfW;
        if (this.vx > 0) this.vx = 0;
      }

      this.onGround = false;
      this.y += this.vy * dt;
      this.resolveVerticalCollisions(platforms, prevBottom, prevTop);

      if (this.y - this.height < -HALF_H + 20) {
        this.y = -HALF_H + 20 + this.height;
        if (this.vy < 0) this.vy = 0;
      }
      if (this.y > GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
      }

      // Landing squash & callback
      if (this.onGround && !this.wasOnGround) {
        this.jumpsRemaining = PLAYER.MAX_JUMPS;
        this.justLanded = true;
        this.landImpact = clamp(prevVy / PLAYER.MAX_FALL_SPEED, 0.2, 1.0);
        this.landTimer = PLAYER.LAND_ANIM_DURATION * (0.65 + this.landImpact * 0.55);
        this.squashX = 1 + 0.24 * this.landImpact;
        this.squashY = 1 - 0.22 * this.landImpact;
        if (typeof callbacks.onLand === 'function') callbacks.onLand(this.landImpact);
      }

      this.angle = this.facing === 1 ? 0 : Math.PI;

      this.updateAnimation(dt);
      this.updateTrailAndScarf(dt);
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

      const relax = Math.min(1, dt * 14);
      this.squashX += (1 - this.squashX) * relax;
      this.squashY += (1 - this.squashY) * relax;

      if (!this.onGround) {
        this.animState = this.vy < -20 ? 'jump' : 'fall';
      } else if (this.landTimer > 0) {
        this.animState = 'land';
      } else if (Math.abs(this.vx) > 22) {
        this.animState = 'run';
        const speedRatio = clamp(Math.abs(this.vx) / PLAYER.BASE_SPEED, 0.35, 1.35);
        this.runCycle += dt * 13 * speedRatio;
      } else {
        this.animState = 'idle';
      }
    }

    updateTrailAndScarf(dt) {
      const c = this.getCenter();
      this.trail.push({ x: c.x, y: c.y, life: this.boostTimer > 0 ? 0.38 : 0.2 });
      if (this.trail.length > 22) this.trail.shift();
      for (const tr of this.trail) tr.life -= dt;

      this.scarf[0].x = this.x - this.facing * 5;
      this.scarf[0].y = this.y - this.height * 0.68;
      for (let i = 1; i < this.scarf.length; i++) {
        const prev = this.scarf[i - 1];
        const seg = this.scarf[i];
        seg.x -= this.facing * 0.55;
        seg.y += 0.22 + Math.sin(this.animTime * 6 + i * 0.7) * 0.2;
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
      this.vx = this.facing * PLAYER.BOOST_SPEED;
      this.vy = Math.min(this.vy, -80);
      this.squashX = 1.28;
      this.squashY = 0.78;
      return true;
    }

    engageGrapple(anchors) {
      const c = this.getCenter();
      let best = null;
      let bestD = this.grappleRange;
      for (const a of anchors) {
        const d = dist(c.x, c.y, a.x, a.y);
        if (d < bestD) {
          bestD = d;
          best = a;
        }
      }
      if (!best) return null;
      this.grapple = { anchor: best, length: Math.max(85, Math.min(230, bestD * 0.92)) };
      return best;
    }

    releaseGrapple() {
      if (!this.grapple) return false;
      this.grapple = null;
      this.vx *= 1.12;
      this.vy = Math.min(this.vy * 1.08, -140);
      return true;
    }

    takeDamage() {
      if (this.invuln > 0 || this.boostTimer > 0) return false;
      this.sails -= 1;
      this.invuln = PLAYER.INVULN_HIT;
      this.grapple = null;
      this.vy = -260;
      this.onGround = false;
      this.squashX = 1.2;
      this.squashY = 0.82;
      return true;
    }

    getTikoPosition() {
      const c = this.getCenter();
      return {
        x: c.x + Math.cos(this.tikoAngle) * 32,
        y: c.y - 16 + Math.sin(this.tikoAngle * 1.4) * 14,
      };
    }
  }

  Sunspindle.PlayerSystem = PlayerSystem;
})();
