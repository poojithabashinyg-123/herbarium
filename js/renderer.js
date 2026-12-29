window.Game = window.Game || {};

window.Game.Renderer = (function () {
  const C = window.Game.Config;
  const P = C.PALETTE;

  // Ambient floating pollen motes
  const motes = Array.from({ length: 34 }, (_, i) => ({
    x: (i * 97) % C.VIEW_W,
    y: (i * 61) % C.VIEW_H,
    r: 1.2 + (i % 3) * 0.7,
    speed: 10 + (i % 5) * 4,
    phase: i * 0.7,
  }));

  function drawBackground(ctx, level, camX, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, C.VIEW_H);
    grad.addColorStop(0, level.theme.skyTop);
    grad.addColorStop(1, level.theme.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);

    // Conservatory glasshouse arches (parallax layer)
    ctx.save();
    ctx.strokeStyle = level.theme.arch;
    ctx.lineWidth = 3;
    const archSpan = 180;
    const offset = -(camX * 0.2) % archSpan;
    for (let x = offset - archSpan; x < C.VIEW_W + archSpan; x += archSpan) {
      // Vertical ribs
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, C.VIEW_H);
      ctx.stroke();

      // Arch top
      ctx.beginPath();
      ctx.arc(x + archSpan / 2, 170, archSpan / 2, Math.PI, 0, false);
      ctx.stroke();
    }

    // Distant horizontal brass truss
    ctx.fillStyle = "rgba(217, 164, 65, 0.06)";
    ctx.fillRect(0, 166, C.VIEW_W, 6);
    ctx.restore();

    // Soft floating pollen motes
    ctx.save();
    ctx.fillStyle = "rgba(255, 242, 180, 0.45)";
    for (const m of motes) {
      const mx = (m.x - camX * 0.35 + time * m.speed * 0.4) % (C.VIEW_W + 40);
      const drawX = mx < -20 ? mx + C.VIEW_W + 40 : mx;
      const drawY = m.y + Math.sin(time * 1.1 + m.phase) * 14;
      ctx.beginPath();
      ctx.arc(drawX, drawY, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlatform(ctx, plat) {
    const { x, y, w, h, kind } = plat;
    if (kind === "brass") {
      // Brass riveted beam
      ctx.fillStyle = P.brassDark;
      ctx.fillRect(x, y, w, h);
      const grad = ctx.createLinearGradient(0, y, 0, y + 18);
      grad.addColorStop(0, P.brassBright);
      grad.addColorStop(1, P.brass);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, Math.min(16, h));

      // Rivets
      ctx.fillStyle = "#5a3d10";
      for (let rx = x + 12; rx < x + w - 8; rx += 32) {
        ctx.beginPath();
        ctx.arc(rx, y + 8, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    } else {
      // Earth & moss conservatory ledge
      ctx.fillStyle = P.soil;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = P.soilDark;
      for (let sx = x + 8; sx < x + w - 12; sx += 44) {
        ctx.fillRect(sx, y + 22, 18, 8);
      }
      // Lush moss cap
      ctx.fillStyle = P.moss;
      ctx.fillRect(x, y, w, Math.min(14, h));
      ctx.fillStyle = P.mossBright;
      ctx.fillRect(x, y, w, Math.min(5, h));
      // Overhang tufts
      ctx.fillStyle = P.moss;
      for (let tx = x + 6; tx < x + w - 10; tx += 22) {
        ctx.beginPath();
        ctx.arc(tx, y + 13, 5, 0, Math.PI);
        ctx.fill();
      }
    }
  }

  function drawMovingPlatform(ctx, plat, time) {
    // Faint rail line showing movement path
    ctx.save();
    ctx.strokeStyle = "rgba(242, 204, 115, 0.2)";
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(plat.baseX + plat.w / 2 - plat.dx, plat.baseY + plat.h / 2 - plat.dy);
    ctx.lineTo(plat.baseX + plat.w / 2 + plat.dx, plat.baseY + plat.h / 2 + plat.dy);
    ctx.stroke();
    ctx.restore();

    // Solenoid lift body
    const { x, y, w, h } = plat;
    ctx.fillStyle = "#4d3514";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = P.brass;
    ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = P.brassBright;
    ctx.fillRect(x + 4, y + 2, w - 8, 3);

    // Glowing copper coil indicator
    const pulse = 0.65 + Math.sin(time * 6 + plat.phase) * 0.35;
    ctx.fillStyle = `rgba(108, 229, 200, ${pulse})`;
    ctx.fillRect(x + w / 2 - 12, y + 12, 24, 5);
  }

  function drawSpore(ctx, s, time) {
    if (s.collected) return;
    const bob = Math.sin(time * 3.8 + s.bobOffset) * 5;
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h / 2 + bob;

    // Glow
    ctx.save();
    ctx.fillStyle = P.sporeGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();

    // Diamond seed core
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(time * 2.5 + s.bobOffset) * 0.25);
    ctx.fillStyle = P.spore;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-2, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSpring(ctx, sp) {
    const compress = sp.bounceTimer > 0 ? Math.sin(sp.bounceTimer * 25) * 4 : 0;
    const topY = sp.y + compress;

    // Coil base
    ctx.strokeStyle = P.brassBright;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sp.x + 8, sp.y + sp.h);
    ctx.lineTo(sp.x + sp.w - 8, sp.y + sp.h - 4);
    ctx.lineTo(sp.x + 8, topY + 6);
    ctx.stroke();

    // Pad cap
    ctx.fillStyle = P.portal;
    ctx.fillRect(sp.x, topY, sp.w, 8);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(sp.x + 4, topY + 1, sp.w - 8, 2);
  }

  function drawThorns(ctx, t) {
    ctx.fillStyle = P.danger;
    const count = Math.max(2, Math.floor(t.w / 14));
    const sw = t.w / count;
    for (let i = 0; i < count; i++) {
      const sx = t.x + i * sw;
      ctx.beginPath();
      ctx.moveTo(sx, t.y + t.h);
      ctx.lineTo(sx + sw / 2, t.y);
      ctx.lineTo(sx + sw, t.y + t.h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = P.dangerBright;
      ctx.beginPath();
      ctx.moveTo(sx + sw * 0.25, t.y + t.h * 0.65);
      ctx.lineTo(sx + sw / 2, t.y + 2);
      ctx.lineTo(sx + sw * 0.55, t.y + t.h * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = P.danger;
    }
  }

  function drawBeetle(ctx, b, time) {
    if (!b.alive) return;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;

    // Legs
    ctx.strokeStyle = "#1d140e";
    ctx.lineWidth = 2.5;
    const step = Math.sin(time * 14) * 3;
    ctx.beginPath();
    ctx.moveTo(b.x + 6, b.y + b.h - 2);
    ctx.lineTo(b.x + 4 + step, b.y + b.h + 2);
    ctx.moveTo(b.x + b.w - 6, b.y + b.h - 2);
    ctx.lineTo(b.x + b.w - 4 - step, b.y + b.h + 2);
    ctx.stroke();

    // Copper shell
    ctx.fillStyle = "#c95f3c";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, b.w / 2, b.h / 2, 0, Math.PI, 0, false);
    ctx.lineTo(b.x + b.w, b.y + b.h);
    ctx.lineTo(b.x, b.y + b.h);
    ctx.closePath();
    ctx.fill();

    // Highlight stripe
    ctx.fillStyle = P.brassBright;
    ctx.fillRect(cx - 3, b.y + 3, 6, b.h - 6);

    // Eye
    const eyeX = b.dir > 0 ? b.x + b.w - 7 : b.x + 7;
    ctx.fillStyle = "#fff5d1";
    ctx.beginPath();
    ctx.arc(eyeX, cy + 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1b1410";
    ctx.beginPath();
    ctx.arc(eyeX + b.dir * 1, cy + 1, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCheckpoint(ctx, cp, time) {
    // Brass pole
    ctx.fillStyle = P.brass;
    ctx.fillRect(cp.x + cp.w / 2 - 2, cp.y, 4, cp.h);
    // Lamp lantern
    const glowing = cp.active;
    const pulse = glowing ? 0.8 + Math.sin(time * 5) * 0.2 : 0.3;
    if (glowing) {
      ctx.fillStyle = `rgba(108, 229, 200, ${pulse * 0.35})`;
      ctx.beginPath();
      ctx.arc(cp.x + cp.w / 2, cp.y + 8, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = glowing ? P.portal : "#5b6963";
    ctx.beginPath();
    ctx.arc(cp.x + cp.w / 2, cp.y + 8, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGoalPortal(ctx, g, time) {
    const cx = g.x + g.w / 2;
    const cy = g.y + g.h / 2;

    // Outer brass arch
    ctx.fillStyle = P.brassDark;
    ctx.beginPath();
    ctx.roundRect(g.x - 6, g.y - 6, g.w + 12, g.h + 10, [28, 28, 6, 6]);
    ctx.fill();
    ctx.strokeStyle = P.brassBright;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Glowing portal swirl
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, g.h * 0.6);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.45, P.portal);
    grad.addColorStop(1, "rgba(26, 80, 74, 0.2)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(g.x, g.y, g.w, g.h, [22, 22, 4, 4]);
    ctx.fill();

    // Orbiting sparkle
    const ox = cx + Math.cos(time * 3.5) * 14;
    const oy = cy + Math.sin(time * 3.5) * 24;
    ctx.fillStyle = "#fff8c4";
    ctx.beginPath();
    ctx.arc(ox, oy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(ctx, p, time) {
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) return;

    const cx = p.x + p.w / 2;
    const bottomY = p.y + p.h;

    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(p.scaleX * p.facing, p.scaleY);

    // Legs (tiny walking swing)
    const runSwing = Math.abs(p.vx) > 20 && p.grounded ? Math.sin(p.animTime * 16) * 5 : 0;
    ctx.fillStyle = "#4d3616";
    ctx.fillRect(-9 + runSwing * 0.6, -6, 6, 6);
    ctx.fillRect(3 - runSwing * 0.6, -6, 6, 6);

    // Brass-coil body
    ctx.fillStyle = P.brass;
    ctx.beginPath();
    ctx.roundRect(-p.w / 2, -p.h + 4, p.w, p.h - 8, 9);
    ctx.fill();
    ctx.strokeStyle = P.brassBright;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing solenoid core stripe
    ctx.fillStyle = P.portal;
    ctx.fillRect(-7, -19, 14, 5);

    // Little leaf sprout on top
    const sway = Math.sin(time * 4 + p.vx * 0.01) * 0.15;
    ctx.save();
    ctx.translate(0, -p.h + 4);
    ctx.rotate(sway);
    ctx.fillStyle = P.mossBright;
    ctx.beginPath();
    ctx.ellipse(-6, -6, 7, 4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(6, -5, 6, 3.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Eye
    ctx.fillStyle = "#17211a";
    ctx.beginPath();
    ctx.arc(6, -24, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(7, -25, 1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles(ctx, particles) {
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function render(ctx, state) {
    const { level, player, particles, camX, camY, shakeX, shakeY, time } = state;
    ctx.clearRect(0, 0, C.VIEW_W, C.VIEW_H);

    drawBackground(ctx, level, camX, time);

    ctx.save();
    ctx.translate(-Math.round(camX + shakeX), -Math.round(camY + shakeY));

    for (const plat of level.platforms) drawPlatform(ctx, plat);
    for (const mp of level.movingPlatforms) drawMovingPlatform(ctx, mp, time);
    for (const th of level.thorns) drawThorns(ctx, th);
    for (const sp of level.springs) drawSpring(ctx, sp);
    for (const cp of level.checkpoints) drawCheckpoint(ctx, cp, time);
    drawGoalPortal(ctx, level.goal, time);
    for (const s of level.spores) drawSpore(ctx, s, time);
    for (const b of level.beetles) drawBeetle(ctx, b, time);
    drawPlayer(ctx, player, time);
    drawParticles(ctx, particles);

    ctx.restore();
  }

  return { render };
})();
