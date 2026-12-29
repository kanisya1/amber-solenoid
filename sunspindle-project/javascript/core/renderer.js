(() => {
  'use strict';

  const Sunspindle = (window.Sunspindle = window.Sunspindle || {});
  const { WORLD_W, WORLD_H, HALF_W, HALF_H, PLAYER } = Sunspindle.Config;
  const { dist, rand } = Sunspindle.Helpers;

  /**
   * Dedicated Canvas 2D renderer separated from gameplay simulation.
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

      const sky = ctx.createLinearGradient(0, 0, 0, vh);
      sky.addColorStop(0, '#0c4d7a');
      sky.addColorStop(0.58, '#2d93ba');
      sky.addColorStop(1, '#f7c78e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, vw, vh);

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

      ctx.save();
      ctx.translate(vw * 0.5 - camX * 0.16, vh * 0.96);
      ctx.fillStyle = 'rgba(130, 92, 82, 0.34)';
      for (const s of level.spires) {
        ctx.beginPath();
        ctx.roundRect(s.x - s.w / 2, -s.h, s.w, s.h + 120, 14);
        ctx.fill();
        // Sunlit mesa cap
        ctx.fillStyle = 'rgba(255, 224, 178, 0.2)';
        ctx.fillRect(s.x - s.w / 2 + 4, -s.h, s.w - 8, 6);
        ctx.fillStyle = 'rgba(130, 92, 82, 0.34)';
      }
      ctx.restore();

      const sx = shake > 0 ? rand(-shake, shake) : 0;
      const sy = shake > 0 ? rand(-shake, shake) : 0;

      ctx.save();
      ctx.translate(vw * 0.5 - camX + sx, vh * 0.5 - camY + sy);

      for (const c of level.clouds) {
        ctx.fillStyle = `rgba(255, 248, 236, ${c.alpha})`;
        ctx.beginPath();
        ctx.roundRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, c.h / 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(255, 248, 232, 0.22)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 16]);
      ctx.strokeRect(-HALF_W + 10, -HALF_H + 10, WORLD_W - 20, WORLD_H - 20);
      ctx.setLineDash([]);

      for (const t of level.thermals) {
        const tg = ctx.createLinearGradient(0, t.y, 0, t.y - t.h);
        tg.addColorStop(0, 'rgba(255, 224, 140, 0.28)');
        tg.addColorStop(1, 'rgba(255, 248, 220, 0)');
        ctx.fillStyle = tg;
        ctx.fillRect(t.x - t.w / 2, t.y - t.h, t.w, t.h);

        ctx.strokeStyle = 'rgba(255, 246, 212, 0.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const yOff = (elapsed * 140 + i * (t.h / 3)) % t.h;
          const rx = t.x + Math.sin(t.phase + i * 2) * (t.w * 0.28);
          ctx.beginPath();
          ctx.moveTo(rx, t.y - yOff);
          ctx.lineTo(rx, t.y - yOff - 36);
          ctx.stroke();
        }
      }

      for (const a of level.anchors) {
        // Floating sky-buoy stone platform beneath each anchor
        ctx.fillStyle = 'rgba(14, 36, 56, 0.42)';
        ctx.beginPath();
        ctx.ellipse(a.x, a.y + 18, 28, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(245, 193, 108, 0.24)';
        ctx.beginPath();
        ctx.ellipse(a.x, a.y + 16, 22, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        if (dist(player.x, player.y, a.x, a.y) < player.grappleRange) {
          ctx.strokeStyle = 'rgba(245, 193, 108, 0.35)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.arc(a.x, a.y, 26, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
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

      if (player.grapple) {
        ctx.strokeStyle = '#fff5e0';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.lineTo(player.grapple.anchor.x, player.grapple.anchor.y);
        ctx.stroke();
      }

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

      for (let i = player.scarf.length - 1; i >= 1; i--) {
        const s = player.scarf[i];
        const f = 1 - i / player.scarf.length;
        ctx.fillStyle = `rgba(255, 107, 87, ${f * 0.9})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2 + f * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      const blink = player.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0;
      if (!blink) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(player.angle);
        ctx.fillStyle = '#fff5e0';
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(-14, -18);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-14, 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff6b57';
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(-14, -18);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#173852';
        ctx.beginPath();
        ctx.arc(-2, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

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

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.max);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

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
  }

  Sunspindle.Renderer = Renderer;
})();
