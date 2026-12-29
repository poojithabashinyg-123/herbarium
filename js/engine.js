window.Game = window.Game || {};

(function () {
  const C = window.Game.Config;
  const Audio = window.Game.Audio;
  const Input = window.Game.Input;
  const Entities = window.Game.Entities;
  const Levels = window.Game.Levels;
  const State = window.Game.State;
  const MODES = State.MODES;
  const Renderer = window.Game.Renderer;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // Responsive DPR-aware canvas scaling
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(canvas.width / C.VIEW_W, 0, 0, canvas.height / C.VIEW_H, 0, 0);
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  // HUD elements
  const hudLevel = document.getElementById("hudLevel");
  const hudLevelName = document.getElementById("hudLevelName");
  const hudSpores = document.getElementById("hudSpores");
  const hudLocks = document.getElementById("hudLocks");
  const hudContamWrap = document.getElementById("hudContamWrap");
  const contamFill = document.getElementById("contamFill");
  const hudLives = document.getElementById("hudLives");
  const hudTimer = document.getElementById("hudTimer");
  const btnMute = document.getElementById("btnMute");
  const btnRestart = document.getElementById("btnRestart");
  const btnPause = document.getElementById("btnPause");

  // Overlays
  const overlays = {
    loading: document.getElementById("overlayLoading"),
    menu: document.getElementById("overlayMenu"),
    instructions: document.getElementById("overlayInstructions"),
    levels: document.getElementById("overlayLevels"),
    paused: document.getElementById("overlayPause"),
    levelComplete: document.getElementById("overlayComplete"),
    gameOver: document.getElementById("overlayGameOver"),
    victory: document.getElementById("overlayVictory"),
  };

  const loadingText = document.getElementById("loadingText");
  const loadingFill = document.getElementById("loadingFill");
  const levelGrid = document.getElementById("levelGrid");
  const completeTitle = document.getElementById("completeTitle");
  const completeStats = document.getElementById("completeStats");
  const victoryStats = document.getElementById("victoryStats");

  // Runtime world state
  let level = Levels.cloneLevel(0);
  let player = Entities.createPlayer(level.spawn.x, level.spawn.y);
  let spawnPoint = { ...level.spawn };
  let particles = [];
  let worldTime = 0;
  let contamination = 0; // 0..100
  let camX = 0;
  let camY = 0;
  let shakeTimer = 0;
  let shakeMag = 0;
  let accumulator = 0;
  let lastFrame = performance.now();

  // Keep overlays in sync with centralized state manager
  State.subscribe((st) => {
    setOverlay(st.mode);
    updateHUD();
  });

  function setOverlay(name) {
    Object.values(overlays).forEach((el) => el.classList.remove("active"));
    if (name && overlays[name]) overlays[name].classList.add("active");
  }

  function buildLevelGrid() {
    levelGrid.innerHTML = "";
    Levels.getAllMeta().forEach((meta) => {
      const prog = State.getLevelProgress(meta.index);
      const btn = document.createElement("button");
      btn.className = "level-tile";
      btn.disabled = !State.isLevelUnlocked(meta.index);
      const badge = prog && prog.completed ? " ✓" : "";
      const best = prog && prog.bestTime !== null ? ` • ${formatTime(prog.bestTime)}` : "";
      btn.innerHTML = `<span class="level-num">${meta.index + 1}${badge}</span><span class="level-name">${meta.name}${best}</span>`;
      btn.addEventListener("click", () => {
        Audio.unlock();
        startLevel(meta.index, false);
      });
      levelGrid.appendChild(btn);
    });
  }

  function formatTime(sec) {
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? "0" : ""}${rem}`;
  }

  function updateHUD() {
    const st = State.get();
    hudLevel.textContent = `LVL ${level.index + 1}/${Levels.count}`;
    hudLevelName.textContent = level.name;
    hudSpores.textContent = `✦ ${st.sporesCollected}/${level.spores.length}`;
    if (hudLocks) {
      const locks = level.pinLocks || [];
      const openCount = locks.filter((l) => l.open).length;
      hudLocks.textContent = `${openCount === locks.length && locks.length > 0 ? "🔓" : "🔒"} ${openCount}/${locks.length}`;
    }
    hudLives.textContent = `♥ ${st.lives}`;
    hudTimer.textContent = formatTime(st.levelTime);
    if (contamFill) contamFill.style.width = `${Math.round(contamination)}%`;
    if (hudContamWrap) hudContamWrap.classList.toggle("warn", contamination >= 65);
    btnMute.textContent = Audio.isMuted() ? "🔇" : "🔊";
  }

  function activateSolenoid(sol) {
    if (sol.active) return;
    sol.active = true;
    Audio.solenoid();
    triggerShake(4, 0.16);
    Entities.spawnBurst(particles, sol.x + sol.w / 2, sol.y + sol.h / 2, C.PALETTE.portal, 14, 150);
    for (const lock of level.pinLocks || []) {
      if (lock.id === sol.id && !lock.open) {
        lock.open = true;
        lock.unlockFlash = 1.0;
        Audio.unlock();
        Entities.spawnBurst(particles, lock.x + lock.w / 2, lock.y + lock.h / 2, C.PALETTE.brassBright, 16, 150);
      }
    }
  }

  function tryInteract() {
    if (!State.isMode(MODES.PLAYING)) return;
    for (const sol of level.solenoids || []) {
      if (!sol.active && sol.inRange) {
        const dist = Math.abs(sol.pulsePhase - 0.5);
        const halfWin = (sol.pulseWindow / sol.pulsePeriod) * 0.5;
        if (dist <= halfWin) {
          sol.pulseProgress += 1;
          sol.pulseFeedback = 0.28;
          Audio.spore();
          Entities.spawnBurst(particles, sol.x + sol.w / 2, sol.y + sol.h / 2, C.PALETTE.portal, 10, 110);
          if (sol.pulseProgress >= sol.pulseTotal) {
            activateSolenoid(sol);
          }
        } else {
          sol.pulseProgress = Math.max(0, sol.pulseProgress - 1);
          sol.pulseFeedback = -0.28;
          Audio.hurt();
          triggerShake(3, 0.12);
          Entities.spawnBurst(particles, sol.x + sol.w / 2, sol.y + sol.h / 2, C.PALETTE.dangerBright, 6, 80);
        }
      }
    }
  }
  function triggerShake(mag, duration) {
    shakeMag = mag;
    shakeTimer = duration;
  }

  function startLevel(index, keepRunTotals = false) {
    level = Levels.cloneLevel(index);
    spawnPoint = { ...level.spawn };
    player = Entities.createPlayer(spawnPoint.x, spawnPoint.y);
    particles = [];
    contamination = 0;
    camX = 0;
    camY = Math.max(0, level.height - C.VIEW_H);
    Input.clearEdges();
    State.startLevel(index, keepRunTotals, level.startingLives || C.MAX_LIVES);
    setOverlay(null);
    updateHUD();
  }

  function respawnAtCheckpoint() {
    player.x = spawnPoint.x;
    player.y = spawnPoint.y;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;
    player.invulnTimer = C.INVULN_TIME;
    player.ridingPlatform = null;
    Entities.spawnBurst(particles, player.x + player.w / 2, player.y + player.h / 2, C.PALETTE.portal, 12, 140);
  }

  function hurtPlayer() {
    if (player.invulnTimer > 0 || !State.isMode(MODES.PLAYING)) return;
    Audio.hurt();
    triggerShake(7, 0.22);
    Entities.spawnBurst(particles, player.x + player.w / 2, player.y + player.h / 2, C.PALETTE.dangerBright, 14, 170);
    const isGameOver = State.loseLife();
    if (!isGameOver) {
      respawnAtCheckpoint();
    }
    updateHUD();
  }

  function updateMovingPlatforms(dt) {
    for (const mp of level.movingPlatforms) {
      const prevX = mp.x;
      const prevY = mp.y;
      const s = Math.sin(worldTime * mp.speed + mp.phase);
      mp.x = mp.baseX + mp.dx * s;
      mp.y = mp.baseY + mp.dy * s;
      mp.vx = (mp.x - prevX) / dt;
      mp.vy = (mp.y - prevY) / dt;
    }
  }

  function getSolids() {
    const activeLocks = (level.pinLocks || []).filter((l) => !l.open);
    const intactTiles = (level.unstableTiles || []).filter((t) => t.state !== "collapsed");
    return level.platforms.concat(level.movingPlatforms, activeLocks, intactTiles);
  }

  function updatePlayer(dt) {
    // Carry player with moving platform if riding
    if (player.ridingPlatform) {
      player.x += player.ridingPlatform.vx * dt;
      player.y += player.ridingPlatform.vy * dt;
    }

    // Horizontal input
    const moveDir = (Input.right ? 1 : 0) - (Input.left ? 1 : 0);
    const accel = player.grounded ? C.GROUND_ACCEL : C.AIR_ACCEL;
    const friction = player.grounded ? C.GROUND_FRICTION : C.AIR_FRICTION;

    if (moveDir !== 0) {
      player.vx += moveDir * accel * dt;
      player.facing = moveDir;
      if (Math.abs(player.vx) > C.MOVE_SPEED) {
        player.vx = moveDir * C.MOVE_SPEED;
      }
      player.animTime += dt;
    } else {
      const decel = friction * dt;
      if (Math.abs(player.vx) <= decel) player.vx = 0;
      else player.vx -= Math.sign(player.vx) * decel;
    }

    // Coyote time & jump buffering
    if (player.grounded) player.coyoteTimer = C.COYOTE_TIME;
    else player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);

    if (Input.consumeJumpPress()) {
      player.jumpBufferTimer = C.JUMP_BUFFER;
    } else {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }

    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      player.vy = C.JUMP_VELOCITY;
      player.grounded = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.ridingPlatform = null;
      player.scaleX = 0.8;
      player.scaleY = 1.24;
      Audio.jump();
      Entities.spawnBurst(particles, player.x + player.w / 2, player.y + player.h, "#d8f0dc", 5, 70);
    }

    // Variable jump height on release
    if (Input.consumeJumpRelease() && player.vy < 0) {
      player.vy *= C.JUMP_CUT_MULT;
    }

    // Gravity
    player.vy = Math.min(C.MAX_FALL, player.vy + C.GRAVITY * dt);

    const solids = getSolids();

    // Move X & resolve
    player.x += player.vx * dt;
    if (player.x < 0) {
      player.x = 0;
      player.vx = 0;
    } else if (player.x + player.w > level.width) {
      player.x = level.width - player.w;
      player.vx = 0;
    }
    for (const s of solids) {
      if (Entities.aabbOverlap(player, s)) {
        if (player.vx > 0) player.x = s.x - player.w;
        else if (player.vx < 0) player.x = s.x + s.w;
        player.vx = 0;
      }
    }

    // Move Y & resolve
    const wasGrounded = player.grounded;
    player.grounded = false;
    player.ridingPlatform = null;
    player.y += player.vy * dt;

    for (const s of solids) {
      if (Entities.aabbOverlap(player, s)) {
        if (player.vy >= 0) {
          player.y = s.y - player.h;
          player.vy = 0;
          player.grounded = true;
          if (s.baseX !== undefined) player.ridingPlatform = s;
          if (s.state === "intact") {
            s.state = "shaking";
            s.timer = 2.0;
          }
        } else {
          player.y = s.y + s.h;
          player.vy = 0;
        }
      }
    }

    // Landing squash
    if (!wasGrounded && player.grounded) {
      player.scaleX = 1.22;
      player.scaleY = 0.8;
    }

    // Relax squash/stretch smoothly
    player.scaleX += (1 - player.scaleX) * Math.min(1, dt * 14);
    player.scaleY += (1 - player.scaleY) * Math.min(1, dt * 14);

    // Update animation state
    if (!player.grounded) {
      player.animState = player.vy < 0 ? "jump" : "fall";
    } else if (Math.abs(player.vx) > 20) {
      player.animState = "run";
    } else {
      player.animState = "idle";
    }

    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);

    // Fall out of world
    if (player.y > level.height + 80) {
      hurtPlayer();
    }
  }

  function updateWorldInteractions(dt) {
    // Spores
    for (const s of level.spores) {
      if (!s.collected && Entities.aabbOverlap(player, s)) {
        s.collected = true;
        State.addSpore();
        Audio.spore();
        Entities.spawnBurst(particles, s.x + s.w / 2, s.y + s.h / 2, C.PALETTE.spore, 10, 130);
        updateHUD();
      }
    }

    // Springs
    for (const sp of level.springs) {
      if (sp.bounceTimer > 0) sp.bounceTimer = Math.max(0, sp.bounceTimer - dt);
      if (player.vy >= 0 && Entities.aabbOverlap(player, sp)) {
        player.vy = C.SPRING_VELOCITY;
        player.grounded = false;
        player.ridingPlatform = null;
        player.scaleX = 0.72;
        player.scaleY = 1.32;
        sp.bounceTimer = 0.25;
        Audio.spring();
        Entities.spawnBurst(particles, sp.x + sp.w / 2, sp.y, C.PALETTE.portal, 8, 130);
      }
    }

    // Solenoid machines & pin-locks (align & press [E] on the rhythmic pulse)
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    for (const sol of level.solenoids || []) {
      const sx = sol.x + sol.w / 2;
      const sy = sol.y + sol.h / 2;
      sol.inRange = !sol.active && Math.hypot(px - sx, py - sy) < 78;
      if (!sol.active) {
        sol.pulsePhase = (sol.pulsePhase + dt / sol.pulsePeriod) % 1;
        if (sol.pulseFeedback > 0) sol.pulseFeedback = Math.max(0, sol.pulseFeedback - dt);
        else if (sol.pulseFeedback < 0) sol.pulseFeedback = Math.min(0, sol.pulseFeedback + dt);
      }
    }

    for (const lock of level.pinLocks || []) {
      if (lock.open && lock.openProgress < 1) {
        lock.openProgress = Math.min(1, lock.openProgress + dt * 2.2);
      }
      if (lock.unlockFlash && lock.unlockFlash > 0) {
        lock.unlockFlash = Math.max(0, lock.unlockFlash - dt * 1.4);
      }
    }

    // Checkpoints
    for (const cp of level.checkpoints) {
      if (!cp.active && Entities.aabbOverlap(player, cp)) {
        cp.active = true;
        spawnPoint = { x: cp.x, y: cp.y + cp.h - player.h - 2 };
        Audio.checkpoint();
        Entities.spawnBurst(particles, cp.x + cp.w / 2, cp.y + 8, C.PALETTE.portal, 12, 110);
      }
    }

    // Thorns
    for (const th of level.thorns) {
      if (Entities.aabbOverlap(player, th)) {
        hurtPlayer();
      }
    }

    // Beetles
    for (const b of level.beetles) {
      if (!b.alive) continue;
      b.x += b.dir * b.speed * dt;
      if (b.x <= b.minX) {
        b.x = b.minX;
        b.dir = 1;
      } else if (b.x + b.w >= b.maxX) {
        b.x = b.maxX - b.w;
        b.dir = -1;
      }

      if (Entities.aabbOverlap(player, b)) {
        const stomp = player.vy > 0 && player.y + player.h - player.vy * dt <= b.y + 12;
        if (stomp) {
          b.alive = false;
          player.vy = C.JUMP_VELOCITY * 0.72;
          Audio.stomp();
          triggerShake(4, 0.12);
          Entities.spawnBurst(particles, b.x + b.w / 2, b.y + b.h / 2, C.PALETTE.brassBright, 12, 160);
        } else {
          hurtPlayer();
        }
      }
    }

    // Goal Portal
    if (Entities.aabbOverlap(player, level.goal)) {
      const st = State.get();
      const spores = st.sporesCollected;
      const time = st.levelTime;
      const isVictory = State.recordLevelComplete(st.currentLevelIndex, time, spores);
      if (isVictory) {
        Audio.victory();
        victoryStats.textContent = `Total Time: ${formatTime(st.totalTime)} • Spores Collected: ${st.totalSporesRun}`;
      } else {
        Audio.levelComplete();
        completeTitle.textContent = `${level.name} Cleared!`;
        completeStats.textContent = `Spores: ${spores}/${level.spores.length} • Time: ${formatTime(time)}`;
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  function updateCamera(dt) {
    const targetX = player.x + player.w / 2 - C.VIEW_W / 2 + player.facing * 55;
    const targetY = player.y + player.h / 2 - C.VIEW_H / 2 - 20;
    const maxCamX = Math.max(0, level.width - C.VIEW_W);
    const maxCamY = Math.max(0, level.height - C.VIEW_H);
    const clampedX = Math.max(0, Math.min(maxCamX, targetX));
    const clampedY = Math.max(0, Math.min(maxCamY, targetY));

    camX += (clampedX - camX) * Math.min(1, dt * 7);
    camY += (clampedY - camY) * Math.min(1, dt * 6);
  }

  function updateUnstableTiles(dt) {
    for (const t of level.unstableTiles || []) {
      if (t.state === "shaking") {
        t.timer -= dt;
        if (t.timer <= 0) {
          t.state = "collapsed";
          t.timer = 0;
          t.respawnTimer = 4.0;
          Audio.stomp();
          triggerShake(3, 0.12);
          Entities.spawnBurst(particles, t.x + t.w / 2, t.y + t.h / 2, "#d4a772", 14, 150);
        }
      } else if (t.state === "collapsed") {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.state = "intact";
          t.timer = 2.0;
        }
      }
    }
  }

  function updateSporeClouds(dt) {
    let inDangerCloud = false;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;

    for (const c of level.sporeClouds || []) {
      c.x = c.baseX + Math.sin(worldTime * c.speed + c.phase) * c.driftX;
      c.y = c.baseY + Math.cos(worldTime * (c.speed * 0.65) + c.phase) * 14;
      const cyclePos = ((worldTime + c.phase) % c.cycle) / c.cycle;
      c.danger = cyclePos >= 0.5;
      if (c.danger && Math.hypot(px - c.x, py - c.y) < c.r) {
        inDangerCloud = true;
      }
    }

    if (inDangerCloud) {
      contamination = Math.min(100, contamination + 24 * dt);
      if (contamination >= 100) {
        Audio.hurt();
        triggerShake(8, 0.3);
        State.setMode(MODES.GAME_OVER);
      }
    } else {
      contamination = Math.max(0, contamination - 28 * dt);
    }
    if (contamFill) contamFill.style.width = `${Math.round(contamination)}%`;
    if (hudContamWrap) hudContamWrap.classList.toggle("warn", contamination >= 65);
  }

  function step(dt) {
    worldTime += dt;
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    if (!State.isMode(MODES.PLAYING)) return;

    State.tickLevelTime(dt);
    updateMovingPlatforms(dt);
    updateUnstableTiles(dt);
    updateSporeClouds(dt);
    updatePlayer(dt);
    updateWorldInteractions(dt);
    updateParticles(dt);
    updateCamera(dt);
    hudTimer.textContent = formatTime(State.get().levelTime);
  }

  function frame(now) {
    const rawDt = Math.min(C.MAX_DT, (now - lastFrame) / 1000);
    lastFrame = now;
    accumulator += rawDt;

    while (accumulator >= C.FIXED_DT) {
      step(C.FIXED_DT);
      accumulator -= C.FIXED_DT;
    }

    const shakeX = shakeTimer > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
    const shakeY = shakeTimer > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;

    Renderer.render(ctx, {
      level,
      player,
      particles,
      camX,
      camY,
      shakeX,
      shakeY,
      contamination,
      time: worldTime,
    });

    requestAnimationFrame(frame);
  }

  function togglePause() {
    if (State.isMode(MODES.PLAYING)) {
      State.setMode(MODES.PAUSED);
    } else if (State.isMode(MODES.PAUSED)) {
      State.setMode(MODES.PLAYING);
      Input.clearEdges();
    }
  }

  function toggleMute() {
    Audio.toggleMute();
    updateHUD();
  }

  // Wire buttons
  document.getElementById("btnStart").addEventListener("click", () => {
    Audio.unlock();
    startLevel(0, false);
  });
  document.getElementById("btnLevelSelect").addEventListener("click", () => {
    buildLevelGrid();
    State.setMode(MODES.LEVELS);
  });
  document.getElementById("btnInstructions").addEventListener("click", () => {
    setOverlay("instructions");
  });
  document.getElementById("btnInstructionsBack").addEventListener("click", () => {
    setOverlay("menu");
  });
  document.getElementById("btnBackToMenu").addEventListener("click", () => {
    State.setMode(MODES.MENU);
  });
  document.getElementById("btnResetProgress").addEventListener("click", () => {
    State.resetProgress();
    buildLevelGrid();
  });
  document.getElementById("btnResume").addEventListener("click", togglePause);
  document.getElementById("btnPauseRestart").addEventListener("click", () => {
    startLevel(State.get().currentLevelIndex, true);
  });
  document.getElementById("btnPauseLevels").addEventListener("click", () => {
    buildLevelGrid();
    State.setMode(MODES.LEVELS);
  });
  document.getElementById("btnPauseMenu").addEventListener("click", () => {
    State.setMode(MODES.MENU);
  });
  document.getElementById("btnNextLevel").addEventListener("click", () => {
    startLevel(State.get().currentLevelIndex + 1, true);
  });
  document.getElementById("btnCompleteReplay").addEventListener("click", () => {
    startLevel(State.get().currentLevelIndex, false);
  });
  document.getElementById("btnRetry").addEventListener("click", () => {
    startLevel(State.get().currentLevelIndex, true);
  });
  document.getElementById("btnGameOverMenu").addEventListener("click", () => {
    State.setMode(MODES.MENU);
  });
  document.getElementById("btnPlayAgain").addEventListener("click", () => {
    startLevel(0, false);
  });
  document.getElementById("btnVictoryLevels").addEventListener("click", () => {
    buildLevelGrid();
    State.setMode(MODES.LEVELS);
  });

  btnMute.addEventListener("click", toggleMute);
  const volumeSlider = document.getElementById("volumeSlider");
  if (volumeSlider) {
    volumeSlider.addEventListener("input", (e) => {
      Audio.unlock();
      Audio.setVolume(e.target.value);
    });
  }
  btnRestart.addEventListener("click", () => {
    if (State.isMode(MODES.PLAYING) || State.isMode(MODES.PAUSED)) {
      startLevel(State.get().currentLevelIndex, true);
    }
  });
  btnPause.addEventListener("click", togglePause);

  Input.onAction("pause", togglePause);
  Input.onAction("restart", () => {
    if (State.isMode(MODES.PLAYING) || State.isMode(MODES.PAUSED) || State.isMode(MODES.GAME_OVER)) {
      startLevel(State.get().currentLevelIndex, true);
    }
  });
  Input.onAction("mute", toggleMute);
  Input.onAction("interact", tryInteract);

  // Brief staged loading sequence before entering menu
  function runLoadingSequence() {
    const steps = [
      { pct: 30, text: "Polishing conservatory glass..." },
      { pct: 65, text: "Calibrating solenoid coils..." },
      { pct: 100, text: "Ready!" },
    ];
    let i = 0;
    const tick = () => {
      const s = steps[i++];
      if (loadingFill) loadingFill.style.width = `${s.pct}%`;
      if (loadingText) loadingText.textContent = s.text;
      if (i < steps.length) {
        setTimeout(tick, 220);
      } else {
        setTimeout(() => {
          buildLevelGrid();
          State.setMode(MODES.MENU);
        }, 200);
      }
    };
    tick();
  }

  // Initial HUD, loading sequence & render loop
  updateHUD();
  requestAnimationFrame(frame);
  runLoadingSequence();
})();
