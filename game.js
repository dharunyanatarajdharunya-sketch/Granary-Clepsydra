(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // Logical coordinate system (scales smoothly to any viewport)
  const WORLD_W = 1200;
  const WORLD_H = 720;

  // UI Elements
  const hud = document.getElementById('hud');
  const hudLevel = document.getElementById('hudLevel');
  const hudGrain = document.getElementById('hudGrain');
  const hudMoves = document.getElementById('hudMoves');
  const hudTimer = document.getElementById('hudTimer');
  const hudStatusText = document.getElementById('hudStatusText');

  const startScreen = document.getElementById('startScreen');
  const levelSelectScreen = document.getElementById('levelSelectScreen');
  const instructionsScreen = document.getElementById('instructionsScreen');
  const pauseScreen = document.getElementById('pauseScreen');
  const gameOverScreen = document.getElementById('gameOverScreen');
  const levelCompleteScreen = document.getElementById('levelCompleteScreen');
  const victoryScreen = document.getElementById('victoryScreen');

  const btnPlay = document.getElementById('btnPlay');
  const btnOpenLevels = document.getElementById('btnOpenLevels');
  const btnCloseLevels = document.getElementById('btnCloseLevels');
  const levelCardsGrid = document.getElementById('levelCardsGrid');
  const btnInstructions = document.getElementById('btnInstructions');
  const btnCloseInstructions = document.getElementById('btnCloseInstructions');
  const btnSelectL1 = document.getElementById('btnSelectL1');
  const btnSelectL2 = document.getElementById('btnSelectL2');

  const btnSpeed = document.getElementById('btnSpeed');
  const btnMute = document.getElementById('btnMute');
  const btnStartSound = document.getElementById('btnStartSound');
  const btnPauseSound = document.getElementById('btnPauseSound');
  const btnReset = document.getElementById('btnReset');
  const btnHelpInGame = document.getElementById('btnHelpInGame');
  const btnPause = document.getElementById('btnPause');

  const btnResume = document.getElementById('btnResume');
  const btnPauseReset = document.getElementById('btnPauseReset');
  const btnBackToTitle = document.getElementById('btnBackToTitle');

  const btnNextLevel = document.getElementById('btnNextLevel');
  const btnReplayLevel = document.getElementById('btnReplayLevel');
  const btnPlayAgain = document.getElementById('btnPlayAgain');
  const btnVictoryTitle = document.getElementById('btnVictoryTitle');
  const btnRetryFail = document.getElementById('btnRetryFail');
  const btnLevelsFail = document.getElementById('btnLevelsFail');
  const btnMenuFail = document.getElementById('btnMenuFail');

  // --- Sound Engine (Web Audio API: Music + SFX) ---
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicTimer = null;
      this.musicStep = 0;
    }
    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => { });
      }
      this.startMusic();
      return this.ctx;
    }
    startMusic() {
      if (this.muted || this.musicTimer) return;
      const notes = [293.66, 349.23, 440.0, 392.0, 293.66, 329.63, 440.0, 523.25];
      this.musicTimer = setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const freq = notes[this.musicStep % notes.length];
        this.musicStep += 1;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.022, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 1.35);
      }, 1450);
    }
    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
    setMuted(flag) {
      this.muted = flag;
      if (this.muted) {
        this.stopMusic();
      } else {
        this.ensure();
      }
    }
    playDrip() {
      const c = this.ensure();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620 + Math.random() * 140, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.09);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }
    playGate() {
      const c = this.ensure();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }
    playStart() {
      const c = this.ensure();
      if (!c) return;
      const now = c.currentTime;
      [330, 440, 659.25].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.06);
        gain.gain.setValueAtTime(0.075, now + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.28);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.3);
      });
    }
    playGrainChime() {
      const c = this.ensure();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520 + Math.random() * 80, now);
      gain.gain.setValueAtTime(0.018, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }
    playSiloFull() {
      const c = this.ensure();
      if (!c) return;
      const now = c.currentTime;
      [440, 554.37, 659.25].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.08, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.45);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.48);
      });
    }
    playWin() {
      const c = this.ensure();
      if (!c) return;
      const now = c.currentTime;
      [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        gain.gain.setValueAtTime(0.09, now + i * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.65);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.7);
      });
    }
  }

  const sound = new SoundEngine();

  // --- Level Definitions ---
  function createLevel1() {
    return {
      index: 0,
      roman: 'I',
      name: 'Upper Terrace',
      hint: 'Click the copper siphon valve (left) to drip water into the clepsydra basin and unlock the brass gate.',
      terraces: [
        { x: 60, y: 205, w: 1080, h: 16 },
        { x: 60, y: 420, w: 1080, h: 16 },
        { x: 60, y: 650, w: 1080, h: 24 },
      ],
      siphons: [
        {
          id: 's1',
          x: 210,
          y: 112,
          pipeEndY: 165,
          rate: 0, // 0 = off, 1 = slow, 2 = fast
          timer: 0,
          label: 'SIPHON A',
          targetBasin: 'b1',
        },
      ],
      basins: [
        {
          id: 'b1',
          x: 210,
          y: 350,
          w: 110,
          h: 52,
          water: 0,
          maxWater: 100,
          threshold: 55,
          drainRate: 3.2,
          active: false,
          linkedGate: 'g_auto1',
          label: 'CLEPSYDRA I',
        },
      ],
      hoppers: [
        { id: 'h1', x: 600, y: 115, rate: 0.42, timer: 0, label: 'GRAIN HOPPER' },
      ],
      gates: [
        // Auto gate controlled by Clepsydra Basin I
        {
          id: 'g_auto1',
          x: 600,
          y: 225,
          type: 'auto',
          open: false,
          label: 'LOCKED GATE',
          dir: 0,
        },
        // Manual diverter vane directing grain left or right
        {
          id: 'g_div1',
          x: 600,
          y: 440,
          type: 'diverter',
          dir: -1, // -1 = left, 1 = right
          label: 'DIVERTER',
        },
      ],
      chutes: [
        // Upper chute from hopper down to locked gate
        { x1: 600, y1: 145, x2: 600, y2: 225, kind: 'vertical' },
        // Center chute down to diverter
        { x1: 600, y1: 245, x2: 600, y2: 430, kind: 'vertical' },
        // Left branch chute to Silo A
        { x1: 590, y1: 445, x2: 420, y2: 555, kind: 'slope' },
        // Right branch chute to Silo B
        { x1: 610, y1: 445, x2: 810, y2: 555, kind: 'slope' },
      ],
      silos: [
        { id: 'siloA', x: 365, y: 555, w: 110, h: 95, count: 0, target: 45, label: 'SILO A', fullSounded: false },
        { id: 'siloB', x: 755, y: 555, w: 110, h: 95, count: 0, target: 45, label: 'SILO B', fullSounded: false },
      ],
    };
  }

  function createLevel2() {
    return {
      index: 1,
      roman: 'II',
      name: 'Twin Clepsydra',
      hint: 'Prime both siphons to open the upper brass gates, then toggle the diverter vanes to fill all 3 silos.',
      terraces: [
        { x: 50, y: 195, w: 1100, h: 16 },
        { x: 50, y: 385, w: 1100, h: 16 },
        { x: 50, y: 650, w: 1100, h: 24 },
      ],
      siphons: [
        {
          id: 's1',
          x: 160,
          y: 105,
          pipeEndY: 158,
          rate: 0,
          timer: 0,
          label: 'WEST SIPHON',
          targetBasin: 'b1',
        },
        {
          id: 's2',
          x: 1040,
          y: 105,
          pipeEndY: 158,
          rate: 0,
          timer: 0,
          label: 'EAST SIPHON',
          targetBasin: 'b2',
        },
      ],
      basins: [
        {
          id: 'b1',
          x: 160,
          y: 315,
          w: 104,
          h: 50,
          water: 0,
          maxWater: 100,
          threshold: 50,
          drainRate: 3.8,
          active: false,
          linkedGate: 'g_west',
          label: 'WEST BASIN',
        },
        {
          id: 'b2',
          x: 1040,
          y: 315,
          w: 104,
          h: 50,
          water: 0,
          maxWater: 100,
          threshold: 50,
          drainRate: 3.8,
          active: false,
          linkedGate: 'g_east',
          label: 'EAST BASIN',
        },
      ],
      hoppers: [
        { id: 'h1', x: 430, y: 110, rate: 0.45, timer: 0, label: 'WEST HOPPER' },
        { id: 'h2', x: 770, y: 110, rate: 0.45, timer: 0, label: 'EAST HOPPER' },
      ],
      gates: [
        { id: 'g_west', x: 430, y: 215, type: 'auto', open: false, label: 'WEST LOCK', dir: 0 },
        { id: 'g_east', x: 770, y: 215, type: 'auto', open: false, label: 'EAST LOCK', dir: 0 },
        { id: 'g_divW', x: 430, y: 405, type: 'diverter', dir: -1, label: 'WEST VANE' },
        { id: 'g_divE', x: 770, y: 405, type: 'diverter', dir: 1, label: 'EAST VANE' },
      ],
      chutes: [
        { x1: 430, y1: 140, x2: 430, y2: 215, kind: 'vertical' },
        { x1: 770, y1: 140, x2: 770, y2: 215, kind: 'vertical' },
        { x1: 430, y1: 235, x2: 430, y2: 395, kind: 'vertical' },
        { x1: 770, y1: 235, x2: 770, y2: 395, kind: 'vertical' },
        // West diverter chutes -> Left Silo or Center Silo
        { x1: 422, y1: 412, x2: 310, y2: 555, kind: 'slope' },
        { x1: 438, y1: 412, x2: 575, y2: 555, kind: 'slope' },
        // East diverter chutes -> Center Silo or Right Silo
        { x1: 762, y1: 412, x2: 625, y2: 555, kind: 'slope' },
        { x1: 778, y1: 412, x2: 890, y2: 555, kind: 'slope' },
      ],
      silos: [
        { id: 'silo1', x: 255, y: 555, w: 110, h: 95, count: 0, target: 40, label: 'SILO I', fullSounded: false },
        { id: 'silo2', x: 545, y: 555, w: 110, h: 95, count: 0, target: 40, label: 'SILO II', fullSounded: false },
        { id: 'silo3', x: 835, y: 555, w: 110, h: 95, count: 0, target: 40, label: 'SILO III', fullSounded: false },
      ],
    };
  }

  // --- Simulation State ---
  let mode = 'start'; // 'start' | 'playing' | 'paused' | 'levelComplete' | 'victory'
  let selectedStartLevel = 0;
  let currentLevelIndex = 0;
  let level = createLevel1();
  let speedMult = 1;
  let elapsedTime = 0;
  let movesLeft = 14;
  let maxMoves = 14;
  let exactMatches = 0;
  let obstaclesCleared = 0;
  let totalScoreAllLevels = 0;
  let totalTimeAllLevels = 0;
  let totalGrainAllLevels = 0;
  let waterUsed = 0;

  let particles = []; // { kind: 'grain'|'water'|'dust', x, y, vx, vy, r, alpha, life, targetSilo? }
  let dustMotes = [];
  let hoveredItem = null; // { kind: 'siphon'|'gate', obj }

  // Initialize ambient sunbeam dust motes
  for (let i = 0; i < 48; i++) {
    dustMotes.push({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      r: 1 + Math.random() * 2,
      vx: 4 + Math.random() * 8,
      vy: 2 + Math.random() * 6,
      alpha: 0.12 + Math.random() * 0.25,
    });
  }

  // --- Viewport Scaling ---
  let viewScale = 1;
  let viewOffsetX = 0;
  let viewOffsetY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    viewScale = Math.min(w / WORLD_W, h / WORLD_H);
    viewOffsetX = (w - WORLD_W * viewScale) / 2;
    viewOffsetY = (h - WORLD_H * viewScale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function clientToWorld(cx, cy) {
    return {
      x: (cx - viewOffsetX) / viewScale,
      y: (cy - viewOffsetY) / viewScale,
    };
  }

  // --- 5-Level Catalog & Unlock Persistence ---
  const LEVEL_CATALOG = [
    { index: 0, roman: 'I', name: 'Upper Terrace', diff: 'Easy', diffClass: 'diff-easy', desc: '1 siphon, 1 basin, 2 silos.' },
    { index: 1, roman: 'II', name: 'Twin Clepsydra', diff: 'Medium', diffClass: 'diff-medium', desc: '2 siphons, 2 basins, 3 silos.' },
    { index: 2, roman: 'III', name: 'Copper Aqueduct', diff: 'Hard', diffClass: 'diff-hard', desc: 'Faster draining basins & higher quota.' },
    { index: 3, roman: 'IV', name: 'Iron Counterweight', diff: 'Expert', diffClass: 'diff-expert', desc: 'Steep siphon pressure & 3 silos.' },
    { index: 4, roman: 'V', name: 'Grand Harvest Weir', diff: 'Master', diffClass: 'diff-master', desc: 'Peak drainage & master grain target.' },
  ];

  // --- Player Progress Persistence (localStorage) ---
  const PROGRESS_KEY = 'gc_progress_v1';
  let progress = {
    unlockedLevel: 0,
    completedLevels: [],
    highScores: {},
    muted: false,
  };

  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          progress.unlockedLevel = Math.max(0, Math.min(4, parseInt(parsed.unlockedLevel, 10) || 0));
          progress.completedLevels = Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [];
          progress.highScores = parsed.highScores && typeof parsed.highScores === 'object' ? parsed.highScores : {};
          progress.muted = Boolean(parsed.muted);
        }
      }
    } catch { }
  }

  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch { }
  }

  loadProgress();
  let unlockedLevel = progress.unlockedLevel;
  // Restore saved sound preference immediately
  sound.muted = progress.muted;

  function saveUnlocked(idx) {
    if (idx > unlockedLevel && idx <= 4) {
      unlockedLevel = idx;
      progress.unlockedLevel = unlockedLevel;
      saveProgress();
    }
  }

  function recordLevelCompletion(idx, score) {
    if (!progress.completedLevels.includes(idx)) {
      progress.completedLevels.push(idx);
    }
    const prev = progress.highScores[idx] || 0;
    if (score > prev) {
      progress.highScores[idx] = score;
    }
    if (idx + 1 > unlockedLevel && idx + 1 <= 4) {
      unlockedLevel = idx + 1;
      progress.unlockedLevel = unlockedLevel;
    }
    saveProgress();
  }

  function buildLevelByIndex(index) {
    if (index === 0) return createLevel1();
    const lv = createLevel2();
    const meta = LEVEL_CATALOG[index] || LEVEL_CATALOG[1];
    lv.index = meta.index;
    lv.roman = meta.roman;
    lv.name = meta.name;
    const drainBoost = (index - 1) * 0.9;
    const targetBoost = (index - 1) * 12;
    lv.basins.forEach(b => {
      b.drainRate += drainBoost;
      b.threshold = Math.min(72, b.threshold + (index - 1) * 5);
    });
    lv.silos.forEach(s => {
      s.target += targetBoost;
    });
    lv.hint = `${meta.name} (${meta.diff}): Keep both siphons balanced and fill all 3 silos.`;
    return lv;
  }

  function renderLevelSelect() {
    if (!levelCardsGrid) return;
    levelCardsGrid.innerHTML = '';
    LEVEL_CATALOG.forEach(meta => {
      const isUnlocked = meta.index <= unlockedLevel;
      const isDone = progress.completedLevels.includes(meta.index);
      const best = progress.highScores[meta.index] || 0;
      const card = document.createElement('div');
      card.className = `level-card${isUnlocked ? '' : ' locked'}`;
      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-card-badge">TERRACE ${meta.roman}${isDone ? ' ✓' : ''}</span>
          <span class="diff-pill ${meta.diffClass}">${meta.diff}</span>
        </div>
        <h3>${meta.name}</h3>
        <p>${meta.desc}</p>
        ${best > 0 ? `<div style="font-size:11px;color:#e0b364;font-weight:600;">Best: ${best.toLocaleString()}</div>` : ''}
        <div class="level-card-status">${isUnlocked ? (isDone ? '↻ Replay Level' : '▶ Play Level') : '🔒 Locked'}</div>
      `;
      if (isUnlocked) {
        card.addEventListener('click', () => startGame(meta.index));
      }
      levelCardsGrid.appendChild(card);
    });
  }

  // --- Level Loading & UI Transitions ---
  function loadLevel(index) {
    currentLevelIndex = index;
    level = buildLevelByIndex(index);
    particles = [];
    elapsedTime = 0;
    waterUsed = 0;
    maxMoves = index === 0 ? 14 : 20 + (index - 1) * 4;
    movesLeft = maxMoves;
    exactMatches = 0;
    obstaclesCleared = 0;
    level.basins.forEach(b => { b.exactRefunded = false; });
    hoveredItem = null;
    updateHUD();
    hudStatusText.textContent = level.hint;
  }

  function showOverlay(el) {
    [startScreen, levelSelectScreen, instructionsScreen, pauseScreen, gameOverScreen, levelCompleteScreen, victoryScreen].forEach(s => {
      if (s) s.classList.add('hidden');
    });
    if (el) el.classList.remove('hidden');
  }

  function startGame(index) {
    sound.playStart();
    totalTimeAllLevels = 0;
    totalGrainAllLevels = 0;
    totalScoreAllLevels = 0;
    loadLevel(index);

    const activeOverlay = [startScreen, levelSelectScreen].find(
      el => el && !el.classList.contains('hidden')
    );
    if (activeOverlay) {
      activeOverlay.classList.add('fade-out');
      setTimeout(() => {
        activeOverlay.classList.remove('fade-out');
        mode = 'playing';
        showOverlay(null);
        hud.classList.remove('hidden');
      }, 360);
    } else {
      mode = 'playing';
      showOverlay(null);
      hud.classList.remove('hidden');
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function updateHUD() {
    hudLevel.textContent = level.roman;
    const stored = level.silos.reduce((sum, s) => sum + Math.min(s.count, s.target), 0);
    const target = level.silos.reduce((sum, s) => sum + s.target, 0);
    hudGrain.textContent = `${stored} / ${target}`;
    if (hudMoves) {
      hudMoves.textContent = `${movesLeft} / ${maxMoves}`;
      hudMoves.style.color = movesLeft <= 3 ? '#ff8a70' : '#f4ead8';
    }
    hudTimer.textContent = formatTime(elapsedTime);
  }

  // --- Input Handling ---
  function findInteractive(wx, wy) {
    for (const s of level.siphons) {
      if (Math.hypot(wx - s.x, wy - s.y) < 38) {
        return { kind: 'siphon', obj: s };
      }
    }
    for (const g of level.gates) {
      if (g.type === 'diverter' && Math.hypot(wx - g.x, wy - g.y) < 38) {
        return { kind: 'gate', obj: g };
      }
    }
    for (const h of level.hoppers) {
      if (h.clogged && Math.hypot(wx - h.x, wy - h.y) < 46) {
        return { kind: 'hopper', obj: h };
      }
    }
    return null;
  }

  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'playing') {
      hoveredItem = null;
      canvas.style.cursor = 'default';
      return;
    }
    const p = clientToWorld(e.clientX, e.clientY);
    hoveredItem = findInteractive(p.x, p.y);
    canvas.style.cursor = hoveredItem ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing') return;
    const p = clientToWorld(e.clientX, e.clientY);
    const hit = findInteractive(p.x, p.y);
    if (!hit) return;

    if (movesLeft <= 0) {
      sound.playGate();
      mode = 'gameover';
      const partialScore = exactMatches * 150 + obstaclesCleared * 200;
      const failReasonEl = document.getElementById('failReason');
      const failScoreEl = document.getElementById('failScore');
      if (failReasonEl) {
        failReasonEl.textContent = 'You ran out of moves before every granary silo could be filled.';
      }
      if (failScoreEl) failScoreEl.textContent = partialScore.toLocaleString();
      showOverlay(gameOverScreen);
      return;
    }

    movesLeft = Math.max(0, movesLeft - 1);

    if (hit.kind === 'siphon') {
      hit.obj.rate = (hit.obj.rate + 1) % 3;
      sound.playGate();
      if (hit.obj.rate === 0) {
        hudStatusText.textContent = `${hit.obj.label} shut off.`;
      } else if (hit.obj.rate === 1) {
        hudStatusText.textContent = `${hit.obj.label} set to slow drip.`;
      } else {
        hudStatusText.textContent = `${hit.obj.label} set to rapid siphon flow.`;
      }
    } else if (hit.kind === 'gate' && hit.obj.type === 'diverter') {
      hit.obj.dir *= -1;
      sound.playGate();
      hudStatusText.textContent = `${hit.obj.label} swung ${hit.obj.dir < 0 ? 'LEFT' : 'RIGHT'}.`;
    } else if (hit.kind === 'hopper' && hit.obj.clogged) {
      hit.obj.clogged = false;
      hit.obj.clogCooldown = 14 + Math.random() * 10;
      obstaclesCleared += 1;
      sound.playGate();
      hudStatusText.textContent = `${hit.obj.label} cleared! Auger screw spinning again.`;
    }
  });

  // --- UI Buttons ---
  btnSelectL1.addEventListener('click', () => {
    selectedStartLevel = 0;
    btnSelectL1.classList.add('active');
    btnSelectL2.classList.remove('active');
  });
  btnSelectL2.addEventListener('click', () => {
    selectedStartLevel = 1;
    btnSelectL2.classList.add('active');
    btnSelectL1.classList.remove('active');
  });

  btnPlay.addEventListener('click', () => startGame(selectedStartLevel));
  btnOpenLevels.addEventListener('click', () => {
    renderLevelSelect();
    showOverlay(levelSelectScreen);
  });
  btnCloseLevels.addEventListener('click', () => showOverlay(startScreen));
  btnInstructions.addEventListener('click', () => showOverlay(instructionsScreen));
  btnCloseInstructions.addEventListener('click', () => {
    if (mode === 'playing') {
      showOverlay(null);
    } else {
      showOverlay(startScreen);
    }
  });
  btnHelpInGame.addEventListener('click', () => showOverlay(instructionsScreen));

  btnSpeed.addEventListener('click', () => {
    speedMult = speedMult === 1 ? 2 : 1;
    btnSpeed.textContent = `${speedMult}×`;
  });
  function syncSoundButtons() {
    progress.muted = sound.muted;
    saveProgress();
    btnMute.textContent = sound.muted ? '🔇' : '🔊';
    const label = sound.muted ? '🔇 Sound: Off' : '🔊 Sound: On';
    if (btnStartSound) btnStartSound.textContent = label;
    if (btnPauseSound) btnPauseSound.textContent = label;
  }
  // Sync UI labels with restored sound preference on startup
  syncSoundButtons();
  btnMute.addEventListener('click', () => {
    sound.setMuted(!sound.muted);
    syncSoundButtons();
  });
  if (btnStartSound) {
    btnStartSound.addEventListener('click', () => {
      sound.setMuted(!sound.muted);
      if (!sound.muted) sound.playGate();
      syncSoundButtons();
    });
  }
  if (btnPauseSound) {
    btnPauseSound.addEventListener('click', () => {
      sound.setMuted(!sound.muted);
      if (!sound.muted) sound.playGate();
      syncSoundButtons();
    });
  }
  btnReset.addEventListener('click', () => loadLevel(currentLevelIndex));
  btnPause.addEventListener('click', () => {
    if (mode === 'playing') {
      mode = 'paused';
      showOverlay(pauseScreen);
    }
  });
  btnResume.addEventListener('click', () => {
    mode = 'playing';
    showOverlay(null);
  });
  btnPauseReset.addEventListener('click', () => {
    loadLevel(currentLevelIndex);
    mode = 'playing';
    showOverlay(null);
  });
  btnBackToTitle.addEventListener('click', () => {
    mode = 'start';
    hud.classList.add('hidden');
    showOverlay(startScreen);
  });

  btnNextLevel.addEventListener('click', () => {
    const nextIdx = Math.min(4, currentLevelIndex + 1);
    loadLevel(nextIdx);
    mode = 'playing';
    showOverlay(null);
  });
  btnReplayLevel.addEventListener('click', () => {
    loadLevel(currentLevelIndex);
    mode = 'playing';
    showOverlay(null);
  });
  btnPlayAgain.addEventListener('click', () => startGame(0));
  btnVictoryTitle.addEventListener('click', () => {
    mode = 'start';
    hud.classList.add('hidden');
    showOverlay(startScreen);
  });
  if (btnRetryFail) {
    btnRetryFail.addEventListener('click', () => {
      loadLevel(currentLevelIndex);
      mode = 'playing';
      showOverlay(null);
    });
  }
  if (btnLevelsFail) {
    btnLevelsFail.addEventListener('click', () => {
      mode = 'start';
      hud.classList.add('hidden');
      renderLevelSelect();
      showOverlay(levelSelectScreen);
    });
  }
  if (btnMenuFail) {
    btnMenuFail.addEventListener('click', () => {
      mode = 'start';
      hud.classList.add('hidden');
      showOverlay(startScreen);
    });
  }

  // --- Simulation Update ---
  function updateSimulation(dt) {
    // Dust motes always drift softly for living background
    for (const d of dustMotes) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x > WORLD_W) d.x = -10;
      if (d.y > WORLD_H) d.y = -10;
    }

    // Animated water drops on the start screen background
    if (mode === 'start') {
      if (Math.random() < dt * 7.5) {
        const dropX = [210, 420, 780, 990][Math.floor(Math.random() * 4)];
        particles.push({
          kind: 'water',
          x: dropX + (Math.random() - 0.5) * 8,
          y: 175,
          vx: (Math.random() - 0.5) * 8,
          vy: 50 + Math.random() * 40,
          r: 3.5 + Math.random() * 1.5,
          targetBasin: null,
        });
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > 642) particles.splice(i, 1);
      }
      return;
    }

    if (mode !== 'playing') return;

    const simDt = dt * speedMult;
    elapsedTime += simDt;

    // 1. Siphons emit water droplets
    for (const s of level.siphons) {
      if (s.rate > 0) {
        s.timer += simDt;
        const interval = s.rate === 1 ? 0.28 : 0.12;
        while (s.timer >= interval) {
          s.timer -= interval;
          waterUsed += 1;
          particles.push({
            kind: 'water',
            x: s.x + (Math.random() - 0.5) * 4,
            y: s.pipeEndY,
            vx: (Math.random() - 0.5) * 10,
            vy: 40,
            r: 4 + Math.random() * 1.5,
            targetBasin: s.targetBasin,
          });
          if (Math.random() < 0.25) sound.playDrip();
        }
      }
    }

    // 2. Basins drain gently, update linked auto gates, and refund 1 move ONLY on exact water-level match
    for (const b of level.basins) {
      b.water = Math.max(0, b.water - b.drainRate * simDt);
      const wasActive = b.active;
      b.active = b.water >= b.threshold;
      if (b.active !== wasActive) {
        sound.playGate();
      }
      // Strict exact-match check (within ±1.5% of target threshold)
      if (Math.abs(b.water - b.threshold) <= 1.5) {
        if (!b.exactRefunded) {
          b.exactRefunded = true;
          exactMatches += 1;
          movesLeft += 1;
          sound.playGrainChime();
          hudStatusText.textContent = `Exact water-level match on ${b.label}! +1 move refunded.`;
        }
      } else if (Math.abs(b.water - b.threshold) > 6) {
        b.exactRefunded = false;
      }
      const gate = level.gates.find(g => g.id === b.linkedGate);
      if (gate) {
        gate.open = b.active;
      }
    }

    // 3. Hoppers emit golden grain kernels via rotating mechanical auger screw
    for (const h of level.hoppers) {
      if (h.clogCooldown === undefined) h.clogCooldown = 15 + Math.random() * 12;
      if (h.augerPhase === undefined) h.augerPhase = 0;

      if (!h.clogged) {
        h.augerPhase += simDt * 5.2;
        h.clogCooldown -= simDt;
        if (h.clogCooldown <= 0 && elapsedTime > 12) {
          h.clogged = true;
          sound.playGate();
          hudStatusText.textContent = `⚠ ${h.label} clogged! Click it to clear the auger jam.`;
        }
      }

      if (h.clogged) continue;

      h.timer += simDt;
      if (h.timer >= h.rate) {
        h.timer -= h.rate;
        particles.push({
          kind: 'grain',
          x: h.x + (Math.random() - 0.5) * 6,
          y: h.y + 30,
          vx: (Math.random() - 0.5) * 14,
          vy: 30,
          r: 3.6 + Math.random() * 1.2,
          phase: 0, // 0 = upper, 1 = below auto gate, 2 = sliding chute
        });
      }
    }

    // 4. Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 420 * simDt; // gravity
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;

      if (p.kind === 'water') {
        const basin = level.basins.find(b => b.id === p.targetBasin);
        if (basin) {
          const dropOffset = basin.active ? 16 : 0;
          const basinTop = basin.y + dropOffset;
          if (p.y >= basinTop && Math.abs(p.x - basin.x) < basin.w / 2) {
            basin.water = Math.min(basin.maxWater, basin.water + 3.8);
            // Spawn splashing droplets when water hits the vessel surface
            const waterLevelY = basinTop + basin.h - 2 - (basin.h - 4) * (basin.water / basin.maxWater);
            const splashY = Math.min(basinTop + 10, waterLevelY);
            for (let k = 0; k < 3; k++) {
              particles.push({
                kind: 'splash',
                x: p.x,
                y: splashY,
                vx: (Math.random() - 0.5) * 95,
                vy: -(65 + Math.random() * 85),
                r: 2 + Math.random() * 1.4,
                life: 0.35 + Math.random() * 0.18,
                maxLife: 0.53,
              });
            }
            particles.splice(i, 1);
            continue;
          }
        }
        if (p.y > WORLD_H) particles.splice(i, 1);
        continue;
      }

      if (p.kind === 'splash') {
        p.life -= simDt;
        if (p.life <= 0) {
          particles.splice(i, 1);
        }
        continue;
      }

      if (p.kind === 'grain') {
        // Check auto gates (phase 0)
        if (p.phase === 0) {
          for (const g of level.gates) {
            if (g.type === 'auto' && Math.abs(p.x - g.x) < 32 && p.y >= g.y - 8 && p.y <= g.y + 12) {
              if (g.open) {
                p.phase = 1;
              } else {
                // Bounce lightly and wait / dissipate if jammed
                p.y = g.y - 8;
                p.vy = -25;
                p.vx += (Math.random() - 0.5) * 35;
                if (Math.random() < 0.04) {
                  particles.splice(i, 1);
                }
              }
            }
          }
        }

        // Check diverter gates (phase 1)
        if (p.phase === 1) {
          for (const g of level.gates) {
            if (g.type === 'diverter' && Math.abs(p.x - g.x) < 34 && p.y >= g.y - 12 && p.y <= g.y + 16) {
              p.phase = 2;
              p.vx = g.dir * (currentLevelIndex === 0 ? 185 : 135);
              p.vy = 110;
              p.x = g.x + g.dir * 8;
            }
          }
        }

        // Check silos
        let collected = false;
        for (const silo of level.silos) {
          if (p.y >= silo.y + 8 && p.x >= silo.x && p.x <= silo.x + silo.w) {
            if (silo.count < silo.target) {
              silo.count += 1;
              if (silo.count === silo.target && !silo.fullSounded) {
                silo.fullSounded = true;
                sound.playSiloFull();
                hudStatusText.textContent = `${silo.label} is full! Redirect remaining grain.`;
              } else if (Math.random() < 0.12) {
                sound.playGrainChime();
              }
            }
            particles.splice(i, 1);
            collected = true;
            break;
          }
        }
        if (collected) continue;

        if (p.y > WORLD_H + 20) {
          particles.splice(i, 1);
        }
      }
    }

    updateHUD();

    // Check level complete
    const allFull = level.silos.every(s => s.count >= s.target);
    if (allFull) {
      sound.playWin();
      const stored = level.silos.reduce((sum, s) => sum + s.target, 0);
      const timeBonus = Math.max(0, Math.round(600 - elapsedTime * 5));
      const levelScore = exactMatches * 150 + movesLeft * 100 + timeBonus + obstaclesCleared * 200;
      totalScoreAllLevels += levelScore;
      totalGrainAllLevels += stored;
      totalTimeAllLevels += elapsedTime;
      recordLevelCompletion(currentLevelIndex, levelScore);

        if (currentLevelIndex < 4) {
          saveUnlocked(currentLevelIndex + 1);
          mode = 'levelComplete';
          document.getElementById('completeTitle').textContent = `Level ${currentLevelIndex + 1} Complete`;
          document.getElementById('statGrain').textContent = String(stored);
          document.getElementById('statTime').textContent = formatTime(elapsedTime);
          const eff = Math.max(68, Math.min(99, Math.round(100 - waterUsed * 0.04)));
          document.getElementById('statEff').textContent = `${eff}%`;
          const scoreEl = document.getElementById('statScore');
          if (scoreEl) scoreEl.textContent = levelScore.toLocaleString();
          showOverlay(levelCompleteScreen);
        } else {
          mode = 'victory';
          document.getElementById('vicGrain').textContent = String(totalGrainAllLevels);
          document.getElementById('vicTime').textContent = formatTime(totalTimeAllLevels);
          document.getElementById('vicRating').textContent =
            totalTimeAllLevels < 110 ? 'Master Miller' : 'Keeper of the Weir';
          const vicScoreEl = document.getElementById('vicScore');
          if (vicScoreEl) vicScoreEl.textContent = totalScoreAllLevels.toLocaleString();
          showOverlay(victoryScreen);
        }
      }
    }

    // --- Rendering ---
    function drawGear(cx, cy, outerR, teeth, angle, color, rimColor) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const step = (Math.PI * 2) / teeth;
      for (let i = 0; i < teeth; i++) {
        const a0 = i * step;
        const a1 = a0 + step * 0.25;
        const a2 = a0 + step * 0.55;
        const a3 = a0 + step * 0.8;
        const innerR = outerR - 8;
        if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner spokes cutout ring
      ctx.fillStyle = '#17110c';
      ctx.beginPath();
      ctx.arc(0, 0, outerR * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Spokes
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      for (let i = 0; i < 4; i++) {
        const sa = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sa) * outerR * 0.5, Math.sin(sa) * outerR * 0.5);
        ctx.stroke();
      }

      // Center hub
      ctx.fillStyle = rimColor;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawWaterwheel(cx, cy, r, angle) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      // Outer wooden rim
      ctx.strokeStyle = '#3d2a1b';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#6b4c30';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.stroke();

      // Paddles & spokes
      const paddles = 12;
      for (let i = 0; i < paddles; i++) {
        const a = (i * Math.PI * 2) / paddles;
        ctx.save();
        ctx.rotate(a);
        ctx.strokeStyle = '#4a3320';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r + 6, 0);
        ctx.stroke();

        ctx.fillStyle = '#5d4128';
        ctx.fillRect(r - 4, -5, 16, 10);
        ctx.restore();
      }

      // Brass axle
      ctx.fillStyle = '#9c7336';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawBackgroundSilo(x, y, w, h, bandColor) {
      // Cylindrical body with warm-to-cool shading
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, '#1e1610');
      grad.addColorStop(0.28, '#382a1e');
      grad.addColorStop(0.6, '#2b2016');
      grad.addColorStop(1, '#140e0a');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Conical roof
      ctx.fillStyle = '#2c3d38';
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + w / 2, y - 42);
      ctx.lineTo(x + w + 10, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 179, 100, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Iron/brass hoop bands
      ctx.fillStyle = bandColor;
      for (let by = y + 28; by < y + h; by += 52) {
        ctx.fillRect(x, by, w, 5);
      }

      // Vertical seam highlight
      ctx.strokeStyle = 'rgba(255, 224, 160, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.3, y);
      ctx.lineTo(x + w * 0.3, y + h);
      ctx.stroke();
    }

    function drawWaterClock(t, flowFactor) {
      const cx = WORLD_W / 2;
      const topY = 48;
      const topW = 84;
      const topH = 56;
      const botY = 236;
      const botW = 92;
      const botH = 112;

      // 60-second cycle representing the passage of time
      const cycleSec = mode === 'playing' ? elapsedTime : t;
      const progress = (cycleSec % 60) / 60; // 0 -> 1

      ctx.save();
      // Connecting brass mounting frame
      ctx.strokeStyle = 'rgba(184, 138, 68, 0.28)';
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - 56, topY - 8, 112, botY + botH - topY + 20);

      // Vertical copper pipe between upper and lower vessels
      ctx.strokeStyle = '#2d4f49';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx, topY + topH);
      ctx.lineTo(cx, botY + 8);
      ctx.stroke();

      // Animated water stream pulses flowing down the pipe
      const streamSpeed = 55 + flowFactor * 35;
      const pulseY = (t * streamSpeed) % (botY - (topY + topH));
      ctx.fillStyle = 'rgba(130, 226, 248, 0.72)';
      for (let i = 0; i < 3; i++) {
        const py = topY + topH + ((pulseY + i * 42) % (botY - (topY + topH)));
        ctx.beginPath();
        ctx.ellipse(cx, py, 2.5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Upper reservoir vessel (draining slowly)
      const upFill = Math.max(0.08, 1 - progress);
      ctx.fillStyle = 'rgba(16, 26, 30, 0.55)';
      ctx.fillRect(cx - topW / 2, topY, topW, topH);
      const upH = (topH - 4) * upFill;
      const upGrad = ctx.createLinearGradient(0, topY + topH - upH, 0, topY + topH);
      upGrad.addColorStop(0, 'rgba(120, 218, 240, 0.65)');
      upGrad.addColorStop(1, 'rgba(38, 112, 130, 0.78)');
      ctx.fillStyle = upGrad;
      ctx.fillRect(cx - topW / 2 + 2, topY + topH - 2 - upH, topW - 4, upH);
      ctx.strokeStyle = 'rgba(224, 179, 100, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - topW / 2, topY, topW, topH);

      // Lower graduated vessel (filling with time)
      const lowFill = Math.max(0.06, progress);
      ctx.fillStyle = 'rgba(16, 26, 30, 0.6)';
      ctx.fillRect(cx - botW / 2, botY, botW, botH);
      const lowH = (botH - 4) * lowFill;
      const lowGrad = ctx.createLinearGradient(0, botY + botH - lowH, 0, botY + botH);
      lowGrad.addColorStop(0, 'rgba(138, 232, 250, 0.75)');
      lowGrad.addColorStop(1, 'rgba(30, 92, 110, 0.88)');
      ctx.fillStyle = lowGrad;
      ctx.fillRect(cx - botW / 2 + 2, botY + botH - 2 - lowH, botW - 4, lowH);

      // Surface wave shimmer on lower vessel
      const surfY = botY + botH - 2 - lowH;
      ctx.strokeStyle = 'rgba(220, 250, 255, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - botW / 2 + 4, surfY);
      ctx.lineTo(cx + botW / 2 - 4, surfY);
      ctx.stroke();

      // Vessel rim
      ctx.strokeStyle = 'rgba(224, 179, 100, 0.5)';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx - botW / 2, botY, botW, botH);

      // Roman numeral time graduations on right side
      const marks = ['XII', 'IX', 'VI', 'III'];
      ctx.fillStyle = 'rgba(240, 210, 145, 0.55)';
      ctx.font = 'bold 9px Georgia, serif';
      ctx.textAlign = 'left';
      marks.forEach((lbl, idx) => {
        const my = botY + 14 + idx * ((botH - 24) / 3);
        ctx.fillRect(cx + botW / 2 - 8, my - 1, 8, 1.5);
        ctx.fillText(lbl, cx + botW / 2 + 6, my + 2);
      });

      // Floating brass pointer following water level
      ctx.fillStyle = '#f0c25c';
      ctx.beginPath();
      ctx.moveTo(cx - botW / 2 - 10, surfY - 5);
      ctx.lineTo(cx - botW / 2 - 1, surfY);
      ctx.lineTo(cx - botW / 2 - 10, surfY + 5);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    function drawGrainElevator(x1, y1, x2, y2, t, flowFactor, flip) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const beltW = 18;
      const wheelR = 13;
      const speed = 34 * flowFactor;
      const offset = (t * speed) % 36;

      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(angle);

      // Structural timber backing
      ctx.fillStyle = 'rgba(26, 18, 12, 0.72)';
      ctx.fillRect(0, -beltW / 2 - 4, len, beltW + 8);
      ctx.strokeStyle = 'rgba(184, 138, 68, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0, -beltW / 2 - 4, len, beltW + 8);

      // Moving conveyor belt edges
      ctx.strokeStyle = '#3b2c1f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -beltW / 2 + 2);
      ctx.lineTo(len, -beltW / 2 + 2);
      ctx.moveTo(0, beltW / 2 - 2);
      ctx.lineTo(len, beltW / 2 - 2);
      ctx.stroke();

      // Animated grain buckets moving upward along the belt
      const bucketCount = Math.floor(len / 36);
      for (let i = 0; i <= bucketCount; i++) {
        const bx = (i * 36 + offset) % len;
        // Bucket slat
        ctx.fillStyle = '#8c6632';
        ctx.fillRect(bx - 2, -beltW / 2 + 1, 5, beltW - 2);
        // Golden grain mound riding each bucket
        ctx.fillStyle = '#f0c25c';
        ctx.beginPath();
        ctx.arc(bx + 4, flip ? 3 : -3, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff0b8';
        ctx.beginPath();
        ctx.arc(bx + 3, flip ? 2 : -4, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rotating pulley wheels at both ends
      [0, len].forEach(wx => {
        ctx.save();
        ctx.translate(wx, 0);
        ctx.rotate((t * flowFactor) * 1.9);
        ctx.fillStyle = '#5c4120';
        ctx.beginPath();
        ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e0b364';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.strokeStyle = '#1d140c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-wheelR + 2, 0);
        ctx.lineTo(wheelR - 2, 0);
        ctx.moveTo(0, -wheelR + 2);
        ctx.lineTo(0, wheelR - 2);
        ctx.stroke();
        ctx.restore();
      });

      ctx.restore();
    }

    function drawBackground() {
      const t = performance.now() / 1000;

      // Water system flow factor controls gear & waterwheel rotation speed
      const siphonPower = level && level.siphons
        ? level.siphons.reduce((sum, s) => sum + s.rate, 0)
        : 0;
      const activeBasins = level && level.basins
        ? level.basins.filter(b => b.active).length
        : 0;
      const flowFactor = mode === 'playing'
        ? 0.35 + siphonPower * 0.55 + activeBasins * 0.45
        : 0.9;

      // 1. Deep stone-and-timber granary interior gradient
      const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      bg.addColorStop(0, '#231a12');
      bg.addColorStop(0.45, '#19120d');
      bg.addColorStop(1, '#100b08');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // 2. Arched clerestory windows glowing with golden-hour sky
      const winPositions = [260, 600, 940];
      for (const wx of winPositions) {
        const wg = ctx.createLinearGradient(wx, 10, wx, 170);
        wg.addColorStop(0, 'rgba(248, 206, 128, 0.28)');
        wg.addColorStop(0.55, 'rgba(184, 138, 68, 0.12)');
        wg.addColorStop(1, 'rgba(35, 26, 18, 0.02)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(wx, 95, 58, Math.PI, 0);
        ctx.lineTo(wx + 58, 175);
        ctx.lineTo(wx - 58, 175);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(224, 179, 100, 0.22)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Window mullions
        ctx.strokeStyle = 'rgba(24, 18, 12, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(wx, 37);
        ctx.lineTo(wx, 175);
        ctx.moveTo(wx - 58, 105);
        ctx.lineTo(wx + 58, 105);
        ctx.stroke();
      }

      // 3. Large background grain silos (with ambient depth)
      drawBackgroundSilo(130, 120, 118, 530, 'rgba(122, 87, 36, 0.45)');
      drawBackgroundSilo(410, 90, 132, 560, 'rgba(77, 138, 126, 0.4)');
      drawBackgroundSilo(660, 105, 126, 545, 'rgba(122, 87, 36, 0.45)');
      drawBackgroundSilo(955, 125, 115, 525, 'rgba(77, 138, 126, 0.4)');

      // 4. Animated ancient water clock in the center background
      drawWaterClock(t, flowFactor);

      // 5. Animated background machinery (gears & waterwheel respond to water flow)
      const gearT = t * flowFactor;
      drawGear(335, 285, 42, 14, gearT * 0.42, '#382a1e', '#7a5724');
      drawGear(388, 326, 28, 10, -gearT * 0.6, '#2d3f3b', '#5d9e90');
      drawGear(865, 280, 44, 14, -gearT * 0.36, '#382a1e', '#7a5724');
      drawGear(812, 322, 26, 9, gearT * 0.54, '#2d3f3b', '#5d9e90');

      // Slow timber waterwheels in lower background
      drawWaterwheel(120, 565, 68, gearT * 0.48);
      drawWaterwheel(1080, 565, 62, -gearT * 0.44);

      // 5b. Animated grain elevator conveyor belts feeding the upper terrace
      drawGrainElevator(285, 625, 365, 130, t, flowFactor, false);
      drawGrainElevator(915, 625, 835, 130, t, flowFactor, true);

      // 5. Mechanical verdigris copper pipes running across terraces
      ctx.save();
      ctx.strokeStyle = '#2d4f49';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(40, 175);
      ctx.lineTo(1160, 175);
      ctx.moveTo(40, 392);
      ctx.lineTo(280, 392);
      ctx.moveTo(920, 392);
      ctx.lineTo(1160, 392);
      ctx.stroke();

      // Pipe flange highlights
      ctx.fillStyle = '#4d8a7e';
      for (let px = 120; px <= 1080; px += 160) {
        ctx.fillRect(px - 3, 167, 6, 16);
      }
      ctx.restore();

      // 6. Flowing water channels along the bottom terrace edge
      const channelY = 636;
      const wGrad = ctx.createLinearGradient(0, channelY, 0, channelY + 14);
      wGrad.addColorStop(0, 'rgba(88, 180, 201, 0.55)');
      wGrad.addColorStop(1, 'rgba(30, 82, 96, 0.85)');
      ctx.fillStyle = wGrad;
      ctx.fillRect(60, channelY, 1080, 14);

      // Animated water ripples in the channel
      ctx.strokeStyle = 'rgba(200, 244, 255, 0.45)';
      ctx.lineWidth = 2;
      const rippleOffset = (t * 65) % 80;
      for (let rx = 60 + rippleOffset; rx < 1130; rx += 80) {
        ctx.beginPath();
        ctx.moveTo(rx, channelY + 4);
        ctx.lineTo(rx + 26, channelY + 4);
        ctx.moveTo(rx - 18, channelY + 9);
        ctx.lineTo(rx + 8, channelY + 9);
        ctx.stroke();
      }

      // 7. Diagonal volumetric sunbeams
      ctx.save();
      const beam = ctx.createLinearGradient(280, 0, 740, WORLD_H);
      beam.addColorStop(0, 'rgba(245, 205, 128, 0.11)');
      beam.addColorStop(0.55, 'rgba(240, 194, 92, 0.035)');
      beam.addColorStop(1, 'rgba(240, 194, 92, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(200, 0);
      ctx.lineTo(520, 0);
      ctx.lineTo(940, WORLD_H);
      ctx.lineTo(410, WORLD_H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 8. Vertical structural timber pillars with shadow depth
      [90, 320, 880, 1110].forEach(x => {
        // Cast shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(x + 8, 0, 14, WORLD_H);
        // Timber beam
        const pGrad = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
        pGrad.addColorStop(0, '#1d140e');
        pGrad.addColorStop(0.5, '#332418');
        pGrad.addColorStop(1, '#16100b');
        ctx.fillStyle = pGrad;
        ctx.fillRect(x - 10, 0, 20, WORLD_H);
        ctx.strokeStyle = 'rgba(224, 179, 100, 0.12)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x - 10, 0, 20, WORLD_H);
      });

      // 9. Wooden terraced platforms with drop shadows and brass rails
      for (const terr of level.terraces) {
        // Ambient shadow beneath terrace
        const sh = ctx.createLinearGradient(0, terr.y + terr.h, 0, terr.y + terr.h + 18);
        sh.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
        sh.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = sh;
        ctx.fillRect(terr.x, terr.y + terr.h, terr.w, 18);

        // Timber decking
        const grad = ctx.createLinearGradient(0, terr.y, 0, terr.y + terr.h);
        grad.addColorStop(0, '#5a412c');
        grad.addColorStop(1, '#2b1e14');
        ctx.fillStyle = grad;
        ctx.fillRect(terr.x, terr.y, terr.w, terr.h);
        ctx.strokeStyle = 'rgba(224, 179, 100, 0.32)';
        ctx.lineWidth = 1;
        ctx.strokeRect(terr.x, terr.y, terr.w, terr.h);
      }

      // 10. Floating golden dust motes
      for (const d of dustMotes) {
        ctx.fillStyle = `rgba(248, 224, 168, ${d.alpha})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawChutes() {
      for (const c of level.chutes) {
        ctx.save();
        ctx.lineCap = 'round';
        // Outer timber rail
        ctx.strokeStyle = '#3b291a';
        ctx.lineWidth = 24;
        ctx.beginPath();
        ctx.moveTo(c.x1, c.y1);
        ctx.lineTo(c.x2, c.y2);
        ctx.stroke();
        // Inner recessed channel
        ctx.strokeStyle = '#1b130d';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(c.x1, c.y1);
        ctx.lineTo(c.x2, c.y2);
        ctx.stroke();
        // Brass highlight edge
        ctx.strokeStyle = 'rgba(224, 179, 100, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.x1, c.y1);
        ctx.lineTo(c.x2, c.y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawLinkages() {
      // Draw iron linkage rods connecting each clepsydra basin to its auto gate
      for (const b of level.basins) {
        const g = level.gates.find(gt => gt.id === b.linkedGate);
        if (!g) continue;
        const drop = b.active ? 16 : 0;
        ctx.save();
        ctx.strokeStyle = b.active ? '#58b4c9' : 'rgba(184, 138, 68, 0.5)';
        ctx.lineWidth = b.active ? 3 : 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + drop + 22);
        ctx.lineTo(b.x, g.y);
        ctx.lineTo(g.x, g.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawSiphons() {
      const nowSec = performance.now() / 1000;
      for (const s of level.siphons) {
        const isHover = hoveredItem && hoveredItem.kind === 'siphon' && hoveredItem.obj === s;
        // Transparent glass-and-copper siphon pipe
        ctx.fillStyle = 'rgba(20, 42, 48, 0.72)';
        ctx.fillRect(s.x - 8, 20, 16, s.pipeEndY - 20);
        ctx.strokeStyle = '#4d8a7e';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(s.x - 8, 20, 16, s.pipeEndY - 20);

        // Flowing water stream & droplets inside the transparent pipe
        if (s.rate > 0) {
          const streamAlpha = s.rate === 1 ? 0.55 : 0.85;
          const sg = ctx.createLinearGradient(s.x - 6, 0, s.x + 6, 0);
          sg.addColorStop(0, `rgba(60, 165, 190, ${streamAlpha})`);
          sg.addColorStop(0.5, `rgba(170, 240, 255, ${streamAlpha})`);
          sg.addColorStop(1, `rgba(45, 130, 155, ${streamAlpha})`);
          ctx.fillStyle = sg;
          ctx.fillRect(s.x - 5, 22, 10, s.pipeEndY - 24);

          const flowSpeed = s.rate === 1 ? 75 : 175;
          const pipeLen = s.pipeEndY - 24;
          const offset = (nowSec * flowSpeed) % 28;
          ctx.fillStyle = 'rgba(230, 252, 255, 0.8)';
          for (let py = 24 + offset; py < s.pipeEndY - 4; py += 28) {
            ctx.beginPath();
            ctx.ellipse(s.x, py, 2.5, 5.5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Specular glass highlight
        ctx.strokeStyle = 'rgba(220, 248, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s.x - 4, 22);
        ctx.lineTo(s.x - 4, s.pipeEndY - 4);
        ctx.stroke();

        // Nozzle tip
        ctx.fillStyle = '#315952';
        ctx.fillRect(s.x - 10, s.pipeEndY - 8, 20, 10);

        // Valve wheel (interactive)
        ctx.save();
        ctx.translate(s.x, s.y);
        if (isHover) {
          ctx.shadowColor = '#58b4c9';
          ctx.shadowBlur = 18;
        }
        ctx.fillStyle = s.rate === 0 ? '#5c4328' : s.rate === 1 ? '#4d8a7e' : '#58b4c9';
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isHover ? '#ffffff' : '#e0b364';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Valve spokes
        const rot = s.rate * (Math.PI / 3);
        ctx.rotate(rot);
        ctx.strokeStyle = '#18120c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(18, 0);
        ctx.moveTo(0, -18);
        ctx.lineTo(0, 18);
        ctx.stroke();
        ctx.restore();

        // Label & status
        ctx.fillStyle = '#f4ead8';
        ctx.font = 'bold 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(s.label, s.x, s.y - 36);
        ctx.fillStyle = s.rate === 0 ? '#b8a88f' : '#58b4c9';
        ctx.font = '10px Segoe UI, sans-serif';
        ctx.fillText(s.rate === 0 ? 'OFF (click)' : s.rate === 1 ? 'SLOW' : 'FAST', s.x, s.y + 42);
      }
    }

    function drawBasins() {
      for (const b of level.basins) {
        const drop = b.active ? 16 : 0;
        const topY = b.y + drop;

        // Suspension chains
        ctx.strokeStyle = '#7a5724';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(b.x - b.w / 2 + 10, 220);
        ctx.lineTo(b.x - b.w / 2 + 10, topY);
        ctx.moveTo(b.x + b.w / 2 - 10, 220);
        ctx.lineTo(b.x + b.w / 2 - 10, topY);
        ctx.stroke();

        // Basin glass/brass body
        ctx.fillStyle = 'rgba(20, 32, 36, 0.85)';
        ctx.fillRect(b.x - b.w / 2, topY, b.w, b.h);

        // Water fill inside basin
        const ratio = b.water / b.maxWater;
        const fillH = Math.max(0, (b.h - 4) * ratio);
        const wg = ctx.createLinearGradient(0, topY + b.h - fillH, 0, topY + b.h);
        wg.addColorStop(0, '#72d1e6');
        wg.addColorStop(1, '#2f7e91');
        ctx.fillStyle = wg;
        ctx.fillRect(b.x - b.w / 2 + 2, topY + b.h - 2 - fillH, b.w - 4, fillH);

        // Threshold line
        const thY = topY + b.h - 2 - (b.h - 4) * (b.threshold / b.maxWater);
        ctx.strokeStyle = b.active ? '#f0c25c' : 'rgba(240, 194, 92, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(b.x - b.w / 2, thY);
        ctx.lineTo(b.x + b.w / 2, thY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Outer rim
        ctx.strokeStyle = b.active ? '#58b4c9' : '#b88a44';
        ctx.lineWidth = 3;
        ctx.strokeRect(b.x - b.w / 2, topY, b.w, b.h);

        // Label
        ctx.fillStyle = '#f4ead8';
        ctx.font = 'bold 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x, topY + b.h + 16);
        ctx.fillStyle = b.active ? '#72d1e6' : '#b8a88f';
        ctx.font = '10px Segoe UI, sans-serif';
        ctx.fillText(`${Math.round(b.water)}% ${b.active ? '• GATE OPEN' : ''}`, b.x, topY + b.h + 30);
      }
    }

    function drawHoppers() {
      for (const h of level.hoppers) {
        const isHover = hoveredItem && hoveredItem.kind === 'hopper' && hoveredItem.obj === h;
        const phase = h.augerPhase || 0;
        ctx.save();

        if (h.clogged) {
          ctx.shadowColor = '#e0533c';
          ctx.shadowBlur = isHover ? 24 : 14;
        }

        // Hopper funnel body
        ctx.fillStyle = h.clogged ? '#6b2c22' : '#7a5724';
        ctx.beginPath();
        ctx.moveTo(h.x - 42, h.y - 30);
        ctx.lineTo(h.x + 42, h.y - 30);
        ctx.lineTo(h.x + 14, h.y + 28);
        ctx.lineTo(h.x - 14, h.y + 28);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = h.clogged ? (isHover ? '#ffffff' : '#ff8a70') : '#e0b364';
        ctx.lineWidth = h.clogged ? 3 : 2;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Rotating helical auger screw shaft visible inside the hopper throat
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(h.x - 36, h.y - 26);
        ctx.lineTo(h.x + 36, h.y - 26);
        ctx.lineTo(h.x + 12, h.y + 24);
        ctx.lineTo(h.x - 12, h.y + 24);
        ctx.closePath();
        ctx.clip();

        ctx.strokeStyle = h.clogged ? '#f29b88' : '#e8c16b';
        ctx.lineWidth = 3.2;
        const screwOffset = (phase * 7) % 14;
        for (let sy = h.y - 30 + screwOffset; sy < h.y + 30; sy += 14) {
          ctx.beginPath();
          ctx.moveTo(h.x - 24, sy - 4);
          ctx.lineTo(h.x + 24, sy + 4);
          ctx.stroke();
        }
        // Central auger axle
        ctx.fillStyle = '#2d2016';
        ctx.fillRect(h.x - 4, h.y - 28, 8, 56);
        ctx.restore();

        // Grain mound at top
        ctx.fillStyle = '#f0c25c';
        ctx.fillRect(h.x - 36, h.y - 35, 72, 6);

        ctx.fillStyle = h.clogged ? '#ff9c8a' : '#f4ead8';
        ctx.font = 'bold 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(h.clogged ? 'CLOGGED (CLICK)' : h.label, h.x, h.y - 44);

        // Pulsing warning animation ring & badge when clogged
        if (h.clogged) {
          const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
          ctx.strokeStyle = `rgba(255, 110, 82, ${0.4 + 0.55 * pulse})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(h.x, h.y, 44 + pulse * 10, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#e0533c';
          ctx.beginPath();
          ctx.arc(h.x + 36, h.y - 24, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff5e6';
          ctx.font = 'bold 13px Segoe UI, sans-serif';
          ctx.fillText('!', h.x + 36, h.y - 19);
        }

        ctx.restore();
      }
    }

    function drawGates() {
      for (const g of level.gates) {
        const isHover = hoveredItem && hoveredItem.kind === 'gate' && hoveredItem.obj === g;
        ctx.save();
        ctx.translate(g.x, g.y);

        if (g.type === 'auto') {
          // Horizontal sliding brass gate
          ctx.fillStyle = g.open ? '#4d8a7e' : '#8c3b2f';
          ctx.fillRect(-30, -9, g.open ? 12 : 60, 18);
          ctx.strokeStyle = g.open ? '#72d1e6' : '#e0b364';
          ctx.lineWidth = 2;
          ctx.strokeRect(-30, -9, 60, 18);

          ctx.fillStyle = g.open ? '#72d1e6' : '#e89588';
          ctx.font = 'bold 10px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(g.open ? 'OPEN' : 'LOCKED', 0, -16);
        } else if (g.type === 'diverter') {
          if (isHover) {
            ctx.shadowColor = '#f0c25c';
            ctx.shadowBlur = 16;
          }
          // Circular brass housing
          ctx.fillStyle = '#3b2b1d';
          ctx.beginPath();
          ctx.arc(0, 0, 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isHover ? '#ffffff' : '#e0b364';
          ctx.lineWidth = 3;
          ctx.stroke();

          // Directional vane arrow
          ctx.strokeStyle = '#f0c25c';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, -12);
          ctx.lineTo(g.dir * 16, 12);
          ctx.stroke();

          ctx.fillStyle = '#f4ead8';
          ctx.font = 'bold 10px Segoe UI, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(g.dir < 0 ? '← LEFT' : 'RIGHT →', 0, 42);
        }
        ctx.restore();
      }
    }

    function drawSilos() {
      for (const s of level.silos) {
        const ratio = Math.min(1, s.count / s.target);
        const isFull = s.count >= s.target;

        // Silo chamber
        ctx.fillStyle = 'rgba(20, 15, 11, 0.9)';
        ctx.fillRect(s.x, s.y, s.w, s.h);

        // Grain pile inside silo
        const fillH = Math.max(0, (s.h - 4) * ratio);
        const gg = ctx.createLinearGradient(0, s.y + s.h - fillH, 0, s.y + s.h);
        gg.addColorStop(0, '#f8d57e');
        gg.addColorStop(1, '#c98e2d');
        ctx.fillStyle = gg;
        ctx.fillRect(s.x + 2, s.y + s.h - 2 - fillH, s.w - 4, fillH);

        // Frame
        ctx.strokeStyle = isFull ? '#f0c25c' : '#8a6633';
        ctx.lineWidth = isFull ? 4 : 3;
        ctx.strokeRect(s.x, s.y, s.w, s.h);

        // Text gauge
        ctx.fillStyle = '#f4ead8';
        ctx.font = 'bold 13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(s.label, s.x + s.w / 2, s.y + s.h / 2 - 4);
        ctx.fillStyle = isFull ? '#fff3c4' : '#f0c25c';
        ctx.font = 'bold 14px Segoe UI, sans-serif';
        ctx.fillText(`${Math.min(s.count, s.target)} / ${s.target}`, s.x + s.w / 2, s.y + s.h / 2 + 16);
      }
    }

    function drawParticles() {
      for (const p of particles) {
        if (p.kind === 'water') {
          ctx.fillStyle = '#72d1e6';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * 0.78, p.r * 1.15, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'splash') {
          const alpha = Math.max(0, p.life / p.maxLife);
          ctx.fillStyle = `rgba(195, 244, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (0.6 + 0.4 * alpha), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'grain') {
          ctx.fillStyle = '#f0c25c';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function render() {
      ctx.save();
      ctx.fillStyle = '#0e0a07';
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

      ctx.translate(viewOffsetX, viewOffsetY);
      ctx.scale(viewScale, viewScale);

      drawBackground();
      drawLinkages();
      drawChutes();
      drawHoppers();
      drawBasins();
      drawSiphons();
      drawGates();
      drawSilos();
      drawParticles();

      ctx.restore();
    }

    // --- Main Loop ---
    let lastTime = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (mode !== 'paused') {
        updateSimulation(dt);
        render();
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }) ();
