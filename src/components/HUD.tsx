import type { HudSnapshot } from "../game/types";

function fmtTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface Props {
  hud: HudSnapshot;
  muted: boolean;
  onPause: () => void;
  onMute: () => void;
  onCodex: () => void;
}

function Stat({ label, value, color }: { label: string; value: string | number; color?: string }): React.ReactElement {
  return (
    <div className="text-center px-2.5">
      <div className={`font-ui font-bold text-[17px] leading-none ${color ?? "text-[#d7e6ee]"}`}>{value}</div>
      <div className="text-[9px] tracking-[0.22em] text-[#6d8799] font-semibold mt-1">{label}</div>
    </div>
  );
}

function AbilityBox(props: {
  label: string;
  name: string;
  cd: number;
  cdMax: number;
  cost: number;
  mana: number;
  flash: boolean;
  icon: React.ReactNode;
}): React.ReactElement {
  const { label, name, cd, cdMax, cost, mana, flash, icon } = props;
  const ready = cd <= 0;
  const affordable = mana >= cost;
  const pct = cdMax > 0 ? Math.min(1, cd / cdMax) : 0;
  return (
    <div
      className={`relative w-[62px] h-[62px] clip-btn hud-panel-dim flex flex-col items-center justify-center gap-0.5 transition-transform duration-100 ${
        flash ? "translate-y-[-3px]" : ""
      }`}
      title={name}
    >
      <div className={`${ready && affordable ? "text-gold-400" : "text-[#54707f]"}`}>{icon}</div>
      <span className="text-[9px] font-bold tracking-[0.14em] text-[#8aa5b5]">{cost} MP</span>
      {!ready && (
        <div
          className="absolute inset-0 flex items-center justify-center bg-black/70"
          style={{ clipPath: `inset(0 0 ${(1 - pct) * 100}% 0)` }}
        >
        </div>
      )}
      {!ready && (
        <span className="absolute inset-0 flex items-center justify-center font-ui font-bold text-[17px] text-white">
          {Math.ceil(cd)}
        </span>
      )}
      <span className="absolute -top-2 -left-2 kbd">{label}</span>
      {flash && <div className="absolute inset-0 bg-foe-500/40 pointer-events-none" />}
    </div>
  );
}

export default function HUD({ hud, muted, onPause, onMute, onCodex }: Props): React.ReactElement {
  const hpPct = (hud.hp / hud.maxHp) * 100;
  const mpPct = (hud.mana / hud.maxMana) * 100;
  const xpPct = Math.min(100, (hud.xp / hud.xpNeed) * 100);

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-20">
      {/* top-left scoreboard */}
      <div className="absolute top-4 left-4 hud-panel clip-panel px-4 py-3 flex items-center gap-3 anim-fade">
        <div className="pr-3 border-r border-gold-500/25">
          <div className="font-ui font-bold text-[26px] leading-none text-gold-300 tabular-nums">{fmtTime(hud.time)}</div>
          <div className="text-[9px] tracking-[0.24em] text-[#6d8799] font-semibold mt-1">
            WAVE {hud.waveCount}
          </div>
        </div>
        <Stat label="KILLS" value={hud.kills} color="text-gold-400" />
        <Stat label="DEATHS" value={hud.deaths} color="text-foe-400" />
        <Stat label="CS" value={hud.cs} />
        <Stat label="GOLD" value={hud.gold} color="text-gold-300" />
        {hud.vexDown && (
          <div className="pl-2 border-l border-foe-500/30">
            <div className="text-[10px] tracking-[0.18em] font-bold text-foe-400 anim-blink">VEX SLAIN</div>
          </div>
        )}
      </div>

      {/* top-right controls */}
      <div className="absolute top-4 right-4 flex gap-2 pointer-events-auto anim-fade">
        <button onClick={onCodex} className="icon-btn clip-btn hud-panel-dim w-10 h-10 flex items-center justify-center text-gold-400" title="Player.gd codex">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M8 6l-5 6 5 6M16 6l5 6-5 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button onClick={onMute} className="icon-btn clip-btn hud-panel-dim w-10 h-10 flex items-center justify-center text-gold-400" title="Toggle sound (M)">
          {muted ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 9v6h4l5 4V5L8 9H4z" strokeLinejoin="round" />
              <path d="M17 9l5 6M22 9l-5 6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M4 9v6h4l5 4V5L8 9H4z" strokeLinejoin="round" />
              <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" strokeLinecap="round" />
            </svg>
          )}
        </button>
        <button onClick={onPause} className="icon-btn clip-btn hud-panel-dim w-10 h-10 flex items-center justify-center text-gold-400" title="Pause (P)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        </button>
      </div>

      {/* bottom-center hero console */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-end gap-3 anim-rise">
        <div className="hud-panel clip-panel px-4 py-3 flex items-center gap-4">
          {/* portrait */}
          <div className="relative w-[64px] h-[64px] shrink-0">
            <div className="absolute inset-0 rotate-45 bg-gradient-to-br from-abyss-600 to-abyss-900 shadow-[inset_0_0_0_2px_rgba(55,213,255,0.55)]" />
            <div className="absolute inset-0 flex items-center justify-center">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#6fe3ff" strokeWidth="1.7">
                <path d="M12 2l2.4 6.2L21 9l-5 4.2 1.6 6.8L12 16.4 6.4 20l1.6-6.8L3 9l6.6-.8L12 2z" strokeLinejoin="round" />
              </svg>
            </div>
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 clip-tag bg-gold-500 text-abyss-950 font-ui font-bold text-[11px] px-2 leading-[16px]">
              {hud.level}
            </span>
          </div>

          {/* bars */}
          <div className="w-[240px] space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="bar-shell clip-tag h-[16px] flex-1">
                <div className={`bar-fill h-full ${hpPct < 30 ? "bar-hp-low" : "bar-hp"}`} style={{ width: `${hpPct}%` }} />
              </div>
              <span className="font-ui font-bold text-[12px] text-[#bfe8cf] tabular-nums w-[74px] text-right">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="bar-shell clip-tag h-[10px] flex-1">
                <div className="bar-fill bar-mp h-full" style={{ width: `${mpPct}%` }} />
              </div>
              <span className="font-ui font-bold text-[11px] text-[#a9c6f5] tabular-nums w-[74px] text-right">
                {hud.mana}/{hud.maxMana}
              </span>
            </div>
            <div className="bar-shell h-[5px] w-full">
              <div className="bar-fill bar-xp h-full" style={{ width: `${xpPct}%` }} />
            </div>
            <div className="flex justify-between text-[9px] tracking-[0.2em] text-[#6d8799] font-semibold">
              <span>SENNA · THE DAWNBLADE</span>
              <span>XP {hud.xp}/{hud.xpNeed}</span>
            </div>
          </div>

          {/* abilities */}
          <div className="flex gap-2.5">
            <AbilityBox
              label="Q"
              name="Arc Nova — 60 MP"
              cd={hud.qCd}
              cdMax={8}
              cost={60}
              mana={hud.mana}
              flash={hud.qFlash}
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v4M12 18v4M2 12h4M18 12h4" strokeLinecap="round" />
                </svg>
              }
            />
            <AbilityBox
              label="W"
              name="Blink — 50 MP"
              cd={hud.wCd}
              cdMax={12}
              cost={50}
              mana={hud.mana}
              flash={hud.wFlash}
              icon={
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M13 3L5 13h5l-1 8 8-10h-5l1-8z" strokeLinejoin="round" />
                </svg>
              }
            />
          </div>

          {hud.dead && (
            <div className="pl-3 border-l border-foe-500/40 text-center w-[86px]">
              <div className="text-[10px] tracking-[0.2em] font-bold text-foe-400">RESPAWN</div>
              <div className="font-ui font-bold text-[30px] leading-none text-foe-400 tabular-nums anim-blink">
                {Math.ceil(hud.respawnIn)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* bottom-left control strip */}
      <div className="absolute bottom-4 left-4 hud-panel-dim clip-btn px-3.5 py-2.5 text-[11px] font-semibold tracking-[0.08em] text-[#8aa5b5] space-y-1.5 anim-fade max-w-[250px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="kbd">RMB</span> move / attack
          <span className="kbd">SHIFT+RMB</span> queue
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="kbd">Q</span> nova <span className="kbd">W</span> blink <span className="kbd">WHEEL</span> zoom
          <span className="kbd">P</span> pause
        </div>
        {hud.hidden && (
          <div className="pt-1 text-moss-500 font-bold tracking-[0.2em] anim-blink">◆ HIDDEN IN BRUSH</div>
        )}
      </div>

      {/* objective hint */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 text-center anim-fade">
        <div className="hud-panel-dim clip-btn px-4 py-1.5 text-[10px] tracking-[0.26em] font-bold text-gold-400/90">
          DESTROY THE HEART OF DUSK — DEFEND YOUR NEXUS
        </div>
      </div>
    </div>
  );
}
