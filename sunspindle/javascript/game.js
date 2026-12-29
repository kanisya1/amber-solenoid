(() => {
  'use strict';

  const canvas = document.getElementById('sky-canvas');
  const ctx = canvas.getContext('2d');
  const audio = window.SunAudio;

  // UI
  const hud = document.getElementById('hud');
  const sailHeartsEl = document.getElementById('sail-hearts');
  const gustBarEl = document.getElementById('gust-bar');
  const comboValEl = document.getElementById('combo-val');
  const sectorBadgeEl = document.getElementById('sector-badge');
  const gateValEl = document.getElementById('gate-val');
  const cargoValEl = document.getElementById('cargo-val');
  const timerValEl = document.getElementById('timer-val');
  const timerChipEl = timerValEl.parentElement;
  const scoreValEl = document.getElementById('score-val');
  const bestValEl = document.getElementById('best-val');
  const muteBtn = document.getElementById('mute-btn');
  const pauseBtn = document.getElementById('pause-btn');

  const titleScreen = document.getElementById('title-screen');
  const pauseScreen = document.getElementById('pause-screen');
  const clearScreen = document.getElementById('clear-screen');
  const victoryScreen = document.getElementById('victory-screen');
  const gameoverScreen = document.getElementById('gameover-screen');

  const STORAGE_KEY = 'sunspindle_best_v1';
  const WORLD_W = 1800;
  const WORLD_H = 1040;
  const HALF_W = WORLD_W / 2;
  const HALF_H = WORLD_H / 2;

  const DIFFICULTIES = {
    easy: { scoreMult: 0.85, timeBonus: 18, hazardSpeed: 0.78, gustRegen: 26 },
    normal: { scoreMult: 1.0, timeBonus: 0, hazardSpeed: 1.0, gustRegen: 19 },
    hard: { scoreMult: 1.5, timeBonus: -12, hazardSpeed: 1.24, gustRegen: 14 },
  };

  const SECTORS = [
    { name: 'BREEZE CHANNEL', gates: 4, cargo: 5, time: 65, squalls: 3, crows: 0, thermals: 3, anchors: 4 },
    { name: 'BRASS ATOLL', gates: 5, cargo: 7, time: 72, squalls: 4, crows: 2, thermals: 4, anchors: 5 },
    { name: 'SOVEREIGN SPIRE', gates: 6, cargo: 9, time: 78, squalls: 5, crows: 3, thermals: 4, anchors: 6 },
  ];

  // State
  let diffKey = 'normal';
  let state = 'title'; // title | playing | paused | clear | victory | gameover
  let endless = false;
  let sectorIndex = 0;
  let sectorCfg = SECTORS[0];
  let score = 0;
  let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  bestValEl.textContent = String(bestScore);

  let sails = 3;
  let gust = 100;
  let combo = 1;
  let comboTimer = 0;
  let timeLeft = 65;
  let gatesCleared = 0;
  let cargoCleared = 0;
  let elapsed = 0;
  let shake = 0;

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let camX = 0;
  let camY = 0;

  const keys = new Set();

  const koa = {
    x: 0,
    y: 0,
    vx: 160,
    vy: 0,
    angle: 0,
    invuln: 0,
    boostTimer: 0,
    grapple: null, // { anchor, length }
    trail: [],
    scarf: [],
    tikoAngle: 0,
  };

  let clouds = [];
  let spires = [];
  let thermals = [];
  let anchors = [];
  let gates = [];
  let cargos = [];
  let hazards = [];
  let particles = [];
  let popups = [];

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const rand = (min, max) => min + Math.random() * (max - min);

  function resize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(vw * dpr);
    canvas.height = Math.floor(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function buildScenery() {
    clouds = [];
    for (let i = 0; i < 18; i++) {
      clouds.push({
        x: rand(-HALF_W - 200, HALF_W + 200),
        y: rand(-HALF_H, HALF_H),
        w: rand(120, 290),
        h: rand(38, 86),
        speed: rand(8, 22),
        alpha: rand(0.18, 0.42),
      });
    }
    spires = [];
    for (let i = -5; i <= 5; i++) {
      spires.push({
        x: i * 210 + rand(-35, 35),
        w: rand(44, 105),
        h: rand(140, 320),
      });
    }
  }
  buildScenery();

  function saveBest() {
    if (score > bestScore) {
      bestScore = Math.floor(score);
      localStorage.setItem(STORAGE_KEY, String(bestScore));
      bestValEl.textContent = String(bestScore);
    }
  }

  function getSector(idx) {
    if (idx < SECTORS.length) return SECTORS[idx];
    const wave = idx - SECTORS.length + 1;
    return {
      name: `ENDLESS GALE ${wave}`,
      gates: 6 + wave,
      cargo: 8 + wave,
      time: Math.max(58, 76 - wave * 2),
      squalls: Math.min(8, 5 + wave),
      crows: Math.min(5, 3 + Math.floor(wave / 2)),
      thermals: 4,
      anchors: 6,
    };
  }

  function setupSector(idx, keepScore = false) {
    sectorIndex = idx;
    sectorCfg = getSector(idx);
    const diff = DIFFICULTIES[diffKey];

    if (!keepScore) {
      score = 0;
      sails = 3;
      endless = false;
    }

    gust = 100;
    combo = 1;
    comboTimer = 0;
    gatesCleared = 0;
    cargoCleared = 0;
    timeLeft = Math.max(35, sectorCfg.time + diff.timeBonus);

    koa.x = 0;
    koa.y = 40;
    koa.vx = 180;
    koa.vy = -20;
    koa.angle = 0;
    koa.invuln = 1.1;
    koa.boostTimer = 0;
    koa.grapple = null;
    koa.trail = [];
    koa.scarf = Array.from({ length: 8 }, () => ({ x: koa.x, y: koa.y }));
    camX = koa.x;
    camY = koa.y;

    thermals = [];
    for (let i = 0; i < sectorCfg.thermals; i++) {
      thermals.push({
        x: -HALF_W + 280 + (i * (WORLD_W - 560)) / Math.max(1, sectorCfg.thermals - 1) + rand(-60, 60),
        y: HALF_H - 120,
        w: rand(96, 130),
        h: rand(420, 620),
        phase: rand(0, Math.PI * 2),
      });
    }

    anchors = [];
    for (let i = 0; i < sectorCfg.anchors; i++) {
      const a = -Math.PI + (i * Math.PI * 2) / sectorCfg.anchors;
      anchors.push({
        x: Math.cos(a) * rand(320, 560),
        y: Math.sin(a) * rand(180, 310),
        pulse: rand(0, Math.PI * 2),
      });
    }

    gates = [];
    for (let i = 0; i < sectorCfg.gates; i++) {
      gates.push({
        x: rand(-HALF_W + 170, HALF_W - 170),
        y: rand(-HALF_H + 130, HALF_H - 130),
        r: 44,
        rot: rand(0, Math.PI),
        cleared: false,
      });
    }

    cargos = [];
    for (let i = 0; i < sectorCfg.cargo; i++) {
      cargos.push({
        x: rand(-HALF_W + 140, HALF_W - 140),
        y: rand(-HALF_H + 130, HALF_H - 130),
        bob: rand(0, Math.PI * 2),
        collected: false,
      });
    }

    hazards = [];
    for (let i = 0; i < sectorCfg.squalls; i++) {
      hazards.push({
        type: 'squall',
        x: rand(-HALF_W + 140, HALF_W - 140),
        y: rand(-HALF_H + 140, HALF_H - 140),
        vx: rand(-58, 58),
        vy: rand(-46, 46),
        r: 30,
        spin: rand(0, Math.PI * 2),
      });
    }
    for (let i = 0; i < sectorCfg.crows; i++) {
      hazards.push({
        type: 'crow',
        x: rand(-HALF_W + 180, HALF_W - 180),
        y: rand(-HALF_H + 140, HALF_H - 140),
        vx: rand(-90, 90),
        vy: rand(-55, 55),
        r: 20,
        wing: rand(0, Math.PI * 2),
      });
    }

    particles = [];
    popups = [];
    updateHUD();
  }

  function burst(x, y, count, color, sMin = 50, sMax = 190) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(sMin, sMax);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: rand(2, 4.5), life: rand(0.25, 0.65), max: 0.65, color });
    }
  }

  function addPopup(x, y, text, color = '#fff7e8') {
    popups.push({ x, y, text, color, life: 0.95 });
  }

  function triggerBoost() {
    if (state !== 'playing' || gust < 22) return;
    gust = Math.max(0, gust - 24);
    koa.boostTimer = 0.28;
    const dir = koa.angle;
    koa.vx += Math.cos(dir) * 320;
    koa.vy += Math.sin(dir) * 320;
    audio.boost();
    shake = Math.max(shake, 4);
    burst(koa.x - Math.cos(dir) * 16, koa.y - Math.sin(dir) * 16, 12, '#fff1c9', 40, 140);
  }

  function toggleGrapple(engage) {
    if (state !== 'playing') return;
    if (!engage) {
      if (koa.grapple) {
        koa.grapple = null;
        koa.vx *= 1.12;
        koa.vy *= 1.12;
        audio.release();
      }
      return;
    }
    let best = null;
    let bestD = 320;
    for (const a of anchors) {
      const d = dist(koa.x, koa.y, a.x, a.y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    if (best) {
      koa.grapple = { anchor: best, length: Math.max(85, Math.min(220, bestD * 0.92)) };
      audio.grapple();
      burst(best.x, best.y, 10, '#f5c16c', 30, 110);
    }
  }

  function hurtKoa(label = 'SQUALL HIT') {
    if (koa.invuln > 0 || koa.boostTimer > 0 || state !== 'playing') return;
    sails -= 1;
    combo = 1;
    comboTimer = 0;
    koa.invuln = 1.5;
    koa.grapple = null;
    shake = 10;
    audio.hurt();
    burst(koa.x, koa.y, 18, '#ff7359', 60, 210);
    addPopup(koa.x, koa.y - 26, label, '#ff9885');
    if (sails <= 0) {
      endGame();
    }
    updateHUD();
  }

  function checkSectorClear() {
    if (state !== 'playing') return;
    if (gatesCleared >= sectorCfg.gates && cargoCleared >= sectorCfg.cargo) {
      audio.clear();
      const diff = DIFFICULTIES[diffKey];
      const bonus = Math.round(timeLeft * 25 * diff.scoreMult);
      score += bonus;
      saveBest();
      hideOverlays();

      if (!endless && sectorIndex === SECTORS.length - 1) {
        state = 'victory';
        document.getElementById('victory-score').textContent = String(Math.floor(score));
        document.getElementById('victory-best').textContent = String(bestScore);
        victoryScreen.classList.remove('hidden');
      } else {
        state = 'clear';
        document.getElementById('clear-eyebrow').textContent = `${sectorCfg.name} FREED`;
        document.getElementById('clear-title').textContent = endless ? `Wave ${sectorIndex - SECTORS.length + 1} Clear` : `Sector ${sectorIndex + 1} Clear`;
        document.getElementById('clear-score').textContent = String(Math.floor(score));
        document.getElementById('clear-bonus').textContent = `+${bonus}`;
        document.getElementById('next-btn').textContent = endless ? 'Next Wave' : 'Next Sector';
        clearScreen.classList.remove('hidden');
      }
    }
  }

  function endGame() {
    state = 'gameover';
    saveBest();
    hideOverlays();
    document.getElementById('go-copy').textContent = `Reached ${endless ? sectorCfg.name : `Sector ${sectorIndex + 1} · ${sectorCfg.name}`}`;
    document.getElementById('go-score').textContent = String(Math.floor(score));
    document.getElementById('go-best').textContent = String(bestScore);
    gameoverScreen.classList.remove('hidden');
  }

  function hideOverlays() {
    [titleScreen, pauseScreen, clearScreen, victoryScreen, gameoverScreen].forEach((el) => el.classList.add('hidden'));
  }

  function updateHUD() {
    sailHeartsEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const d = document.createElement('span');
      d.className = `sail-dot${i < sails ? '' : ' lost'}`;
      sailHeartsEl.appendChild(d);
    }
    gustBarEl.style.width = `${clamp(gust, 0, 100)}%`;
    comboValEl.textContent = `×${combo}`;
    sectorBadgeEl.textContent = endless ? sectorCfg.name : `SECTOR ${sectorIndex + 1} · ${sectorCfg.name}`;
    gateValEl.textContent = `${gatesCleared} / ${sectorCfg.gates}`;
    cargoValEl.textContent = `${cargoCleared} / ${sectorCfg.cargo}`;
    timerValEl.textContent = `${Math.max(0, Math.ceil(timeLeft))}s`;
    timerChipEl.classList.toggle('urgent', timeLeft <= 12);
    scoreValEl.textContent = String(Math.floor(score));
  }

  function update(dt) {
    elapsed += dt;

    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x - c.w > HALF_W + 260) c.x = -HALF_W - 260;
    }

    if (state === 'title') {
      camX = Math.sin(elapsed * 0.25) * 90;
      camY = Math.cos(elapsed * 0.2) * 30;
      return;
    }
    if (state !== 'playing') return;

    const diff = DIFFICULTIES[diffKey];
    timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0) {
      endGame();
      return;
    }

    shake = Math.max(0, shake - dt * 24);
    koa.invuln = Math.max(0, koa.invuln - dt);
    koa.boostTimer = Math.max(0, koa.boostTimer - dt);
    koa.tikoAngle += dt * 3;
    gust = Math.min(100, gust + diff.gustRegen * dt);

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 1;
    }

    // Steering input
    let ix = 0;
    let iy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      koa.vx += ix * 780 * dt;
      koa.vy += iy * 760 * dt;
    }

    // Gentle sky gravity
    koa.vy += 120 * dt;

    // Thermal updrafts
    for (const t of thermals) {
      t.phase += dt * 3;
      if (koa.x > t.x - t.w / 2 && koa.x < t.x + t.w / 2 && koa.y < t.y && koa.y > t.y - t.h) {
        koa.vy -= 560 * dt;
        gust = Math.min(100, gust + 18 * dt);
      }
    }

    // Silk-Spool Grapple pendulum constraint
    if (koa.grapple) {
      const a = koa.grapple.anchor;
      const dx = koa.x - a.x;
      const dy = koa.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > koa.grapple.length) {
        const nx = dx / d;
        const ny = dy / d;
        koa.x = a.x + nx * koa.grapple.length;
        koa.y = a.y + ny * koa.grapple.length;
        const dot = koa.vx * nx + koa.vy * ny;
        if (dot > 0) {
          koa.vx -= dot * nx * 1.15;
          koa.vy -= dot * ny * 1.15;
        }
        // Subtle swing propulsion
        koa.vx += -ny * 45 * dt;
        koa.vy += nx * 45 * dt;
      }
    }

    // Air drag & speed cap
    const drag = Math.pow(koa.boostTimer > 0 ? 0.55 : 0.28, dt);
    koa.vx *= drag;
    koa.vy *= drag;
    const maxSpd = koa.boostTimer > 0 ? 640 : 440;
    const spd = Math.hypot(koa.vx, koa.vy);
    if (spd > maxSpd) {
      koa.vx = (koa.vx / spd) * maxSpd;
      koa.vy = (koa.vy / spd) * maxSpd;
    }

    koa.x += koa.vx * dt;
    koa.y += koa.vy * dt;

    // World bounds bounce
    if (koa.x < -HALF_W + 26) { koa.x = -HALF_W + 26; koa.vx = Math.abs(koa.vx) * 0.7; }
    if (koa.x > HALF_W - 26) { koa.x = HALF_W - 26; koa.vx = -Math.abs(koa.vx) * 0.7; }
    if (koa.y < -HALF_H + 26) { koa.y = -HALF_H + 26; koa.vy = Math.abs(koa.vy) * 0.6; }
    if (koa.y > HALF_H - 26) { koa.y = HALF_H - 26; koa.vy = -Math.abs(koa.vy) * 0.75; }

    if (spd > 20) koa.angle = Math.atan2(koa.vy, koa.vx);

    // Slipstream trail & scarf
    koa.trail.push({ x: koa.x, y: koa.y, life: 0.35 });
    if (koa.trail.length > 26) koa.trail.shift();
    for (const tr of koa.trail) tr.life -= dt;
    koa.scarf[0].x = koa.x;
    koa.scarf[0].y = koa.y;
    for (let i = 1; i < koa.scarf.length; i++) {
      const prev = koa.scarf[i - 1];
      const seg = koa.scarf[i];
      const dx = prev.x - seg.x;
      const dy = prev.y - seg.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        seg.x = prev.x - (dx / d) * 6;
        seg.y = prev.y - (dy / d) * 6;
      }
    }

    // Wind-Gates
    for (const g of gates) {
      g.rot += dt * 1.4;
      if (!g.cleared && dist(koa.x, koa.y, g.x, g.y) < g.r + 16) {
        g.cleared = true;
        gatesCleared += 1;
        combo = Math.min(8, combo + 1);
        comboTimer = 4.5;
        gust = Math.min(100, gust + 35);
        const pts = Math.round(140 * combo * diff.scoreMult);
        score += pts;
        audio.gate(combo);
        burst(g.x, g.y, 18, '#34dfd2', 60, 210);
        addPopup(g.x, g.y - 26, `GATE ×${combo} +${pts}`, '#8afff5');
        checkSectorClear();
      }
    }

    // Cargo Satchels
    for (const c of cargos) {
      c.bob += dt * 3;
      if (!c.collected && dist(koa.x, koa.y, c.x, c.y + Math.sin(c.bob) * 6) < 34) {
        c.collected = true;
        cargoCleared += 1;
        const pts = Math.round(110 * combo * diff.scoreMult);
        score += pts;
        audio.cargo();
        burst(c.x, c.y, 14, '#f5c16c', 45, 160);
        addPopup(c.x, c.y - 22, `CARGO +${pts}`, '#ffe4a3');
        checkSectorClear();
      }
    }

    // Hazards
    for (const h of hazards) {
      if (h.type === 'squall') {
        h.spin += dt * 4.5;
        h.x += h.vx * diff.hazardSpeed * dt;
        h.y += h.vy * diff.hazardSpeed * dt;
        if (h.x < -HALF_W + 40 || h.x > HALF_W - 40) h.vx *= -1;
        if (h.y < -HALF_H + 40 || h.y > HALF_H - 40) h.vy *= -1;
      } else {
        h.wing += dt * 11;
        const d = dist(h.x, h.y, koa.x, koa.y);
        if (d < 340) {
          const ang = Math.atan2(koa.y - h.y, koa.x - h.x);
          h.vx += Math.cos(ang) * 190 * diff.hazardSpeed * dt;
          h.vy += Math.sin(ang) * 190 * diff.hazardSpeed * dt;
        }
        const hs = Math.hypot(h.vx, h.vy);
        const hMax = 210 * diff.hazardSpeed;
        if (hs > hMax) { h.vx = (h.vx / hs) * hMax; h.vy = (h.vy / hs) * hMax; }
        h.x = clamp(h.x + h.vx * dt, -HALF_W + 30, HALF_W - 30);
        h.y = clamp(h.y + h.vy * dt, -HALF_H + 30, HALF_H - 30);
      }

      if (dist(koa.x, koa.y, h.x, h.y) < h.r + 14) {
        hurtKoa(h.type === 'crow' ? 'IRON-CROW' : 'CINDER-SQUALL');
        const ang = Math.atan2(koa.y - h.y, koa.x - h.x);
        koa.vx = Math.cos(ang) * 320;
        koa.vy = Math.sin(ang) * 320;
      }
    }

    // Particles & popups
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].life -= dt;
      popups[i].y -= 36 * dt;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }

    // Smooth camera
    const maxCamX = Math.max(0, HALF_W - vw * 0.45);
    const maxCamY = Math.max(0, HALF_H - vh * 0.45);
    camX += (clamp(koa.x, -maxCamX, maxCamX) - camX) * Math.min(1, dt * 6);
    camY += (clamp(koa.y, -maxCamY, maxCamY) - camY) * Math.min(1, dt * 6);

    updateHUD();
  }

  function render() {
    // Vibrant sunlit sky gradient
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
    ctx.fillStyle = 'rgba(130, 92, 82, 0.32)';
    for (const s of spires) {
      ctx.beginPath();
      ctx.roundRect(s.x - s.w / 2, -s.h, s.w, s.h + 120, 14);
      ctx.fill();
    }
    ctx.restore();

    const sx = shake > 0 ? rand(-shake, shake) : 0;
    const sy = shake > 0 ? rand(-shake, shake) : 0;

    ctx.save();
    ctx.translate(vw * 0.5 - camX + sx, vh * 0.5 - camY + sy);

    // Clouds
    for (const c of clouds) {
      ctx.fillStyle = `rgba(255, 248, 236, ${c.alpha})`;
      ctx.beginPath();
      ctx.roundRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, c.h / 2);
      ctx.fill();
    }

    // World boundary wind-frame
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.22)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 16]);
    ctx.strokeRect(-HALF_W + 10, -HALF_H + 10, WORLD_W - 20, WORLD_H - 20);
    ctx.setLineDash([]);

    // Thermal updraft ribbons
    for (const t of thermals) {
      const tg = ctx.createLinearGradient(0, t.y, 0, t.y - t.h);
      tg.addColorStop(0, 'rgba(255, 224, 140, 0.28)');
      tg.addColorStop(1, 'rgba(255, 248, 220, 0)');
      ctx.fillStyle = tg;
      ctx.fillRect(t.x - t.w / 2, t.y - t.h, t.w, t.h);

      ctx.strokeStyle = 'rgba(255, 246, 212, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const yOff = ((elapsed * 140 + i * (t.h / 3)) % t.h);
        const rx = t.x + Math.sin(t.phase + i * 2) * (t.w * 0.28);
        ctx.beginPath();
        ctx.moveTo(rx, t.y - yOff);
        ctx.lineTo(rx, t.y - yOff - 36);
        ctx.stroke();
      }
    }

    // Brass Sky-Anchors
    for (const a of anchors) {
      const near = dist(koa.x, koa.y, a.x, a.y) < 320;
      if (near) {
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

    // Silk-Spool rope when grappling
    if (koa.grapple) {
      const a = koa.grapple.anchor;
      ctx.strokeStyle = '#fff5e0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(koa.x, koa.y);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();
    }

    // Wind-Gates
    for (const g of gates) {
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
    for (const c of cargos) {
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
    for (const h of hazards) {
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
    for (let i = 1; i < koa.trail.length; i++) {
      const a = koa.trail[i - 1];
      const b = koa.trail[i];
      ctx.strokeStyle = `rgba(255, 248, 224, ${Math.max(0, b.life * 1.4)})`;
      ctx.lineWidth = 3 * (i / koa.trail.length);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Coral scarf
    for (let i = koa.scarf.length - 1; i >= 1; i--) {
      const s = koa.scarf[i];
      const f = 1 - i / koa.scarf.length;
      ctx.fillStyle = `rgba(255, 107, 87, ${f * 0.9})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2 + f * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Koa & Wind-Kite
    const blink = koa.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.translate(koa.x, koa.y);
      ctx.rotate(koa.angle);
      // Kite wings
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
      // Pilot
      ctx.fillStyle = '#173852';
      ctx.beginPath();
      ctx.arc(-2, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Tiko origami sparrow companion
    const tx = koa.x + Math.cos(koa.tikoAngle) * 32;
    const ty = koa.y + Math.sin(koa.tikoAngle) * 32;
    ctx.fillStyle = '#fff8eb';
    ctx.beginPath();
    ctx.moveTo(tx + 7, ty);
    ctx.lineTo(tx - 5, ty - 5);
    ctx.lineTo(tx - 2, ty);
    ctx.lineTo(tx - 5, ty + 5);
    ctx.closePath();
    ctx.fill();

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
      ctx.globalAlpha = Math.max(0, pop.life / 0.95);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      keys.clear();
      pauseScreen.classList.remove('hidden');
    } else if (state === 'paused') {
      state = 'playing';
      pauseScreen.classList.add('hidden');
    }
  }

  function startRun() {
    audio.unlock();
    hideOverlays();
    hud.classList.remove('hidden');
    setupSector(0, false);
    state = 'playing';
  }

  function goToMenu() {
    hideOverlays();
    hud.classList.add('hidden');
    titleScreen.classList.remove('hidden');
    bestValEl.textContent = String(bestScore);
    state = 'title';
  }

  // Events
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    audio.unlock();
    const fresh = !keys.has(e.code);
    keys.add(e.code);
    if (fresh && e.code === 'Space') triggerBoost();
    if (fresh && (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) toggleGrapple(true);
    if (fresh && e.code === 'KeyM') {
      const m = audio.toggle();
      muteBtn.classList.toggle('muted', m);
      muteBtn.textContent = m ? '✕' : '♪';
    }
    if (fresh && (e.code === 'KeyP' || e.code === 'Escape')) togglePause();
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') toggleGrapple(false);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    toggleGrapple(false);
  });

  canvas.addEventListener('mousedown', (e) => {
    audio.unlock();
    if (state !== 'playing') return;
    if (e.button === 0) triggerBoost();
    if (e.button === 2) toggleGrapple(true);
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) toggleGrapple(false);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      diffKey = btn.dataset.diff;
    });
  });

  document.getElementById('start-btn').addEventListener('click', startRun);
  document.getElementById('resume-btn').addEventListener('click', togglePause);
  document.getElementById('restart-btn').addEventListener('click', startRun);
  document.getElementById('menu-btn').addEventListener('click', goToMenu);
  document.getElementById('retry-btn').addEventListener('click', startRun);
  document.getElementById('go-menu-btn').addEventListener('click', goToMenu);
  document.getElementById('victory-menu-btn').addEventListener('click', goToMenu);
  document.getElementById('next-btn').addEventListener('click', () => {
    audio.unlock();
    hideOverlays();
    setupSector(sectorIndex + 1, true);
    state = 'playing';
  });
  document.getElementById('endless-btn').addEventListener('click', () => {
    audio.unlock();
    endless = true;
    hideOverlays();
    setupSector(SECTORS.length, true);
    state = 'playing';
  });
  muteBtn.addEventListener('click', () => {
    audio.unlock();
    const m = audio.toggle();
    muteBtn.classList.toggle('muted', m);
    muteBtn.textContent = m ? '✕' : '♪';
  });
  pauseBtn.addEventListener('click', togglePause);

  setupSector(0, false);
  requestAnimationFrame(frame);
})();
