(() => {
  'use strict';

  const Mothward = (window.Mothward = window.Mothward || {});
  const { WORLD_W, WORLD_H, HALF_W, HALF_H, HEARTH_RADIUS, PLAYER } = Mothward.Config;
  const { rand } = Mothward.Helpers;

  /**
   * Dedicated Canvas 2D renderer separated from gameplay simulation logic.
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

      const bgGrad = ctx.createRadialGradient(vw * 0.5, vh * 0.5, 60, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.72);
      bgGrad.addColorStop(0, pal.bgB);
      bgGrad.addColorStop(1, pal.bgA);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, vw, vh);

      const sx = shake > 0 ? rand(-shake, shake) : 0;
      const sy = shake > 0 ? rand(-shake, shake) : 0;

      ctx.save();
      ctx.translate(vw * 0.5 - camX + sx, vh * 0.5 - camY + sy);

      this.drawEnvironment(level, pal, time);
      this.drawHearth(time);
      this.drawPylons(level.pylons, time);
      this.drawDust(level.dustMotes, time);
      this.drawWaves(waves);
      this.drawMoths(level.moths);
      this.drawAfterimages(player.afterimages);
      this.drawEnemies(level.enemies);
      this.drawPlayer(player, level, time, showCompass);
      this.drawParticles(particles);
      this.drawFloatingTexts(floatingTexts);

      ctx.restore();

      const vig = ctx.createRadialGradient(
        vw * 0.5,
        vh * 0.5,
        Math.min(vw, vh) * 0.28,
        vw * 0.5,
        vh * 0.5,
        Math.max(vw, vh) * 0.75
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(3, 10, 15, 0.58)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, vw, vh);
    }

    drawEnvironment(level, pal, time) {
      const { ctx } = this;

      // Ambient drifting water ripple rings
      ctx.strokeStyle = 'rgba(127, 240, 225, 0.05)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const rr = 140 + ((time * 22 + i * 165) % 620);
        ctx.beginPath();
        ctx.ellipse(0, 0, rr, rr * 0.78, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Carved stone causeways linking Sanctuary Hearth to each terrace platform
      ctx.strokeStyle = 'rgba(135, 224, 212, 0.1)';
      ctx.lineWidth = 30;
      ctx.lineCap = 'round';
      for (const p of level.pylons) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 245, 230, 0.06)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 12]);
      for (const p of level.pylons) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Lily pads
      for (const l of level.lilies) {
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot + Math.sin(time * 0.8 + l.x * 0.01) * 0.05);
        ctx.fillStyle = l.glow ? 'rgba(60, 146, 138, 0.36)' : 'rgba(26, 70, 74, 0.38)';
        ctx.beginPath();
        ctx.arc(0, 0, l.size, 0.25, Math.PI * 2 - 0.25);
        ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.fill();
        if (l.glow) {
          ctx.fillStyle = 'rgba(195, 255, 247, 0.65)';
          ctx.beginPath();
          ctx.arc(l.size * 0.32, 0, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Terrace boundary frame
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 2;
      ctx.strokeRect(-HALF_W + 14, -HALF_H + 14, WORLD_W - 28, WORLD_H - 28);

      // Satellite stone platforms beneath each Chime-Pylon
      for (const p of level.pylons) {
        ctx.fillStyle = 'rgba(4, 14, 20, 0.45)';
        ctx.beginPath();
        ctx.arc(p.x, p.y + 6, 52, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = pal.stone;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 48, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = p.lit ? 'rgba(255, 217, 142, 0.4)' : 'rgba(152, 232, 224, 0.16)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 42, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Central Sanctuary Courtyard platform with drop shadow & carved inner rune ring
      ctx.fillStyle = 'rgba(3, 10, 15, 0.5)';
      ctx.beginPath();
      ctx.arc(0, 8, HEARTH_RADIUS + 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pal.stone;
      ctx.beginPath();
      ctx.arc(0, 0, HEARTH_RADIUS + 32, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 245, 230, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, HEARTH_RADIUS + 21, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(127, 240, 225, 0.16)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, HEARTH_RADIUS + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    drawHearth(time) {
      const { ctx } = this;
      const pulse = 1 + Math.sin(time * 3.1) * 0.05;
      const hGlow = ctx.createRadialGradient(0, 0, 8, 0, 0, HEARTH_RADIUS * 2.1 * pulse);
      hGlow.addColorStop(0, 'rgba(255, 245, 230, 0.65)');
      hGlow.addColorStop(0.32, 'rgba(255, 168, 190, 0.22)');
      hGlow.addColorStop(0.68, 'rgba(127, 240, 225, 0.09)');
      hGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hGlow;
      ctx.beginPath();
      ctx.arc(0, 0, HEARTH_RADIUS * 2.1 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0e222b';
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d9f7f2';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const flameR = 11 + Math.sin(time * 6.5) * 1.8;
      const fGrad = ctx.createRadialGradient(0, -2, 2, 0, 0, flameR * 1.6);
      fGrad.addColorStop(0, '#fffaf0');
      fGrad.addColorStop(0.55, '#ff9ab1');
      fGrad.addColorStop(1, 'rgba(255, 154, 177, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(0, 0, flameR * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    drawPylons(pylons, time) {
      const { ctx } = this;
      for (const p of pylons) {
        if (p.lit) {
          const pg = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, p.safeRadius);
          pg.addColorStop(0, 'rgba(255, 225, 155, 0.28)');
          pg.addColorStop(0.7, 'rgba(127, 240, 225, 0.08)');
          pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.safeRadius, 0, Math.PI * 2);
          ctx.fill();

          const waveR = 34 + ((time * 28 + p.pulsePhase * 15) % (p.safeRadius - 30));
          const waveAlpha = Math.max(0, 0.35 * (1 - waveR / p.safeRadius));
          ctx.strokeStyle = `rgba(255, 217, 142, ${waveAlpha})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, waveR, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(158, 192, 196, 0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 38, 0, Math.PI * 2);
          ctx.stroke();

          if (p.charge > 0) {
            ctx.strokeStyle = '#ffd98e';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 38, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.charge) / 100);
            ctx.stroke();
          }
        }

        ctx.fillStyle = p.lit ? '#2d454c' : '#192d34';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.lit ? '#ffd98e' : 'rgba(158, 192, 196, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = p.lit ? '#fff4d4' : '#3a5661';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.lit ? 8 : 5, 0, Math.PI * 2);
        ctx.fill();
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
        ctx.fillStyle = `rgba(157, 247, 235, ${a.life * 1.6})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r * (a.life / 0.22), 0, Math.PI * 2);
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
      const lightR = 95 + player.oil * 1.15;
      const pGlow = ctx.createRadialGradient(player.x, player.y, 8, player.x, player.y, lightR);
      pGlow.addColorStop(0, 'rgba(255, 250, 238, 0.5)');
      pGlow.addColorStop(0.32, 'rgba(127, 240, 225, 0.22)');
      pGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = pGlow;
      ctx.beginPath();
      ctx.arc(player.x, player.y, lightR, 0, Math.PI * 2);
      ctx.fill();

      if (player.dashCooldown > 0) {
        const pct = 1 - player.dashCooldown / PLAYER.DASH_COOLDOWN;
        ctx.strokeStyle = 'rgba(157, 247, 235, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(player.x, player.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }

      for (let i = player.cloak.length - 1; i >= 1; i--) {
        const seg = player.cloak[i];
        const frac = 1 - i / player.cloak.length;
        ctx.fillStyle = `rgba(104, 178, 200, ${frac * 0.55})`;
        ctx.beginPath();
        ctx.arc(seg.x, seg.y, 3 + frac * 7, 0, Math.PI * 2);
        ctx.fill();
      }

      const blink = player.invuln > 0 && Math.floor(time * 16) % 2 === 0;
      if (!blink) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);

        ctx.fillStyle = '#335c75';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(-12, -13);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-12, 13);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#eafaf8';
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7ff0e1';
        ctx.beginPath();
        ctx.arc(14, 4, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath();
        ctx.arc(14, 4, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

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

      const carriedCount = level.moths.filter((m) => m.collected).length;
      const target = player.getCompassTarget(
        level.pylons,
        carriedCount,
        level.bankedMoths,
        level.currentStage.mothGoal
      );
      if (showCompass && target) {
        const cx = player.x + Math.cos(target.angle) * 44;
        const cy = player.y + Math.sin(target.angle) * 44;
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
