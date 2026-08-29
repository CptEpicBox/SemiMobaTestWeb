export type Team = "ally" | "enemy";
export type UnitKind = "hero" | "creep" | "tower" | "nexus";
export type Phase = "menu" | "playing" | "paused" | "over";
export type Result = "victory" | "defeat" | null;

export interface Unit {
  id: number;
  team: Team;
  kind: UnitKind;
  name: string;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  vx: number;
  vy: number;
  facing: number;
  flash: number;

  // combat
  atkCd: number;
  atkRate: number;
  atkRange: number;
  atkDmg: number;
  aggroRange: number;
  ranged: boolean;
  targetId: number;

  // creep lane marching
  laneIdx: number;
  path: { x: number; y: number }[];

  // hero fields
  level: number;
  xp: number;
  xpNeed: number;
  mana: number;
  maxMana: number;
  speed: number;
  respawn: number;
  hidden: boolean;
  aiState: "lane" | "fight" | "retreat";
  aiTimer: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  speed: number;
  dmg: number;
  team: Team;
  targetId: number;
  color: string;
  fromTower: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatText {
  x: number;
  y: number;
  vy: number;
  txt: string;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ttl: number;
  max: number;
  color: string;
}

export interface MoveMarker {
  x: number;
  y: number;
  ttl: number;
}

export interface GameState {
  time: number;
  zoom: number;
  camX: number;
  camY: number;
  viewW: number;
  viewH: number;
  shake: number;
  hurtTtl: number;

  units: Unit[];
  nextId: number;
  player: Unit;
  vex: Unit;

  projectiles: Projectile[];
  particles: Particle[];
  floats: FloatText[];
  beams: Beam[];

  waypoints: { x: number; y: number }[];
  marker: MoveMarker | null;
  mouseX: number;
  mouseY: number;

  waveTimer: number;
  waveCount: number;

  kills: number;
  deaths: number;
  cs: number;
  gold: number;
  towersDown: number;

  qCd: number;
  wCd: number;
  qFlash: number;
  wFlash: number;

  result: Result;
  endTimer: number;
  deathX: number;
  deathY: number;
}

export interface HudSnapshot {
  time: number;
  kills: number;
  deaths: number;
  cs: number;
  gold: number;
  level: number;
  xp: number;
  xpNeed: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  qCd: number;
  wCd: number;
  qFlash: boolean;
  wFlash: boolean;
  dead: boolean;
  respawnIn: number;
  hidden: boolean;
  result: Result;
  towersDown: number;
  vexDown: boolean;
  waveCount: number;
}
