window.Game = window.Game || {};

window.Game.Levels = (function () {
  // Helper builders to keep level definitions clean and readable
  const P = (x, y, w, h, kind = "moss") => ({ x, y, w, h, kind });
  const MP = (x, y, w, h, dx, dy, speed = 1.0, phase = 0) => ({
    x, y, w, h, baseX: x, baseY: y, dx, dy, speed, phase, vx: 0, vy: 0,
  });
  const SP = (x, y) => ({ x, y, w: 20, h: 20, collected: false, bobOffset: (x + y) * 0.03 });
  const SPR = (x, y) => ({ x, y, w: 38, h: 16, bounceTimer: 0 });
  const TH = (x, y, w) => ({ x, y, w, h: 18 }); // thorns
  const B = (x, y, minX, maxX, speed = 78) => ({
    x, y, w: 32, h: 22, minX, maxX, dir: 1, speed, alive: true,
  });
  const CP = (x, y) => ({ x, y, w: 24, h: 52, active: false });
  const UT = (x, y, w = 100, h = 24) => ({
    x, y, w, h,
    state: "intact",
    timer: 2.0,
    respawnTimer: 0,
  });
  const SC = (x, y, r = 56, driftX = 80, speed = 0.7, cycle = 5.0, phase = 0) => ({
    x, y, baseX: x, baseY: y, r, driftX, speed, cycle, phase, danger: false,
  });
  const SOL = (x, y, id) => ({
    x, y, w: 40, h: 48, id,
    active: false,
    inRange: false,
    pulsePhase: 0,
    pulseProgress: 0,
    pulseFeedback: 0, // >0 hit flash, <0 miss flash
    pulseTotal: 2,
    pulsePeriod: 1.4,
    pulseWindow: 0.28,
  });

  // Progressive rhythmic pulse difficulty across levels 1-6
  const PULSE_DIFFICULTY = [
    { total: 2, period: 1.45, window: 0.28 }, // Level 1
    { total: 2, period: 1.25, window: 0.25 }, // Level 2
    { total: 3, period: 1.12, window: 0.22 }, // Level 3
    { total: 3, period: 0.98, window: 0.19 }, // Level 4
    { total: 4, period: 0.88, window: 0.17 }, // Level 5
    { total: 5, period: 0.78, window: 0.15 }, // Level 6
  ];

  // Reusable level layout building blocks
  const Builders = {
    // Wide stable landing area / starting pad
    landingArea(x, y, w = 280, groundBottom = 720, kind = "moss") {
      return P(x, y, w, Math.max(40, groundBottom - y), kind);
    },
    // Elevated floating platform ledge
    elevated(x, y, w = 180, kind = "brass") {
      return P(x, y, w, 30, kind);
    },
    // Ascending or descending stepping platforms across a gap
    stairs(startX, startY, count, stepX = 180, stepY = -60, w = 120, kind = "brass") {
      return Array.from({ length: count }, (_, i) => P(startX + i * stepX, startY + i * stepY, w, 28, kind));
    },
    // Safe platform pair separated by a jumpable gap (<= 160px)
    gapPair(x, y, leftW, gapW, rightW, rightY = y, groundBottom = 720, kind = "moss") {
      return [
        P(x, y, leftW, Math.max(40, groundBottom - y), kind),
        P(x + leftW + gapW, rightY, rightW, Math.max(40, groundBottom - rightY), kind),
      ];
    },
  };
  const SOL = (x, y, id) => ({ x, y, w: 40, h: 48, id, active: false, pulse: 0 });
  const LOCK = (x, y, w, h, id) => ({ x, y, w, h, id, open: false, openProgress: 0 });
  const FL = (x, y, color = "#ff8fa3", size = 1) => ({ x, y, color, size, phase: (x * 0.05) });
  const VN = (x, y, len) => ({ x, y, len, phase: (x * 0.03) });

  function autoDecorate(level) {
    // Generate hanging vines along the glass conservatory ceiling
    const vines = [];
    for (let x = 90; x < level.width - 60; x += 155 + (x % 60)) {
      vines.push(VN(x, 0, 75 + (x % 95)));
    }
    // Generate blooming flowers along moss platforms
    const flowerColors = ["#ff8fa3", "#ffd166", "#c792ea", "#7ce8ff", "#ffaa78"];
    const flowers = [];
    level.platforms.forEach((p, idx) => {
      if (p.kind !== "moss" || p.w < 120) return;
      const step = 76;
      for (let fx = p.x + 28; fx < p.x + p.w - 28; fx += step) {
        const color = flowerColors[(Math.floor(fx) + idx) % flowerColors.length];
        flowers.push(FL(fx, p.y, color, 0.9 + ((fx % 3) * 0.12)));
      }
    });
    return { vines, flowers };
  }

  const LEVELS = [
    // =========================================================================
    // LEVEL 1: Botanical Basics (Beginner-friendly tutorial chamber)
    // Teaches: movement, jumping, solenoid alignment, pulses & pin-lock activation
    // =========================================================================
    {
      name: "Botanical Basics",
      theme: { skyTop: "#1f3e31", skyBottom: "#4d7c5f", arch: "rgba(242,204,115,0.09)" },
      width: 1920,
      height: 620,
      spawn: { x: 60, y: 420 },
      goal: { x: 1790, y: 224, w: 46, h: 76 },
      signs: [
        { x: 140, y: 410, text: "A / D to move" },
        { x: 460, y: 375, text: "SPACE to jump" },
        { x: 1160, y: 335, text: "Press E on the pulse!" },
        { x: 1620, y: 120, text: "Pin-lock opens!" },
      ],
      platforms: [
        P(0, 480, 420, 140),
        P(500, 440, 220, 180),
        P(800, 390, 240, 230),
        P(1120, 450, 280, 170, "brass"),
        P(1340, 300, 180, 32),
        P(1600, 300, 320, 320),
      ],
      movingPlatforms: [],
      unstableTiles: [UT(730, 420, 62)],
      sporeClouds: [SC(920, 320, 54, 70, 0.6, 5.2, 0)],
      spores: [
        SP(220, 430), SP(280, 430),
        SP(590, 390), SP(640, 390),
        SP(900, 340), SP(950, 340),
        SP(1220, 400),
        SP(1420, 250),
        SP(1690, 250),
      ],
      springs: [SPR(1260, 434)],
      thorns: [],
      beetles: [],
      checkpoints: [CP(880, 338)],
      solenoids: [SOL(1160, 402, "s1")],
      pinLocks: [LOCK(1620, 160, 26, 140, "s1")],
    },

    // =========================================================================
    // LEVEL 2: Dual-Lane Conservatory (Upper & lower parallel lanes)
    // Features: multiple pin-locks, unstable tiles, moderate pulse challenges
    // =========================================================================
    {
      name: "Dual-Lane Conservatory",
      theme: { skyTop: "#20343a", skyBottom: "#4b6f63", arch: "rgba(217,164,65,0.12)" },
      width: 2140,
      height: 680,
      spawn: { x: 60, y: 490 },
      goal: { x: 2000, y: 264, w: 46, h: 76 },
      platforms: [
        // Shared start landing
        P(0, 550, 300, 130),
        // Upper brass trellis lane
        P(340, 340, 260, 28, "brass"),
        P(740, 320, 240, 28, "brass"),
        P(1140, 320, 260, 28, "brass"),
        P(1540, 340, 200, 28, "brass"),
        // Lower moss conservatory lane
        P(380, 540, 260, 140),
        P(780, 520, 260, 160),
        P(1180, 530, 260, 150),
        P(1560, 500, 180, 180),
        // Converging exit chamber
        P(1820, 340, 320, 340, "brass"),
      ],
      movingPlatforms: [],
      unstableTiles: [
        UT(625, 330, 90),
        UT(1010, 320, 96),
        UT(665, 530, 86),
        UT(1065, 525, 86),
      ],
      sporeClouds: [
        SC(900, 420, 56, 85, 0.7, 4.8, 0.5),
        SC(1460, 410, 54, 75, 0.75, 4.6, 1.8),
      ],
      spores: [
        SP(200, 500),
        SP(460, 290), SP(860, 270), SP(1260, 270),
        SP(500, 490), SP(900, 470), SP(1300, 480),
        SP(1940, 290),
      ],
      springs: [
        SPR(250, 534),  // launch to upper lane
        SPR(1660, 484), // return from lower lane to exit
      ],
      thorns: [TH(840, 502, 52)],
      beetles: [
        B(1200, 508, 1190, 1390, 88),
        B(1560, 318, 1550, 1690, 82),
      ],
      checkpoints: [CP(1220, 268)],
      solenoids: [
        SOL(1270, 272, "s2a"), // upper lane solenoid
        SOL(1290, 482, "s2b"), // lower lane solenoid
      ],
      pinLocks: [
        LOCK(1845, 200, 26, 140, "s2a"),
        LOCK(1910, 200, 26, 140, "s2b"),
      ],
    },

    // =========================================================================
    // LEVEL 3: Crumbling Garden (Wide gaps, unstable tiles & solenoid puzzles)
    // =========================================================================
    {
      name: "Crumbling Garden",
      theme: { skyTop: "#1a3536", skyBottom: "#3d7a72", arch: "rgba(108,229,200,0.09)" },
      width: 2320,
      height: 660,
      spawn: { x: 60, y: 420 },
      goal: { x: 2180, y: 244, w: 46, h: 76 },
      platforms: [
        P(0, 480, 260, 180),
        P(640, 440, 200, 220, "brass"),
        P(1020, 310, 180, 28, "brass"),
        P(1280, 460, 240, 200),
        P(1900, 320, 420, 340),
      ],
      movingPlatforms: [
        MP(900, 420, 100, 22, 0, -90, 1.25, 0.8),
        MP(1610, 390, 110, 22, 120, -45, 1.45, 0.3),
      ],
      unstableTiles: [
        UT(320, 470, 88),
        UT(475, 455, 88),
        UT(1525, 440, 82),
        UT(1775, 360, 88),
      ],
      sporeClouds: [
        SC(740, 360, 56, 75, 0.75, 4.6, 0.4),
        SC(1580, 310, 58, 90, 0.7, 4.4, 2.0),
      ],
      spores: [
        SP(180, 430),
        SP(360, 420),
        SP(515, 405),
        SP(730, 390),
        SP(1100, 260),
        SP(1390, 410),
        SP(1660, 300),
        SP(2040, 270),
      ],
      springs: [SPR(1440, 444)],
      thorns: [
        TH(690, 422, 50),
        TH(1320, 442, 52),
      ],
      beetles: [
        B(1940, 298, 1915, 2120, 96),
      ],
      checkpoints: [CP(1296, 408)],
      solenoids: [
        SOL(1070, 262, "s3a"),
        SOL(1380, 412, "s3b"),
      ],
      pinLocks: [
        LOCK(2050, 180, 26, 140, "s3a"),
        LOCK(2110, 180, 26, 140, "s3b"),
      ],
    },

    // =========================================================================
    // LEVEL 4: Spore Drift Chamber (Cycling clouds, safe zones & twin puzzles)
    // =========================================================================
    {
      name: "Spore Drift Chamber",
      theme: { skyTop: "#1a3322", skyBottom: "#467047", arch: "rgba(126,209,136,0.1)" },
      width: 2420,
      height: 700,
      spawn: { x: 60, y: 500 },
      goal: { x: 2280, y: 204, w: 46, h: 76 },
      signs: [
        { x: 730, y: 365, text: "SAFE ZONE" },
        { x: 1350, y: 225, text: "SAFE ZONE" },
      ],
      platforms: [
        P(0, 560, 280, 140),
        P(380, 500, 180, 30),
        P(620, 420, 220, 30, "brass"),  // Safe zone 1
        P(900, 520, 260, 180),
        P(1220, 450, 220, 32),
        P(1260, 280, 190, 28, "brass"), // Safe zone 2
        P(1540, 360, 220, 32),
        P(1820, 440, 200, 260),
        P(2100, 280, 320, 420, "brass"),
      ],
      movingPlatforms: [
        MP(940, 350, 100, 22, 130, 0, 1.5, 0),
        MP(1680, 260, 96, 22, 0, -70, 1.3, 1.1),
      ],
      unstableTiles: [
        UT(1450, 410, 82),
        UT(1750, 390, 70),
      ],
      sporeClouds: [
        SC(1050, 450, 62, 95, 0.85, 4.0, 0.2),
        SC(1560, 290, 62, 90, 0.8, 3.8, 1.5),
        SC(1930, 340, 60, 85, 0.85, 3.9, 2.7),
      ],
      spores: [
        SP(200, 510),
        SP(460, 450),
        SP(720, 370),
        SP(1010, 470),
        SP(1020, 290),
        SP(1340, 230),
        SP(1640, 310),
        SP(1910, 390),
        SP(2180, 230),
      ],
      springs: [
        SPR(1390, 434),
        SPR(1950, 424),
      ],
      thorns: [
        TH(690, 402, 48),
        TH(1580, 342, 54),
      ],
      beetles: [
        B(940, 498, 920, 1120, 88),
        B(1260, 428, 1230, 1370, 84),
        B(1840, 418, 1830, 1930, 82),
      ],
      checkpoints: [CP(1228, 398)],
      solenoids: [
        SOL(1310, 232, "s4a"),
        SOL(1620, 312, "s4b"),
      ],
      pinLocks: [
        LOCK(2140, 140, 26, 140, "s4a"),
        LOCK(2205, 140, 26, 140, "s4b"),
      ],
    },

    // =========================================================================
    // LEVEL 5: Rhythm Flower Lab (Fast pulses, dual solenoids, crumbling tiles)
    // =========================================================================
    {
      name: "Rhythm Flower Lab",
      theme: { skyTop: "#2f241c", skyBottom: "#6e4e2e", arch: "rgba(242,204,115,0.13)" },
      width: 2560,
      height: 680,
      spawn: { x: 60, y: 470 },
      goal: { x: 2420, y: 204, w: 46, h: 76 },
      platforms: [
        P(0, 530, 260, 150, "brass"),
        P(540, 470, 260, 210, "brass"),
        P(860, 290, 150, 28, "brass"),
        P(1060, 410, 280, 270),
        P(1640, 470, 240, 210, "brass"),
        P(1940, 360, 160, 32),
        P(2180, 280, 380, 400, "brass"),
      ],
      movingPlatforms: [
        MP(320, 490, 100, 22, 110, -40, 1.7, 0),
        MP(840, 440, 100, 22, 100, 0, 1.85, 0.5),
        MP(1400, 390, 110, 22, 120, -60, 1.85, 1.0),
      ],
      unstableTiles: [
        UT(440, 480, 84),
        UT(1530, 430, 90),
        UT(1890, 410, 74),
      ],
      sporeClouds: [
        SC(670, 380, 60, 95, 0.9, 3.8, 0),
        SC(1190, 320, 60, 100, 0.95, 3.8, 1.5),
        SC(1960, 280, 58, 90, 0.9, 3.6, 2.2),
      ],
      spores: [
        SP(160, 480),
        SP(400, 390),
        SP(660, 420),
        SP(920, 240),
        SP(1180, 360),
        SP(1480, 290),
        SP(1740, 420),
        SP(2010, 310),
        SP(2260, 230),
      ],
      springs: [
        SPR(1820, 454),
        SPR(2040, 344),
      ],
      thorns: [
        TH(620, 452, 60),
        TH(1140, 392, 64),
        TH(1700, 452, 54),
      ],
      beetles: [
        B(560, 448, 550, 770, 108),
        B(1090, 388, 1070, 1300, 112),
        B(1650, 448, 1645, 1800, 100),
      ],
      checkpoints: [CP(1080, 358)],
      solenoids: [
        SOL(890, 242, "s5a"),
        SOL(1750, 422, "s5b"),
      ],
      pinLocks: [
        LOCK(2240, 140, 26, 140, "s5a"),
        LOCK(2310, 140, 26, 140, "s5b"),
      ],
    },

    // =========================================================================
    // LEVEL 6: Flora Master Challenge (Grand finale combining all mechanics)
    // =========================================================================
    {
      name: "Flora Master Challenge",
      theme: { skyTop: "#1a2238", skyBottom: "#3b5968", arch: "rgba(242,204,115,0.14)" },
      width: 2760,
      height: 720,
      spawn: { x: 60, y: 540 },
      goal: { x: 2620, y: 124, w: 46, h: 76 },
      platforms: [
        P(0, 600, 260, 120),
        P(340, 520, 180, 30, "brass"),
        P(600, 440, 220, 30),
        P(1080, 480, 260, 240, "brass"),
        P(1390, 320, 180, 30),
        P(1840, 390, 220, 30, "brass"),
        P(2120, 310, 180, 30),
        P(2380, 200, 380, 520, "brass"),
      ],
      movingPlatforms: [
        MP(860, 440, 100, 22, 110, -60, 1.9, 0),
        MP(1610, 340, 104, 22, 115, 0, 2.0, 0.7),
      ],
      unstableTiles: [
        UT(970, 460, 90),
        UT(1730, 370, 90),
        UT(2290, 250, 80),
      ],
      sporeClouds: [
        SC(720, 350, 62, 100, 0.95, 3.6, 0),
        SC(1470, 240, 58, 90, 1.0, 3.4, 1.2),
        SC(2050, 290, 62, 100, 0.95, 3.5, 2.5),
      ],
      spores: [
        SP(160, 550),
        SP(420, 470),
        SP(700, 390),
        SP(950, 350),
        SP(1200, 430),
        SP(1470, 270),
        SP(1710, 280),
        SP(1940, 340),
        SP(2200, 260),
        SP(2520, 150),
      ],
      springs: [
        SPR(1280, 464),
        SPR(2240, 294),
      ],
      thorns: [
        TH(660, 422, 54),
        TH(1140, 462, 60),
        TH(1900, 372, 54),
      ],
      beetles: [
        B(610, 418, 605, 780, 105),
        B(1100, 458, 1090, 1265, 115),
        B(1850, 368, 1845, 2020, 115),
      ],
      checkpoints: [CP(1100, 428), CP(1860, 338)],
      solenoids: [
        SOL(1190, 432, "s6a"),
        SOL(1450, 272, "s6b"),
        SOL(2170, 262, "s6c"),
      ],
      pinLocks: [
        LOCK(2435, 60, 26, 140, "s6a"),
        LOCK(2495, 60, 26, 140, "s6b"),
        LOCK(2555, 60, 26, 140, "s6c"),
      ],
    },
  ];

  function cloneLevel(index) {
    const raw = LEVELS[index];
    const deco = autoDecorate(raw);
    return {
      index,
      name: raw.name,
      theme: { ...raw.theme },
      width: raw.width,
      height: raw.height,
      spawn: { ...raw.spawn },
      goal: { ...raw.goal },
      platforms: raw.platforms.map((p) => ({ ...p })),
      movingPlatforms: raw.movingPlatforms.map((p) => ({ ...p })),
      unstableTiles: (raw.unstableTiles || []).map((t) => ({
        ...t,
        state: "intact",
        timer: 2.0,
        respawnTimer: 0,
      })),
      sporeClouds: (raw.sporeClouds || []).map((c) => ({ ...c, danger: false })),
      spores: raw.spores.map((s) => ({ ...s, collected: false })),
      springs: raw.springs.map((s) => ({ ...s, bounceTimer: 0 })),
      thorns: raw.thorns.map((t) => ({ ...t })),
      beetles: raw.beetles.map((b) => ({ ...b, alive: true })),
      checkpoints: raw.checkpoints.map((c) => ({ ...c, active: false })),
      solenoids: (raw.solenoids || []).map((s) => {
        const diff = PULSE_DIFFICULTY[index] || PULSE_DIFFICULTY[0];
        return {
          ...s,
          active: false,
          inRange: false,
          pulsePhase: 0,
          pulseProgress: 0,
          pulseFeedback: 0,
          pulseTotal: diff.total,
          pulsePeriod: diff.period,
          pulseWindow: diff.window,
        };
      }),
      pinLocks: (raw.pinLocks || []).map((l) => ({ ...l, open: false, openProgress: 0 })),
      vines: deco.vines,
      flowers: deco.flowers,
      signs: raw.signs ? raw.signs.map((sg) => ({ ...sg })) : [],
    };
  }

  return {
    count: LEVELS.length,
    Builders,
    getMeta(index) {
      return { index, name: LEVELS[index].name };
    },
    getAllMeta() {
      return LEVELS.map((lvl, index) => ({ index, name: lvl.name }));
    },
    cloneLevel,
  };
})();
