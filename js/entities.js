window.Game = window.Game || {};

window.Game.Entities = (function () {
  const C = window.Game.Config;

  function createPlayer(x, y) {
    return {
      x,
      y,
      w: C.PLAYER_W,
      h: C.PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      invulnTimer: 0,
      scaleX: 1,
      scaleY: 1,
      animTime: 0,
      animState: "idle",
      ridingPlatform: null,
    };
  }

  function createParticle(x, y, vx, vy, color, size, life, gravity = 320) {
    return { x, y, vx, vy, color, size, life, maxLife: life, gravity };
  }

  function spawnBurst(particles, x, y, color, count = 10, speed = 150) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.75);
      particles.push(
        createParticle(
          x,
          y,
          Math.cos(angle) * spd,
          Math.sin(angle) * spd - 40,
          color,
          2.5 + Math.random() * 3.5,
          0.35 + Math.random() * 0.35,
          360
        )
      );
    }
  }

  function aabbOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  return {
    createPlayer,
    createParticle,
    spawnBurst,
    aabbOverlap,
  };
})();
