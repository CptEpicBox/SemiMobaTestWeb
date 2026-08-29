/* Full simulation for the semi-MOBA arena. Mirrors the GDScript hero controller:
   right-click ground = move order (Shift queues), right-click enemy = attack order,
   velocity + slide collision, auto-attack with cooldown. */

import {
  ALLY_NEXUS, ENEMY_NEXUS, FOUNTAIN_R, LANE, NEXUS_R, SOLIDS, TOWER_R, TOWER_SPOTS,
  WORLD_H, WORLD_W, BUSHES,
} from "./world";
import type { Beam, FloatText, GameState, HudSnapshot, Particle, Projectile, Team, Unit } from "./types";
import { sfx } from "./audio";

const Q_CD = 8;
const W_CD = 12;
const Q_MANA = 60;
const W_MANA = 50;
const Q_RADIUS = 260;
const BLINK_RANGE = 300;
const WAVE_INTERVAL = 26;
const XP_BASE = 80;

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}
function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}
function edgeDist(a: Unit, b: Unit): number {
  return Math.max(0, dist(a.x, a.y, b.x, b.y) - b.r);
}
function moveTowardVec(cur: number, target: number, delta: number): number {
  if (cur < target) return Math.min(cur + delta, target);
  return Math.max(cur - delta, target);
}

let uid = 1;

function mkUnit(p: Partial<Unit> & { team: Team; kind: Unit["kind"]; x: number; y: number }): Unit {
  return {
    id: uid++,
    name: "",
    r: 20,
    hp: 100,
    maxHp: 100,
    alive: true,
    vx: 0,
    vy: 0,
    facing: 0,
    flash: 0,
    atkCd: 0,
    atkRate: 1,
    atkRange: 60,
    atkDmg: 10,
    aggroRange: 250,
    ranged: false,
    targetId: -1,
    laneIdx: 0,
    path: [],
    level: 1,
    xp: 0,
    xpNeed: XP_BASE + 70,
    mana: 300,
    maxMana: 300,
    speed: 300,
    respawn: 0,
    hidden: false,
    aiState: "lane",
    aiTimer: 0,
    ...p,
  };
}

function heroStats(level: number): { maxHp: number; maxMana: number; atkDmg: number } {
  return { maxHp: 620 + 60 * (level - 1), maxMana: 320 + 20 * (level - 1), atkDmg: 47 + 9 * level };
}

export function createGame(): GameState {
  uid = 1;
  const playerPath: { x: number; y: number }[] = [];

  const player = mkUnit({
    team: "ally", kind: "hero", name: "SENNA",
    x: ALLY_NEXUS.x + 120, y: ALLY_NEXUS.y + 40, r: 21, speed: 340,
    atkRate: 0.68, atkRange: 185, ranged: true, path: playerPath,
    ...heroStats(1),
  });
  player.hp = player.maxHp;
  player.mana = player.maxMana;

  const vex = mkUnit({
    team: "enemy", kind: "hero", name: "VEX",
    x: ENEMY_NEXUS.x - 120, y: ENEMY_NEXUS.y - 40, r: 21, speed: 300,
    atkRate: 0.75, atkRange: 175, ranged: true,
    path: [...LANE].reverse(),
    ...vexStats(1),
  });
  vex.hp = vex.maxHp;
  vex.mana = 0;

  const units: Unit[] = [player, vex];

  units.push(mkUnit({
    team: "ally", kind: "tower", name: "Bastion", x: TOWER_SPOTS.ally.x, y: TOWER_SPOTS.ally.y,
    r: TOWER_R, hp: 2300, maxHp: 2300, atkRange: 470, atkDmg: 70, atkRate: 1.0,
  }));
  units.push(mkUnit({
    team: "enemy", kind: "tower", name: "Spire", x: TOWER_SPOTS.enemy.x, y: TOWER_SPOTS.enemy.y,
    r: TOWER_R, hp: 2300, maxHp: 2300, atkRange: 470, atkDmg: 70, atkRate: 1.0,
  }));
  units.push(mkUnit({
    team: "ally", kind: "nexus", name: "Heart of Dawn", x: ALLY_NEXUS.x, y: ALLY_NEXUS.y,
    r: NEXUS_R, hp: 4000, maxHp: 4000,
  }));
  units.push(mkUnit({
    team: "enemy", kind: "nexus", name: "Heart of Dusk", x: ENEMY_NEXUS.x, y: ENEMY_NEXUS.y,
    r: NEXUS_R, hp: 4000, maxHp: 4000,
  }));

  return {
    time: 0, zoom: 1, camX: player.x, camY: player.y, viewW: 1280, viewH: 720,
    shake: 0, hurtTtl: 0,
    units, nextId: uid, player, vex,
    projectiles: [], particles: [], floats: [], beams: [],
    waypoints: [], marker: null, mouseX: 0, mouseY: 0,
    waveTimer: 4, waveCount: 0,
    kills: 0, deaths: 0, cs: 0, gold: 0, towersDown: 0,
    qCd: 0, wCd: 0, qFlash: 0, wFlash: 0,
    result: null, endTimer: 0, deathX: player.x, deathY: player.y,
  };
}

function vexStats(level: number): { maxHp: number; maxMana: number; atkDmg: number } {
  return { maxHp: 540 + 55 * level, maxMana: 0, atkDmg: 38 + 8 * level };
}

export function findUnit(gs: GameState, id: number): Unit | null {
  if (id < 0) return null;
  for (const u of gs.units) if (u.id === id) return u;
  return null;
}

function nearestEnemyUnit(gs: GameState, u: Unit, range: number): Unit | null {
  let best: Unit | null = null;
  let bd = range;
  for (const v of gs.units) {
    if (!v.alive || v.team === u.team) continue;
    if (v.kind === "tower" || v.kind === "nexus") continue;
    if (v.kind === "hero" && v.hidden) continue; // brush hides heroes
    const d = edgeDist(u, v);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}

function nearestStructure(gs: GameState, u: Unit, range: number): Unit | null {
  let best: Unit | null = null;
  let bd = range;
  for (const v of gs.units) {
    if (!v.alive || v.team === u.team) continue;
    if (v.kind !== "tower" && v.kind !== "nexus") continue;
    const d = edgeDist(u, v);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}

function pickEnemyAt(gs: GameState, wx: number, wy: number): Unit | null {
  let best: Unit | null = null;
  let bd = Infinity;
  for (const v of gs.units) {
    if (!v.alive || v.team === "ally") continue;
    const d = dist(wx, wy, v.x, v.y);
    if (d < v.r + 22 && d < bd) { bd = d; best = v; }
  }
  return best;
}

/* ── orders (the RTS right-click brain) ───────────────── */
export function orderMove(gs: GameState, wx: number, wy: number, queue: boolean): void {
  if (gs.result) return;
  const p = gs.player;
  if (!p.alive) { sfx.error(); return; }
  const clicked = pickEnemyAt(gs, wx, wy);
  if (clicked) {
    p.targetId = clicked.id;
    gs.waypoints = [];
    gs.marker = { x: clicked.x, y: clicked.y, ttl: 0.9 };
    sfx.order();
  } else {
    p.targetId = -1;
    const pt = { x: clamp(wx, 30, WORLD_W - 30), y: clamp(wy, 30, WORLD_H - 30) };
    if (queue) {
      gs.waypoints.push(pt);
      sfx.queue();
    } else {
      gs.waypoints = [pt];
      gs.marker = { x: pt.x, y: pt.y, ttl: 1.15 };
      sfx.order();
    }
  }
}

/* ── abilities ────────────────────────────────────────── */
export function castQ(gs: GameState): void {
  const p = gs.player;
  if (!p.alive || gs.result) return;
  if (gs.qCd > 0 || p.mana < Q_MANA) { sfx.error(); gs.qFlash = 0.35; return; }
  p.mana -= Q_MANA;
  gs.qCd = Q_CD;
  sfx.nova();
  gs.shake = Math.max(gs.shake, 7);
  ringBurst(gs, p.x, p.y, "#6fe3ff", Q_RADIUS);
  for (const v of gs.units) {
    if (!v.alive || v.team === "ally") continue;
    if (dist(p.x, p.y, v.x, v.y) <= Q_RADIUS + v.r) {
      damage(gs, v, 80 + 20 * p.level, "ally");
    }
  }
}

export function castW(gs: GameState, wx: number, wy: number): void {
  const p = gs.player;
  if (!p.alive || gs.result) return;
  if (gs.wCd > 0 || p.mana < W_MANA) { sfx.error(); gs.wFlash = 0.35; return; }
  p.mana -= W_MANA;
  gs.wCd = W_CD;
  let dx = wx - p.x;
  let dy = wy - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) { dx = 1; dy = 0; }
  const k = Math.min(len, BLINK_RANGE) / (len || 1);
  const nx = clamp(p.x + dx * k, 30, WORLD_W - 30);
  const ny = clamp(p.y + dy * k, 30, WORLD_H - 30);
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    spawnParticle(gs, p.x + (nx - p.x) * t, p.y + (ny - p.y) * t, "#8fb7ff", 1.6, 0.4);
  }
  p.x = nx;
  p.y = ny;
  collide(gs, p);
  ringBurst(gs, p.x, p.y, "#8fb7ff", 46);
  gs.shake = Math.max(gs.shake, 2.5);
  sfx.blink();
}

/* ── fx helpers ───────────────────────────────────────── */
function spawnParticle(gs: GameState, x: number, y: number, color: string, speed: number, life: number, size = 3): void {
  if (gs.particles.length > 550) gs.particles.shift();
  const a = Math.random() * Math.PI * 2;
  const s = speed * (0.3 + Math.random() * 0.7);
  gs.particles.push({
    x, y, vx: Math.cos(a) * s * 60, vy: Math.sin(a) * s * 60,
    life, maxLife: life, size: size * (0.6 + Math.random() * 0.8), color,
  });
}

function ringBurst(gs: GameState, x: number, y: number, color: string, radius: number): void {
  const n = Math.min(30, Math.max(12, Math.floor(radius / 8)));
  for (let i = 0; i < n; i++) {
    if (gs.particles.length > 550) gs.particles.shift();
    const a = (i / n) * Math.PI * 2;
    gs.particles.push({
      x: x + Math.cos(a) * radius * 0.15, y: y + Math.sin(a) * radius * 0.15,
      vx: Math.cos(a) * radius * 2.4, vy: Math.sin(a) * radius * 2.4,
      life: 0.45, maxLife: 0.45, size: 3.4, color,
    });
  }
}

function addFloat(gs: GameState, x: number, y: number, txt: string, color: string, size = 13): void {
  if (gs.floats.length > 80) gs.floats.shift();
  gs.floats.push({ x: x + (Math.random() * 22 - 11), y: y - 14, vy: -46, txt, life: 0.95, maxLife: 0.95, color, size });
}

/* ── combat ───────────────────────────────────────────── */
function grantXp(gs: GameState, n: number): void {
  const p = gs.player;
  p.xp += n;
  while (p.xp >= p.xpNeed && p.level < 12) {
    p.xp -= p.xpNeed;
    p.level++;
    p.xpNeed = XP_BASE + p.level * 70;
    const s = heroStats(p.level);
    p.maxHp = s.maxHp;
    p.maxMana = s.maxMana;
    p.hp = Math.min(p.maxHp, p.hp + 90);
    p.mana = Math.min(p.maxMana, p.mana + 60);
    p.atkDmg = s.atkDmg;
    ringBurst(gs, p.x, p.y, "#ffd873", 70);
    addFloat(gs, p.x, p.y - 26, "LEVEL " + p.level, "#ffd873", 17);
    sfx.levelUp();
  }
}

function damage(gs: GameState, victim: Unit, amount: number, fromTeam: Team): void {
  if (!victim.alive || gs.result) return;
  victim.hp -= amount;
  victim.flash = 0.13;
  const col = fromTeam === "ally" ? "#ffd873" : victim.kind === "hero" && victim.team === "ally" ? "#ff6b74" : "#aebfcc";
  if (victim.kind !== "nexus" || fromTeam === "ally") addFloat(gs, victim.x, victim.y, String(Math.round(amount)), col, victim.kind === "hero" ? 15 : 12);
  for (let i = 0; i < 3; i++) spawnParticle(gs, victim.x, victim.y, col, 1.4, 0.3, 2.4);

  if (victim.team === "ally" && victim.kind === "hero") {
    gs.hurtTtl = 0.3;
    gs.shake = Math.max(gs.shake, 2.5);
    sfx.hurt();
  }
  if (victim.hp <= 0) killUnit(gs, victim, fromTeam);
}

function killUnit(gs: GameState, u: Unit, fromTeam: Team): void {
  u.alive = false;
  u.targetId = -1;
  const burstCol = u.team === "ally" ? "#37d5ff" : "#ff4655";
  for (let i = 0; i < (u.kind === "nexus" ? 60 : u.kind === "tower" ? 34 : 16); i++)
    spawnParticle(gs, u.x, u.y, i % 3 === 0 ? "#ffd873" : burstCol, u.kind === "creep" ? 2 : 3.4, 0.7, u.kind === "creep" ? 3 : 4.5);

  if (u.kind === "creep") {
    if (fromTeam === "ally") {
      gs.cs++;
      gs.gold += 24;
      grantXp(gs, 42);
      addFloat(gs, u.x, u.y - 8, "+24g", "#ffe1a0", 11);
      sfx.kill();
    }
  } else if (u.kind === "hero") {
    if (u.team === "ally") {
      gs.deaths++;
      gs.deathX = u.x;
      gs.deathY = u.y;
      u.respawn = 5 + 2.2 * u.level;
      gs.waypoints = [];
      gs.shake = Math.max(gs.shake, 9);
      sfx.heroDie();
    } else {
      gs.kills++;
      gs.gold += 150;
      grantXp(gs, 200);
      u.respawn = 11 + 2 * u.level;
      addFloat(gs, u.x, u.y - 12, "VEX SLAIN", "#ffd873", 19);
      gs.shake = Math.max(gs.shake, 6);
      sfx.slain();
    }
  } else if (u.kind === "tower") {
    gs.shake = Math.max(gs.shake, 16);
    sfx.towerDown();
    ringBurst(gs, u.x, u.y, burstCol, 130);
    if (fromTeam === "ally") {
      gs.towersDown++;
      gs.gold += 200;
      grantXp(gs, 150);
    }
    addFloat(gs, u.x, u.y - 20, u.team === "enemy" ? "TOWER DESTROYED" : "YOUR TOWER FELL", u.team === "enemy" ? "#ffd873" : "#ff6b74", 18);
  } else if (u.kind === "nexus") {
    gs.result = fromTeam === "ally" ? "victory" : "defeat";
    gs.shake = 26;
    ringBurst(gs, u.x, u.y, "#ffd873", 220);
    ringBurst(gs, u.x, u.y, burstCol, 160);
    sfx.nexusBoom();
    if (gs.result === "victory") sfx.victory();
    else sfx.defeat();
  }
}

/* ── movement / collision ─────────────────────────────── */
function collide(gs: GameState, u: Unit): void {
  for (const s of SOLIDS) {
    const dx = u.x - s.x;
    const dy = u.y - s.y;
    const rr = u.r + s.r;
    const d2 = dx * dx + dy * dy;
    if (d2 < rr * rr && d2 > 0.0001) {
      const d = Math.sqrt(d2);
      const push = (rr - d) / d;
      u.x += dx * push;
      u.y += dy * push;
    }
  }
  u.x = clamp(u.x, u.r + 14, WORLD_W - u.r - 14);
  u.y = clamp(u.y, u.r + 14, WORLD_H - u.r - 14);
}

function separation(gs: GameState): void {
  const movers = gs.units.filter((u) => u.alive && (u.kind === "creep" || u.kind === "hero"));
  for (let i = 0; i < movers.length; i++) {
    for (let j = i + 1; j < movers.length; j++) {
      const a = movers[i];
      const b = movers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const rr = (a.r + b.r) * 0.82;
      const d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const push = ((rr - d) / d) * 0.5 * 0.6;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

function steer(u: Unit, tx: number, ty: number, dt: number, accel: number, slowRadius = 0): void {
  const dx = tx - u.x;
  const dy = ty - u.y;
  const d = Math.hypot(dx, dy);
  let desiredX = 0;
  let desiredY = 0;
  if (d > 0.5) {
    const factor = slowRadius > 0 ? clamp(d / slowRadius, 0.32, 1) : 1;
    desiredX = (dx / d) * u.speed * factor;
    desiredY = (dy / d) * u.speed * factor;
    u.facing = Math.atan2(dy, dx);
  }
  u.vx = moveTowardVec(u.vx, desiredX, accel * dt);
  u.vy = moveTowardVec(u.vy, desiredY, accel * dt);
}

/* ── unit updates ─────────────────────────────────────── */
function fireProjectile(gs: GameState, from: Unit, target: Unit, dmg: number, color: string, speed: number, fromTower = false): void {
  gs.projectiles.push({
    id: uid++, x: from.x, y: from.y, speed, dmg, team: from.team, targetId: target.id, color, fromTower,
  });
}

function tryAttack(gs: GameState, u: Unit, t: Unit): boolean {
  if (u.atkCd > 0) return false;
  u.atkCd = u.atkRate;
  if (u.ranged) {
    fireProjectile(gs, u, t, u.atkDmg, u.team === "ally" ? "#ffd873" : "#ff6b74", 900);
    if (u.kind === "hero") (u.team === "ally" ? sfx.attack() : sfx.vexAttack());
  } else {
    damage(gs, t, u.atkDmg, u.team);
    for (let i = 0; i < 2; i++) spawnParticle(gs, t.x, t.y, "#c8d8e0", 1.2, 0.22, 2);
  }
  return true;
}

function updatePlayer(gs: GameState, dt: number): void {
  const p = gs.player;
  if (!p.alive) {
    p.respawn -= dt;
    if (p.respawn <= 0 && !gs.result) {
      p.alive = true;
      p.x = ALLY_NEXUS.x + 120;
      p.y = ALLY_NEXUS.y + 40;
      p.vx = p.vy = 0;
      const s = heroStats(p.level);
      p.maxHp = s.maxHp;
      p.maxMana = s.maxMana;
      p.hp = p.maxHp;
      p.mana = p.maxMana;
      p.targetId = -1;
      gs.waypoints = [];
      ringBurst(gs, p.x, p.y, "#6fe3ff", 60);
      sfx.blink();
    }
    return;
  }

  p.atkCd -= dt;
  p.hp = Math.min(p.maxHp, p.hp + 2.5 * dt);
  p.mana = Math.min(p.maxMana, p.mana + 7 * dt);
  const fount = dist(p.x, p.y, ALLY_NEXUS.x, ALLY_NEXUS.y);
  if (fount < FOUNTAIN_R) {
    p.hp = Math.min(p.maxHp, p.hp + 70 * dt);
    p.mana = Math.min(p.maxMana, p.mana + 50 * dt);
  }
  p.hidden = BUSHES.some((b) => dist(p.x, p.y, b.x, b.y) < b.r * 0.92);

  const t = findUnit(gs, p.targetId);
  if (t && t.alive) {
    const ed = edgeDist(p, t);
    if (ed > p.atkRange) {
      steer(p, t.x, t.y, dt, 2600);
    } else {
      p.vx = moveTowardVec(p.vx, 0, 2600 * dt);
      p.vy = moveTowardVec(p.vy, 0, 2600 * dt);
      p.facing = Math.atan2(t.y - p.y, t.x - p.x);
      tryAttack(gs, p, t);
    }
  } else {
    if (p.targetId !== -1) { p.targetId = -1; }
    if (gs.waypoints.length > 0) {
      const wp = gs.waypoints[0];
      if (dist(p.x, p.y, wp.x, wp.y) < 26) gs.waypoints.shift();
      else steer(p, wp.x, wp.y, dt, 2600, 78);
    } else {
      p.vx = moveTowardVec(p.vx, 0, 2600 * dt);
      p.vy = moveTowardVec(p.vy, 0, 2600 * dt);
    }
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  collide(gs, p);
}

function updateVex(gs: GameState, dt: number): void {
  const v = gs.vex;
  if (!v.alive) {
    v.respawn -= dt;
    if (v.respawn <= 0 && !gs.result) {
      v.alive = true;
      v.x = ENEMY_NEXUS.x - 120;
      v.y = ENEMY_NEXUS.y - 40;
      v.vx = v.vy = 0;
      v.hp = v.maxHp;
      v.targetId = -1;
      v.aiState = "lane";
      ringBurst(gs, v.x, v.y, "#ff6b74", 60);
    }
    return;
  }

  // level pacing
  const wantLevel = Math.min(12, 1 + Math.floor(gs.time / 50));
  if (wantLevel > v.level) {
    v.level = wantLevel;
    const s = vexStats(wantLevel);
    v.maxHp = s.maxHp;
    v.hp = Math.min(v.maxHp, v.hp + v.maxHp * 0.35);
    v.atkDmg = s.atkDmg;
    addFloat(gs, v.x, v.y - 24, "VEX LV " + v.level, "#ff9aa2", 14);
  }

  v.atkCd -= dt;
  const fount = dist(v.x, v.y, ENEMY_NEXUS.x, ENEMY_NEXUS.y);
  if (fount < FOUNTAIN_R) v.hp = Math.min(v.maxHp, v.hp + 60 * dt);
  else v.hp = Math.min(v.maxHp, v.hp + 1.6 * dt);

  v.aiTimer -= dt;
  if (v.aiTimer <= 0) {
    v.aiTimer = 0.18;
    if (v.hp < v.maxHp * 0.3) v.aiState = "retreat";
    else if (v.aiState === "retreat" && v.hp > v.maxHp * 0.7) v.aiState = "lane";

    if (v.aiState !== "retreat") {
      const threat = nearestEnemyUnit(gs, v, 430);
      if (threat) {
        v.targetId = threat.id;
        v.aiState = "fight";
      } else {
        v.aiState = "lane";
        const tower = gs.units.find((u) => u.alive && u.team === "ally" && u.kind === "tower");
        const nexus = gs.units.find((u) => u.alive && u.team === "ally" && u.kind === "nexus");
        const obj = tower ?? nexus;
        if (obj && edgeDist(v, obj) < 560) v.targetId = obj.id;
        else v.targetId = -1;
      }
    } else {
      v.targetId = -1;
    }
  }

  if (v.aiState === "retreat") {
    if (dist(v.x, v.y, ENEMY_NEXUS.x, ENEMY_NEXUS.y) > 170) steer(v, ENEMY_NEXUS.x, ENEMY_NEXUS.y, dt, 2200);
    else { v.vx = moveTowardVec(v.vx, 0, 2200 * dt); v.vy = moveTowardVec(v.vy, 0, 2200 * dt); }
  } else {
    const t = findUnit(gs, v.targetId);
    if (t && t.alive) {
      const ed = edgeDist(v, t);
      if (ed > v.atkRange) steer(v, t.x, t.y, dt, 2200);
      else {
        v.vx = moveTowardVec(v.vx, 0, 2200 * dt);
        v.vy = moveTowardVec(v.vy, 0, 2200 * dt);
        v.facing = Math.atan2(t.y - v.y, t.x - v.x);
        tryAttack(gs, v, t);
      }
    } else {
      const wp = v.path[Math.min(v.laneIdx, v.path.length - 1)];
      if (dist(v.x, v.y, wp.x, wp.y) < 60) v.laneIdx = Math.min(v.laneIdx + 1, v.path.length - 1);
      steer(v, wp.x, wp.y, dt, 2200);
    }
  }
  v.x += v.vx * dt;
  v.y += v.vy * dt;
  collide(gs, v);
}

function updateCreep(gs: GameState, u: Unit, dt: number): void {
  u.atkCd -= dt;
  const t = findUnit(gs, u.targetId);
  if (t && !t.alive) u.targetId = -1;

  if (u.targetId === -1) {
    const foe = nearestEnemyUnit(gs, u, u.aggroRange);
    if (foe) u.targetId = foe.id;
    else {
      const str = nearestStructure(gs, u, 10000);
      if (str && edgeDist(u, str) <= u.atkRange + 26) u.targetId = str.id;
    }
  }

  if (u.targetId !== -1) {
    const tgt = findUnit(gs, u.targetId);
    if (!tgt || !tgt.alive) {
      u.targetId = -1;
    } else {
      if (tgt.kind !== "tower" && tgt.kind !== "nexus") {
        const anchor = u.path[Math.min(u.laneIdx, u.path.length - 1)];
        if (dist(u.x, u.y, anchor.x, anchor.y) > 440) u.targetId = -1;
      }
    }
  }

  if (u.targetId !== -1) {
    const tgt = findUnit(gs, u.targetId)!;
    const ed = edgeDist(u, tgt);
    if (ed > u.atkRange) {
      steer(u, tgt.x, tgt.y, dt, 1500);
    } else {
      u.vx = moveTowardVec(u.vx, 0, 1500 * dt);
      u.vy = moveTowardVec(u.vy, 0, 1500 * dt);
      u.facing = Math.atan2(tgt.y - u.y, tgt.x - u.x);
      tryAttack(gs, u, tgt);
    }
  } else {
    const wp = u.path[Math.min(u.laneIdx, u.path.length - 1)];
    if (dist(u.x, u.y, wp.x, wp.y) < 38) u.laneIdx = Math.min(u.laneIdx + 1, u.path.length - 1);
    steer(u, wp.x, wp.y, dt, 1500);
  }
  u.x += u.vx * dt;
  u.y += u.vy * dt;
  collide(gs, u);
}

function updateTower(gs: GameState, u: Unit, dt: number): void {
  u.atkCd -= dt;
  if (u.atkCd > 0) return;
  let best: Unit | null = null;
  let bd = u.atkRange;
  for (const v of gs.units) {
    if (!v.alive || v.team === u.team) continue;
    if (v.kind === "tower" || v.kind === "nexus") continue;
    const d = edgeDist(u, v);
    if (d < bd) { bd = d; best = v; }
  }
  if (best) {
    u.atkCd = u.atkRate;
    gs.beams.push({
      x1: u.x, y1: u.y - 46, x2: best.x, y2: best.y, ttl: 0.14, max: 0.14,
      color: u.team === "ally" ? "#6fe3ff" : "#ff6b74",
    });
    damage(gs, best, u.atkDmg, u.team);
    sfx.towerShot();
  }
}

function updateProjectiles(gs: GameState, dt: number): void {
  const keep: Projectile[] = [];
  for (const p of gs.projectiles) {
    const t = findUnit(gs, p.targetId);
    if (!t || !t.alive) {
      spawnParticle(gs, p.x, p.y, p.color, 0.8, 0.2, 2);
      continue;
    }
    const dx = t.x - p.x;
    const dy = t.y - p.y;
    const d = Math.hypot(dx, dy);
    const step = p.speed * dt;
    if (step >= d - t.r * 0.4) {
      damage(gs, t, p.dmg, p.team);
      for (let i = 0; i < 4; i++) spawnParticle(gs, t.x, t.y, p.color, 1.6, 0.28, 2.6);
      if (p.fromTower) sfx.hit();
    } else {
      p.x += (dx / d) * step;
      p.y += (dy / d) * step;
      keep.push(p);
    }
  }
  gs.projectiles = keep;
}

/* ── waves ────────────────────────────────────────────── */
function spawnWave(gs: GameState): void {
  gs.waveCount++;
  const scale = 1 + (gs.waveCount - 1) * 0.07;
  const mkCreep = (team: Team, ranged: boolean): Unit => {
    const base = team === "ally" ? { x: ALLY_NEXUS.x + 150, y: ALLY_NEXUS.y - 60 } : { x: ENEMY_NEXUS.x - 150, y: ENEMY_NEXUS.y + 60 };
    const path = team === "ally"
      ? [...LANE.slice(1), { x: ENEMY_NEXUS.x, y: ENEMY_NEXUS.y }]
      : [...[...LANE].reverse().slice(1), { x: ALLY_NEXUS.x, y: ALLY_NEXUS.y }];
    return mkUnit({
      team, kind: "creep",
      name: ranged ? "Shade Archer" : "Shade Blade",
      x: base.x + Math.random() * 46 - 23,
      y: base.y + Math.random() * 46 - 23,
      r: ranged ? 13 : 15,
      hp: Math.round((ranged ? 210 : 300) * scale),
      maxHp: Math.round((ranged ? 210 : 300) * scale),
      atkDmg: (ranged ? 16 : 12) * scale,
      atkRate: ranged ? 1.15 : 1.0,
      atkRange: ranged ? 250 : 40,
      aggroRange: ranged ? 300 : 250,
      ranged,
      speed: ranged ? 148 : 158,
      path,
    });
  };
  for (const team of ["ally", "enemy"] as Team[]) {
    const count = gs.units.filter((u) => u.alive && u.kind === "creep" && u.team === team).length;
    if (count > 22) continue;
    for (let i = 0; i < 3; i++) gs.units.push(mkCreep(team, false));
    gs.units.push(mkCreep(team, true));
  }
  addFloat(gs, gs.player.x, gs.player.y - 40, "WAVE " + gs.waveCount + " INCOMING", "#9fd8e8", 14);
  sfx.wave();
}

/* ── main update ──────────────────────────────────────── */
export function updateGame(gs: GameState, dt: number, attract: boolean): void {
  dt = Math.min(dt, 0.05);
  gs.time += dt;
  gs.qCd = Math.max(0, gs.qCd - dt);
  gs.wCd = Math.max(0, gs.wCd - dt);
  gs.qFlash = Math.max(0, gs.qFlash - dt);
  gs.wFlash = Math.max(0, gs.wFlash - dt);
  gs.hurtTtl = Math.max(0, gs.hurtTtl - dt);
  gs.shake += (0 - gs.shake) * Math.min(1, 7 * dt);
  if (gs.marker) {
    gs.marker.ttl -= dt;
    if (gs.marker.ttl <= 0) gs.marker = null;
  }

  if (!gs.result) {
    gs.waveTimer -= dt;
    if (gs.waveTimer <= 0) {
      gs.waveTimer = WAVE_INTERVAL;
      spawnWave(gs);
    }
  }

  // full simulation always runs (the menu shows a live battle behind the title)
  for (const u of gs.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt);
  updatePlayer(gs, dt);
  updateVex(gs, dt);
  for (const u of gs.units) {
    if (!u.alive) continue;
    if (u.kind === "creep") updateCreep(gs, u, dt);
    else if (u.kind === "tower") updateTower(gs, u, dt);
  }

  if (attract) {
    // slow cinematic pan along the lane on the menu
    const t = (gs.time * 0.028) % 1;
    const idx = t * (LANE.length - 1);
    const i = Math.floor(idx);
    const f = idx - i;
    const a = LANE[Math.min(i, LANE.length - 1)];
    const b = LANE[Math.min(i + 1, LANE.length - 1)];
    gs.camX = a.x + (b.x - a.x) * f;
    gs.camY = a.y + (b.y - a.y) * f;
    gs.zoom = 0.9;
  } else {
    const p = gs.player;
    const tx = p.alive ? p.x : gs.deathX;
    const ty = p.alive ? p.y : gs.deathY;
    const k = Math.min(1, 8 * dt);
    gs.camX += (tx - gs.camX) * k;
    gs.camY += (ty - gs.camY) * k;
  }

  updateProjectiles(gs, dt);
  separation(gs);

  // particles
  const pk: Particle[] = [];
  for (const pt of gs.particles) {
    pt.life -= dt;
    if (pt.life <= 0) continue;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 1 - 3.2 * dt;
    pt.vy *= 1 - 3.2 * dt;
    pk.push(pt);
  }
  gs.particles = pk;

  const fk: FloatText[] = [];
  for (const f of gs.floats) {
    f.life -= dt;
    if (f.life <= 0) continue;
    f.y += f.vy * dt;
    f.vy *= 1 - 1.6 * dt;
    fk.push(f);
  }
  gs.floats = fk;

  const bk: Beam[] = [];
  for (const b of gs.beams) {
    b.ttl -= dt;
    if (b.ttl > 0) bk.push(b);
  }
  gs.beams = bk;

  // compact dead creeps occasionally
  if (gs.units.length > 130) gs.units = gs.units.filter((u) => u.alive || u.kind === "hero" || u.kind === "tower" || u.kind === "nexus");
}

/* ── camera helpers ───────────────────────────────────── */
export function setViewport(gs: GameState, w: number, h: number): void {
  gs.viewW = w;
  gs.viewH = h;
}
export function zoomBy(gs: GameState, factor: number): void {
  gs.zoom = clamp(gs.zoom * factor, 0.72, 1.45);
}
export function screenToWorld(gs: GameState, sx: number, sy: number): { x: number; y: number } {
  return {
    x: gs.camX + (sx - gs.viewW / 2) / gs.zoom,
    y: gs.camY + (sy - gs.viewH / 2) / gs.zoom,
  };
}

export function makeSnapshot(gs: GameState): HudSnapshot {
  const p = gs.player;
  return {
    time: gs.time,
    kills: gs.kills,
    deaths: gs.deaths,
    cs: gs.cs,
    gold: gs.gold,
    level: p.level,
    xp: Math.round(p.xp),
    xpNeed: p.xpNeed,
    hp: Math.max(0, Math.round(p.hp)),
    maxHp: p.maxHp,
    mana: Math.round(p.mana),
    maxMana: p.maxMana,
    qCd: gs.qCd,
    wCd: gs.wCd,
    qFlash: gs.qFlash > 0,
    wFlash: gs.wFlash > 0,
    dead: !p.alive,
    respawnIn: Math.max(0, p.respawn),
    hidden: p.hidden,
    result: gs.result,
    towersDown: gs.towersDown,
    vexDown: !gs.vex.alive,
    waveCount: gs.waveCount,
  };
}
