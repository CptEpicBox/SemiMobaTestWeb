import { BUSHES, LANE, WORLD_H, WORLD_W } from "./world";
import type { GameState, Unit } from "./types";

const ALLY = "#37d5ff";
const FOE = "#ff4655";
const GOLD = "#ffd873";

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hpBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pct: number, color: string): void {
  ctx.fillStyle = "rgba(3,8,12,0.85)";
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * Math.max(0, Math.min(1, pct))), h);
}

function diamond(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s, y);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s, y);
  ctx.closePath();
}

export function drawGame(ctx: CanvasRenderingContext2D, gs: GameState, ground: HTMLCanvasElement): void {
  const { viewW: w, viewH: h, zoom } = gs;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#050b11";
  ctx.fillRect(0, 0, w, h);

  const shX = (Math.random() - 0.5) * gs.shake;
  const shY = (Math.random() - 0.5) * gs.shake;

  ctx.save();
  ctx.translate(w / 2 + shX, h / 2 + shY);
  ctx.scale(zoom, zoom);
  ctx.translate(-gs.camX, -gs.camY);

  const halfW = w / 2 / zoom + 120;
  const halfH = h / 2 / zoom + 120;
  const vis = (x: number, y: number): boolean =>
    Math.abs(x - gs.camX) < halfW && Math.abs(y - gs.camY) < halfH;

  ctx.drawImage(ground, 0, 0);

  // waypoint queue + marker
  if (gs.waypoints.length > 1) {
    ctx.strokeStyle = "rgba(255,216,115,0.4)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(gs.player.x, gs.player.y);
    for (const wp of gs.waypoints) ctx.lineTo(wp.x, wp.y);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 1; i < gs.waypoints.length; i++) {
      const wp = gs.waypoints[i];
      ctx.strokeStyle = "rgba(255,216,115,0.75)";
      ctx.lineWidth = 2;
      diamond(ctx, wp.x, wp.y, 6);
      ctx.stroke();
    }
  }
  if (gs.marker) {
    const m = gs.marker;
    const a = Math.max(0, Math.min(1, m.ttl / 1.15));
    const pulse = 1 + Math.sin(gs.time * 10) * 0.18;
    ctx.strokeStyle = `rgba(82,217,124,${0.85 * a})`;
    ctx.lineWidth = 3;
    diamond(ctx, m.x, m.y, 13 * pulse);
    ctx.stroke();
    ctx.strokeStyle = `rgba(82,217,124,${0.4 * a})`;
    ctx.lineWidth = 2;
    diamond(ctx, m.x, m.y, 21 * pulse);
    ctx.stroke();
    ctx.fillStyle = `rgba(82,217,124,${0.8 * a})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // structures
  for (const u of gs.units) {
    if (u.kind === "tower" && vis(u.x, u.y)) drawTower(ctx, gs, u);
    if (u.kind === "nexus" && vis(u.x, u.y)) drawNexus(ctx, gs, u);
  }

  // brush canopy (animated sway)
  for (const b of BUSHES) {
    if (!vis(b.x, b.y)) continue;
    for (let i = 0; i < 3; i++) {
      const sw = Math.sin(gs.time * 1.3 + i * 2.1 + b.x) * 5;
      const ox = Math.cos((i / 3) * Math.PI * 2) * b.r * 0.42 + sw;
      const oy = Math.sin((i / 3) * Math.PI * 2) * b.r * 0.42 + sw * 0.5;
      ctx.fillStyle = i === 0 ? "#17604a" : "#124a39";
      ctx.beginPath();
      ctx.arc(b.x + ox, b.y + oy, b.r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(46,150,105,0.35)";
      ctx.beginPath();
      ctx.arc(b.x + ox - 8, b.y + oy - 10, b.r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // units: creeps then heroes
  for (const u of gs.units) {
    if (u.kind !== "creep" || !u.alive || !vis(u.x, u.y)) continue;
    drawCreep(ctx, u);
  }
  for (const u of gs.units) {
    if (u.kind !== "hero" || !vis(u.x, u.y)) continue;
    drawHero(ctx, gs, u);
  }

  // target reticle
  const tgt = gs.units.find((u) => u.id === gs.player.targetId && u.alive);
  if (tgt) {
    const pulse = 1 + Math.sin(gs.time * 9) * 0.15;
    ctx.strokeStyle = "rgba(255,70,85,0.9)";
    ctx.lineWidth = 2.5;
    diamond(ctx, tgt.x, tgt.y, (tgt.r + 12) * pulse);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,70,85,0.35)";
    diamond(ctx, tgt.x, tgt.y, (tgt.r + 20) * pulse);
    ctx.stroke();
  }

  // beams
  for (const b of gs.beams) {
    const a = b.ttl / b.max;
    ctx.strokeStyle = b.color;
    ctx.globalAlpha = a * 0.35;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.globalAlpha = a;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // projectiles
  for (const p of gs.projectiles) {
    if (!vis(p.x, p.y)) continue;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 12);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.35, p.color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // particles
  for (const pt of gs.particles) {
    if (!vis(pt.x, pt.y)) continue;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // floating combat text
  for (const f of gs.floats) {
    if (!vis(f.x, f.y)) continue;
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / (f.maxLife * 0.6)));
    ctx.font = `700 ${f.size}px Rajdhani, sans-serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(3,8,12,0.9)";
    ctx.strokeText(f.txt, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.txt, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // ── screen space ──
  // vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(2,6,10,0.6)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // hurt / low hp
  if (gs.hurtTtl > 0) {
    ctx.fillStyle = `rgba(255,40,60,${gs.hurtTtl * 0.28})`;
    ctx.fillRect(0, 0, w, h);
  }
  const p = gs.player;
  if (p.alive && p.hp / p.maxHp < 0.3) {
    const a = 0.12 + Math.sin(gs.time * 6) * 0.07;
    const lg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.7);
    lg.addColorStop(0, "rgba(255,40,60,0)");
    lg.addColorStop(1, `rgba(255,40,60,${a})`);
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, h);
  }

  drawMinimap(ctx, gs);
}

function drawTower(ctx: CanvasRenderingContext2D, gs: GameState, u: Unit): void {
  const col = u.team === "ally" ? ALLY : FOE;
  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(u.x + 5, u.y + u.r * 0.5, u.r * 1.1, u.r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!u.alive) {
    ctx.fillStyle = "#1c2731";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + u.id;
      ctx.beginPath();
      ctx.moveTo(u.x + Math.cos(a) * 12, u.y + Math.sin(a) * 12 - 14);
      ctx.lineTo(u.x + Math.cos(a) * u.r * 0.8, u.y + Math.sin(a) * u.r * 0.8);
      ctx.lineTo(u.x + Math.cos(a + 0.5) * u.r * 0.6, u.y + Math.sin(a + 0.5) * u.r * 0.6);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  // base octagon
  ctx.fillStyle = "#243442";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = u.x + Math.cos(a) * u.r;
    const py = u.y + Math.sin(a) * u.r * 0.82;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(120,170,190,0.3)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // pillar
  ctx.fillStyle = "#2e4253";
  ctx.fillRect(u.x - 13, u.y - 66, 26, 66);
  ctx.fillStyle = "#3a5266";
  ctx.fillRect(u.x - 13, u.y - 66, 8, 66);

  // glowing core
  const pulse = 0.75 + Math.sin(gs.time * 3 + u.id) * 0.25;
  const g = ctx.createRadialGradient(u.x, u.y - 74, 2, u.x, u.y - 74, 34);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.3, col);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = pulse;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(u.x, u.y - 74, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = col;
  diamond(ctx, u.x, u.y - 74, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (u.hp < u.maxHp) hpBar(ctx, u.x - 26, u.y - u.r - 16, 52, 6, u.hp / u.maxHp, col);
}

function drawNexus(ctx: CanvasRenderingContext2D, gs: GameState, u: Unit): void {
  const col = u.team === "ally" ? ALLY : FOE;
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath();
  ctx.ellipse(u.x + 6, u.y + u.r * 0.5, u.r * 1.15, u.r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!u.alive) {
    ctx.fillStyle = "#1a242e";
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + u.id;
      const rl = u.r * (0.4 + (i % 3) * 0.2);
      ctx.beginPath();
      ctx.moveTo(u.x + Math.cos(a) * 10, u.y + Math.sin(a) * 10 - 10);
      ctx.lineTo(u.x + Math.cos(a) * rl, u.y + Math.sin(a) * rl);
      ctx.lineTo(u.x + Math.cos(a + 0.45) * rl * 0.7, u.y + Math.sin(a + 0.45) * rl * 0.7);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  // pedestal
  ctx.fillStyle = "#243442";
  ctx.beginPath();
  ctx.ellipse(u.x, u.y + 16, u.r * 0.95, u.r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  const spin = gs.time * (u.team === "ally" ? 0.9 : -0.9);
  const bob = Math.sin(gs.time * 2 + u.id) * 5;
  const cy = u.y - 26 + bob;

  const g = ctx.createRadialGradient(u.x, cy, 4, u.x, cy, 92);
  g.addColorStop(0, col);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(u.x, cy, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(u.x, cy);
  ctx.rotate(spin);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fillRect(-34, -34, 68, 68);
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.strokeRect(-30, -30, 60, 60);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = col;
  ctx.fillRect(-21, -21, 42, 42);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(-9, -9, 18, 18);
  ctx.restore();

  // orbiting shards
  for (let i = 0; i < 3; i++) {
    const a = spin * 1.6 + (i / 3) * Math.PI * 2;
    const sx = u.x + Math.cos(a) * 58;
    const sy = cy + Math.sin(a) * 30;
    ctx.fillStyle = col;
    diamond(ctx, sx, sy, 6);
    ctx.fill();
  }

  if (u.hp < u.maxHp) hpBar(ctx, u.x - 34, u.y - u.r - 30, 68, 7, u.hp / u.maxHp, col);
}

function drawCreep(ctx: CanvasRenderingContext2D, u: Unit): void {
  const col = u.team === "ally" ? ALLY : FOE;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(u.x + 2, u.y + u.r * 0.7, u.r * 0.95, u.r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(u.x - 4, u.y - 5, 2, u.x, u.y, u.r + 2);
  g.addColorStop(0, u.flash > 0 ? "#ffffff" : u.team === "ally" ? "#1f7f9c" : "#9c3038");
  g.addColorStop(1, u.flash > 0 ? col : u.team === "ally" ? "#0e3a4a" : "#481218");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(u.x, u.y, u.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.75;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // glyph
  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.rotate(u.facing);
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 2;
  if (u.ranged) {
    ctx.beginPath();
    ctx.arc(3, 0, 3.4, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-2, -6);
    ctx.lineTo(8, 2);
    ctx.moveTo(-2, 6);
    ctx.lineTo(8, -2);
    ctx.stroke();
  }
  ctx.restore();

  if (u.hp < u.maxHp) hpBar(ctx, u.x - 13, u.y - u.r - 9, 26, 4, u.hp / u.maxHp, col);
}

function drawHero(ctx: CanvasRenderingContext2D, gs: GameState, u: Unit): void {
  const isPlayer = u.team === "ally";
  const col = isPlayer ? ALLY : FOE;

  if (!u.alive) {
    // grave marker with respawn countdown
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(u.x, u.y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = "700 13px Rajdhani, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = col;
    ctx.fillText(Math.ceil(Math.max(0, u.respawn)) + "s", u.x, u.y + 4);
    ctx.globalAlpha = 1;
    return;
  }

  ctx.globalAlpha = u.hidden ? 0.5 : 1;

  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.beginPath();
  ctx.ellipse(u.x + 3, u.y + u.r * 0.72, u.r * 1.05, u.r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // aura ring
  const pulse = 1 + Math.sin(gs.time * 4 + (isPlayer ? 0 : 2)) * 0.08;
  ctx.strokeStyle = col;
  ctx.globalAlpha *= 0.4;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(u.x, u.y, (u.r + 7) * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = u.hidden ? 0.5 : 1;

  // body
  const g = ctx.createRadialGradient(u.x - 6, u.y - 7, 3, u.x, u.y, u.r + 3);
  g.addColorStop(0, u.flash > 0 ? "#ffffff" : isPlayer ? "#2c9dc4" : "#c4404c");
  g.addColorStop(1, u.flash > 0 ? col : isPlayer ? "#0d3548" : "#3d0f16");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(u.x, u.y, u.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.stroke();

  // weapon wedge (facing)
  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.rotate(u.facing);
  ctx.fillStyle = u.flash > 0 ? "#ffffff" : GOLD_FOR(u);
  ctx.beginPath();
  ctx.moveTo(u.r - 2, -6);
  ctx.lineTo(u.r + 13, 0);
  ctx.lineTo(u.r - 2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // inner sigil
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  diamond(ctx, u.x, u.y, 5.5);
  ctx.fill();

  // nameplate
  ctx.textAlign = "center";
  ctx.font = "700 13px Rajdhani, sans-serif";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(3,8,12,0.9)";
  ctx.strokeText(u.name + "  ·  LV " + u.level, u.x, u.y - u.r - 26);
  ctx.fillStyle = col;
  ctx.fillText(u.name + "  ·  LV " + u.level, u.x, u.y - u.r - 26);

  hpBar(ctx, u.x - 25, u.y - u.r - 20, 50, 6, u.hp / u.maxHp, u.hp / u.maxHp < 0.3 ? "#e2703a" : "#52d97c");
  if (isPlayer) hpBar(ctx, u.x - 25, u.y - u.r - 12, 50, 3.5, u.mana / u.maxMana, "#4f8cff");

  ctx.globalAlpha = 1;
}

function GOLD_FOR(u: Unit): string {
  return u.team === "ally" ? GOLD : "#ffb3ba";
}

function drawMinimap(ctx: CanvasRenderingContext2D, gs: GameState): void {
  const mapW = 216;
  const s = mapW / WORLD_W;
  const mapH = Math.round(WORLD_H * s);
  const x0 = gs.viewW - mapW - 18;
  const y0 = gs.viewH - mapH - 18;

  ctx.save();
  rr(ctx, x0 - 8, y0 - 8, mapW + 16, mapH + 16, 4);
  ctx.fillStyle = "rgba(6,13,20,0.88)";
  ctx.fill();
  ctx.strokeStyle = "rgba(232,182,76,0.4)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.rect(x0, y0, mapW, mapH);
  ctx.clip();

  ctx.fillStyle = "#0b1a20";
  ctx.fillRect(x0, y0, mapW, mapH);

  // lane
  ctx.strokeStyle = "rgba(130,210,200,0.4)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0 + LANE[0].x * s, y0 + LANE[0].y * s);
  for (let i = 1; i < LANE.length; i++) ctx.lineTo(x0 + LANE[i].x * s, y0 + LANE[i].y * s);
  ctx.stroke();

  for (const u of gs.units) {
    if (!u.alive) continue;
    const mx = x0 + u.x * s;
    const my = y0 + u.y * s;
    const col = u.team === "ally" ? ALLY : FOE;
    if (u.kind === "creep") {
      ctx.fillStyle = col;
      ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
    } else if (u.kind === "tower") {
      ctx.fillStyle = col;
      ctx.fillRect(mx - 3, my - 3, 6, 6);
    } else if (u.kind === "nexus") {
      ctx.fillStyle = col;
      diamond(ctx, mx, my, 5);
      ctx.fill();
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(mx, my, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // camera viewport
  const cw = (gs.viewW / gs.zoom) * s;
  const ch = (gs.viewH / gs.zoom) * s;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + gs.camX * s - cw / 2, y0 + gs.camY * s - ch / 2, cw, ch);

  ctx.restore();

  ctx.font = "600 11px Rajdhani, sans-serif";
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(232,182,76,0.75)";
  ctx.fillText("TACTICAL MAP", x0 + mapW, y0 - 14);
}
