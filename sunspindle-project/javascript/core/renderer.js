(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});
  const { WORLD_W, HALF_W, HALF_H } = Sunspindle.Config;
  const { dist, rand } = Sunspindle.Helpers;

  /**
   * Dedicated Canvas 2D renderer for Sunspindle's sunlit sky-island world
   * and articulated Koa character (idle, run, jump, fall, land).
   */
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.vw = window.innerWidth;
      this.vh = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.resize();
    }

    resize() {
      this.vw = window.innerWidth;
      this.vh = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.vw * this.dpr);
      this.canvas.height = Math.floor(this.vh * this.dpr);
      this.canvas.style.width = `${this.vw}px`;
      this.canvas.style.height = `${this.vh}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    render(scene) {
      const { ctx, vw, vh } = this;
      const { level, player, camX, camY, shake, elapsed, particles, popups } = scene;

      // Sunlit sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, vh);
      sky.addColorStop(0, '#0c4d7a');
      sky.addColorStop(0.58, '#2d93ba');
      sky.addColorStop(1, '#f7c78e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, vw, vh);

      // Warm sun disc
      const sunX = vw * 0.78 - camX * 0.04;
      const sunY = vh * 0.22;
      const sg = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 210);
      sg.addColorStop(0, 'rgba(255, 250, 224, 0.85)');
      sg.addColorStop(0.35, 'rgba(255, 215, 130, 0.28)');
      sg.addColorStop(1, 'rgba(255, 215, 130, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 210, 0, Math.PI * 2);
      ctx.fill();

      // Distant terracotta sea stacks (parallax)
      ctx.save();
      ctx.translate(vw * 0.5 - camX * 0.16, vh * 0.96);
      ctx.fillStyle = 'rgba(130, 92, 82, 0.34)';
      for (const s of level.spires) {
        ctx.beginPath();
        ctx.roundRect(s.x - s.w / 2, -s.h, s.w, s.h + 120, 14);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 224, 178, 0.2)';
        ctx.fillRect(s.x - s.w / 2 + 4, -s.h, s.w - 8, 6);
        ctx.fillStyle = 'rgba(130, 92, 82, 0.34)';
      }
      ctx.restore();

      const sx = shake > 0 ? rand(-shake, shake) : 0;
      const sy = shake > 0 ? rand(-shake, shake) : 0;

      ctx.save();
      ctx.translate(vw * 0.5 - camX + sx, vh * 0.54 - camY + sy);

      // Clouds
      for (const c of level.clouds) {
        ctx.fillStyle = `rgba(255, 248, 236, ${c.alpha})`;
        ctx.beginPath();
        ctx.roundRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, c.h / 2);
        ctx.fill();
      }

      // World boundary dashed frame
      ctx.strokeStyle = 'rgba(255, 248, 232, 0.2)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 16]);
      ctx.strokeRect(-HALF_W + 10, -HALF_H + 10, WORLD_W - 20, HALF_H * 2 - 20);
      ctx.setLineDash([]);

      // Thermal updrafts
      for (const t of level.thermals) {
        const tg = ctx.createLinearGradient(0, t.y, 0, t.y - t.h);
        tg.addColorStop(0, 'rgba(255, 224, 140, 0.28)');
        tg.addColorStop(1, 'rgba(255, 248, 220, 0)');
        ctx.fillStyle = tg;
        ctx.fillRect(t.x - t.w / 2, t.y - t.h, t.w, t.h);

        ctx.strokeStyle = 'rgba(255, 246, 212, 0.48)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const yOff = (elapsed * 145 + i * (t.h / 3)) % t.h;
          const rx = t.x + Math.sin(t.phase + i * 2) * (t.w * 0.28);
          ctx.beginPath();
          ctx.moveTo(rx, t.y - yOff);
          ctx.lineTo(rx, t.y - yOff - 36);
          ctx.stroke();
        }
      }

      // Floating sunlit sky-island platforms
      this.drawPlatforms(level.platforms);

      // Introductory mechanic signposts
      if (level.hints && level.hints.length > 0) {
        ctx.textAlign = 'center';
        ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
        for (const hint of level.hints) {
          const w = Math.max(110, hint.text.length * 6.8 + 18);
          ctx.fillStyle = 'rgba(10, 28, 44, 0.62)';
          ctx.strokeStyle = 'rgba(255, 244, 224, 0.25)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(hint.x - w / 2, hint.y - 12, w, 22, 11);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff5e0';
          ctx.fillText(hint.text, hint.x, hint.y + 3);
        }
      }

      // Ground Storm-Bramble obstacles
      if (level.obstacles) {
        for (const ob of level.obstacles) {
          const spikes = 3;
          const sw = ob.w / spikes;
          for (let i = 0; i < spikes; i++) {
            const sx = ob.x + i * sw;
            ctx.fillStyle = '#c93b2e';
            ctx.strokeStyle = '#ff9885';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(sx, ob.y);
            ctx.lineTo(sx + sw * 0.5, ob.y - ob.h);
            ctx.lineTo(sx + sw, ob.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      // Brass Way-Flag Checkpoints
      if (level.checkpoints) {
        for (const cp of level.checkpoints) {
          const poleH = 44;
          ctx.strokeStyle = cp.reached ? '#f5c16c' : 'rgba(255, 244, 224, 0.55)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cp.x, cp.y);
          ctx.lineTo(cp.x, cp.y - poleH);
          ctx.stroke();

          const wave = Math.sin(elapsed * (cp.reached ? 8 : 3)) * 4;
          ctx.fillStyle = cp.reached ? '#34dfd2' : '#7b8fa1';
          ctx.beginPath();
          ctx.moveTo(cp.x, cp.y - poleH + 2);
          ctx.lineTo(cp.x + 22, cp.y - poleH + 9 + wave * 0.5);
          ctx.lineTo(cp.x, cp.y - poleH + 18);
          ctx.closePath();
          ctx.fill();

          if (cp.reached) {
            ctx.fillStyle = 'rgba(52, 223, 210, 0.22)';
            ctx.beginPath();
            ctx.arc(cp.x, cp.y - poleH, 14, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Reachable Sun-Arch Exit Portal
      if (level.exitPortal) {
        const ex = level.exitPortal;
        const unlocked = level.isSectorComplete();
        const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;

        ctx.save();
        ctx.translate(ex.x, ex.y - 36);
        if (unlocked) {
          const eg = ctx.createRadialGradient(0, 0, 6, 0, 0, ex.r * 1.9 * pulse);
          eg.addColorStop(0, 'rgba(255, 250, 224, 0.85)');
          eg.addColorStop(0.45, 'rgba(52, 223, 210, 0.42)');
          eg.addColorStop(1, 'rgba(52, 223, 210, 0)');
          ctx.fillStyle = eg;
          ctx.beginPath();
          ctx.arc(0, 0, ex.r * 1.9 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = unlocked ? 'rgba(52, 223, 210, 0.28)' : 'rgba(14, 36, 56, 0.55)';
        ctx.strokeStyle = unlocked ? '#ffe5a3' : 'rgba(245, 193, 108, 0.45)';
        ctx.lineWidth = unlocked ? 5 : 3;
        ctx.beginPath();
        ctx.arc(0, 0, ex.r, Math.PI, 0);
        ctx.lineTo(ex.r, 36);
        ctx.lineTo(-ex.r, 36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = unlocked ? '#fff8eb' : 'rgba(255, 244, 224, 0.65)';
        ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(unlocked ? 'EXIT OPEN' : 'COLLECT ALL', 0, 4);
        ctx.restore();
      }

      // Brass Sky-Anchors
      const pc = player.getCenter();
      for (const a of level.anchors) {
        if (dist(pc.x, pc.y, a.x, a.y) < player.grappleRange) {
          ctx.strokeStyle = 'rgba(245, 193, 108, 0.42)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.arc(a.x, a.y, 26, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          if (!player.grapple) {
            ctx.fillStyle = 'rgba(10, 28, 44, 0.84)';
            ctx.beginPath();
            ctx.roundRect(a.x - 12, a.y - 40, 24, 18, 6);
            ctx.fill();
            ctx.fillStyle = '#f5c16c';
            ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('E', a.x, a.y - 27.5);
          }
        }
        ctx.fillStyle = '#0e2438';
        ctx.beginPath();
        ctx.arc(a.x, a.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f5c16c';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#fff5e0';
        ctx.beginPath();
        ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Silk-Spool rope when grappling
      if (player.grapple) {
        ctx.strokeStyle = '#fff5e0';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(pc.x, pc.y);
        ctx.lineTo(player.grapple.anchor.x, player.grapple.anchor.y);
        ctx.stroke();
      }

      // Wind-Gates
      for (const g of level.gates) {
        if (g.cleared) continue;
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.rot);
        ctx.strokeStyle = '#34dfd2';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, g.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fff8eb';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, g.r - 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Cargo Satchels
      for (const c of level.cargos) {
        if (c.collected) continue;
        const by = c.y + Math.sin(c.bob) * 6;
        ctx.fillStyle = '#d97b38';
        ctx.strokeStyle = '#fff3d9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(c.x - 13, by - 11, 26, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff3d9';
        ctx.beginPath();
        ctx.arc(c.x, by, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hazards
      for (const h of level.hazards) {
        if (h.type === 'squall') {
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(h.spin);
          ctx.fillStyle = 'rgba(195, 58, 48, 0.32)';
          ctx.beginPath();
          ctx.arc(0, 0, h.r + 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ff6b57';
          ctx.lineWidth = 4;
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(0, 0, h.r * 0.72, i * 2.1, i * 2.1 + 1.2);
            ctx.stroke();
          }
          ctx.fillStyle = '#2b1218';
          ctx.beginPath();
          ctx.arc(0, 0, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          const flap = Math.sin(h.wing) * 9;
          ctx.save();
          ctx.translate(h.x, h.y);
          ctx.rotate(Math.atan2(h.vy, h.vx));
          ctx.fillStyle = '#1b2838';
          ctx.beginPath();
          ctx.moveTo(16, 0);
          ctx.lineTo(-10, -14 - flap);
          ctx.lineTo(-6, 0);
          ctx.lineTo(-10, 14 + flap);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ff9885';
          ctx.beginPath();
          ctx.arc(6, -3, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Slipstream trail
      for (let i = 1; i < player.trail.length; i++) {
        const a = player.trail[i - 1];
        const b = player.trail[i];
        ctx.strokeStyle = `rgba(255, 248, 224, ${Math.max(0, b.life * 1.4)})`;
        ctx.lineWidth = 3 * (i / player.trail.length);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Articulated Koa & Tiko
      this.drawPlayer(player, elapsed);

      // Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.max);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Popups
      ctx.textAlign = 'center';
      ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
      for (const pop of popups) {
        ctx.globalAlpha = Math.max(0, pop.life / pop.max);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
    }

    drawPlatforms(platforms) {
      const { ctx } = this;
      for (const p of platforms) {
        if (p.kind === 'ground') {
          const gGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
          gGrad.addColorStop(0, '#c27b4b');
          gGrad.addColorStop(0.22, '#8b4e38');
          gGrad.addColorStop(1, '#1e2838');
          ctx.fillStyle = gGrad;
          ctx.fillRect(p.x, p.y, p.w, p.h);

          // Sunlit cream-teal grass deck rim
          ctx.fillStyle = '#53d6c5';
          ctx.fillRect(p.x, p.y, p.w, 6);
          ctx.fillStyle = 'rgba(255, 248, 224, 0.35)';
          ctx.fillRect(p.x, p.y, p.w, 2);
          continue;
        }

        // Shadow beneath floating sky-island
        ctx.fillStyle = 'rgba(10, 28, 44, 0.35)';
        ctx.beginPath();
        ctx.roundRect(p.x + 5, p.y + 8, p.w, p.h, 9);
        ctx.fill();

        // Warm terracotta island body
        const lGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        lGrad.addColorStop(0, '#d28a56');
        lGrad.addColorStop(1, '#6f3e31');
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 9);
        ctx.fill();

        // Teal grass cap
        ctx.fillStyle = '#4ad6c8';
        ctx.beginPath();
        ctx.roundRect(p.x + 2, p.y, p.w - 4, 6, 5);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 244, 224, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 9);
        ctx.stroke();
      }
    }

    drawPlayer(player, elapsed) {
      const { ctx } = this;

      // Ground contact shadow
      if (player.onGround) {
        ctx.fillStyle = 'rgba(10, 26, 40, 0.32)';
        ctx.beginPath();
        ctx.ellipse(player.x, player.y + 1, 15 * player.squashX, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flowing coral scarf ribbon
      for (let i = player.scarf.length - 1; i >= 1; i--) {
        const s = player.scarf[i];
        const f = 1 - i / player.scarf.length;
        ctx.fillStyle = `rgba(255, 107, 87, ${f * 0.92})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2 + f * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      const blink = player.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0;
      if (!blink) {
        const st = player.animState;
        const bob =
          st === 'idle'
            ? Math.sin(elapsed * 3.6) * 1.8
            : st === 'run'
            ? -Math.abs(Math.sin(player.runCycle)) * 3.6
            : st === 'land'
            ? 3
            : 0;
        const lean =
          st === 'run'
            ? 0.16
            : st === 'jump'
            ? 0.08
            : st === 'fall'
            ? -0.06
            : st === 'land'
            ? 0.1
            : 0;

        let legA = 0;
        let legB = 0;
        if (st === 'run') {
          legA = Math.sin(player.runCycle) * 0.68;
          legB = -legA;
        } else if (st === 'jump') {
          legA = -0.45;
          legB = 0.56;
        } else if (st === 'fall') {
          legA = 0.36;
          legB = -0.36;
        } else if (st === 'land') {
          legA = -0.26;
          legB = 0.26;
        }

        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.scale(player.facing * player.squashX, player.squashY);
        ctx.translate(0, bob);
        ctx.rotate(lean);

        // Back leg
        ctx.save();
        ctx.translate(-3, -15);
        ctx.rotate(legB);
        ctx.strokeStyle = '#132b40';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 14);
        ctx.stroke();
        ctx.restore();

        // Front leg
        ctx.save();
        ctx.translate(3, -15);
        ctx.rotate(legA);
        ctx.strokeStyle = '#1e4260';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 14);
        ctx.stroke();
        ctx.restore();

        // Folding wind-kite glider wings on back (spread wide during jump/fall)
        const wingSpread = st === 'fall' ? 19 : st === 'jump' ? 14 : 9;
        ctx.fillStyle = '#fff5e0';
        ctx.beginPath();
        ctx.moveTo(0, -30);
        ctx.lineTo(-wingSpread - 6, st === 'fall' ? -24 : -13);
        ctx.lineTo(-2, -16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff6b57';
        ctx.beginPath();
        ctx.moveTo(0, -30);
        ctx.lineTo(-wingSpread - 2, st === 'fall' ? -22 : -15);
        ctx.lineTo(-1, -22);
        ctx.closePath();
        ctx.fill();

        // Courier jacket / torso
        ctx.fillStyle = '#1b4965';
        ctx.beginPath();
        ctx.moveTo(-8, -14);
        ctx.lineTo(-6, -31);
        ctx.lineTo(7, -31);
        ctx.lineTo(9, -14);
        ctx.closePath();
        ctx.fill();

        // Coral scarf collar
        ctx.fillStyle = '#ff6b57';
        ctx.beginPath();
        ctx.roundRect(-7, -33, 15, 5, 3);
        ctx.fill();

        // Head & aviator cap
        ctx.fillStyle = '#ffe5c4';
        ctx.beginPath();
        ctx.arc(1, -39, 9.2, 0, Math.PI * 2);
        ctx.fill();

        // Brass goggles on cap
        ctx.fillStyle = '#f5c16c';
        ctx.beginPath();
        ctx.arc(5, -42, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#34dfd2';
        ctx.beginPath();
        ctx.arc(5, -42, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Eye
        ctx.fillStyle = '#0e2438';
        ctx.beginPath();
        ctx.arc(5.5, -38.5, 1.6, 0, Math.PI * 2);
        ctx.fill();

        // Forward arm
        const armSwing = st === 'run' ? Math.sin(player.runCycle + 1.2) * 3.5 : st === 'jump' ? -6 : st === 'fall' ? -3 : 0;
        ctx.strokeStyle = '#fff5e0';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(4, -27);
        ctx.lineTo(13, -22 + armSwing);
        ctx.stroke();

        ctx.restore();
      }

      // Tiko origami sparrow companion
      const tiko = player.getTikoPosition();
      const tFlap = Math.sin(elapsed * 22) * 3.5;
      ctx.fillStyle = '#fff8eb';
      ctx.beginPath();
      ctx.moveTo(tiko.x + 8, tiko.y);
      ctx.lineTo(tiko.x - 5, tiko.y - 4 - tFlap);
      ctx.lineTo(tiko.x - 2, tiko.y);
      ctx.lineTo(tiko.x - 5, tiko.y + 4 + tFlap);
      ctx.closePath();
      ctx.fill();
    }
  }

  Sunspindle.Renderer = Renderer;
})();
