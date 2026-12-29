window.Game = window.Game || {};

window.Game.State = (function () {
  const C = window.Game.Config;
  const LEVEL_COUNT = window.Game.Levels.count;

  const MODES = Object.freeze({
    LOADING: "loading",
    MENU: "menu",
    LEVELS: "levels",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETE: "levelComplete",
    GAME_OVER: "gameOver",
    VICTORY: "victory",
  });

  function createDefaultLevelsProgress() {
    return Array.from({ length: LEVEL_COUNT }, (_, i) => ({
      unlocked: i === 0,
      completed: false,
      bestTime: null,
      bestSpores: 0,
    }));
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(C.STORAGE_KEY);
      if (!raw) return createDefaultLevelsProgress();
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.levels) && parsed.levels.length === LEVEL_COUNT) {
        return parsed.levels.map((entry, i) => ({
          unlocked: i === 0 ? true : Boolean(entry.unlocked),
          completed: Boolean(entry.completed),
          bestTime: typeof entry.bestTime === "number" ? entry.bestTime : null,
          bestSpores: typeof entry.bestSpores === "number" ? entry.bestSpores : 0,
        }));
      }
      // Migrate legacy { unlocked: number } format
      const maxUnlocked = Math.min(LEVEL_COUNT - 1, Math.max(0, parsed.unlocked || 0));
      return createDefaultLevelsProgress().map((entry, i) => ({
        ...entry,
        unlocked: i <= maxUnlocked,
      }));
    } catch {
      return createDefaultLevelsProgress();
    }
  }

  const state = {
    mode: MODES.LOADING,
    currentLevelIndex: 0,
    lives: C.MAX_LIVES,
    sporesCollected: 0,
    levelTime: 0,
    totalTime: 0,
    totalSporesRun: 0,
    levels: loadProgress(),
  };

  const listeners = new Set();

  function saveProgress() {
    try {
      localStorage.setItem(C.STORAGE_KEY, JSON.stringify({ levels: state.levels }));
    } catch {
      // ignore storage errors
    }
  }

  function emit(prevMode) {
    for (const fn of listeners) {
      fn(state, prevMode);
    }
  }

  return {
    MODES,

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    get() {
      return state;
    },

    getMode() {
      return state.mode;
    },

    isMode(mode) {
      return state.mode === mode;
    },

    setMode(nextMode) {
      if (state.mode === nextMode) return;
      const prevMode = state.mode;
      state.mode = nextMode;
      emit(prevMode);
    },

    isLevelUnlocked(index) {
      return Boolean(state.levels[index] && state.levels[index].unlocked);
    },

    getLevelProgress(index) {
      return state.levels[index];
    },

    startLevel(index, keepRunTotals = false, startingLives = C.MAX_LIVES) {
      state.currentLevelIndex = Math.max(0, Math.min(LEVEL_COUNT - 1, index));
      state.lives = startingLives;
      state.sporesCollected = 0;
      state.levelTime = 0;
      if (!keepRunTotals) {
        state.totalTime = 0;
        state.totalSporesRun = 0;
      }
      this.setMode(MODES.PLAYING);
    },

    recordLevelComplete(index, timeSec, spores) {
      state.totalTime += timeSec;
      state.totalSporesRun += spores;

      const prog = state.levels[index];
      if (prog) {
        prog.completed = true;
        if (prog.bestTime === null || timeSec < prog.bestTime) {
          prog.bestTime = timeSec;
        }
        if (spores > prog.bestSpores) {
          prog.bestSpores = spores;
        }
      }

      if (index + 1 < LEVEL_COUNT) {
        state.levels[index + 1].unlocked = true;
        saveProgress();
        this.setMode(MODES.LEVEL_COMPLETE);
        return false; // not final victory yet
      }

      saveProgress();
      this.setMode(MODES.VICTORY);
      return true; // final victory
    },

    loseLife() {
      state.lives = Math.max(0, state.lives - 1);
      if (state.lives <= 0) {
        this.setMode(MODES.GAME_OVER);
        return true; // game over
      }
      return false;
    },

    addSpore() {
      state.sporesCollected += 1;
    },

    tickLevelTime(dt) {
      state.levelTime += dt;
    },

    resetProgress() {
      state.levels = createDefaultLevelsProgress();
      saveProgress();
      emit(state.mode);
    },
  };
})();
