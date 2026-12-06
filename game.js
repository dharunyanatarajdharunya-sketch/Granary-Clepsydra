// G1315: Granary Clepsydra — 2D HTML5 Canvas Simulation Engine

(() => {
  const CANVAS_W = 1200;
  const CANVAS_H = 720;

  // Clepsydra & chute vertical geometry
  const GEO = {
    nozzleY: 148,
    glassTop: 158,
    glassH: 190,
    glassW: 112,
    waterTop: 166,
    waterBottom: 342, // fillable height = 176
    waterRange: 176,
    gateY: 368,
    gateH: 36,
    augerY: 456,
    augerW: 76,
    augerH: 34,
    vesselY: 512,
    vesselW: 148,
    vesselH: 126,
    vesselMouthY: 518,
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function rectsOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function drawBrassPanel(ctx, x, y, w, h, fill = "#231912", border = "#8b6434", radius = 8) {
    drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = border;
    ctx.stroke();

    // Inner bevel highlight
    drawRoundedRect(ctx, x + 2, y + 2, w - 4, h - 4, Math.max(2, radius - 2));
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255, 224, 166, 0.12)";
    ctx.stroke();
  }

  class GranaryClepsydraGame {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.audio = new SoundEngine();

      this.state = "TITLE"; // TITLE | PLAYING | STAGE_CLEAR | GAME_OVER | VICTORY
      this.levelIndex = 0;
      this.showHelp = false;

      // Simulation state variables
      this.movesRemaining = 0;
      this.integrity = 0;
      this.maxIntegrity = 3;
      this.timeRemaining = null;
      this.elapsedTime = 0;
      this.exactRefunds = 0;
      this.totalShots = 0;
      this.failReason = "";
      this.failDetail = "";

      this.activeLaneIndex = 0;
      this.lanes = [];
      this.waterDrops = [];
      this.grainCharges = [];
      this.particles = [];
      this.floatingTexts = [];
      this.ambientMotes = [];

      this.shakeTimer = 0;
      this.moveFlashTimer = 0;
      this.moveFlashText = "";
      this.moveFlashColor = "#6ee7b7";

      this.hoverButtonId = null;
      this.buttons = [];
      this.lastTimestamp = 0;

      this._initAmbientMotes();
      this.loadLevel(0, true);
      this._bindEvents();
      requestAnimationFrame((ts) => this._loop(ts));
    }

    _initAmbientMotes() {
      this.ambientMotes = [];
      for (let i = 0; i < 38; i++) {
        this.ambientMotes.push({
          x: Math.random() * CANVAS_W,
          y: 75 + Math.random() * 580,
          r: 1 + Math.random() * 1.8,
          vx: -6 + Math.random() * 12,
          vy: 4 + Math.random() * 10,
          alpha: 0.12 + Math.random() * 0.25,
        });
      }
    }

    loadLevel(idx, keepTitle = false) {
      this.levelIndex = clamp(idx, 0, LEVELS.length - 1);
      const cfg = LEVELS[this.levelIndex];

      this.movesRemaining = cfg.moveBudget;
      this.integrity = cfg.maxIntegrity;
      this.maxIntegrity = cfg.maxIntegrity;
      this.timeRemaining = cfg.timeLimit;
      this.elapsedTime = 0;
      this.exactRefunds = 0;
      this.totalShots = 0;
      this.failReason = "";
      this.failDetail = "";
      this.activeLaneIndex = 0;
      this.shakeTimer = 0;
      this.moveFlashTimer = 0;

      this.waterDrops = [];
      this.grainCharges = [];
      this.particles = [];
      this.floatingTexts = [];

      this.lanes = cfg.lanes.map((lCfg) => {
        const firstTarget = lCfg.targets[0];
        return {
          id: lCfg.id,
          name: lCfg.name,
          x: lCfg.x,
          waterLevel: lCfg.initialWater,
          rateIndex: lCfg.initialRateIndex,
          targets: lCfg.targets,
          currentTargetIdx: 0,
          completedLocks: [],
          dripAccum: 0,
          ripplePhase: 0,
          rippleStrength: 0,
          gateOpenTimer: 0,
          gateCooldown: 0,
          overflowFlash: 0,
          augerTrackHalf: lCfg.augerTrackHalf,
          auger: {
            x: firstTarget.augerActive
              ? lCfg.x + lCfg.augerStartDir * (lCfg.augerTrackHalf * 0.72)
              : lCfg.x - lCfg.augerTrackHalf,
            y: GEO.augerY,
            w: GEO.augerW,
            h: GEO.augerH,
            dir: lCfg.augerStartDir,
            rotAngle: 0,
            jamFlash: 0,
            wakeFlash: 0,
          },
        };
      });

      if (!keepTitle) {
        this.state = "PLAYING";
      }
      this._rebuildButtons();
    }

    startGame(levelIdx = 0) {
      this.audio.unlock();
      this.showHelp = false;
      this.loadLevel(levelIdx, false);
    }

    instantRestart() {
      this.audio.unlock();
      this.showHelp = false;
      this.loadLevel(this.levelIndex, false);
    }

    _getCurrentTarget(lane) {
      if (lane.currentTargetIdx >= lane.targets.length) return null;
      return lane.targets[lane.currentTargetIdx];
    }

    _isLaneFinished(lane) {
      return lane.currentTargetIdx >= lane.targets.length;
    }

    _getMatchQuality(lane, target) {
      const diff = Math.abs(lane.waterLevel - target.level);
      if (diff <= target.exactTol) return "EXACT";
      if (diff <= target.nearTol) return "NEAR";
      return "MISS";
    }

    _spendMove(label = "-1 MOVE") {
      this.movesRemaining = Math.max(0, this.movesRemaining - 1);
      this.moveFlashTimer = 0.65;
      this.moveFlashText = label;
      this.moveFlashColor = "#f59e0b";
    }

    _refundMove() {
      this.movesRemaining += 1;
      this.exactRefunds += 1;
      this.moveFlashTimer = 1.05;
      this.moveFlashText = "+1 REFUND!";
      this.moveFlashColor = "#4ade80";
    }

    setLaneValve(laneIdx, rateIndex) {
      if (this.state !== "PLAYING" || this.showHelp) return;
      const lane = this.lanes[laneIdx];
      if (!lane || this._isLaneFinished(lane)) return;
      if (lane.rateIndex === rateIndex) return;
      if (this.movesRemaining <= 0) {
        this._checkEndConditions();
        return;
      }

      this.activeLaneIndex = laneIdx;
      lane.rateIndex = clamp(rateIndex, 0, VALVE_SETTINGS.length - 1);
      this._spendMove("-1");
      const setting = VALVE_SETTINGS[lane.rateIndex];
      this.audio.playValve(setting.rate);
      this._spawnFloatingText(
        lane.x - 114,
        150,
        `${setting.label} (-1 MOVE)`,
        setting.color
      );
      this._checkEndConditions();
    }

    stepLaneValve(laneIdx, delta) {
      const lane = this.lanes[laneIdx];
      if (!lane) return;
      const next = clamp(lane.rateIndex + delta, 0, VALVE_SETTINGS.length - 1);
      this.setLaneValve(laneIdx, next);
    }

    openLaneGate(laneIdx) {
      if (this.state !== "PLAYING" || this.showHelp) return;
      const lane = this.lanes[laneIdx];
      if (!lane || this._isLaneFinished(lane)) return;
      if (lane.gateCooldown > 0) return;
      if (this.grainCharges.some((c) => c.laneIdx === laneIdx && c.alive)) return;
      if (this.movesRemaining <= 0) {
        this._checkEndConditions();
        return;
      }

      const target = this._getCurrentTarget(lane);
      if (!target) return;

      this.activeLaneIndex = laneIdx;
      this._spendMove("-1");
      this.totalShots += 1;
      lane.gateOpenTimer = 0.28;
      lane.gateCooldown = 0.34;
      this.audio.playGateOpen();

      const quality = this._getMatchQuality(lane, target);
      const cfg = LEVELS[this.levelIndex];

      this.grainCharges.push({
        laneIdx,
        x: lane.x,
        y: GEO.gateY + 24,
        w: 24,
        h: 28,
        vy: cfg.chargeSpeed,
        quality,
        snapshotLevel: lane.waterLevel,
        targetLevel: target.level,
        alive: true,
        trailTimer: 0,
      });

      this._spawnFloatingText(lane.x, GEO.gateY - 12, "GATE OPEN (-1)", "#f3d08a");
    }

    _spawnParticles(x, y, count, color, speedMin = 40, speedMax = 150, gravity = 280) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 45,
          size: 2 + Math.random() * 3.5,
          color,
          life: 0.35 + Math.random() * 0.45,
          maxLife: 0.8,
          gravity,
        });
      }
    }

    _spawnFloatingText(x, y, text, color = "#fef08a", duration = 1.25) {
      this.floatingTexts.push({
        x,
        y,
        text,
        color,
        life: duration,
        maxLife: duration,
      });
    }

    _triggerLose(reason, detail) {
      if (this.state !== "PLAYING") return;
      this.state = "GAME_OVER";
      this.failReason = reason;
      this.failDetail = detail;
      this.audio.playGameOver();
      this._rebuildButtons();
    }

    _checkEndConditions() {
      if (this.state !== "PLAYING") return;

      // 1. Victory check: all lanes completed all targets
      const allDone = this.lanes.every((l) => this._isLaneFinished(l));
      if (allDone) {
        this.audio.playStageClear();
        this.state = this.levelIndex < LEVELS.length - 1 ? "STAGE_CLEAR" : "VICTORY";
        this._rebuildButtons();
        return;
      }

      // 2. Integrity collapse
      if (this.integrity <= 0) {
        this._triggerLose(
          "AUGER HOPPERS JAMMED",
          "Elevator integrity dropped to zero from auger collisions or water overflows."
        );
        return;
      }

      // 3. Shift clock expired
      if (this.timeRemaining !== null && this.timeRemaining <= 0) {
        this._triggerLose(
          "SHIFT TIMER EXPIRED",
          "The split-lane grain elevator shift clock ran out before all gates were locked."
        );
        return;
      }

      // 4. Move budget exhausted (only fail once no grain charges remain in mid-air)
      const activeCharges = this.grainCharges.some((c) => c.alive);
      if (this.movesRemaining <= 0 && !activeCharges) {
        this._triggerLose(
          "MOVE BUDGET EXHAUSTED",
          "No moves remaining to meter siphons or open gates. Exact matches refund +1 step!"
        );
      }
    }

    _loop(timestamp) {
      if (!this.lastTimestamp) this.lastTimestamp = timestamp;
      const dt = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000);
      this.lastTimestamp = timestamp;

      this.update(dt);
      this.render();
      requestAnimationFrame((ts) => this._loop(ts));
    }

    update(dt) {
      // Ambient grain dust motes drift in all states
      for (const m of this.ambientMotes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x < 0) m.x = CANVAS_W;
        if (m.x > CANVAS_W) m.x = 0;
        if (m.y > 655) m.y = 75;
      }

      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.moveFlashTimer > 0) this.moveFlashTimer = Math.max(0, this.moveFlashTimer - dt);

      // Particles & floating texts update even right after stage transitions
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.y -= 28 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      if (this.state !== "PLAYING" || this.showHelp) return;

      this.elapsedTime += dt;
      if (this.timeRemaining !== null) {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      }

      // Update each lane's clepsydra, siphon drips, and clogged auger hopper
      this.lanes.forEach((lane, laneIdx) => {
        if (lane.gateOpenTimer > 0) lane.gateOpenTimer = Math.max(0, lane.gateOpenTimer - dt);
        if (lane.gateCooldown > 0) lane.gateCooldown = Math.max(0, lane.gateCooldown - dt);
        if (lane.overflowFlash > 0) lane.overflowFlash = Math.max(0, lane.overflowFlash - dt);

        lane.ripplePhase += dt * 7.5;
        lane.rippleStrength = Math.max(0, lane.rippleStrength - dt * 0.8);

        const finished = this._isLaneFinished(lane);
        const setting = VALVE_SETTINGS[lane.rateIndex];

        if (!finished && setting.speed !== 0) {
          lane.waterLevel += setting.speed * dt;

          // Spawn water droplet sprites from siphon nozzle (or drain spout)
          if (setting.speed > 0) {
            lane.dripAccum += dt * (setting.rate * 4.5);
            while (lane.dripAccum >= 1) {
              lane.dripAccum -= 1;
              this.waterDrops.push({
                laneIdx,
                x: lane.x + (Math.random() - 0.5) * 8,
                y: GEO.nozzleY + 2,
                vy: 150 + setting.rate * 35,
                radius: 3.2 + setting.rate * 0.45,
                isDrain: false,
              });
            }
          } else {
            lane.dripAccum += dt * 7;
            while (lane.dripAccum >= 1) {
              lane.dripAccum -= 1;
              this.waterDrops.push({
                laneIdx,
                x: lane.x - 42 + (Math.random() - 0.5) * 4,
                y: GEO.glassTop + GEO.glassH + 4,
                vy: 140,
                radius: 3,
                isDrain: true,
              });
            }
          }

          // Check overflow (100%)
          if (lane.waterLevel >= 100) {
            lane.waterLevel = 12;
            lane.rateIndex = 1; // Auto-SHUT relief
            lane.overflowFlash = 0.9;
            this.integrity = Math.max(0, this.integrity - 1);
            this.shakeTimer = 0.28;
            this.audio.playOverflow();
            this._spawnParticles(lane.x + 58, GEO.waterTop + 4, 20, "#60a5fa", 60, 180, 320);
            this._spawnFloatingText(lane.x, GEO.glassTop - 10, "OVERFLOW FLUSH! -1 INTEGRITY", "#f87171", 1.5);
          }

          // Check empty clamp (0%)
          if (lane.waterLevel <= 0) {
            lane.waterLevel = 0;
            lane.rateIndex = 1; // Auto-SHUT
          }
        }

        // Update Clogged Auger Hopper sprite
        const target = this._getCurrentTarget(lane);
        const auger = lane.auger;
        if (auger.jamFlash > 0) auger.jamFlash = Math.max(0, auger.jamFlash - dt);
        if (auger.wakeFlash > 0) auger.wakeFlash = Math.max(0, auger.wakeFlash - dt);

        if (target && target.augerActive) {
          auger.x += auger.dir * target.augerSpeed * dt;
          auger.rotAngle += auger.dir * target.augerSpeed * dt * 0.085;

          const minX = lane.x - lane.augerTrackHalf;
          const maxX = lane.x + lane.augerTrackHalf;
          if (auger.x <= minX) {
            auger.x = minX;
            auger.dir = 1;
          } else if (auger.x >= maxX) {
            auger.x = maxX;
            auger.dir = -1;
          }
        }
      });

      // Update Water Droplet Sprites & Meniscus Collision
      for (let i = this.waterDrops.length - 1; i >= 0; i--) {
        const drop = this.waterDrops[i];
        drop.vy += 520 * dt;
        drop.y += drop.vy * dt;

        const lane = this.lanes[drop.laneIdx];
        if (drop.isDrain) {
          if (drop.y > GEO.gateY + 46) {
            this.waterDrops.splice(i, 1);
          }
          continue;
        }

        const meniscusY = GEO.waterBottom - (lane.waterLevel / 100) * GEO.waterRange;
        if (drop.y + drop.radius >= meniscusY) {
          lane.rippleStrength = Math.min(1, lane.rippleStrength + 0.25);
          this._spawnParticles(drop.x, meniscusY, 3, "#93c5fd", 18, 55, 180);
          if (Math.random() < 0.45) {
            this.audio.playDrip(lane.waterLevel);
          }
          this.waterDrops.splice(i, 1);
        }
      }

      // Update Falling Grain Charge Sprites & 2D Sprite Collisions
      for (let i = this.grainCharges.length - 1; i >= 0; i--) {
        const charge = this.grainCharges[i];
        charge.y += charge.vy * dt;
        charge.trailTimer += dt;
        if (charge.trailTimer >= 0.03) {
          charge.trailTimer = 0;
          this.particles.push({
            x: charge.x + (Math.random() - 0.5) * 10,
            y: charge.y - 10,
            vx: (Math.random() - 0.5) * 18,
            vy: -20 - Math.random() * 25,
            size: 2.4,
            color: charge.quality === "EXACT" ? "#fde047" : charge.quality === "NEAR" ? "#fb923c" : "#9ca3af",
            life: 0.25,
            maxLife: 0.25,
            gravity: 40,
          });
        }

        const lane = this.lanes[charge.laneIdx];
        const target = this._getCurrentTarget(lane);
        const auger = lane.auger;

        // 1) Check 2D AABB Collision with Clogged Auger Hopper Sprite
        if (target && target.augerActive) {
          const chargeBox = {
            x: charge.x - charge.w / 2,
            y: charge.y - charge.h / 2,
            w: charge.w,
            h: charge.h,
          };
          const augerBox = {
            x: auger.x - auger.w / 2 + 4, // slight horizontal grace
            y: auger.y - auger.h / 2 + 2,
            w: auger.w - 8,
            h: auger.h - 4,
          };

          if (rectsOverlap(chargeBox, augerBox)) {
            charge.alive = false;
            auger.jamFlash = 0.7;
            this.integrity = Math.max(0, this.integrity - 1);
            this.shakeTimer = 0.3;
            this.audio.playAugerJam();
            this._spawnParticles(charge.x, charge.y, 24, "#ef4444", 65, 210, 320);
            this._spawnParticles(charge.x, charge.y, 14, "#fbbf24", 45, 160, 260);
            this._spawnFloatingText(lane.x, auger.y - 26, "AUGER JAM! -1 INTEGRITY", "#f87171", 1.5);
            this.grainCharges.splice(i, 1);
            continue;
          }
        }

        // 2) Check Collision with Receiving Vessel Mouth
        if (charge.y + charge.h / 2 >= GEO.vesselMouthY) {
          charge.alive = false;
          this._resolveVesselDelivery(lane, charge);
          this.grainCharges.splice(i, 1);
        }
      }

      this._checkEndConditions();
    }

    _resolveVesselDelivery(lane, charge) {
      const target = this._getCurrentTarget(lane);
      if (!target) return;

      if (charge.quality === "EXACT") {
        lane.completedLocks.push({ level: target.level, quality: "EXACT" });
        lane.currentTargetIdx += 1;
        this._refundMove();
        this.audio.playExactMatch();
        this._spawnParticles(lane.x, GEO.vesselMouthY, 26, "#4ade80", 55, 195, 250);
        this._spawnParticles(lane.x, GEO.vesselMouthY, 18, "#fde047", 45, 155, 220);
        this._spawnFloatingText(lane.x, GEO.vesselY - 18, "EXACT MATCH! +1 MOVE REFUND", "#4ade80", 1.5);
      } else if (charge.quality === "NEAR") {
        lane.completedLocks.push({ level: target.level, quality: "NEAR" });
        lane.currentTargetIdx += 1;
        this.audio.playNearMatch();
        this._spawnParticles(lane.x, GEO.vesselMouthY, 18, "#f59e0b", 45, 145, 260);
        this._spawnFloatingText(lane.x, GEO.vesselY - 18, "NEAR LOCK (NO REFUND)", "#fbbf24", 1.4);
      } else {
        this.audio.playMiss();
        this._spawnParticles(lane.x, GEO.vesselMouthY, 14, "#9ca3af", 35, 110, 220);
        this._spawnFloatingText(lane.x, GEO.vesselY - 18, "MISALIGNED! CHAFF LOST", "#f87171", 1.4);
      }

      // Check if next target newly activates the clogged auger hopper
      const nextTarget = this._getCurrentTarget(lane);
      if (nextTarget && !target.augerActive && nextTarget.augerActive) {
        lane.auger.wakeFlash = 1.2;
        this._spawnParticles(lane.auger.x, lane.auger.y, 14, "#fb923c", 40, 120, 150);
        this._spawnFloatingText(lane.x, lane.auger.y - 32, "AUGER HOPPER CYCLING!", "#fb923c", 1.6);
      }

      // Auto-shut lane when all targets on this lane are done
      if (this._isLaneFinished(lane)) {
        lane.rateIndex = 1;
        this._spawnFloatingText(lane.x, GEO.glassTop - 16, `${lane.name} LOCKED!`, "#86efac", 1.6);
      }
    }

    // ==================== INPUT & UI BUTTONS ====================

    _getLaneMetrics() {
      if (this.lanes.length >= 3) {
        return {
          valveOffsetX: -138,
          valveW: 74,
          rightOffsetX: 60,
          rightW: 112,
          focusOffsetX: -146,
          focusW: 326,
        };
      }
      return {
        valveOffsetX: -154,
        valveW: 84,
        rightOffsetX: 70,
        rightW: 132,
        focusOffsetX: -166,
        focusW: 382,
      };
    }

    _rebuildButtons() {
      this.buttons = [];
      const lm = this._getLaneMetrics();

      // Persistent Top HUD Buttons
      this.buttons.push({
        id: "hud_stage1",
        x: 700,
        y: 16,
        w: 58,
        h: 36,
        action: () => this.startGame(0),
      });
      this.buttons.push({
        id: "hud_stage2",
        x: 764,
        y: 16,
        w: 58,
        h: 36,
        action: () => this.startGame(1),
      });
      this.buttons.push({
        id: "hud_stage3",
        x: 828,
        y: 16,
        w: 58,
        h: 36,
        action: () => this.startGame(2),
      });
      this.buttons.push({
        id: "hud_restart",
        x: 894,
        y: 16,
        w: 102,
        h: 36,
        action: () => this.instantRestart(),
      });
      this.buttons.push({
        id: "hud_help",
        x: 1004,
        y: 16,
        w: 74,
        h: 36,
        action: () => {
          this.showHelp = !this.showHelp;
          this._rebuildButtons();
        },
      });
      this.buttons.push({
        id: "hud_mute",
        x: 1086,
        y: 16,
        w: 96,
        h: 36,
        action: () => {
          this.audio.toggleMute();
        },
      });

      if (this.state === "PLAYING" && !this.showHelp) {
        // Per-lane interactive valve buttons & open gate levers
        this.lanes.forEach((lane, laneIdx) => {
          // Display valves top-to-bottom: 3x (idx 4) down to DRAIN (idx 0)
          for (let row = 0; row < VALVE_SETTINGS.length; row++) {
            const rateIdx = VALVE_SETTINGS.length - 1 - row;
            this.buttons.push({
              id: `lane_${laneIdx}_valve_${rateIdx}`,
              x: lane.x + lm.valveOffsetX,
              y: 160 + row * 38,
              w: lm.valveW,
              h: 32,
              action: () => this.setLaneValve(laneIdx, rateIdx),
            });
          }

          // Open Gate button on right
          this.buttons.push({
            id: `lane_${laneIdx}_gate_btn`,
            x: lane.x + lm.rightOffsetX,
            y: 326,
            w: lm.rightW,
            h: 58,
            action: () => this.openLaneGate(laneIdx),
          });

          // Clicking directly on the sluice gate also opens it
          this.buttons.push({
            id: `lane_${laneIdx}_gate_chute`,
            x: lane.x - 42,
            y: GEO.gateY - 12,
            w: 84,
            h: 52,
            action: () => this.openLaneGate(laneIdx),
          });

          // Clicking the clepsydra column focuses the lane
          this.buttons.push({
            id: `lane_${laneIdx}_focus`,
            x: lane.x - 62,
            y: GEO.glassTop,
            w: 124,
            h: GEO.glassH,
            action: () => {
              this.activeLaneIndex = laneIdx;
            },
          });
        });
      }

      if (this.showHelp) {
        this.buttons.push({
          id: "help_close",
          x: 490,
          y: 552,
          w: 220,
          h: 46,
          action: () => {
            this.showHelp = false;
            this._rebuildButtons();
          },
        });
      }

      if (this.state === "TITLE") {
        this.buttons.push({
          id: "title_start_1",
          x: 288,
          y: 486,
          w: 210,
          h: 50,
          action: () => this.startGame(0),
        });
        this.buttons.push({
          id: "title_start_2",
          x: 514,
          y: 486,
          w: 172,
          h: 50,
          action: () => this.startGame(1),
        });
        this.buttons.push({
          id: "title_start_3",
          x: 702,
          y: 486,
          w: 210,
          h: 50,
          action: () => this.startGame(2),
        });
      } else if (this.state === "STAGE_CLEAR") {
        this.buttons.push({
          id: "clear_next",
          x: 372,
          y: 472,
          w: 248,
          h: 48,
          action: () => this.startGame(this.levelIndex + 1),
        });
        this.buttons.push({
          id: "clear_replay",
          x: 634,
          y: 472,
          w: 194,
          h: 48,
          action: () => this.instantRestart(),
        });
      } else if (this.state === "GAME_OVER") {
        this.buttons.push({
          id: "over_retry",
          x: 420,
          y: 464,
          w: 220,
          h: 48,
          action: () => this.instantRestart(),
        });
        this.buttons.push({
          id: "over_stage1",
          x: 656,
          y: 464,
          w: 144,
          h: 48,
          action: () => this.startGame(0),
        });
      } else if (this.state === "VICTORY") {
        this.buttons.push({
          id: "win_replay3",
          x: 392,
          y: 476,
          w: 204,
          h: 48,
          action: () => this.instantRestart(),
        });
        this.buttons.push({
          id: "win_stage1",
          x: 612,
          y: 476,
          w: 196,
          h: 48,
          action: () => this.startGame(0),
        });
      }
    }

    _canvasCoords(e) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = CANVAS_W / rect.width;
      const scaleY = CANVAS_H / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    }

    _bindEvents() {
      this.canvas.addEventListener("mousemove", (e) => {
        const pt = this._canvasCoords(e);
        this.hoverButtonId = null;
        for (let i = this.buttons.length - 1; i >= 0; i--) {
          const b = this.buttons[i];
          if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
            this.hoverButtonId = b.id;
            break;
          }
        }
      });

      this.canvas.addEventListener("mousedown", (e) => {
        this.audio.unlock();
        const pt = this._canvasCoords(e);
        for (let i = this.buttons.length - 1; i >= 0; i--) {
          const b = this.buttons[i];
          if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
            b.action();
            return;
          }
        }
      });

      window.addEventListener("keydown", (e) => {
        this.audio.unlock();
        const key = e.key.toLowerCase();

        if (key === "m") {
          this.audio.toggleMute();
          return;
        }
        if (key === "h" || e.key === "?") {
          this.showHelp = !this.showHelp;
          this._rebuildButtons();
          return;
        }
        if (e.key === "Escape" && this.showHelp) {
          this.showHelp = false;
          this._rebuildButtons();
          return;
        }

        if (key === "r") {
          e.preventDefault();
          this.instantRestart();
          return;
        }

        if (this.showHelp) {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            this.showHelp = false;
            this._rebuildButtons();
          }
          return;
        }

        if (this.state === "TITLE") {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            this.startGame(0);
          }
          return;
        }

        if (this.state === "STAGE_CLEAR") {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            this.startGame(this.levelIndex + 1);
          }
          return;
        }

        if (this.state === "GAME_OVER" || this.state === "VICTORY") {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            this.instantRestart();
          }
          return;
        }

        if (this.state !== "PLAYING") return;

        // Lane switching across Split-Lane / Tri-Lane stages
        if (e.key === "ArrowLeft" || key === "a") {
          this.activeLaneIndex = Math.max(0, this.activeLaneIndex - 1);
          return;
        }
        if (e.key === "ArrowRight" || key === "d") {
          this.activeLaneIndex = Math.min(this.lanes.length - 1, this.activeLaneIndex + 1);
          return;
        }
        if (e.key === "Tab") {
          e.preventDefault();
          if (this.lanes.length > 1) {
            this.activeLaneIndex = (this.activeLaneIndex + 1) % this.lanes.length;
          }
          return;
        }

        // Valve step up/down
        if (e.key === "ArrowUp" || key === "w") {
          e.preventDefault();
          this.stepLaneValve(this.activeLaneIndex, 1);
          return;
        }
        if (e.key === "ArrowDown" || key === "s") {
          e.preventDefault();
          this.stepLaneValve(this.activeLaneIndex, -1);
          return;
        }

        // Direct valve hotkeys 1..5
        if (["1", "2", "3", "4", "5"].includes(e.key)) {
          this.setLaneValve(this.activeLaneIndex, parseInt(e.key, 10) - 1);
          return;
        }

        // Gate open triggers
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          this.openLaneGate(this.activeLaneIndex);
          return;
        }
        if (key === "f") {
          this.openLaneGate(0);
          return;
        }
        if (key === "g" && this.lanes.length > 1) {
          this.openLaneGate(1);
          return;
        }
        if (key === "j" && this.lanes.length > 1) {
          this.openLaneGate(this.lanes.length - 1);
        }
      });
    }

    // ==================== RENDER PIPELINE ====================

    render() {
      const ctx = this.ctx;
      ctx.save();

      if (this.shakeTimer > 0) {
        const mag = this.shakeTimer * 18;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      this._drawBackground(ctx);
      this._drawTopHUD(ctx);

      const cfg = LEVELS[this.levelIndex];
      if (cfg.lanes.length === 1) {
        this._drawTutorialPlaques(ctx);
      } else if (cfg.lanes.length === 2) {
        this._drawSplitLaneDivider(ctx);
      }

      this.lanes.forEach((lane, idx) => this._drawLane(ctx, lane, idx));
      this._drawSprites(ctx);
      this._drawBottomBar(ctx);

      if (this.showHelp) {
        this._drawHelpModal(ctx);
      } else if (this.state === "TITLE") {
        this._drawTitleOverlay(ctx);
      } else if (this.state === "STAGE_CLEAR") {
        this._drawStageClearOverlay(ctx);
      } else if (this.state === "GAME_OVER") {
        this._drawGameOverOverlay(ctx);
      } else if (this.state === "VICTORY") {
        this._drawVictoryOverlay(ctx);
      }

      ctx.restore();
    }

    _drawBackground(ctx) {
      // Warm industrial terraced grain elevator backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      grad.addColorStop(0, "#1c130d");
      grad.addColorStop(0.55, "#241911");
      grad.addColorStop(1, "#140e09");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Corrugated iron silo slats
      ctx.strokeStyle = "rgba(255, 210, 145, 0.035)";
      ctx.lineWidth = 2;
      for (let x = 24; x < CANVAS_W; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 68);
        ctx.lineTo(x, 660);
        ctx.stroke();
      }

      // Terraced timber beams & elevated floor shelves
      const terraces = [138, 360, 492, 646];
      terraces.forEach((ty, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? "#2e2015" : "#261a11";
        ctx.fillRect(0, ty, CANVAS_W, 10);
        ctx.fillStyle = "rgba(255, 200, 120, 0.08)";
        ctx.fillRect(0, ty, CANVAS_W, 2);
      });

      // Vertical heavy timber columns
      [42, 1158].forEach((cx) => {
        ctx.fillStyle = "#2b1d13";
        ctx.fillRect(cx - 14, 68, 28, 590);
        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.strokeRect(cx - 14, 68, 28, 590);
      });

      // Warm lantern pools
      this.lanes.forEach((lane) => {
        const glow = ctx.createRadialGradient(lane.x, 290, 20, lane.x, 340, 270);
        glow.addColorStop(0, "rgba(245, 178, 76, 0.12)");
        glow.addColorStop(1, "rgba(245, 178, 76, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(lane.x - 280, 70, 560, 580);
      });

      // Floating grain dust motes
      for (const m of this.ambientMotes) {
        ctx.fillStyle = `rgba(245, 210, 150, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawTopHUD(ctx) {
      drawBrassPanel(ctx, 10, 8, CANVAS_W - 20, 52, "#1c130c", "#7c582c", 6);

      const cfg = LEVELS[this.levelIndex];
      ctx.textBaseline = "middle";

      // Title & Stage
      ctx.fillStyle = "#f5cb77";
      ctx.font = "bold 17px Georgia, serif";
      ctx.fillText("G1315: GRANARY CLEPSYDRA", 26, 26);

      ctx.fillStyle = "#cbb699";
      ctx.font = "12px 'Segoe UI', sans-serif";
      ctx.fillText(`${cfg.code}: ${cfg.title}`, 26, 46);

      // Move Budget Badge
      const moveLow = this.movesRemaining <= 2;
      const moveBg = moveLow ? "#451717" : "#241b12";
      const moveBorder = moveLow ? "#ef4444" : "#b88946";
      drawBrassPanel(ctx, 300, 14, 144, 40, moveBg, moveBorder, 6);
      ctx.fillStyle = "#cbb699";
      ctx.font = "bold 11px monospace";
      ctx.fillText("MOVE BUDGET", 312, 27);
      ctx.fillStyle = moveLow ? "#fca5a5" : "#fde68a";
      ctx.font = "bold 20px monospace";
      ctx.fillText(`${this.movesRemaining}`, 312, 44);

      if (this.moveFlashTimer > 0) {
        ctx.fillStyle = this.moveFlashColor;
        ctx.font = "bold 12px monospace";
        ctx.fillText(this.moveFlashText, 358, 42);
      } else {
        ctx.fillStyle = "#86efac";
        ctx.font = "11px monospace";
        ctx.fillText("EXACT=+1", 366, 43);
      }

      // Integrity Gauge
      drawBrassPanel(ctx, 452, 14, 124, 40, "#241b12", "#8b6434", 6);
      ctx.fillStyle = "#cbb699";
      ctx.font = "bold 11px monospace";
      ctx.fillText("INTEGRITY", 464, 27);
      for (let i = 0; i < this.maxIntegrity; i++) {
        const bx = 464 + i * 26;
        ctx.fillStyle = i < this.integrity ? "#4ade80" : "#3a2920";
        drawRoundedRect(ctx, bx, 35, 20, 11, 3);
        ctx.fill();
      }

      // Locks Progress / Timer
      const totalLocks = this.lanes.reduce((sum, l) => sum + l.targets.length, 0);
      const doneLocks = this.lanes.reduce((sum, l) => sum + l.completedLocks.length, 0);
      drawBrassPanel(ctx, 584, 14, 108, 40, "#241b12", "#8b6434", 6);
      ctx.fillStyle = "#cbb699";
      ctx.font = "bold 11px monospace";
      ctx.fillText(this.timeRemaining !== null ? "LOCKS / TIME" : "GATES LOCKED", 594, 27);
      ctx.fillStyle = "#f3e6cf";
      ctx.font = "bold 15px monospace";
      if (this.timeRemaining !== null) {
        const tCol = this.timeRemaining <= 15 ? "#f87171" : "#f3e6cf";
        ctx.fillText(`${doneLocks}/${totalLocks}`, 594, 44);
        ctx.fillStyle = tCol;
        ctx.fillText(`${Math.ceil(this.timeRemaining)}s`, 646, 44);
      } else {
        ctx.fillText(`${doneLocks} / ${totalLocks}`, 594, 44);
      }

      // HUD Control Buttons
      this._drawHudBtn(ctx, "hud_stage1", 700, 16, 58, 36, "STG 1", this.levelIndex === 0);
      this._drawHudBtn(ctx, "hud_stage2", 764, 16, 58, 36, "STG 2", this.levelIndex === 1);
      this._drawHudBtn(ctx, "hud_stage3", 828, 16, 58, 36, "STG 3", this.levelIndex === 2);
      this._drawHudBtn(ctx, "hud_restart", 894, 16, 102, 36, "RESTART [R]", false, "#3f2414");
      this._drawHudBtn(ctx, "hud_help", 1004, 16, 74, 36, "HELP ?", this.showHelp);
      this._drawHudBtn(
        ctx,
        "hud_mute",
        1086,
        16,
        96,
        36,
        this.audio.muted ? "MUTED" : "AUDIO ON",
        !this.audio.muted
      );
    }

    _drawHudBtn(ctx, id, x, y, w, h, label, active = false, customFill = null) {
      const hovered = this.hoverButtonId === id;
      const fill = customFill || (active ? "#5c3d1e" : hovered ? "#3e2b1a" : "#261a11");
      const border = active ? "#f5cb77" : hovered ? "#d9a95b" : "#7c582c";
      drawBrassPanel(ctx, x, y, w, h, fill, border, 5);
      ctx.fillStyle = active ? "#fef3c7" : "#e7d8c1";
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x + w / 2, y + h / 2);
      ctx.textAlign = "left";
    }

    _drawTutorialPlaques(ctx) {
      const lane = this.lanes[0];
      const target = this._getCurrentTarget(lane);

      // Left Terrace Plaque: Simulation Guide
      drawBrassPanel(ctx, 36, 156, 338, 250, "rgba(28, 19, 12, 0.88)", "#6d4c27", 8);
      ctx.fillStyle = "#f5cb77";
      ctx.font = "bold 14px Georgia, serif";
      ctx.fillText("STAGE 1: CONTROLLED TUTORIAL", 54, 182);

      const lines = [
        "1. METER SIPHON: Adjust drip rate [1-5] or",
        "   click valve pips (-1 Move per change).",
        "2. ALIGN LEVEL: Match water meniscus to",
        "   the glowing GOLD Target Band.",
        "3. TIME GATE: Open gate [SPACE] to drop",
        "   a grain charge (-1 Move).",
        "4. EXACT REFUND: Hitting the gold band",
        "   refunds +1 Move! Near locks give 0.",
        "5. AUGER HAZARD: Once Lock 1 completes,",
        "   the clogged auger begins cycling!",
      ];
      ctx.fillStyle = "#dfd0b8";
      ctx.font = "12px 'Segoe UI', sans-serif";
      lines.forEach((txt, i) => {
        ctx.fillText(txt, 54, 212 + i * 19);
      });

      // Right Terrace Plaque: Live Phase Directive
      drawBrassPanel(ctx, 844, 156, 320, 172, "rgba(28, 19, 12, 0.88)", "#6d4c27", 8);
      ctx.fillStyle = "#7dd3fc";
      ctx.font = "bold 13px monospace";
      ctx.fillText("CURRENT DIRECTIVE", 862, 180);

      if (target) {
        const hintWords = target.hint.split(" ");
        let line = "";
        let row = 0;
        ctx.fillStyle = "#f3e6cf";
        ctx.font = "13px 'Segoe UI', sans-serif";
        for (const word of hintWords) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > 282) {
            ctx.fillText(line, 862, 208 + row * 20);
            line = word;
            row++;
          } else {
            line = test;
          }
        }
        if (line) ctx.fillText(line, 862, 208 + row * 20);

        ctx.fillStyle = target.augerActive ? "#fb923c" : "#86efac";
        ctx.font = "bold 12px monospace";
        ctx.fillText(
          target.augerActive ? "STATUS: AUGER CYCLING ACTIVE" : "STATUS: AUGER PARKED (SAFE)",
          862,
          306
        );
      }
    }

    _drawSplitLaneDivider(ctx) {
      // Center Split-Lane Pressure Manifold & Shift Monitor
      drawBrassPanel(ctx, 534, 158, 132, 286, "rgba(26, 18, 12, 0.92)", "#8b6434", 8);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f5cb77";
      ctx.font = "bold 12px monospace";
      ctx.fillText("SPLIT MANIFOLD", 600, 180);

      // Shift clock dial
      const t = this.timeRemaining ?? 0;
      const urgent = t <= 15;
      ctx.beginPath();
      ctx.arc(600, 232, 34, 0, Math.PI * 2);
      ctx.fillStyle = urgent ? "#3f1414" : "#1c130c";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = urgent ? "#ef4444" : "#d9a95b";
      ctx.stroke();

      ctx.fillStyle = urgent ? "#fca5a5" : "#fef08a";
      ctx.font = "bold 18px monospace";
      ctx.fillText(`${Math.ceil(t)}s`, 600, 233);
      ctx.fillStyle = "#cbb699";
      ctx.font = "10px monospace";
      ctx.fillText("SHIFT CLOCK", 600, 278);

      // Lane Lock Summary
      this.lanes.forEach((lane, i) => {
        const ly = 312 + i * 54;
        const active = this.activeLaneIndex === i;
        drawBrassPanel(
          ctx,
          546,
          ly,
          108,
          44,
          active ? "#3a2715" : "#1c130c",
          active ? "#f5cb77" : "#6b4c2b",
          5
        );
        ctx.fillStyle = active ? "#fde68a" : "#cbb699";
        ctx.font = "bold 11px monospace";
        ctx.fillText(lane.name, 600, ly + 15);
        ctx.fillStyle = this._isLaneFinished(lane) ? "#4ade80" : "#e7d8c1";
        ctx.font = "bold 13px monospace";
        ctx.fillText(
          `LOCKS ${lane.completedLocks.length}/${lane.targets.length}`,
          600,
          ly + 31
        );
      });

      ctx.textAlign = "left";
    }

    _drawLane(ctx, lane, laneIdx) {
      const target = this._getCurrentTarget(lane);
      const finished = this._isLaneFinished(lane);
      const isFocused = this.activeLaneIndex === laneIdx && this.lanes.length > 1;
      const lm = this._getLaneMetrics();

      // Focus highlight frame in multi-lane stages
      if (isFocused) {
        drawRoundedRect(ctx, lane.x + lm.focusOffsetX, 76, lm.focusW, 574, 10);
        ctx.strokeStyle = "rgba(245, 203, 119, 0.36)";
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 1. Upper Cistern Header & Siphon Nozzle
      drawBrassPanel(ctx, lane.x - 90, 86, 180, 44, "#2c1e14", "#9a6f3a", 6);
      ctx.textAlign = "center";
      ctx.fillStyle = isFocused ? "#fde68a" : "#e7d8c1";
      ctx.font = "bold 13px monospace";
      ctx.fillText(lane.name, lane.x, 102);
      ctx.fillStyle = "#93c5fd";
      ctx.font = "11px monospace";
      const rateObj = VALVE_SETTINGS[lane.rateIndex];
      ctx.fillText(`SIPHON: ${rateObj.label} (${rateObj.short})`, lane.x, 119);
      ctx.textAlign = "left";

      // Brass drip pipe & nozzle
      ctx.fillStyle = "#b88946";
      ctx.fillRect(lane.x - 9, 130, 18, 18);
      ctx.fillStyle = "#7c582c";
      ctx.fillRect(lane.x - 5, 146, 10, 6);

      // 2. Left Valve Manifold (5 clickable buttons)
      for (let row = 0; row < VALVE_SETTINGS.length; row++) {
        const rateIdx = VALVE_SETTINGS.length - 1 - row;
        const setting = VALVE_SETTINGS[rateIdx];
        const bx = lane.x + lm.valveOffsetX;
        const by = 160 + row * 38;
        const bw = lm.valveW;
        const bh = 32;
        const selected = lane.rateIndex === rateIdx;
        const hovered = this.hoverButtonId === `lane_${laneIdx}_valve_${rateIdx}`;

        drawBrassPanel(
          ctx,
          bx,
          by,
          bw,
          bh,
          selected ? "#3d2d18" : hovered ? "#2f2116" : "#1d140e",
          selected ? setting.color : hovered ? "#d9a95b" : "#6b4c2b",
          5
        );

        ctx.fillStyle = selected ? setting.color : "#dfd0b8";
        ctx.font = bw < 80 ? "bold 11px monospace" : "bold 12px monospace";
        ctx.fillText(`${setting.label}`, bx + 7, by + 16);
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.font = "10px monospace";
        ctx.fillText(`[${setting.hotkey}]`, bx + bw - 24, by + 16);
      }

      // 3. Clepsydra Glass Vessel
      const gx = lane.x - GEO.glassW / 2;
      const gy = GEO.glassTop;
      drawBrassPanel(ctx, gx - 6, gy - 6, GEO.glassW + 12, GEO.glassH + 12, "#130e0b", "#8b6434", 8);

      // Glass interior
      ctx.fillStyle = "#0e151b";
      ctx.fillRect(gx, gy, GEO.glassW, GEO.glassH);

      // Overflow warning tint near top
      if (lane.waterLevel >= 86) {
        ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + Math.sin(performance.now() * 0.014) * 0.1})`;
        ctx.fillRect(gx, gy, GEO.glassW, 30);
      }

      // Target Bands drawn inside Sight-Glass
      if (target) {
        const nearTopY = GEO.waterBottom - ((target.level + target.nearTol) / 100) * GEO.waterRange;
        const nearBotY = GEO.waterBottom - ((target.level - target.nearTol) / 100) * GEO.waterRange;
        ctx.fillStyle = "rgba(245, 158, 11, 0.18)";
        ctx.fillRect(gx, nearTopY, GEO.glassW, nearBotY - nearTopY);

        const exactTopY = GEO.waterBottom - ((target.level + target.exactTol) / 100) * GEO.waterRange;
        const exactBotY = GEO.waterBottom - ((target.level - target.exactTol) / 100) * GEO.waterRange;
        ctx.fillStyle = "rgba(74, 222, 128, 0.25)";
        ctx.fillRect(gx, exactTopY, GEO.glassW, exactBotY - exactTopY);

        // Exact center target line + brass pointer triangle
        const targetY = GEO.waterBottom - (target.level / 100) * GEO.waterRange;
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gx - 4, targetY);
        ctx.lineTo(gx + GEO.glassW + 4, targetY);
        ctx.stroke();

        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.moveTo(gx + GEO.glassW + 5, targetY);
        ctx.lineTo(gx + GEO.glassW + 14, targetY - 5);
        ctx.lineTo(gx + GEO.glassW + 14, targetY + 5);
        ctx.closePath();
        ctx.fill();
      }

      // Water column with animated meniscus wave
      if (lane.waterLevel > 0) {
        const meniscusY = GEO.waterBottom - (lane.waterLevel / 100) * GEO.waterRange;
        const waterGrad = ctx.createLinearGradient(0, meniscusY, 0, GEO.waterBottom);
        waterGrad.addColorStop(0, "rgba(72, 190, 245, 0.76)");
        waterGrad.addColorStop(1, "rgba(26, 98, 168, 0.88)");

        ctx.save();
        ctx.beginPath();
        ctx.rect(gx, gy, GEO.glassW, GEO.glassH);
        ctx.clip();

        ctx.beginPath();
        ctx.moveTo(gx, GEO.waterBottom + 6);
        for (let wx = 0; wx <= GEO.glassW; wx += 8) {
          const amp = 1.2 + lane.rippleStrength * 3.5;
          const wy = meniscusY + Math.sin(lane.ripplePhase + wx * 0.09) * amp;
          ctx.lineTo(gx + wx, wy);
        }
        ctx.lineTo(gx + GEO.glassW, GEO.waterBottom + 6);
        ctx.closePath();
        ctx.fillStyle = waterGrad;
        ctx.fill();

        // Bright meniscus highlight
        ctx.strokeStyle = "#bae6fd";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let wx = 0; wx <= GEO.glassW; wx += 8) {
          const amp = 1.2 + lane.rippleStrength * 3.5;
          const wy = meniscusY + Math.sin(lane.ripplePhase + wx * 0.09) * amp;
          if (wx === 0) ctx.moveTo(gx + wx, wy);
          else ctx.lineTo(gx + wx, wy);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Etched sight-glass tick marks (0..100 every 10%)
      ctx.strokeStyle = "rgba(255, 232, 185, 0.28)";
      ctx.lineWidth = 1;
      for (let pct = 10; pct <= 90; pct += 10) {
        const ty = GEO.waterBottom - (pct / 100) * GEO.waterRange;
        const tickW = pct % 20 === 0 ? 12 : 6;
        ctx.beginPath();
        ctx.moveTo(gx, ty);
        ctx.lineTo(gx + tickW, ty);
        ctx.moveTo(gx + GEO.glassW - tickW, ty);
        ctx.lineTo(gx + GEO.glassW, ty);
        ctx.stroke();
      }

      // Glass specular streak
      ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
      ctx.fillRect(gx + 10, gy + 8, 12, GEO.glassH - 16);

      // 4. Right Target Readout Card
      const rx = lane.x + lm.rightOffsetX;
      const ry = 160;
      const rw = lm.rightW;
      drawBrassPanel(ctx, rx, ry, rw, 134, "#1d140e", "#8b6434", 7);

      ctx.fillStyle = "#cbb699";
      ctx.font = "bold 11px monospace";
      ctx.fillText("CLEPSYDRA", rx + 10, ry + 18);
      ctx.fillStyle = "#7dd3fc";
      ctx.font = rw < 120 ? "bold 18px monospace" : "bold 20px monospace";
      ctx.fillText(`${lane.waterLevel.toFixed(1)}%`, rx + 10, ry + 40);

      if (target) {
        const quality = this._getMatchQuality(lane, target);
        ctx.fillStyle = "#cbb699";
        ctx.font = "bold 11px monospace";
        ctx.fillText(`TARGET ${lane.currentTargetIdx + 1}/${lane.targets.length}`, rx + 10, ry + 66);
        ctx.fillStyle = "#fde047";
        ctx.font = rw < 120 ? "bold 17px monospace" : "bold 19px monospace";
        ctx.fillText(`${target.level}%`, rx + 10, ry + 86);
        ctx.fillStyle = "#a89882";
        ctx.font = "10px monospace";
        ctx.fillText(`±${target.exactTol}%`, rx + (rw < 120 ? 58 : 70), ry + 86);

        const qCol =
          quality === "EXACT" ? "#4ade80" : quality === "NEAR" ? "#fbbf24" : "#f87171";
        const qLabel =
          quality === "EXACT"
            ? rw < 120
              ? "EXACT!"
              : "EXACT READY!"
            : quality === "NEAR"
            ? "NEAR (0 REF)"
            : "OFFSET";
        drawRoundedRect(ctx, rx + 8, ry + 102, rw - 16, 22, 4);
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.fill();
        ctx.strokeStyle = qCol;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = qCol;
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.fillText(qLabel, rx + rw / 2, ry + 113);
        ctx.textAlign = "left";
      } else {
        ctx.fillStyle = "#4ade80";
        ctx.font = "bold 13px monospace";
        ctx.fillText("ALL GATES", rx + 10, ry + 78);
        ctx.fillText("LOCKED!", rx + 10, ry + 98);
      }

      // 5. Open Gate Trigger Button (Right)
      const gbx = lane.x + lm.rightOffsetX;
      const gby = 326;
      const gbw = lm.rightW;
      const inFlight = this.grainCharges.some((c) => c.laneIdx === laneIdx && c.alive);
      const gateHovered =
        this.hoverButtonId === `lane_${laneIdx}_gate_btn` ||
        this.hoverButtonId === `lane_${laneIdx}_gate_chute`;
      const exactReady = target && !inFlight && this._getMatchQuality(lane, target) === "EXACT";
      const gBorder = finished
        ? "#4b5563"
        : inFlight
        ? "#93c5fd"
        : exactReady
        ? "#4ade80"
        : gateHovered
        ? "#fde047"
        : "#b88946";
      const gFill = finished
        ? "#1f2937"
        : inFlight
        ? "#172536"
        : exactReady
        ? "#163d26"
        : gateHovered
        ? "#4b3319"
        : "#2f2012";
      drawBrassPanel(ctx, gbx, gby, gbw, 58, gFill, gBorder, 7);

      ctx.textAlign = "center";
      ctx.fillStyle = finished ? "#9ca3af" : inFlight ? "#93c5fd" : exactReady ? "#86efac" : "#fde68a";
      ctx.font = gbw < 120 ? "bold 12px monospace" : "bold 13px monospace";
      ctx.fillText(finished ? "LOCKED" : inFlight ? "DROPPING..." : "OPEN GATE", gbx + gbw / 2, gby + 21);
      ctx.fillStyle = "#cbb699";
      ctx.font = "10px monospace";
      let gateKey = "[SPACE / CLICK]";
      if (this.lanes.length === 2) {
        gateKey = laneIdx === 0 ? "[F / SPACE]" : "[J / SPACE]";
      } else if (this.lanes.length >= 3) {
        gateKey = laneIdx === 0 ? "[F / SPACE]" : laneIdx === 1 ? "[G / SPACE]" : "[J / SPACE]";
      }
      ctx.fillText(finished ? "COMPLETE" : inFlight ? "IN CHUTE" : gateKey, gbx + gbw / 2, gby + 41);
      ctx.textAlign = "left";

      // 6. Chute & Sliding Brass Sluice Gate
      ctx.fillStyle = "#2b1f16";
      ctx.fillRect(lane.x - 24, GEO.glassTop + GEO.glassH + 4, 48, 46);
      ctx.strokeStyle = "#7c582c";
      ctx.lineWidth = 2;
      ctx.strokeRect(lane.x - 24, GEO.glassTop + GEO.glassH + 4, 48, 46);

      // Gate jaws (animate open when gateOpenTimer > 0)
      const jawOffset = lane.gateOpenTimer > 0 ? 18 : 0;
      ctx.fillStyle = "#b88946";
      ctx.fillRect(lane.x - 32 - jawOffset, GEO.gateY, 32, 16);
      ctx.fillRect(lane.x + jawOffset, GEO.gateY, 32, 16);
      ctx.strokeStyle = "#3a2511";
      ctx.strokeRect(lane.x - 32 - jawOffset, GEO.gateY, 32, 16);
      ctx.strokeRect(lane.x + jawOffset, GEO.gateY, 32, 16);

      // Vertical chute guide rails down to vessel
      ctx.strokeStyle = "rgba(217, 169, 91, 0.25)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(lane.x - 16, GEO.gateY + 18);
      ctx.lineTo(lane.x - 16, GEO.vesselY);
      ctx.moveTo(lane.x + 16, GEO.gateY + 18);
      ctx.lineTo(lane.x + 16, GEO.vesselY);
      ctx.stroke();
      ctx.setLineDash([]);

      // 7. Clogged Auger Hopper Track & Sprite
      const trackLeft = lane.x - lane.augerTrackHalf - 34;
      const trackW = (lane.augerTrackHalf + 34) * 2;
      ctx.fillStyle = "#19130f";
      ctx.fillRect(trackLeft, GEO.augerY + 8, trackW, 8);
      ctx.strokeStyle = "#5c442a";
      ctx.strokeRect(trackLeft, GEO.augerY + 8, trackW, 8);

      this._drawAugerHopper(ctx, lane, target);

      // 8. Bottom Receiving Vessel
      const vx = lane.x - GEO.vesselW / 2;
      const vy = GEO.vesselY;
      drawBrassPanel(ctx, vx, vy, GEO.vesselW, GEO.vesselH, "#15100c", "#8b6434", 8);

      // Funnel mouth
      ctx.fillStyle = "#7c582c";
      ctx.beginPath();
      ctx.moveTo(lane.x - 28, vy - 10);
      ctx.lineTo(lane.x + 28, vy - 10);
      ctx.lineTo(lane.x + 20, vy + 2);
      ctx.lineTo(lane.x - 20, vy + 2);
      ctx.closePath();
      ctx.fill();

      // Completed grain-lock layers stacked in vessel
      const layerH = Math.floor((GEO.vesselH - 36) / lane.targets.length);
      lane.completedLocks.forEach((lock, li) => {
        const ly = vy + GEO.vesselH - 10 - (li + 1) * layerH;
        ctx.fillStyle = lock.quality === "EXACT" ? "#d9a938" : "#b46927";
        drawRoundedRect(ctx, vx + 8, ly + 2, GEO.vesselW - 16, layerH - 4, 4);
        ctx.fill();
        ctx.fillStyle = "#1f1509";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "center";
        ctx.fillText(
          `${lock.quality} (${lock.level}%)`,
          lane.x,
          ly + layerH / 2 + 1
        );
      });

      ctx.textAlign = "center";
      ctx.fillStyle = "#cbb699";
      ctx.font = "bold 11px monospace";
      ctx.fillText("RECEIVING VESSEL", lane.x, vy + 16);
      ctx.textAlign = "left";
    }

    _drawAugerHopper(ctx, lane, target) {
      const a = lane.auger;
      const active = target && target.augerActive;
      const ax = a.x - a.w / 2;
      const ay = a.y - a.h / 2;

      ctx.save();
      const bodyFill = a.jamFlash > 0 ? "#7f1d1d" : active ? "#3d261a" : "#262320";
      const bodyBorder = a.jamFlash > 0 ? "#f87171" : active ? "#fb923c" : "#6b7280";

      // Hopper frame
      drawBrassPanel(ctx, ax, ay, a.w, a.h, bodyFill, bodyBorder, 5);

      // Rotating helical auger screw blades inside window
      ctx.save();
      ctx.beginPath();
      ctx.rect(ax + 6, ay + 6, a.w - 12, a.h - 12);
      ctx.clip();

      const phase = ((a.rotAngle % 1) + 1) % 1;
      ctx.strokeStyle = active ? "#f59e0b" : "#9ca3af";
      ctx.lineWidth = 4;
      for (let sx = ax - 14 + phase * 14; sx < ax + a.w + 14; sx += 14) {
        ctx.beginPath();
        ctx.moveTo(sx, ay + 4);
        ctx.lineTo(sx + 10, ay + a.h - 4);
        ctx.stroke();
      }
      ctx.restore();

      // Clogged grain clumps on top of auger
      ctx.fillStyle = active ? "#d97706" : "#78716c";
      ctx.beginPath();
      ctx.arc(a.x - 14, ay + 2, 6, Math.PI, 0);
      ctx.arc(a.x + 8, ay + 2, 7, Math.PI, 0);
      ctx.fill();

      // Status beacon
      ctx.beginPath();
      ctx.arc(a.x, ay + a.h / 2, 4, 0, Math.PI * 2);
      ctx.fillStyle = active ? "#ef4444" : "#6b7280";
      ctx.fill();

      // Label tag
      ctx.textAlign = "center";
      ctx.fillStyle = active ? "#fdba74" : "#9ca3af";
      ctx.font = "bold 9px monospace";
      ctx.fillText(active ? "CLOGGED AUGER" : "AUGER STANDBY", a.x, ay - 7);
      ctx.textAlign = "left";
      ctx.restore();
    }

    _drawSprites(ctx) {
      // Water droplets
      for (const d of this.waterDrops) {
        ctx.fillStyle = d.isDrain ? "#fca5a5" : "#7dd3fc";
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.radius * 0.75, d.radius * 1.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Falling Grain-Sluice Charges
      for (const c of this.grainCharges) {
        const col =
          c.quality === "EXACT" ? "#fde047" : c.quality === "NEAR" ? "#fb923c" : "#9ca3af";
        ctx.save();
        ctx.shadowColor = col;
        ctx.shadowBlur = 12;
        drawBrassPanel(ctx, c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, "#784c14", col, 7);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Particles
      for (const p of this.particles) {
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // Floating feedback texts
      ctx.textAlign = "center";
      for (const ft of this.floatingTexts) {
        ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        ctx.font = "bold 14px monospace";
        ctx.fillStyle = "rgba(0,0,0,0.75)";
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = "left";
    }

    _drawBottomBar(ctx) {
      drawBrassPanel(ctx, 10, 662, CANVAS_W - 20, 48, "#1a120b", "#7c582c", 6);
      ctx.fillStyle = "#cbb699";
      ctx.font = "12px monospace";
      ctx.textBaseline = "middle";
      let controls =
        "CONTROLS: [1-5] or [W/S] Siphon Valve (-1 Move)  |  [SPACE] or Click OPEN GATE (-1 Move)  |  Exact Match Refunds +1 Move!  |  [R] Restart";
      if (this.lanes.length === 2) {
        controls =
          "CONTROLS: [A/D] Switch Lane  |  [1-5] or [W/S] Siphon Valve (-1 Move)  |  [SPACE / F / J] Open Gate (-1 Move)  |  [R] Instant Restart";
      } else if (this.lanes.length >= 3) {
        controls =
          "CONTROLS: [A/D] Switch Lane  |  [1-5] or [W/S] Siphon Valve (-1 Move)  |  [SPACE / F / G / J] Open Gates (-1 Move)  |  [R] Instant Restart";
      }
      ctx.fillText(controls, 28, 686);
    }

    // ==================== MODAL OVERLAYS ====================

    _drawBackdropDim(ctx) {
      ctx.fillStyle = "rgba(10, 7, 4, 0.78)";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }

    _drawModalButton(ctx, id, x, y, w, h, label, primary = true) {
      const hovered = this.hoverButtonId === id;
      const fill = primary
        ? hovered
          ? "#8b5a20"
          : "#664015"
        : hovered
        ? "#3d2b1a"
        : "#241911";
      const border = primary ? "#fde047" : "#b88946";
      drawBrassPanel(ctx, x, y, w, h, fill, border, 7);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = primary ? "#fef9c3" : "#f3e6cf";
      ctx.font = "bold 14px monospace";
      ctx.fillText(label, x + w / 2, y + h / 2);
      ctx.textAlign = "left";
    }

    _drawTitleOverlay(ctx) {
      this._drawBackdropDim(ctx);
      drawBrassPanel(ctx, 240, 128, 720, 450, "#1d140d", "#d9a95b", 12);

      ctx.textAlign = "center";
      ctx.fillStyle = "#f5cb77";
      ctx.font = "bold 34px Georgia, serif";
      ctx.fillText("G1315: GRANARY CLEPSYDRA", 600, 182);

      ctx.fillStyle = "#cbb699";
      ctx.font = "15px 'Segoe UI', sans-serif";
      ctx.fillText("Terraced Grain Elevator — Silo-Chute Water-Drip Simulation", 600, 214);

      drawBrassPanel(ctx, 282, 242, 636, 214, "#150e09", "#7c582c", 8);
      ctx.textAlign = "left";
      const rules = [
        "• Meter water-drip siphons [1-5] to raise or drain each glass clepsydra.",
        "• Time chute gate openings [SPACE] when water aligns with the Target Band.",
        "• Strict Move Budget: Every valve change & gate trigger spends 1 Move.",
        "• EXACT MATCHES refund +1 Move! Sloppy near-matches lock without refund.",
        "• Avoid Clogged Auger Hoppers cycling across the chute — collisions jam",
        "  the elevator and cost Integrity. Prevent 100% water overflows!",
      ];
      ctx.fillStyle = "#eadbc6";
      ctx.font = "14px 'Segoe UI', sans-serif";
      rules.forEach((r, i) => ctx.fillText(r, 306, 276 + i * 30));

      this._drawModalButton(ctx, "title_start_1", 288, 486, 210, 50, "STAGE 1 [SPACE]", true);
      this._drawModalButton(ctx, "title_start_2", 514, 486, 172, 50, "STAGE 2", false);
      this._drawModalButton(ctx, "title_start_3", 702, 486, 210, 50, "STAGE 3", false);
      ctx.textAlign = "left";
    }

    _drawHelpModal(ctx) {
      this._drawBackdropDim(ctx);
      drawBrassPanel(ctx, 250, 130, 700, 490, "#1d140d", "#d9a95b", 12);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f5cb77";
      ctx.font = "bold 24px Georgia, serif";
      ctx.fillText("OPERATOR FIELD MANUAL", 600, 168);

      ctx.textAlign = "left";
      const items = [
        "SIPHON VALVES (Cost: 1 Move per change)",
        "  [1] DRAIN (-14%/s)  [2] SHUT (0)  [3] 1x (+5%/s)  [4] 2x (+11%/s)  [5] 3x (+20%/s)",
        "",
        "GATE OPENING & REFUNDS (Cost: 1 Move per trigger)",
        "  • EXACT (Gold Band): Locks vessel AND refunds +1 Move!",
        "  • NEAR (Amber Band): Locks vessel, 0 Moves refunded.",
        "  • MISS: Chaff wasted, no lock, no refund.",
        "",
        "HAZARDS",
        "  • Clogged Auger Hopper: Colliding with a falling charge costs -1 Integrity.",
        "  • Overflow (100%): Triggers relief flush down to 12% and costs -1 Integrity.",
        "",
        "SHORTCUTS: [A/D] Switch Lane | [SPACE] Active Gate | [F/G/J] Gates | [R] Restart",
      ];
      ctx.font = "13px monospace";
      items.forEach((line, i) => {
        ctx.fillStyle = line.startsWith("SIPHON") || line.startsWith("GATE") || line.startsWith("HAZARDS") || line.startsWith("SHORTCUTS")
          ? "#fde68a"
          : "#dfd0b8";
        ctx.fillText(line, 282, 214 + i * 24);
      });

      this._drawModalButton(ctx, "help_close", 490, 552, 220, 46, "RESUME SIMULATION", true);
    }

    _drawStageClearOverlay(ctx) {
      this._drawBackdropDim(ctx);
      const curStageNum = this.levelIndex + 1;
      const nextStageNum = this.levelIndex + 2;
      const nextCfg = LEVELS[this.levelIndex + 1];
      drawBrassPanel(ctx, 290, 165, 620, 385, "#172118", "#4ade80", 12);
      ctx.textAlign = "center";
      ctx.fillStyle = "#86efac";
      ctx.font = "bold 30px Georgia, serif";
      ctx.fillText(`STAGE ${curStageNum} COMPLETE`, 600, 214);

      ctx.fillStyle = "#dfd0b8";
      ctx.font = "15px 'Segoe UI', sans-serif";
      ctx.fillText(`Next up: ${nextCfg.code} — ${nextCfg.title}!`, 600, 248);

      drawBrassPanel(ctx, 340, 276, 520, 162, "#101711", "#3b7a4b", 8);
      ctx.font = "bold 16px monospace";
      ctx.fillStyle = "#fef08a";
      ctx.fillText(`MOVES REMAINING : ${this.movesRemaining}`, 600, 312);
      ctx.fillStyle = "#86efac";
      ctx.fillText(`EXACT REFUNDS   : ${this.exactRefunds}`, 600, 346);
      ctx.fillStyle = "#93c5fd";
      ctx.fillText(`INTEGRITY LEFT  : ${this.integrity} / ${this.maxIntegrity}`, 600, 380);
      ctx.fillStyle = "#cbb699";
      ctx.fillText(`ELAPSED TIME    : ${this.elapsedTime.toFixed(1)}s`, 600, 414);

      this._drawModalButton(ctx, "clear_next", 372, 472, 248, 48, `NEXT: STAGE ${nextStageNum} [SPACE]`, true);
      this._drawModalButton(ctx, "clear_replay", 634, 472, 194, 48, `REPLAY STAGE ${curStageNum} [R]`, false);
      ctx.textAlign = "left";
    }

    _drawGameOverOverlay(ctx) {
      this._drawBackdropDim(ctx);
      drawBrassPanel(ctx, 290, 178, 620, 360, "#241111", "#ef4444", 12);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fca5a5";
      ctx.font = "bold 30px Georgia, serif";
      ctx.fillText(this.failReason || "SIMULATION FAILED", 600, 232);

      ctx.fillStyle = "#f3d8d8";
      ctx.font = "15px 'Segoe UI', sans-serif";
      ctx.fillText(this.failDetail, 600, 274);

      const doneLocks = this.lanes.reduce((sum, l) => sum + l.completedLocks.length, 0);
      const totalLocks = this.lanes.reduce((sum, l) => sum + l.targets.length, 0);
      drawBrassPanel(ctx, 350, 310, 500, 118, "#180b0b", "#7f1d1d", 8);
      ctx.font = "bold 15px monospace";
      ctx.fillStyle = "#fde68a";
      ctx.fillText(`GATES LOCKED   : ${doneLocks} / ${totalLocks}`, 600, 344);
      ctx.fillStyle = "#86efac";
      ctx.fillText(`EXACT REFUNDS  : ${this.exactRefunds}`, 600, 376);
      ctx.fillStyle = "#cbb699";
      ctx.fillText(`MOVES LEFT     : ${this.movesRemaining}`, 600, 408);

      this._drawModalButton(ctx, "over_retry", 420, 464, 220, 48, "INSTANT RESTART [R]", true);
      this._drawModalButton(ctx, "over_stage1", 656, 464, 144, 48, "STAGE 1", false);
      ctx.textAlign = "left";
    }

    _drawVictoryOverlay(ctx) {
      this._drawBackdropDim(ctx);
      drawBrassPanel(ctx, 270, 152, 660, 408, "#192014", "#fde047", 12);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde047";
      ctx.font = "bold 32px Georgia, serif";
      ctx.fillText("GRAND ELEVATOR SYNCHRONIZED!", 600, 202);

      ctx.fillStyle = "#e7e5e4";
      ctx.font = "15px 'Segoe UI', sans-serif";
      ctx.fillText("All three terraced grain elevator stages mastered under strict move discipline.", 600, 236);

      const totalLocks = this.lanes.reduce((sum, l) => sum + l.targets.length, 0);
      const score = this.exactRefunds * 2 + this.movesRemaining + this.integrity * 2;
      const grade = score >= 18 ? "S — MASTER HYDROLOGIST" : score >= 13 ? "A — SENIOR WEIR KEEPER" : "B — ELEVATOR OPERATOR";

      drawBrassPanel(ctx, 320, 266, 560, 178, "#10160d", "#856a25", 8);
      ctx.font = "bold 18px monospace";
      ctx.fillStyle = "#4ade80";
      ctx.fillText(`RANK: ${grade}`, 600, 300);

      ctx.font = "bold 15px monospace";
      ctx.fillStyle = "#fef08a";
      ctx.fillText(`MOVES REMAINING : ${this.movesRemaining}`, 600, 336);
      ctx.fillStyle = "#86efac";
      ctx.fillText(`EXACT REFUNDS   : ${this.exactRefunds} / ${totalLocks}`, 600, 366);
      ctx.fillStyle = "#93c5fd";
      ctx.fillText(`INTEGRITY LEFT  : ${this.integrity} / ${this.maxIntegrity}`, 600, 396);
      ctx.fillStyle = "#cbb699";
      ctx.fillText(`SHIFT TIME USED : ${this.elapsedTime.toFixed(1)}s`, 600, 426);

      this._drawModalButton(ctx, "win_replay3", 392, 476, 204, 48, "REPLAY STAGE 3 [R]", true);
      this._drawModalButton(ctx, "win_stage1", 612, 476, 196, 48, "PLAY STAGE 1", false);
      ctx.textAlign = "left";
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("gameCanvas");
    window.__granaryGame = new GranaryClepsydraGame(canvas);
  });
})();
