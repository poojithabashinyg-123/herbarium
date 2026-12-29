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

    // Conservatory glasshouse walls & arches (parallax layer)
    ctx.save();
    const archSpan = 180;
    const offset = -(camX * 0.2) % archSpan;
    for (let x = offset - archSpan; x < C.VIEW_W + archSpan; x += archSpan) {
      // Tinted glass wall pane
      const paneGrad = ctx.createLinearGradient(x, 0, x + archSpan, C.VIEW_H);
      paneGrad.addColorStop(0, "rgba(215, 250, 240, 0.05)");
      paneGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.015)");
      paneGrad.addColorStop(1, "rgba(180, 235, 220, 0.04)");
      ctx.fillStyle = paneGrad;
      ctx.fillRect(x + 4, 0, archSpan - 8, C.VIEW_H);

      // Diagonal glass specular reflection streak
      ctx.fillStyle = "rgba(255, 255, 240, 0.035)";
      ctx.beginPath();
      ctx.moveTo(x + 28, 0);
      ctx.lineTo(x + 62, 0);
      ctx.lineTo(x + 12, 220);
      ctx.lineTo(x + 4, 180);
      ctx.closePath();
      ctx.fill();

      // Mullion bars & arched ribs
      ctx.strokeStyle = level.theme.arch;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, C.VIEW_H);
      ctx.stroke();

      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + archSpan / 2, 170);
      ctx.lineTo(x + archSpan / 2, C.VIEW_H);
      ctx.stroke();

      // Arch top
      ctx.lineWidth = 3;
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

    // Expressive animation states: idle, run, jump, fall
    const breath = p.animState === "idle" ? Math.sin(time * 3.5) * 0.03 : 0;
    const tilt = p.animState === "run" ? 0.09 : p.animState === "jump" ? -0.06 : p.animState === "fall" ? 0.05 : 0;

    ctx.save();
    ctx.translate(cx, bottomY);
    ctx.scale(p.scaleX * p.facing, (p.scaleY + breath));
    ctx.rotate(tilt);

    // Legs (walking swing or tucked jump pose)
    const runSwing = p.animState === "run" ? Math.sin(p.animTime * 16) * 5 : 0;
    const legLift = p.animState === "jump" ? -3 : p.animState === "fall" ? 2 : 0;
    ctx.fillStyle = "#4d3616";
    ctx.fillRect(-9 + runSwing * 0.6, -6 + legLift, 6, 6);
    ctx.fillRect(3 - runSwing * 0.6, -6 - legLift * 0.5, 6, 6);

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

  function drawVine(ctx, v, time) {
    ctx.save();
    ctx.strokeStyle = "#3a7d4a";
    ctx.lineWidth = 3;
    const sway = Math.sin(time * 1.4 + v.phase) * 10;
    ctx.beginPath();
    ctx.moveTo(v.x, v.y);
    ctx.quadraticCurveTo(v.x + sway * 0.6, v.y + v.len * 0.5, v.x + sway, v.y + v.len);
    ctx.stroke();

    // Small leaves along vine
    ctx.fillStyle = P.mossBright;
    for (let i = 1; i <= 5; i++) {
      const t = i / 5.2;
      const lx = v.x + sway * t * t;
      const ly = v.y + v.len * t;
      const dir = i % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.ellipse(lx + dir * 7, ly, 7, 3.5, dir * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFlower(ctx, f, time) {
    const sway = Math.sin(time * 2.1 + f.phase) * 3;
    const stemH = 18 * f.size;
    const fx = f.x + sway;
    const fy = f.y - stemH;

    // Stem
    ctx.strokeStyle = "#3f8c4f";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y);
    ctx.quadraticCurveTo(f.x + sway * 0.4, f.y - stemH * 0.5, fx, fy);
    ctx.stroke();

    // Petals
    ctx.fillStyle = f.color;
    const petalR = 4.2 * f.size;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 + Math.sin(time * 1.2 + f.phase) * 0.1;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * (petalR + 1), fy + Math.sin(a) * (petalR + 1), petalR, 0, Math.PI * 2);
      ctx.fill();
    }
    // Center pollen core
    ctx.fillStyle = "#fff3a1";
    ctx.beginPath();
    ctx.arc(fx, fy, 3.2 * f.size, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConduits(ctx, level, time) {
    for (const sol of level.solenoids) {
      const lock = level.pinLocks.find((l) => l.id === sol.id);
      if (!lock) continue;
      ctx.save();
      const sx = sol.x + sol.w / 2;
      const sy = sol.y + sol.h - 6;
      const lx = lock.x + lock.w / 2;
      const ly = lock.y + lock.h - 10;

      ctx.strokeStyle = sol.active ? P.portal : "rgba(217, 164, 65, 0.35)";
      ctx.lineWidth = sol.active ? 3.5 : 2.5;
      if (sol.active) {
        ctx.shadowColor = P.portal;
        ctx.shadowBlur = 6 + Math.sin(time * 8) * 3;
      }
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = sol.active ? -time * 40 : 0;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, Math.max(sy, ly) + 18);
      ctx.lineTo(lx, Math.max(sy, ly) + 18);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSolenoid(ctx, s, time) {
    const { x, y, w, h, active } = s;
    // Brass pedestal base
    ctx.fillStyle = P.brassDark;
    ctx.fillRect(x, y + h - 10, w, 10);
    ctx.fillStyle = P.brass;
    ctx.fillRect(x + 4, y + 12, w - 8, h - 22);

    // Copper coil windings
    ctx.fillStyle = active ? P.portal : "#c96f3a";
    for (let cy = y + 16; cy < y + h - 12; cy += 6) {
      ctx.fillRect(x + 7, cy, w - 14, 3);
    }

    // Animated plunger pin on top
    const pinOffset = active ? 8 : 0;
    ctx.fillStyle = active ? P.portal : P.brassBright;
    ctx.fillRect(x + w / 2 - 6, y + pinOffset, 12, 14 - pinOffset * 0.4);

    // Glowing halo when energized
    if (active) {
      const pulse = 0.25 + Math.sin(time * 6) * 0.1;
      ctx.fillStyle = `rgba(108, 229, 200, ${pulse})`;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, 30, 0, Math.PI * 2);
      ctx.fill();

      // Energized badge
      ctx.fillStyle = P.portal;
      ctx.font = "bold 10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText("ACTIVE", x + w / 2, y - 10);
    } else if (s.inRange) {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const dist = Math.min(Math.abs(s.pulsePhase - 0.5), 0.5);
      const inWindow = dist <= (s.pulseWindow / s.pulsePeriod) * 0.5;

      // Static target ring
      ctx.save();
      ctx.strokeStyle = inWindow ? P.portal : "rgba(242, 204, 115, 0.45)";
      ctx.lineWidth = inWindow ? 3 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 30, 0, Math.PI * 2);
      ctx.stroke();

      // Contracting rhythmic pulse ring
      const ringR = 16 + (1 - Math.abs(s.pulsePhase - 0.5) * 2) * 24;
      ctx.strokeStyle =
        s.pulseFeedback > 0
          ? P.portal
          : s.pulseFeedback < 0
            ? P.dangerBright
            : inWindow
              ? "#fff59e"
              : P.brassBright;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Progress bar above solenoid
      const barW = 54;
      const barH = 7;
      const bx = cx - barW / 2;
      const by = y - 20;
      ctx.fillStyle = "rgba(19, 34, 28, 0.9)";
      ctx.strokeStyle = P.brassBright;
      ctx.lineWidth = 1;
      ctx.fillRect(bx, by, barW, barH);
      ctx.strokeRect(bx, by, barW, barH);

      const segW = (barW - 2) / s.pulseTotal;
      for (let i = 0; i < s.pulseTotal; i++) {
        if (i < s.pulseProgress) {
          ctx.fillStyle = P.portal;
          ctx.fillRect(bx + 1 + i * segW, by + 1, segW - 1.5, barH - 2);
        }
      }

      // Floating [E] prompt
      const px = cx;
      const py = by - 14 + Math.sin(time * 5) * 2;
      ctx.fillStyle = inWindow ? P.portal : "rgba(19, 34, 28, 0.92)";
      ctx.strokeStyle = inWindow ? "#fff" : P.brassBright;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px - 14, py - 10, 28, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = inWindow ? "#102019" : P.brassBright;
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("E", px, py + 0.5);
    }
  }

  function drawPinLock(ctx, l, time) {
    const slide = l.openProgress * (l.h - 16);
    const drawH = Math.max(14, l.h - slide);
    const cx = l.x + l.w / 2;

    // Frame guide rails
    ctx.strokeStyle = P.brassDark;
    ctx.lineWidth = 3;
    ctx.strokeRect(l.x - 2, l.y - 2, l.w + 4, l.h + 4);

    // Expanding unlocking shockwave ring
    if (l.unlockFlash && l.unlockFlash > 0) {
      const p = 1 - l.unlockFlash;
      ctx.save();
      ctx.strokeStyle = `rgba(108, 229, 200, ${l.unlockFlash})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, l.y + l.h / 2, 16 + p * 54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Mechanical rotating brass gear on top rail
    ctx.save();
    ctx.translate(cx, l.y - 2);
    ctx.rotate(l.open ? time * 3.5 : 0);
    ctx.fillStyle = l.open ? P.portal : P.brass;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.fillRect(-3, -10, 6, 4);
    }
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Gate body
    ctx.fillStyle = l.open ? "rgba(79, 155, 94, 0.55)" : "#5c421d";
    ctx.fillRect(l.x, l.y, l.w, drawH);
    ctx.fillStyle = l.open ? P.portal : P.brass;
    ctx.fillRect(l.x + 3, l.y + 3, l.w - 6, Math.max(6, drawH - 6));

    // Botanical flower lock emblem (bud when locked, glowing bloom when unlocked)
    const flowerY = l.open ? l.y + 10 : l.y + drawH / 2;
    const bloom = l.openProgress;
    if (l.open) {
      ctx.fillStyle = `rgba(108, 229, 200, ${0.22 + Math.sin(time * 5) * 0.08})`;
      ctx.beginPath();
      ctx.arc(cx, flowerY, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // Petals
    const petalCount = 5;
    for (let i = 0; i < petalCount; i++) {
      const a = (i * Math.PI * 2) / petalCount + bloom * 0.6;
      const dist = 2.5 + bloom * 6.5;
      ctx.fillStyle = l.open ? "#ffe87a" : "#b85c4d";
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, flowerY + Math.sin(a) * dist, 3.2 + bloom * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Center core
    ctx.fillStyle = l.open ? "#ffffff" : "#2b1c0a";
    ctx.beginPath();
    ctx.arc(cx, flowerY, 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Status label
    ctx.fillStyle = l.open ? P.portal : P.brassBright;
    ctx.font = "bold 10px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(l.open ? "OPEN" : "LOCKED", cx, l.y - 16);
  }

  function drawUnstableTile(ctx, t, time) {
    if (t.state === "collapsed") {
      // Faint ghost outline showing where it will respawn
      ctx.save();
      ctx.strokeStyle = "rgba(212, 167, 114, 0.25)";
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(t.x + 1, t.y + 1, t.w - 2, t.h - 2);
      ctx.restore();
      return;
    }

    const shaking = t.state === "shaking";
    const progress = shaking ? 1 - Math.max(0, t.timer / 2.0) : 0;
    const jitter = shaking ? (1 + progress * 3.2) : 0;
    const ox = shaking ? Math.sin(time * 55) * jitter : 0;
    const oy = shaking ? Math.cos(time * 48) * (jitter * 0.5) : 0;

    ctx.save();
    ctx.translate(ox, oy);

    // Cracked terracotta/sandstone slab
    ctx.fillStyle = shaking ? "#9e6240" : "#7d583c";
    ctx.fillRect(t.x, t.y, t.w, t.h);
    ctx.fillStyle = shaking ? "#e09a67" : "#b88a63";
    ctx.fillRect(t.x, t.y, t.w, 6);

    // Progressive fracture cracks
    ctx.strokeStyle = "#2b1910";
    ctx.lineWidth = shaking ? 2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(t.x + t.w * 0.28, t.y);
    ctx.lineTo(t.x + t.w * 0.34, t.y + t.h * 0.55);
    if (progress > 0.25) ctx.lineTo(t.x + t.w * 0.25, t.y + t.h);
    ctx.moveTo(t.x + t.w * 0.72, t.y);
    ctx.lineTo(t.x + t.w * 0.66, t.y + t.h * 0.5);
    if (progress > 0.5) ctx.lineTo(t.x + t.w * 0.78, t.y + t.h);
    if (progress > 0.75) {
      ctx.moveTo(t.x + t.w * 0.5, t.y);
      ctx.lineTo(t.x + t.w * 0.48, t.y + t.h);
    }
    ctx.stroke();

    // Countdown bar & numeric timer when shaking
    if (shaking) {
      const barW = t.w - 8;
      ctx.fillStyle = "rgba(20, 12, 8, 0.7)";
      ctx.fillRect(t.x + 4, t.y + t.h - 7, barW, 4);
      ctx.fillStyle = t.timer < 0.6 ? P.dangerBright : "#ffe066";
      ctx.fillRect(t.x + 4, t.y + t.h - 7, barW * Math.max(0, t.timer / 2.0), 4);

      ctx.fillStyle = t.timer < 0.6 ? P.dangerBright : "#fff5b8";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${Math.max(0, t.timer).toFixed(1)}s`, t.x + t.w / 2, t.y - 6);
    }

    ctx.restore();
  }

  function drawSporeCloud(ctx, c, time) {
    const pulse = 0.88 + Math.sin(time * (c.danger ? 7 : 2.2) + c.phase) * 0.12;
    const r = c.r * pulse;

    ctx.save();
    const grad = ctx.createRadialGradient(c.x, c.y, r * 0.1, c.x, c.y, r);
    if (c.danger) {
      grad.addColorStop(0, "rgba(226, 90, 115, 0.52)");
      grad.addColorStop(0.65, "rgba(180, 60, 95, 0.28)");
      grad.addColorStop(1, "rgba(180, 60, 95, 0)");
    } else {
      grad.addColorStop(0, "rgba(130, 230, 195, 0.32)");
      grad.addColorStop(0.7, "rgba(95, 190, 155, 0.14)");
      grad.addColorStop(1, "rgba(95, 190, 155, 0)");
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Dashed perimeter & cycle label
    ctx.strokeStyle = c.danger ? "rgba(255, 130, 145, 0.6)" : "rgba(108, 229, 200, 0.3)";
    ctx.lineWidth = c.danger ? 2 : 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 0.9, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = c.danger ? "#ff9fb0" : "rgba(170, 240, 215, 0.7)";
    ctx.font = "bold 10px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText(c.danger ? "TOXIC" : "SAFE", c.x, c.y - r * 0.9 - 6);
    ctx.restore();
  }

  function render(ctx, state) {
    const { level, player, particles, camX, camY, shakeX, shakeY, contamination = 0, time } = state;
    ctx.clearRect(0, 0, C.VIEW_W, C.VIEW_H);

    drawBackground(ctx, level, camX, time);

    ctx.save();
    ctx.translate(-Math.round(camX + shakeX), -Math.round(camY + shakeY));

    // Hanging conservatory vines
    for (const v of level.vines || []) drawVine(ctx, v, time);

    // Optional in-world tutorial signposts
    if (level.signs && level.signs.length) {
      ctx.save();
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.textAlign = "center";
      for (const sg of level.signs) {
        const tw = ctx.measureText(sg.text).width + 16;
        ctx.fillStyle = "rgba(19, 34, 28, 0.78)";
        ctx.strokeStyle = "rgba(242, 204, 115, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(sg.x - tw / 2, sg.y - 12, tw, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = P.brassBright;
        ctx.fillText(sg.text, sg.x, sg.y + 4);
      }
      ctx.restore();
    }

    // Conduit wires linking solenoids to pin-locks
    drawConduits(ctx, level, time);

    // Platforms & blooming flowers
    for (const plat of level.platforms) drawPlatform(ctx, plat);
    for (const f of level.flowers || []) drawFlower(ctx, f, time);
    for (const mp of level.movingPlatforms) drawMovingPlatform(ctx, mp, time);
    for (const ut of level.unstableTiles || []) drawUnstableTile(ctx, ut, time);
    for (const th of level.thorns) drawThorns(ctx, th);
    for (const sp of level.springs) drawSpring(ctx, sp);
    for (const sol of level.solenoids || []) drawSolenoid(ctx, sol, time);
    for (const lock of level.pinLocks || []) drawPinLock(ctx, lock, time);
    for (const cp of level.checkpoints) drawCheckpoint(ctx, cp, time);
    drawGoalPortal(ctx, level.goal, time);
    for (const s of level.spores) drawSpore(ctx, s, time);
    for (const sc of level.sporeClouds || []) drawSporeCloud(ctx, sc, time);
    for (const b of level.beetles) drawBeetle(ctx, b, time);
    drawPlayer(ctx, player, time);
    drawParticles(ctx, particles);

    ctx.restore();

    // High-contamination warning vignette
    if (contamination > 40) {
      const alpha = Math.min(0.42, ((contamination - 40) / 60) * 0.42);
      const vig = ctx.createRadialGradient(
        C.VIEW_W / 2, C.VIEW_H / 2, C.VIEW_H * 0.3,
        C.VIEW_W / 2, C.VIEW_H / 2, C.VIEW_W * 0.65
      );
      vig.addColorStop(0, "rgba(226, 90, 115, 0)");
      vig.addColorStop(1, `rgba(226, 90, 115, ${alpha})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
    }
  }

  return { render };
})();
