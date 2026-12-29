(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});
  const { HALF_W, GROUND_Y, HEARTH_RADIUS } = Mothward.Config;
  const { rand } = Mothward.Helpers;

  /**
   * Dedicated side-view Canvas 2D renderer with parallax moonlit ruins,
   * mossy stone terrace platforms, Sanctuary Hearth, Chime-Pylons,
   * and articulated character animations (idle, run, jump, fall, land).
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
      const { level, player, camX, camY, shake, time, waves, particles, floatingTexts, showCompass = true } = scene;
      const pal = level.currentStage.palette;

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, vh);
      sky.addColorStop(0, '#040e16');
      sky.addColorStop(0.55, pal.bgA);
      sky.addColorStop(1, pal.bgB);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, vw, vh);

      // Moon & atmospheric halo (slow parallax)
      this.drawMoonAndParallax(level, camX, time);

      const sx = shake > 0 ? rand(-shake, shake) : 0;
      const sy = shake > 0 ? rand(-shake, shake) : 0;

      ctx.save();
      ctx.translate(vw * 0.5 - camX + sx, vh * 0.54 - camY + sy);

      this.drawPlatforms(level.platforms, pal);
      this.drawHearth(time);
      this.drawPylons(level.pylons, player, time);
      this.drawDust(level.dustMotes, time);
      this.drawWaves(waves);
      this.drawMoths(level.moths);
      this.drawAfterimages(player.afterimages);
      this.drawEnemies(level.enemies);
      this.drawPlayer(player, level, time, showCompass);
      this.drawParticles(particles);
      this.drawFloatingTexts(floatingTexts);

      ctx.restore();

      // Soft dusk vignette
      const vig = ctx.createRadialGradient(
        vw * 0.5,
        vh * 0.5,
        Math.min(vw, vh) * 0.3,
        vw * 0.5,
        vh * 0.5,
        Math.max(vw, vh) * 0.78
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(2, 8, 13, 0.55)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, vw, vh);
    }

    drawMoonAndParallax(level, camX, time) {
      const { ctx, vw, vh } = this;

      // Glowing silver moon
      const mx = vw * 0.72 - camX * 0.04;
      const my = vh * 0.22;
      const mg = ctx.createRadialGradient(mx, my, 12, mx, my, 185);
      mg.addColorStop(0, 'rgba(255, 250, 238, 0.42)');
      mg.addColorStop(0.32, 'rgba(127, 240, 225, 0.14)');
      mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, 185, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 250, 236, 0.9)';
      ctx.beginPath();
      ctx.arc(mx, my, 36, 0, Math.PI * 2);
      ctx.fill();

      // Distant silhouetted ruined towers
      ctx.save();
      ctx.translate(vw * 0.5 - camX * 0.18, vh * 0.86);
      ctx.fillStyle = 'rgba(8, 22, 30, 0.65)';
      for (const p of level.pillars) {
        ctx.fillRect(p.x - p.w / 2, -p.h, p.w, p.h + 180);
        if (p.arch) {
          ctx.fillStyle = 'rgba(16, 40, 50, 0.28)';
          ctx.beginPath();
          ctx.arc(p.x, -p.h + 62, p.w * 0.24, Math.PI, 0);
          ctx.lineTo(p.x + p.w * 0.24, -p.h + 115);
          ctx.lineTo(p.x - p.w * 0.24, -p.h + 115);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(8, 22, 30, 0.65)';
        }
      }
      ctx.restore();

      // Soft horizon mist band
      const mist = ctx.createLinearGradient(0, vh * 0.58, 0, vh);
      mist.addColorStop(0, 'rgba(127, 240, 225, 0)');
      mist.addColorStop(1, `rgba(12, 34, 42, ${0.42 + Math.sin(time * 0.6) * 0.04})`);
      ctx.fillStyle = mist;
      ctx.fillRect(0, vh * 0.58, vw, vh * 0.42);
    }

    drawPlatforms(platforms, pal) {
      const { ctx } = this;

      for (const p of platforms) {
        if (p.kind === 'ground') {
          // Deep stone terrace floor
          const gGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
          gGrad.addColorStop(0, '#21424c');
          gGrad.addColorStop(0.18, pal.stone);
          gGrad.addColorStop(1, '#061117');
          ctx.fillStyle = gGrad;
          ctx.fillRect(p.x, p.y, p.w, p.h);

          // Luminous mossy top edge
          ctx.fillStyle = 'rgba(127, 240, 225, 0.28)';
          ctx.fillRect(p.x, p.y, p.w, 4);

          // Subtle flagstone seams
          ctx.strokeStyle = 'rgba(255, 245, 230, 0.06)';
          ctx.lineWidth = 1.5;
          for (let sx = -HALF_W; sx < HALF_W; sx += 84) {
            ctx.beginPath();
            ctx.moveTo(sx, p.y + 4);
            ctx.lineTo(sx, p.y + 38);
            ctx.stroke();
          }
          continue;
        }

        // Floating mossy terrace ledge
        ctx.fillStyle = 'rgba(3, 10, 16, 0.48)';
        ctx.beginPath();
        ctx.roundRect(p.x + 4, p.y + 7, p.w, p.h, 8);
        ctx.fill();

        const lGrad = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        lGrad.addColorStop(0, '#28505b');
        lGrad.addColorStop(1, '#10242c');
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 8);
        ctx.fill();

        // Top sea-glass moss rim
        ctx.fillStyle = 'rgba(138, 238, 224, 0.55)';
        ctx.beginPath();
        ctx.roundRect(p.x + 3, p.y, p.w - 6, 4.5, 4);
        ctx.fill();

        // Carved border
        ctx.strokeStyle = 'rgba(152, 232, 224, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 8);
        ctx.stroke();
      }
    }

    drawHearth(time) {
      const { ctx } = this;
      const hx = 0;
      const hy = GROUND_Y;
      const pulse = 1 + Math.sin(time * 3.1) * 0.05;

      const hGlow = ctx.createRadialGradient(hx, hy - 34, 8, hx, hy - 34, HEARTH_RADIUS * 2.1 * pulse);
      hGlow.addColorStop(0, 'rgba(255, 245, 230, 0.65)');
      hGlow.addColorStop(0.32, 'rgba(255, 168, 190, 0.22)');
      hGlow.addColorStop(0.68, 'rgba(127, 240, 225, 0.08)');
      hGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hGlow;
      ctx.beginPath();
      ctx.arc(hx, hy - 34, HEARTH_RADIUS * 2.1 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Stone brazier pedestal
      ctx.fillStyle = '#142c36';
      ctx.beginPath();
      ctx.moveTo(hx - 30, hy);
      ctx.lineTo(hx - 20, hy - 22);
      ctx.lineTo(hx + 20, hy - 22);
      ctx.lineTo(hx + 30, hy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 247, 242, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Flame
      const flameH = 26 + Math.sin(time * 7.2) * 4;
      const fGrad = ctx.createRadialGradient(hx, hy - 34, 2, hx, hy - 34, flameH * 1.1);
      fGrad.addColorStop(0, '#fffaf0');
      fGrad.addColorStop(0.55, '#ff9ab1');
      fGrad.addColorStop(1, 'rgba(255, 154, 177, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(hx, hy - 34, flameH * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    drawPylons(pylons, player, time) {
      const { ctx } = this;
      const pc = player ? player.getCenter() : null;
      for (const p of pylons) {
        const py = p.y - 36;
        if (p.lit) {
          const pg = ctx.createRadialGradient(p.x, py, 10, p.x, py, p.safeRadius);
          pg.addColorStop(0, 'rgba(255, 225, 155, 0.28)');
          pg.addColorStop(0.7, 'rgba(127, 240, 225, 0.08)');
          pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(p.x, py, p.safeRadius, 0, Math.PI * 2);
          ctx.fill();

          const waveR = 26 + ((time * 32 + p.pulsePhase * 15) % (p.safeRadius - 24));
          const waveAlpha = Math.max(0, 0.34 * (1 - waveR / p.safeRadius));
          ctx.strokeStyle = `rgba(255, 217, 142, ${waveAlpha})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x, py, waveR, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(158, 192, 196, 0.24)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, py, 30, 0, Math.PI * 2);
          ctx.stroke();

          if (p.charge > 0) {
            ctx.strokeStyle = '#ffd98e';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(p.x, py, 30, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.charge) / 100);
            ctx.stroke();
          }
        }

        // Tall stone totem seated on the platform
        ctx.fillStyle = p.lit ? '#2e4a52' : '#182b33';
        ctx.beginPath();
        ctx.moveTo(p.x - 14, p.y);
        ctx.lineTo(p.x - 9, p.y - 52);
        ctx.lineTo(p.x, p.y - 62);
        ctx.lineTo(p.x + 9, p.y - 52);
        ctx.lineTo(p.x + 14, p.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = p.lit ? '#ffd98e' : 'rgba(158, 192, 196, 0.42)';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Core crystal
        ctx.fillStyle = p.lit ? '#fff4d4' : '#3a5661';
        ctx.beginPath();
        ctx.arc(p.x, py, p.lit ? 7.5 : 5, 0, Math.PI * 2);
        ctx.fill();

        // Contextual [E] Rekindle prompt when Veyra is close
        if (!p.lit && pc && Math.hypot(pc.x - p.x, pc.y - py) <= 98) {
          const promptY = p.y - 78 + Math.sin(time * 4.5) * 3;
          ctx.fillStyle = 'rgba(7, 20, 28, 0.86)';
          ctx.strokeStyle = 'rgba(255, 217, 142, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(p.x - 42, promptY - 12, 84, 22, 11);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#fff4d4';
          ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('[E] Rekindle', p.x, promptY + 3);
        }
      }
    }

    drawDust(dustMotes, time) {
      const { ctx } = this;
      for (const d of dustMotes) {
        const a = 0.22 + 0.28 * Math.sin(time * 2 + d.phase);
        ctx.fillStyle = `rgba(184, 255, 245, ${a})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawWaves(waves) {
      const { ctx } = this;
      for (const w of waves) {
        ctx.strokeStyle = w.color;
        ctx.globalAlpha = w.alpha;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    drawMoths(moths) {
      const { ctx } = this;
      for (const m of moths) {
        const flap = Math.sin(m.wing) * 5;
        const mg = ctx.createRadialGradient(m.x, m.y, 2, m.x, m.y, 26);
        mg.addColorStop(0, m.hue === 'mint' ? 'rgba(127, 240, 225, 0.55)' : 'rgba(255, 245, 230, 0.55)');
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 26, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = m.hue === 'mint' ? '#7ff0e1' : '#fff5e6';
        ctx.beginPath();
        ctx.ellipse(m.x - 5, m.y, 6 + flap * 0.25, 3.6, -0.35, 0, Math.PI * 2);
        ctx.ellipse(m.x + 5, m.y, 6 + flap * 0.25, 3.6, 0.35, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawAfterimages(afterimages) {
      const { ctx } = this;
      for (const a of afterimages) {
        ctx.fillStyle = `rgba(157, 247, 235, ${a.life * 1.5})`;
        ctx.beginPath();
        ctx.ellipse(a.x, a.y, 10 * (a.life / 0.22), 18 * (a.life / 0.22), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawEnemies(enemies) {
      const { ctx } = this;
      for (const e of enemies) {
        const wobble = Math.sin(e.phase) * 2.5;
        if (e.type === 'weaver') {
          const wg = ctx.createRadialGradient(e.x, e.y, 4, e.x, e.y, 42);
          wg.addColorStop(0, e.stun > 0 ? 'rgba(255, 217, 142, 0.45)' : 'rgba(130, 112, 255, 0.48)');
          wg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 42, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = e.stun > 0 ? '#4d4166' : '#18183a';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius + wobble * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = e.stun > 0 ? '#ffd98e' : '#a29bff';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.fillStyle = e.stun > 0 ? '#ffd98e' : '#ff9ab1';
        } else {
          const eg = ctx.createRadialGradient(e.x, e.y, 2, e.x, e.y, 28);
          eg.addColorStop(0, 'rgba(106, 128, 255, 0.42)');
          eg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = eg;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 28, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#121830';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius + wobble * 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#758cff';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          ctx.fillStyle = '#e7f1ff';
        }

        const eyeOffset = e.type === 'weaver' ? 6 : 4;
        const eyeSize = e.type === 'weaver' ? 3 : 2.2;
        ctx.beginPath();
        ctx.arc(e.x - eyeOffset, e.y - 1, eyeSize, 0, Math.PI * 2);
        ctx.arc(e.x + eyeOffset, e.y - 1, eyeSize, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawPlayer(player, level, time, showCompass = true) {
      const { ctx } = this;
      const center = player.getCenter();

      // Dynamic radial lantern glow
      const lightR = 95 + (player.oil / Math.max(1, player.maxOil)) * 125;
      const pGlow = ctx.createRadialGradient(center.x, center.y, 8, center.x, center.y, lightR);
      pGlow.addColorStop(0, 'rgba(255, 250, 238, 0.48)');
      pGlow.addColorStop(0.32, 'rgba(127, 240, 225, 0.2)');
      pGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = pGlow;
      ctx.beginPath();
      ctx.arc(center.x, center.y, lightR, 0, Math.PI * 2);
      ctx.fill();

      // Ground contact shadow when near ground/platform
      if (player.onGround) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.beginPath();
        ctx.ellipse(player.x, player.y + 1, 16 * player.squashX, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flowing indigo cloak ribbon
      for (let i = player.cloak.length - 1; i >= 1; i--) {
        const seg = player.cloak[i];
        const frac = 1 - i / player.cloak.length;
        ctx.fillStyle = `rgba(104, 178, 200, ${frac * 0.58})`;
        ctx.beginPath();
        ctx.arc(seg.x, seg.y, 2.5 + frac * 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dash cooldown ring
      if (player.dashCooldown > 0) {
        const pct = 1 - player.dashCooldown / Math.max(0.01, player.dashCooldownDuration);
        ctx.strokeStyle = 'rgba(157, 247, 235, 0.42)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(center.x, center.y, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }

      // Articulated Veyra character with idle / run / jump / fall / land poses
      const blink = player.invuln > 0 && Math.floor(time * 16) % 2 === 0;
      if (!blink) {
        const st = player.animState;
        const bob =
          st === 'idle'
            ? Math.sin(time * 3.4) * 1.8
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

        let legSwingA = 0;
        let legSwingB = 0;
        if (st === 'run') {
          legSwingA = Math.sin(player.runCycle) * 0.65;
          legSwingB = -legSwingA;
        } else if (st === 'jump') {
          legSwingA = -0.45;
          legSwingB = 0.58;
        } else if (st === 'fall') {
          legSwingA = 0.35;
          legSwingB = -0.35;
        } else if (st === 'land') {
          legSwingA = -0.25;
          legSwingB = 0.25;
        }

        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.scale(player.facing * player.squashX, player.squashY);
        ctx.translate(0, bob);
        ctx.rotate(lean);

        // Back leg
        ctx.save();
        ctx.translate(-3, -15);
        ctx.rotate(legSwingB);
        ctx.strokeStyle = '#1b3847';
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
        ctx.rotate(legSwingA);
        ctx.strokeStyle = '#2d586e';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 14);
        ctx.stroke();
        ctx.restore();

        // Glide cape wings (flare outward when jumping/falling!)
        const wingSpread = st === 'fall' ? 17 : st === 'jump' ? 13 : 9;
        ctx.fillStyle = '#2d556c';
        ctx.beginPath();
        ctx.moveTo(2, -31);
        ctx.lineTo(-wingSpread - 5, st === 'fall' ? -22 : -13);
        ctx.lineTo(-2, -16);
        ctx.closePath();
        ctx.fill();

        // Tunic / torso
        ctx.fillStyle = '#3b6c84';
        ctx.beginPath();
        ctx.moveTo(-8, -14);
        ctx.lineTo(-6, -31);
        ctx.lineTo(7, -31);
        ctx.lineTo(9, -14);
        ctx.closePath();
        ctx.fill();

        // Scarf accent
        ctx.fillStyle = '#ff9ab1';
        ctx.beginPath();
        ctx.roundRect(-7, -33, 15, 5, 3);
        ctx.fill();

        // Head & hood
        ctx.fillStyle = '#edf9f7';
        ctx.beginPath();
        ctx.arc(1, -39, 9.5, 0, Math.PI * 2);
        ctx.fill();

        // Expressive eye
        ctx.fillStyle = '#0c2430';
        ctx.beginPath();
        ctx.arc(5, -39, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Forward arm + glowing sea-glass lantern
        const armLift = st === 'jump' ? -7 : st === 'fall' ? -4 : st === 'run' ? Math.sin(player.runCycle + 1.2) * 3 : 0;
        ctx.strokeStyle = '#d7f3ef';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(5, -28);
        ctx.lineTo(14, -24 + armLift);
        ctx.stroke();

        const lx = 16;
        const ly = -21 + armLift;
        ctx.fillStyle = '#7ff0e1';
        ctx.beginPath();
        ctx.arc(lx, ly, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath();
        ctx.arc(lx, ly, 2.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // Pip companion (orbiting winged brass beetle)
      const pip = player.getPipPosition();
      const pipWing = Math.sin(time * 24) * 3;
      ctx.fillStyle = 'rgba(255, 217, 142, 0.32)';
      ctx.beginPath();
      ctx.arc(pip.x, pip.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 245, 215, 0.72)';
      ctx.beginPath();
      ctx.ellipse(pip.x - 4, pip.y - 1, 4.2, 2 + Math.abs(pipWing) * 0.25, -0.45, 0, Math.PI * 2);
      ctx.ellipse(pip.x + 4, pip.y - 1, 4.2, 2 + Math.abs(pipWing) * 0.25, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd98e';
      ctx.beginPath();
      ctx.arc(pip.x, pip.y, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Pip's objective compass chevron
      const carriedCount = level.moths.filter((m) => m.collected).length;
      const target = player.getCompassTarget(
        level.pylons,
        carriedCount,
        level.bankedMoths,
        level.currentStage.mothGoal
      );
      if (showCompass && target) {
        const cx = center.x + Math.cos(target.angle) * 48;
        const cy = center.y + Math.sin(target.angle) * 48;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(target.angle);
        ctx.fillStyle = target.color;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    drawParticles(particles) {
      const { ctx } = this;
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawFloatingTexts(floatingTexts) {
      const { ctx } = this;
      ctx.textAlign = 'center';
      for (const t of floatingTexts) {
        ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
        ctx.font = `700 ${t.size}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    }
  }

  Mothward.Renderer = Renderer;
})();
