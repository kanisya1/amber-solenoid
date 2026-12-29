(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // UI Elements
  const hud = document.getElementById('hud');
  const heartsEl = document.getElementById('hearts');
  const oilBarEl = document.getElementById('oil-bar');
  const chainEl = document.getElementById('chain-value');
  const stageBadgeEl = document.getElementById('stage-badge');
  const mothProgressEl = document.getElementById('moth-progress');
  const pylonProgressEl = document.getElementById('pylon-progress');
  const scoreEl = document.getElementById('score-value');
  const muteBtn = document.getElementById('mute-btn');
  const pauseBtn = document.getElementById('pause-btn');

  const titleScreen = document.getElementById('title-screen');
  const pauseScreen = document.getElementById('pause-screen');
  const stageClearScreen = document.getElementById('stage-clear-screen');
  const victoryScreen = document.getElementById('victory-screen');
  const gameoverScreen = document.getElementById('gameover-screen');

  const bestScoreEl = document.getElementById('best-score');
  const clearEyebrowEl = document.getElementById('clear-eyebrow');
  const clearTitleEl = document.getElementById('clear-title');
  const clearSubtitleEl = document.getElementById('clear-subtitle');
  const clearScoreEl = document.getElementById('clear-score');
  const clearBonusEl = document.getElementById('clear-bonus');
  const nextStageBtn = document.getElementById('next-stage-btn');

  const victoryScoreEl = document.getElementById('victory-score');
  const victoryBestEl = document.getElementById('victory-best');
  const gameoverSubtitleEl = document.getElementById('gameover-subtitle');
  const gameoverScoreEl = document.getElementById('gameover-score');
  const gameoverBestEl = document.getElementById('gameover-best');

  // Constants
  const WORLD_W = 1520;
  const WORLD_H = 1080;
  const HALF_W = WORLD_W / 2;
  const HALF_H = WORLD_H / 2;
  const HEARTH_RADIUS = 72;
  const STORAGE_KEY = 'mothward_best_score_v1';

  const DIFFICULTIES = {
    easy: {
      label: 'Calm Dusk',
      scoreMult: 0.85,
      enemySpeed: 0.78,
      spawnRate: 0.76,
      oilDrain: 0.55,
      oilCostFlare: 11,
      flareRadius: 215,
      oilRegen: 9.5,
      maxEnemiesBonus: -1,
    },
    normal: {
      label: 'Moonlit Gale',
      scoreMult: 1.0,
      enemySpeed: 1.0,
      spawnRate: 1.0,
      oilDrain: 1.0,
      oilCostFlare: 15,
      flareRadius: 190,
      oilRegen: 6.2,
      maxEnemiesBonus: 0,
    },
    hard: {
      label: 'Long Night',
      scoreMult: 1.5,
      enemySpeed: 1.22,
      spawnRate: 1.28,
      oilDrain: 1.35,
      oilCostFlare: 18,
      flareRadius: 175,
      oilRegen: 4.5,
      maxEnemiesBonus: 2,
    },
  };

  const STAGES = [
    {
      name: 'MOSS COURTYARD',
      eyebrow: 'TERRACE I REKINDLED',
      subtitle: 'The courtyard chimes wake slowly through the mist.',
      mothGoal: 10,
      pylonCount: 3,
      pylonRadius: 340,
      spawnInterval: 3.1,
      maxEnemies: 5,
      allowWeavers: false,
      oilDrainRate: 1.45,
      palette: { bgA: '#08171e', bgB: '#0c232b', stone: '#18343d', rim: 'rgba(135, 224, 212, 0.22)' },
    },
    {
      name: 'SUNKEN AQUEDUCT',
      eyebrow: 'TERRACE II REKINDLED',
      subtitle: 'Water-echoes carry your lantern song across the arches.',
      mothGoal: 14,
      pylonCount: 4,
      pylonRadius: 390,
      spawnInterval: 2.55,
      maxEnemies: 7,
      allowWeavers: true,
      oilDrainRate: 1.85,
      palette: { bgA: '#071420', bgB: '#0e2033', stone: '#1b3044', rim: 'rgba(134, 200, 240, 0.24)' },
    },
    {
      name: 'BELLTOWER BASIN',
      eyebrow: 'DAWN OVER ORIN',
      subtitle: 'Every bell rings clear as the Great Lighthouse stirs.',
      mothGoal: 18,
      pylonCount: 5,
      pylonRadius: 430,
      spawnInterval: 2.1,
      maxEnemies: 9,
      allowWeavers: true,
      oilDrainRate: 2.25,
      palette: { bgA: '#091521', bgB: '#152236', stone: '#223146', rim: 'rgba(255, 217, 142, 0.24)' },
    },
  ];

  // Procedural Audio Synthesizer
  const audio = {
    ctx: null,
    muted: false,
    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },
    toggle() {
      this.muted = !this.muted;
      muteBtn.classList.toggle('muted', this.muted);
      muteBtn.textContent = this.muted ? '✕' : '♪';
    },
    tone(freq, dur = 0.25, type = 'sine', vol = 0.08, slideTo = null, delay = 0) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    },
    moth(chainCount) {
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const f = pentatonic[Math.min(chainCount, pentatonic.length - 1)];
      this.tone(f, 0.28, 'sine', 0.075, f * 1.03);
      this.tone(f * 2, 0.16, 'triangle', 0.025);
    },
    bank(count) {
      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((n, i) => {
        this.tone(n, 0.42 + count * 0.02, 'sine', 0.06, null, i * 0.055);
      });
    },
    flare() {
      this.tone(240, 0.34, 'triangle', 0.09, 620);
      this.tone(480, 0.28, 'sine', 0.06, 980, 0.02);
    },
    dash() {
      this.tone(360, 0.18, 'sine', 0.055, 150);
    },
    pylonLit() {
      const chord = [261.63, 392.0, 493.88, 659.25];
      chord.forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.055, null, i * 0.04));
    },
    banish() {
      this.tone(680, 0.16, 'sine', 0.05, 220);
    },
    hurt() {
      this.tone(180, 0.32, 'sawtooth', 0.075, 65);
      this.tone(120, 0.28, 'triangle', 0.07, 50, 0.04);
    },
    stageClear() {
      const arp = [392.0, 523.25, 659.25, 783.99, 1046.5];
      arp.forEach((f, i) => this.tone(f, 0.65, 'sine', 0.065, null, i * 0.09));
    },
  };

  // State
  let selectedDiff = 'normal';
  let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  bestScoreEl.textContent = String(bestScore);

  const keys = new Set();
  let state = 'title'; // title | playing | paused | stageclear | victory | gameover
  let endlessMode = false;
  let stageIndex = 0;
  let currentStage = STAGES[0];
  let score = 0;
  let bankedMoths = 0;
  let hearts = 3;
  let oil = 100;
  let emptyOilTimer = 0;
  let hitstop = 0;
  let shake = 0;
  let time = 0;
  let spawnTimer = 1.6;
  let mothSpawnTimer = 0.8;

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let camX = 0;
  let camY = 0;

  const player = {
    x: 0,
    y: 120,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    invuln: 0,
    dashCooldown: 0,
    dashTimer: 0,
    flareCooldown: 0,
    cloak: [],
    pipAngle: 0,
  };

  let pylons = [];
  let moths = [];
  let enemies = [];
  let waves = [];
  let particles = [];
  let floatingTexts = [];
  let lilies = [];
  let dustMotes = [];
  let afterimages = [];

  // Helpers
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  const rand = (min, max) => min + Math.random() * (max - min);

  function saveBest() {
    if (score > bestScore) {
      bestScore = Math.floor(score);
      localStorage.setItem(STORAGE_KEY, String(bestScore));
      bestScoreEl.textContent = String(bestScore);
    }
  }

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

  function buildEnvironment() {
    lilies = [];
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(180, 620);
      lilies.push({
        x: Math.cos(a) * r,
        y: Math.sin(a) * r * 0.78,
        size: rand(14, 28),
        rot: rand(0, Math.PI * 2),
        glow: Math.random() > 0.55,
      });
    }
    dustMotes = [];
    for (let i = 0; i < 70; i++) {
      dustMotes.push({
        x: rand(-HALF_W, HALF_W),
        y: rand(-HALF_H, HALF_H),
        r: rand(1.1, 2.6),
        vx: rand(-9, 9),
        vy: rand(-14, -4),
        phase: rand(0, Math.PI * 2),
      });
    }
  }
  buildEnvironment();

  function getStageConfig(idx) {
    if (idx < STAGES.length) return STAGES[idx];
    const extra = idx - STAGES.length + 1;
    return {
      name: `ENDLESS DUSK ${extra}`,
      eyebrow: `WAVE ${extra} CLEARED`,
      subtitle: 'The lantern burns steadily through the deep night.',
      mothGoal: 18 + extra * 4,
      pylonCount: 5,
      pylonRadius: 430,
      spawnInterval: Math.max(1.25, 2.0 - extra * 0.14),
      maxEnemies: Math.min(14, 9 + extra),
      allowWeavers: true,
      oilDrainRate: Math.min(3.0, 2.25 + extra * 0.15),
      palette: { bgA: '#07111e', bgB: '#121d33', stone: '#1e2c42', rim: 'rgba(127, 240, 225, 0.25)' },
    };
  }

  function setupStage(idx, preserveScore = false) {
    stageIndex = idx;
    currentStage = getStageConfig(idx);
    if (!preserveScore) {
      score = 0;
      hearts = 3;
      endlessMode = false;
    }
    bankedMoths = 0;
    oil = 100;
    emptyOilTimer = 0;
    spawnTimer = 1.6;
    mothSpawnTimer = 0.6;

    player.x = 0;
    player.y = 115;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.invuln = 1.2;
    player.dashCooldown = 0;
    player.dashTimer = 0;
    player.flareCooldown = 0;
    player.cloak = Array.from({ length: 9 }, () => ({ x: player.x, y: player.y }));

    camX = player.x;
    camY = player.y;

    pylons = [];
    for (let i = 0; i < currentStage.pylonCount; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / currentStage.pylonCount;
      pylons.push({
        x: Math.cos(a) * currentStage.pylonRadius,
        y: Math.sin(a) * currentStage.pylonRadius * 0.8,
        charge: 0,
        lit: false,
        pulsePhase: rand(0, Math.PI * 2),
        safeRadius: 122,
      });
    }

    moths = [];
    enemies = [];
    waves = [];
    particles = [];
    floatingTexts = [];
    afterimages = [];

    for (let i = 0; i < 6; i++) spawnMoth();
    updateHUD();
  }

  function spawnMoth() {
    if (moths.filter((m) => !m.collected).length >= 8) return;
    let x = 0;
    let y = 0;
    for (let attempt = 0; attempt < 15; attempt++) {
      const a = rand(0, Math.PI * 2);
      const r = rand(180, currentStage.pylonRadius + 140);
      x = clamp(Math.cos(a) * r, -HALF_W + 90, HALF_W - 90);
      y = clamp(Math.sin(a) * r * 0.82, -HALF_H + 90, HALF_H - 90);
      if (dist(x, y, player.x, player.y) > 120 && dist(x, y, 0, 0) > HEARTH_RADIUS + 80) break;
    }
    moths.push({
      x,
      y,
      vx: 0,
      vy: 0,
      collected: false,
      wing: rand(0, Math.PI * 2),
      hue: Math.random() > 0.3 ? 'mint' : 'pearl',
      wanderAngle: rand(0, Math.PI * 2),
    });
  }

  function spawnEnemy() {
    const diff = DIFFICULTIES[selectedDiff];
    const maxCount = Math.max(2, currentStage.maxEnemies + diff.maxEnemiesBonus);
    if (enemies.length >= maxCount) return;

    const a = rand(0, Math.PI * 2);
    const r = rand(520, 680);
    const x = clamp(Math.cos(a) * r, -HALF_W + 40, HALF_W - 40);
    const y = clamp(Math.sin(a) * r * 0.8, -HALF_H + 40, HALF_H - 40);

    const anyLit = pylons.some((p) => p.lit);
    const isWeaver = currentStage.allowWeavers && anyLit && Math.random() < 0.28;

    enemies.push({
      x,
      y,
      vx: 0,
      vy: 0,
      type: isWeaver ? 'weaver' : 'lurker',
      radius: isWeaver ? 22 : 14,
      hp: isWeaver ? 2 : 1,
      stun: 0,
      phase: rand(0, Math.PI * 2),
    });
  }

  function addParticles(x, y, count, color, speedMin = 30, speedMax = 140, lifeMin = 0.25, lifeMax = 0.7) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(speedMin, speedMax);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: rand(1.8, 4.4),
        life: rand(lifeMin, lifeMax),
        maxLife: 0,
        color,
      });
      particles[particles.length - 1].maxLife = particles[particles.length - 1].life;
    }
  }

  function addText(x, y, text, color = '#fff5e6', size = 15) {
    floatingTexts.push({ x, y, text, color, size, life: 1.05, maxLife: 1.05 });
  }

  function triggerFlare() {
    if (state !== 'playing' || player.flareCooldown > 0) return;
    const diff = DIFFICULTIES[selectedDiff];
    if (oil < diff.oilCostFlare) {
      addText(player.x, player.y - 26, 'LOW OIL', '#ff9ab1', 12);
      return;
    }
    oil = Math.max(0, oil - diff.oilCostFlare);
    player.flareCooldown = 0.48;
    audio.flare();

    waves.push({
      x: player.x,
      y: player.y,
      r: 16,
      maxR: diff.flareRadius,
      alpha: 0.95,
      color: '#9df7eb',
    });
    addParticles(player.x, player.y, 16, '#b8fff5', 70, 210, 0.25, 0.55);
    shake = Math.max(shake, 4);

    // Charge nearby pylons
    for (const p of pylons) {
      if (!p.lit && dist(player.x, player.y, p.x, p.y) <= diff.flareRadius + 36) {
        p.charge = Math.min(100, p.charge + 48);
        addParticles(p.x, p.y, 10, '#ffd98e', 40, 120);
        if (p.charge >= 100) ignitePylon(p);
      }
    }

    // Repel/banish enemies
    let banished = 0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      const d = dist(player.x, player.y, e.x, e.y);
      if (d <= diff.flareRadius + e.radius) {
        const ang = Math.atan2(e.y - player.y, e.x - player.x);
        if (e.type === 'weaver' && e.hp > 1) {
          e.hp -= 1;
          e.stun = 1.6;
          e.vx = Math.cos(ang) * 280;
          e.vy = Math.sin(ang) * 280;
          addParticles(e.x, e.y, 14, '#ffd98e', 60, 180);
          addText(e.x, e.y - 20, 'STUNNED!', '#ffd98e', 13);
        } else {
          addParticles(e.x, e.y, 18, e.type === 'weaver' ? '#ffd98e' : '#8da2ff', 50, 200);
          enemies.splice(i, 1);
          banished++;
        }
      }
    }

    if (banished > 0) {
      const pts = Math.round((banished * 75 + (banished > 1 ? banished * 40 : 0)) * diff.scoreMult);
      score += pts;
      audio.banish();
      hitstop = 0.035;
      addText(player.x, player.y - 34, banished > 1 ? `×${banished} BANISHED +${pts}` : `+${pts}`, '#9df7eb', 14);
    }
  }

  function triggerDash() {
    if (state !== 'playing' || player.dashCooldown > 0) return;
    let dx = 0;
    let dy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;

    if (dx === 0 && dy === 0) {
      dx = Math.cos(player.angle);
      dy = Math.sin(player.angle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    player.vx = dx * 560;
    player.vy = dy * 560;
    player.angle = Math.atan2(dy, dx);
    player.dashTimer = 0.18;
    player.dashCooldown = 1.1;
    player.invuln = Math.max(player.invuln, 0.28);
    audio.dash();
    addParticles(player.x, player.y, 10, '#fff5e6', 30, 110, 0.18, 0.42);
  }

  function ignitePylon(p) {
    if (p.lit) return;
    p.lit = true;
    p.charge = 100;
    const bonus = Math.round(250 * DIFFICULTIES[selectedDiff].scoreMult);
    score += bonus;
    oil = Math.min(100, oil + 25);
    audio.pylonLit();
    shake = Math.max(shake, 7);
    hitstop = 0.04;
    waves.push({
      x: p.x,
      y: p.y,
      r: 18,
      maxR: 250,
      alpha: 1,
      color: '#ffd98e',
    });
    addParticles(p.x, p.y, 28, '#ffd98e', 60, 220, 0.4, 0.9);
    addText(p.x, p.y - 36, `PYLON LIT +${bonus}`, '#ffd98e', 16);

    // Clear enemies caught inside blast
    for (let i = enemies.length - 1; i >= 0; i--) {
      if (dist(p.x, p.y, enemies[i].x, enemies[i].y) < 220) {
        addParticles(enemies[i].x, enemies[i].y, 12, '#9df7eb', 50, 160);
        enemies.splice(i, 1);
      }
    }
    checkStageComplete();
  }

  function damagePlayer(reason = 'STRUCK') {
    if (player.invuln > 0 || state !== 'playing') return;
    hearts -= 1;
    player.invuln = 1.6;
    shake = 10;
    hitstop = 0.055;
    audio.hurt();
    addParticles(player.x, player.y, 22, '#ff9ab1', 60, 180, 0.3, 0.7);
    addText(player.x, player.y - 28, reason, '#ff9ab1', 15);

    // Scatter up to 2 collected moths
    let scattered = 0;
    for (const m of moths) {
      if (m.collected && scattered < 2) {
        m.collected = false;
        const a = rand(0, Math.PI * 2);
        m.vx = Math.cos(a) * 180;
        m.vy = Math.sin(a) * 180;
        scattered++;
      }
    }

    if (hearts <= 0) {
      triggerGameOver();
    }
    updateHUD();
  }

  function checkStageComplete() {
    if (state !== 'playing') return;
    const litCount = pylons.filter((p) => p.lit).length;
    if (litCount >= pylons.length && bankedMoths >= currentStage.mothGoal) {
      audio.stageClear();
      const diff = DIFFICULTIES[selectedDiff];
      const bonus = Math.round((hearts * 180 + Math.round(oil * 3)) * diff.scoreMult);
      score += bonus;
      saveBest();

      if (!endlessMode && stageIndex === STAGES.length - 1) {
        state = 'victory';
        victoryScoreEl.textContent = String(Math.floor(score));
        victoryBestEl.textContent = String(bestScore);
        hideAllOverlays();
        victoryScreen.classList.remove('hidden');
      } else {
        state = 'stageclear';
        clearEyebrowEl.textContent = currentStage.eyebrow;
        clearTitleEl.textContent = endlessMode ? `Wave ${stageIndex - STAGES.length + 1} Complete` : `Stage ${stageIndex + 1} Complete`;
        clearSubtitleEl.textContent = currentStage.subtitle;
        clearScoreEl.textContent = String(Math.floor(score));
        clearBonusEl.textContent = `+${bonus}`;
        nextStageBtn.textContent = endlessMode ? 'Next Wave' : 'Next Terrace';
        hideAllOverlays();
        stageClearScreen.classList.remove('hidden');
      }
    }
  }

  function triggerGameOver() {
    state = 'gameover';
    saveBest();
    gameoverSubtitleEl.textContent = `Reached ${endlessMode ? currentStage.name : `Stage ${stageIndex + 1} · ${currentStage.name}`}`;
    gameoverScoreEl.textContent = String(Math.floor(score));
    gameoverBestEl.textContent = String(bestScore);
    hideAllOverlays();
    gameoverScreen.classList.remove('hidden');
  }

  function hideAllOverlays() {
    titleScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    stageClearScreen.classList.add('hidden');
    victoryScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
  }

  function updateHUD() {
    heartsEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const span = document.createElement('span');
      span.className = `heart${i < hearts ? '' : ' empty'}`;
      heartsEl.appendChild(span);
    }

    oilBarEl.style.width = `${clamp(oil, 0, 100)}%`;
    oilBarEl.classList.toggle('low', oil < 28);

    const trailing = moths.filter((m) => m.collected).length;
    const mult = Math.max(1, trailing);
    chainEl.textContent = trailing > 0 ? `×${mult}` : '×1';

    stageBadgeEl.textContent = endlessMode
      ? currentStage.name
      : `STAGE ${stageIndex + 1} · ${currentStage.name}`;

    mothProgressEl.textContent = `${Math.min(bankedMoths, currentStage.mothGoal)} / ${currentStage.mothGoal}`;
    const litCount = pylons.filter((p) => p.lit).length;
    pylonProgressEl.textContent = `${litCount} / ${pylons.length}`;
    scoreEl.textContent = String(Math.floor(score));
  }

  // Main Update
  function update(dt) {
    time += dt;

    // Drift dust motes in all states for living atmosphere
    for (const d of dustMotes) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y < -HALF_H) d.y = HALF_H;
      if (d.x < -HALF_W) d.x = HALF_W;
      if (d.x > HALF_W) d.x = -HALF_W;
    }

    if (state === 'title') {
      // Gentle scenic camera drift around the Sanctuary Hearth
      camX = Math.cos(time * 0.22) * 55;
      camY = Math.sin(time * 0.18) * 35;
      return;
    }

    if (state !== 'playing') return;

    if (hitstop > 0) {
      hitstop -= dt;
      return;
    }

    const diff = DIFFICULTIES[selectedDiff];

    // Timers
    player.invuln = Math.max(0, player.invuln - dt);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.flareCooldown = Math.max(0, player.flareCooldown - dt);
    player.pipAngle += dt * 2.5;
    shake = Math.max(0, shake - dt * 24);

    // Movement
    let ix = 0;
    let iy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      const accel = player.dashTimer > 0 ? 420 : 1220;
      player.vx += ix * accel * dt;
      player.vy += iy * accel * dt;
      player.angle = Math.atan2(player.vy, player.vx);
    }

    const drag = player.dashTimer > 0 ? 0.94 : Math.pow(0.015, dt);
    player.vx *= drag;
    player.vy *= drag;

    const maxSpeed = player.dashTimer > 0 ? 600 : 285;
    const sp = Math.hypot(player.vx, player.vy);
    if (sp > maxSpeed) {
      player.vx = (player.vx / sp) * maxSpeed;
      player.vy = (player.vy / sp) * maxSpeed;
    }

    player.x = clamp(player.x + player.vx * dt, -HALF_W + 34, HALF_W - 34);
    player.y = clamp(player.y + player.vy * dt, -HALF_H + 34, HALF_H - 34);

    // Dash afterimages
    if (player.dashTimer > 0 && Math.random() < 0.75) {
      afterimages.push({ x: player.x, y: player.y, r: 12, life: 0.22 });
    }

    // Flowing cloak trail
    player.cloak[0].x = player.x;
    player.cloak[0].y = player.y;
    for (let i = 1; i < player.cloak.length; i++) {
      const prev = player.cloak[i - 1];
      const seg = player.cloak[i];
      const dx = prev.x - seg.x;
      const dy = prev.y - seg.y;
      const d = Math.hypot(dx, dy);
      const targetLen = 5.5;
      if (d > targetLen) {
        seg.x = prev.x - (dx / d) * targetLen;
        seg.y = prev.y - (dy / d) * targetLen;
      }
    }

    // Smooth camera follow
    const targetCamX = clamp(player.x, -HALF_W + vw * 0.42, HALF_W - vw * 0.42);
    const targetCamY = clamp(player.y, -HALF_H + vh * 0.42, HALF_H - vh * 0.42);
    camX += (WORLD_W <= vw ? 0 - camX : targetCamX - camX) * Math.min(1, dt * 6);
    camY += (WORLD_H <= vh ? 0 - camY : targetCamY - camY) * Math.min(1, dt * 6);

    // Lantern oil drain / hearth refill
    const inHearth = dist(player.x, player.y, 0, 0) <= HEARTH_RADIUS + 26;
    if (inHearth) {
      oil = Math.min(100, oil + 36 * dt);
      emptyOilTimer = 0;
    } else {
      const nearLitPylon = pylons.some((p) => p.lit && dist(player.x, player.y, p.x, p.y) < p.safeRadius);
      if (nearLitPylon) {
        oil = Math.min(100, oil + diff.oilRegen * dt);
      } else {
        oil = Math.max(0, oil - currentStage.oilDrainRate * diff.oilDrain * dt);
      }
      if (oil <= 0.1) {
        emptyOilTimer += dt;
        if (emptyOilTimer >= 2.2) {
          emptyOilTimer = 0;
          oil = 35;
          damagePlayer('OUT OF OIL');
        }
      } else {
        emptyOilTimer = 0;
      }
    }

    // Pylons
    for (const p of pylons) {
      p.pulsePhase += dt * 2.2;
      if (!p.lit) {
        if (dist(player.x, player.y, p.x, p.y) <= 78) {
          p.charge = Math.min(100, p.charge + 38 * dt);
          if (Math.random() < 0.35) {
            particles.push({
              x: p.x + rand(-20, 20),
              y: p.y + rand(-20, 20),
              vx: rand(-20, 20),
              vy: rand(-55, -20),
              r: rand(1.5, 3),
              life: 0.45,
              maxLife: 0.45,
              color: '#ffd98e',
            });
          }
          if (p.charge >= 100) ignitePylon(p);
        } else {
          p.charge = Math.max(0, p.charge - 4 * dt);
        }
      }
    }

    // Moth spawning & flocking
    mothSpawnTimer -= dt;
    if (mothSpawnTimer <= 0) {
      spawnMoth();
      mothSpawnTimer = 2.6;
    }

    const collectedList = [];
    for (let i = 0; i < moths.length; i++) {
      const m = moths[i];
      m.wing += dt * (m.collected ? 16 : 9);
      if (m.collected) {
        collectedList.push(m);
        const target = collectedList.length === 1 ? player : collectedList[collectedList.length - 2];
        const spacing = collectedList.length === 1 ? 30 : 22;
        const dx = target.x - m.x;
        const dy = target.y - m.y;
        const d = Math.hypot(dx, dy);
        if (d > spacing) {
          m.vx += ((dx / d) * (d - spacing) * 14 - m.vx) * Math.min(1, dt * 8);
          m.vy += ((dy / d) * (d - spacing) * 14 - m.vy) * Math.min(1, dt * 8);
        } else {
          m.vx *= 0.86;
          m.vy *= 0.86;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
      } else {
        m.wanderAngle += rand(-1.8, 1.8) * dt;
        m.vx += Math.cos(m.wanderAngle) * 28 * dt;
        m.vy += Math.sin(m.wanderAngle) * 28 * dt;
        m.vx *= 0.94;
        m.vy *= 0.94;
        m.x = clamp(m.x + m.vx * dt, -HALF_W + 60, HALF_W - 60);
        m.y = clamp(m.y + m.vy * dt, -HALF_H + 60, HALF_H - 60);

        if (dist(player.x, player.y, m.x, m.y) <= 44) {
          m.collected = true;
          const chainCount = collectedList.length + 1;
          audio.moth(chainCount);
          score += Math.round(35 * diff.scoreMult);
          addParticles(m.x, m.y, 10, '#7ff0e1', 35, 110, 0.25, 0.5);
        }
      }
    }

    // Bank collected moths at Sanctuary Hearth
    if (inHearth && collectedList.length > 0) {
      const count = collectedList.length;
      const mult = Math.min(10, count);
      const pts = Math.round(count * 90 * mult * 0.45 * diff.scoreMult);
      score += pts;
      bankedMoths += count;
      oil = Math.min(100, oil + Math.min(55, 14 * count));
      audio.bank(count);
      addParticles(0, 0, 14 + count * 4, '#fff5e6', 50, 210, 0.35, 0.85);
      addText(0, -52, count > 1 ? `×${count} SHELTERED +${pts}` : `SHELTERED +${pts}`, '#b8fff5', 16);
      moths = moths.filter((m) => !m.collected);
      checkStageComplete();
    }

    // Enemy spawning & AI
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEnemy();
      spawnTimer = currentStage.spawnInterval / diff.spawnRate;
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.phase += dt * 3.5;

      if (e.stun > 0) {
        e.stun -= dt;
        e.vx *= 0.92;
        e.vy *= 0.92;
        e.x = clamp(e.x + e.vx * dt, -HALF_W + 24, HALF_W - 24);
        e.y = clamp(e.y + e.vy * dt, -HALF_H + 24, HALF_H - 24);
        continue;
      }

      let tx = player.x;
      let ty = player.y;
      let targetPylon = null;

      if (e.type === 'weaver') {
        let bestD = Infinity;
        for (const p of pylons) {
          if (p.lit) {
            const d = dist(e.x, e.y, p.x, p.y);
            if (d < bestD) {
              bestD = d;
              targetPylon = p;
            }
          }
        }
        if (targetPylon) {
          tx = targetPylon.x;
          ty = targetPylon.y;
        }
      }

      const ang = Math.atan2(ty - e.y, tx - e.x);
      const baseSpeed = (e.type === 'weaver' ? 92 : 112 + stageIndex * 10) * diff.enemySpeed;
      e.vx += (Math.cos(ang) * baseSpeed - e.vx) * Math.min(1, dt * 3.4);
      e.vy += (Math.sin(ang) * baseSpeed - e.vy) * Math.min(1, dt * 3.4);

      // Repel basic lurkers from Sanctuary Hearth & lit pylons
      const hearthD = dist(e.x, e.y, 0, 0);
      if (hearthD < HEARTH_RADIUS + 34 && e.type === 'lurker') {
        const push = Math.atan2(e.y, e.x);
        e.vx += Math.cos(push) * 420 * dt;
        e.vy += Math.sin(push) * 420 * dt;
      }

      for (const p of pylons) {
        if (p.lit) {
          const pd = dist(e.x, e.y, p.x, p.y);
          if (e.type === 'lurker' && pd < p.safeRadius) {
            const push = Math.atan2(e.y - p.y, e.x - p.x);
            e.vx += Math.cos(push) * 480 * dt;
            e.vy += Math.sin(push) * 480 * dt;
          } else if (e.type === 'weaver' && pd < 34) {
            p.lit = false;
            p.charge = 25;
            addParticles(p.x, p.y, 18, '#6a80ff', 40, 150);
            addText(p.x, p.y - 34, 'PYLON DIMMED', '#ff9ab1', 14);
            e.stun = 1.0;
          }
        }
      }

      e.x = clamp(e.x + e.vx * dt, -HALF_W + 24, HALF_W - 24);
      e.y = clamp(e.y + e.vy * dt, -HALF_H + 24, HALF_H - 24);

      if (dist(e.x, e.y, player.x, player.y) < e.radius + 14) {
        damagePlayer(e.type === 'weaver' ? 'WEAVER HIT' : 'GLOOM HIT');
        const push = Math.atan2(e.y - player.y, e.x - player.x);
        e.vx = Math.cos(push) * 260;
        e.vy = Math.sin(push) * 260;
      }
    }

    // Expanding light waves
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i];
      w.r += (w.maxR - w.r) * Math.min(1, dt * 8.5) + 120 * dt;
      w.alpha = Math.max(0, 1 - w.r / w.maxR);
      if (w.r >= w.maxR) waves.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Afterimages
    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= dt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }

    // Floating Texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const t = floatingTexts[i];
      t.life -= dt;
      t.y -= 34 * dt;
      if (t.life <= 0) floatingTexts.splice(i, 1);
    }

    updateHUD();
  }

  // Render
  function render() {
    const pal = currentStage.palette;
    const bgGrad = ctx.createRadialGradient(vw * 0.5, vh * 0.5, 60, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.72);
    bgGrad.addColorStop(0, pal.bgB);
    bgGrad.addColorStop(1, pal.bgA);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, vw, vh);

    const sx = shake > 0 ? rand(-shake, shake) : 0;
    const sy = shake > 0 ? rand(-shake, shake) : 0;

    ctx.save();
    ctx.translate(vw * 0.5 - camX + sx, vh * 0.5 - camY + sy);

    // Subtle stone causeways from Hearth to each Pylon
    ctx.strokeStyle = 'rgba(135, 224, 212, 0.08)';
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    for (const p of pylons) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }

    // Lily pads
    for (const l of lilies) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(l.rot);
      ctx.fillStyle = l.glow ? 'rgba(60, 138, 132, 0.34)' : 'rgba(26, 70, 74, 0.36)';
      ctx.beginPath();
      ctx.arc(0, 0, l.size, 0.25, Math.PI * 2 - 0.25);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      if (l.glow) {
        ctx.fillStyle = 'rgba(184, 255, 245, 0.55)';
        ctx.beginPath();
        ctx.arc(l.size * 0.32, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // World boundary mist ring
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 2;
    ctx.strokeRect(-HALF_W + 14, -HALF_H + 14, WORLD_W - 28, WORLD_H - 28);

    // Central Sanctuary Courtyard
    ctx.fillStyle = pal.stone;
    ctx.beginPath();
    ctx.arc(0, 0, HEARTH_RADIUS + 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 245, 230, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, HEARTH_RADIUS + 20, 0, Math.PI * 2);
    ctx.stroke();

    // Sanctuary Hearth warm glow
    const hearthPulse = 1 + Math.sin(time * 3.1) * 0.05;
    const hGlow = ctx.createRadialGradient(0, 0, 8, 0, 0, HEARTH_RADIUS * 2.1 * hearthPulse);
    hGlow.addColorStop(0, 'rgba(255, 245, 230, 0.65)');
    hGlow.addColorStop(0.32, 'rgba(255, 168, 190, 0.22)');
    hGlow.addColorStop(0.68, 'rgba(127, 240, 225, 0.09)');
    hGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = hGlow;
    ctx.beginPath();
    ctx.arc(0, 0, HEARTH_RADIUS * 2.1 * hearthPulse, 0, Math.PI * 2);
    ctx.fill();

    // Hearth Brazier core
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

    // Chime-Pylons
    for (const p of pylons) {
      // Safe aura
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
        // Unlit charge ring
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

      // Stone base
      ctx.fillStyle = p.lit ? '#2d454c' : '#192d34';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.lit ? '#ffd98e' : 'rgba(158, 192, 196, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Core crystal
      ctx.fillStyle = p.lit ? '#fff4d4' : '#3a5661';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.lit ? 8 : 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating dust motes
    for (const d of dustMotes) {
      const a = 0.22 + 0.28 * Math.sin(time * 2 + d.phase);
      ctx.fillStyle = `rgba(184, 255, 245, ${a})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expanding light waves
    for (const w of waves) {
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = w.alpha;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Glow-Moths
    for (const m of moths) {
      const flap = Math.sin(m.wing) * 5;
      const color = m.hue === 'mint' ? '#7ff0e1' : '#fff5e6';
      const mg = ctx.createRadialGradient(m.x, m.y, 2, m.x, m.y, 26);
      mg.addColorStop(0, m.hue === 'mint' ? 'rgba(127, 240, 225, 0.55)' : 'rgba(255, 245, 230, 0.55)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(m.x - 5, m.y, 6 + flap * 0.25, 3.6, -0.35, 0, Math.PI * 2);
      ctx.ellipse(m.x + 5, m.y, 6 + flap * 0.25, 3.6, 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dash afterimages
    for (const a of afterimages) {
      ctx.fillStyle = `rgba(157, 247, 235, ${a.life * 1.6})`;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r * (a.life / 0.22), 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies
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

        // Eyes
        ctx.fillStyle = e.stun > 0 ? '#ffd98e' : '#ff9ab1';
        ctx.beginPath();
        ctx.arc(e.x - 6, e.y - 2, 3, 0, Math.PI * 2);
        ctx.arc(e.x + 6, e.y - 2, 3, 0, Math.PI * 2);
        ctx.fill();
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
        ctx.beginPath();
        ctx.arc(e.x - 4, e.y - 1, 2.2, 0, Math.PI * 2);
        ctx.arc(e.x + 4, e.y - 1, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Player lantern light
    const lightR = 95 + oil * 1.15;
    const pGlow = ctx.createRadialGradient(player.x, player.y, 8, player.x, player.y, lightR);
    pGlow.addColorStop(0, 'rgba(255, 250, 238, 0.5)');
    pGlow.addColorStop(0.32, 'rgba(127, 240, 225, 0.22)');
    pGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pGlow;
    ctx.beginPath();
    ctx.arc(player.x, player.y, lightR, 0, Math.PI * 2);
    ctx.fill();

    // Dash cooldown ring around Veyra
    if (player.dashCooldown > 0) {
      const pct = 1 - player.dashCooldown / 1.1;
      ctx.strokeStyle = 'rgba(157, 247, 235, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
    }

    // Veyra's flowing indigo cloak
    for (let i = player.cloak.length - 1; i >= 1; i--) {
      const seg = player.cloak[i];
      const frac = 1 - i / player.cloak.length;
      ctx.fillStyle = `rgba(104, 178, 200, ${frac * 0.55})`;
      ctx.beginPath();
      ctx.arc(seg.x, seg.y, 3 + frac * 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Veyra character
    const blink = player.invuln > 0 && Math.floor(time * 16) % 2 === 0;
    if (!blink) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.angle);

      // Glide wings / cloak shoulders
      ctx.fillStyle = '#335c75';
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-12, -13);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-12, 13);
      ctx.closePath();
      ctx.fill();

      // Hood & body
      ctx.fillStyle = '#eafaf8';
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();

      // Sea-glass lantern held ahead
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

    // Pip companion (orbiting brass beetle)
    const pipX = player.x + Math.cos(player.pipAngle) * 28;
    const pipY = player.y + Math.sin(player.pipAngle) * 28;
    ctx.fillStyle = '#ffd98e';
    ctx.beginPath();
    ctx.arc(pipX, pipY, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 142, 0.35)';
    ctx.beginPath();
    ctx.arc(pipX, pipY, 8, 0, Math.PI * 2);
    ctx.fill();

    // Pip's compass chevron toward nearest unlit pylon (or hearth if carrying 3+ moths)
    const carriedCount = moths.filter((m) => m.collected).length;
    let objTarget = null;
    if (carriedCount >= 3 || (bankedMoths + carriedCount >= currentStage.mothGoal && carriedCount > 0)) {
      objTarget = { x: 0, y: 0, color: '#ff9ab1' };
    } else {
      let bestD = Infinity;
      for (const p of pylons) {
        if (!p.lit) {
          const d = dist(player.x, player.y, p.x, p.y);
          if (d < bestD) {
            bestD = d;
            objTarget = { x: p.x, y: p.y, color: '#ffd98e' };
          }
        }
      }
    }
    if (objTarget && dist(player.x, player.y, objTarget.x, objTarget.y) > 95) {
      const ca = Math.atan2(objTarget.y - player.y, objTarget.x - player.x);
      const cx = player.x + Math.cos(ca) * 44;
      const cy = player.y + Math.sin(ca) * 44;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ca);
      ctx.fillStyle = objTarget.color;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -4.5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating callouts
    ctx.textAlign = 'center';
    for (const t of floatingTexts) {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = `700 ${t.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Soft dusk vignette
    const vig = ctx.createRadialGradient(vw * 0.5, vh * 0.5, Math.min(vw, vh) * 0.28, vw * 0.5, vh * 0.5, Math.max(vw, vh) * 0.75);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(3, 10, 15, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, vw, vh);
  }

  // Loop
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  // Controls
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    audio.unlock();
    keys.add(e.code);

    if (e.code === 'Space') triggerFlare();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') triggerDash();
    if (e.code === 'KeyM') audio.toggle();
    if ((e.code === 'KeyP' || e.code === 'Escape') && (state === 'playing' || state === 'paused')) {
      togglePause();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener('mousedown', (e) => {
    audio.unlock();
    if (state !== 'playing') return;
    if (e.button === 0) triggerFlare();
    if (e.button === 2) triggerDash();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      pauseScreen.classList.remove('hidden');
    } else if (state === 'paused') {
      state = 'playing';
      pauseScreen.classList.add('hidden');
    }
  }

  function startRun() {
    audio.unlock();
    hideAllOverlays();
    hud.classList.remove('hidden');
    setupStage(0, false);
    state = 'playing';
  }

  function goToTitle() {
    hideAllOverlays();
    hud.classList.add('hidden');
    titleScreen.classList.remove('hidden');
    bestScoreEl.textContent = String(bestScore);
    state = 'title';
  }

  // Buttons
  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedDiff = btn.dataset.diff;
    });
  });

  document.getElementById('start-btn').addEventListener('click', startRun);
  document.getElementById('resume-btn').addEventListener('click', togglePause);
  document.getElementById('restart-pause-btn').addEventListener('click', startRun);
  document.getElementById('menu-pause-btn').addEventListener('click', goToTitle);
  document.getElementById('retry-btn').addEventListener('click', startRun);
  document.getElementById('gameover-menu-btn').addEventListener('click', goToTitle);
  document.getElementById('victory-menu-btn').addEventListener('click', goToTitle);

  document.getElementById('next-stage-btn').addEventListener('click', () => {
    audio.unlock();
    hideAllOverlays();
    setupStage(stageIndex + 1, true);
    state = 'playing';
  });

  document.getElementById('endless-btn').addEventListener('click', () => {
    audio.unlock();
    endlessMode = true;
    hideAllOverlays();
    setupStage(STAGES.length, true);
    state = 'playing';
  });

  muteBtn.addEventListener('click', () => {
    audio.unlock();
    audio.toggle();
  });
  pauseBtn.addEventListener('click', togglePause);

  // Initialize title scene
  setupStage(0, false);
  requestAnimationFrame(frame);
})();
