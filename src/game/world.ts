/* Static map data + pre-rendered ground layer (procedural, no assets). */

export const WORLD_W = 2600;
export const WORLD_H = 1500;

export const ALLY_NEXUS = { x: 330, y: 1180 };
export const ENEMY_NEXUS = { x: 2270, y: 320 };

export const LANE: { x: number; y: number }[] = [
  { x: 330, y: 1180 },
  { x: 640, y: 1120 },
  { x: 900, y: 1020 },
  { x: 1120, y: 880 },
  { x: 1300, y: 750 },
  { x: 1480, y: 620 },
  { x: 1700, y: 480 },
  { x: 1960, y: 380 },
  { x: 2270, y: 320 },
];

export const TOWER_SPOTS = {
  ally: { x: 870, y: 925 },
  enemy: { x: 1730, y: 575 },
};

export const FOUNTAIN_R = 250;
export const TOWER_R = 46;
export const NEXUS_R = 68;

export interface Solid {
  x: number;
  y: number;
  r: number;
}

export interface Bush {
  x: number;
  y: number;
  r: number;
}

/* deterministic PRNG so the map is identical every run */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToLane(x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < LANE.length - 1; i++) {
    const a = LANE[i];
    const b = LANE[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    let t = ((x - a.x) * dx + (y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    const d = Math.hypot(x - px, y - py);
    if (d < best) best = d;
  }
  return best;
}

export const ROCKS: (Solid & { verts: { x: number; y: number }[] })[] = [];
export const BUSHES: Bush[] = [];
export const SOLIDS: Solid[] = [];

(function buildMap() {
  const rng = mulberry32(1337);

  // rocks: keep clear of lane, bases, towers
  let tries = 0;
  while (ROCKS.length < 26 && tries < 400) {
    tries++;
    const r = 30 + rng() * 42;
    const x = 90 + rng() * (WORLD_W - 180);
    const y = 90 + rng() * (WORLD_H - 180);
    if (distToLane(x, y) < 165) continue;
    if (Math.hypot(x - ALLY_NEXUS.x, y - ALLY_NEXUS.y) < 330) continue;
    if (Math.hypot(x - ENEMY_NEXUS.x, y - ENEMY_NEXUS.y) < 330) continue;
    if (Math.hypot(x - TOWER_SPOTS.ally.x, y - TOWER_SPOTS.ally.y) < 220) continue;
    if (Math.hypot(x - TOWER_SPOTS.enemy.x, y - TOWER_SPOTS.enemy.y) < 220) continue;
    let ok = true;
    for (const o of ROCKS) if (Math.hypot(x - o.x, y - o.y) < r + o.r + 26) ok = false;
    if (!ok) continue;
    const n = 7;
    const verts = [];
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + rng() * 0.5;
      const rr = r * (0.8 + rng() * 0.28);
      verts.push({ x: Math.cos(ang) * rr, y: Math.sin(ang) * rr * 0.86 });
    }
    ROCKS.push({ x, y, r, verts });
  }

  // brush clusters hugging the lane
  const spots = [
    { x: 620, y: 945 },
    { x: 1010, y: 745 },
    { x: 1300, y: 545 },
    { x: 1590, y: 705 },
    { x: 1900, y: 545 },
  ];
  for (const s of spots) {
    const off = 120 + rng() * 40;
    const side = rng() > 0.5 ? 1 : -1;
    BUSHES.push({ x: s.x + side * off * 0.55, y: s.y + side * off, r: 84 + rng() * 26 });
  }

  for (const r of ROCKS) SOLIDS.push({ x: r.x, y: r.y, r: r.r * 0.92 });
  SOLIDS.push({ x: TOWER_SPOTS.ally.x, y: TOWER_SPOTS.ally.y, r: TOWER_R });
  SOLIDS.push({ x: TOWER_SPOTS.enemy.x, y: TOWER_SPOTS.enemy.y, r: TOWER_R });
  SOLIDS.push({ x: ALLY_NEXUS.x, y: ALLY_NEXUS.y, r: NEXUS_R });
  SOLIDS.push({ x: ENEMY_NEXUS.x, y: ENEMY_NEXUS.y, r: NEXUS_R });
})();

export function makeGroundCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = WORLD_W;
  c.height = WORLD_H;
  const g = c.getContext("2d")!;
  const rng = mulberry32(777);

  // base turf
  g.fillStyle = "#0b1a20";
  g.fillRect(0, 0, WORLD_W, WORLD_H);

  const blot = ["#0e222a", "#091519", "#102830", "#0d2027", "#0c1e25"];
  for (let i = 0; i < 1500; i++) {
    g.globalAlpha = 0.25 + rng() * 0.3;
    g.fillStyle = blot[Math.floor(rng() * blot.length)];
    const r = 5 + rng() * 34;
    g.beginPath();
    g.ellipse(rng() * WORLD_W, rng() * WORLD_H, r, r * (0.5 + rng() * 0.5), rng() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // pebbles
  for (let i = 0; i < 420; i++) {
    g.globalAlpha = 0.16 + rng() * 0.2;
    g.fillStyle = "#2a5560";
    g.fillRect(rng() * WORLD_W, rng() * WORLD_H, 2 + rng() * 3, 2 + rng() * 3);
  }
  g.globalAlpha = 1;

  // river crossing the lane
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(-80, 430);
  g.quadraticCurveTo(1250, 640, 2700, 1130);
  g.strokeStyle = "#0d2733";
  g.lineWidth = 168;
  g.stroke();
  g.beginPath();
  g.moveTo(-80, 430);
  g.quadraticCurveTo(1250, 640, 2700, 1130);
  g.strokeStyle = "#123849";
  g.lineWidth = 118;
  g.stroke();
  g.beginPath();
  g.moveTo(-80, 430);
  g.quadraticCurveTo(1250, 640, 2700, 1130);
  g.strokeStyle = "rgba(64,160,190,0.16)";
  g.lineWidth = 6;
  g.setLineDash([40, 46]);
  g.stroke();
  g.setLineDash([]);

  // lane glow + path
  g.lineJoin = "round";
  const lanePath = () => {
    g.beginPath();
    g.moveTo(LANE[0].x, LANE[0].y);
    for (let i = 1; i < LANE.length; i++) g.lineTo(LANE[i].x, LANE[i].y);
  };
  lanePath();
  g.strokeStyle = "rgba(46,140,130,0.20)";
  g.lineWidth = 148;
  g.stroke();
  lanePath();
  g.strokeStyle = "#132c33";
  g.lineWidth = 126;
  g.stroke();
  lanePath();
  g.strokeStyle = "#17353c";
  g.lineWidth = 100;
  g.stroke();
  lanePath();
  g.strokeStyle = "rgba(130,210,200,0.13)";
  g.lineWidth = 3;
  g.setLineDash([26, 30]);
  g.stroke();
  g.setLineDash([]);

  // stone bridge where lane crosses river (≈ lane point 4)
  g.save();
  g.translate(1300, 750);
  g.rotate(Math.atan2(620 - 880, 1480 - 1120));
  g.fillStyle = "#2b3944";
  g.fillRect(-95, -68, 190, 136);
  g.fillStyle = "#384a57";
  g.fillRect(-95, -68, 190, 10);
  g.strokeStyle = "rgba(10,18,24,0.7)";
  g.lineWidth = 3;
  for (let px = -80; px <= 80; px += 24) {
    g.beginPath();
    g.moveTo(px, -66);
    g.lineTo(px, 66);
    g.stroke();
  }
  g.strokeStyle = "rgba(120,180,200,0.25)";
  g.strokeRect(-95, -68, 190, 136);
  g.restore();

  // base platforms
  const pad = (x: number, y: number, col: string) => {
    const grad = g.createRadialGradient(x, y, 20, x, y, 260);
    grad.addColorStop(0, col);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, 260, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, 235, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 0.4;
    g.beginPath();
    g.arc(x, y, 175, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;
  };
  pad(ALLY_NEXUS.x, ALLY_NEXUS.y, "rgba(55,213,255,0.10)");
  pad(ENEMY_NEXUS.x, ENEMY_NEXUS.y, "rgba(255,70,85,0.10)");

  // mid-lane ritual circle
  g.strokeStyle = "rgba(140,230,215,0.14)";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(1300, 750, 120, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(1300, 750, 92, 0, Math.PI * 2);
  g.stroke();

  // rocks
  for (const rock of ROCKS) {
    g.fillStyle = "rgba(0,0,0,0.38)";
    g.beginPath();
    g.ellipse(rock.x + 7, rock.y + rock.r * 0.42, rock.r * 1.02, rock.r * 0.5, 0, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = "#24343f";
    g.beginPath();
    g.moveTo(rock.x + rock.verts[0].x, rock.y + rock.verts[0].y);
    for (let i = 1; i < rock.verts.length; i++) g.lineTo(rock.x + rock.verts[i].x, rock.y + rock.verts[i].y);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgba(96,150,170,0.28)";
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = "rgba(72,110,132,0.5)";
    g.beginPath();
    g.moveTo(rock.x + rock.verts[0].x, rock.y + rock.verts[0].y);
    for (let i = 1; i < Math.floor(rock.verts.length / 2) + 1; i++)
      g.lineTo(rock.x + rock.verts[i].x, rock.y + rock.verts[i].y);
    g.closePath();
    g.fill();
  }

  // brush bases
  for (const b of BUSHES) {
    g.fillStyle = "#0a2b21";
    g.beginPath();
    g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(20,70,52,0.55)";
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.beginPath();
      g.arc(b.x + Math.cos(a) * b.r * 0.55, b.y + Math.sin(a) * b.r * 0.55, b.r * 0.34, 0, Math.PI * 2);
      g.fill();
    }
  }

  // world frame
  g.strokeStyle = "rgba(3,8,12,0.85)";
  g.lineWidth = 26;
  g.strokeRect(0, 0, WORLD_W, WORLD_H);
  g.strokeStyle = "rgba(232,182,76,0.16)";
  g.lineWidth = 2;
  g.strokeRect(15, 15, WORLD_W - 30, WORLD_H - 30);

  return c;
}
