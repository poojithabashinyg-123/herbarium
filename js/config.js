window.Game = window.Game || {};

window.Game.Config = {
  VIEW_W: 960,
  VIEW_H: 540,
  TILE: 40,
  FIXED_DT: 1 / 60,
  MAX_DT: 0.05,

  // Player physics
  PLAYER_W: 28,
  PLAYER_H: 34,
  MOVE_SPEED: 270,
  GROUND_ACCEL: 2100,
  AIR_ACCEL: 1500,
  GROUND_FRICTION: 1900,
  AIR_FRICTION: 420,
  GRAVITY: 1520,
  MAX_FALL: 720,
  JUMP_VELOCITY: -620,
  JUMP_CUT_MULT: 0.48,
  SPRING_VELOCITY: -840,
  COYOTE_TIME: 0.18,
  JUMP_BUFFER: 0.16,
  INVULN_TIME: 1.6,
  MAX_LIVES: 5,

  // Enemies
  BEETLE_SPEED: 78,

  // Storage key
  STORAGE_KEY: "herbarium_solenoid_save_v1",

  // Color palette
  PALETTE: {
    brass: "#d9a441",
    brassBright: "#f2cc73",
    brassDark: "#8c6120",
    moss: "#4f9b5e",
    mossBright: "#7ed188",
    soil: "#3b2c23",
    soilDark: "#241913",
    spore: "#ffe87a",
    sporeGlow: "rgba(255, 232, 122, 0.35)",
    danger: "#e26d5a",
    dangerBright: "#ff9b87",
    portal: "#6ce5c8",
    portalGlow: "rgba(108, 229, 200, 0.35)",
  },
};
