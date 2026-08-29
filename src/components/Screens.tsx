import type { HudSnapshot, Result } from "../game/types";

function Sigil({ size = 44, color = "#ffd873" }: { size?: number; color?: string }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="anim-pulse-soft">
      <path d="M24 3l5.2 15.8L45 24l-15.8 5.2L24 45l-5.2-15.8L3 24l15.8-5.2L24 3z" stroke={color} strokeWidth="2" />
      <path d="M24 14l2.8 7.2L34 24l-7.2 2.8L24 34l-2.8-7.2L14 24l7.2-2.8L24 14z" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="1.4" />
      <circle cx="24" cy="24" r="2.6" fill={color} />
    </svg>
  );
}

function KeyRow({ k, label }: { k: string; label: string }): React.ReactElement {
  return (
    <div className="flex items-center gap-3">
      <span className="kbd min-w-[86px] text-center">{k}</span>
      <span className="text-[13px] text-[#a9c2d2] font-medium">{label}</span>
    </div>
  );
}

export function StartScreen({ onStart, onCodex }: { onStart: () => void; onCodex: () => void }): React.ReactElement {
  return (
    <div className="absolute inset-0 z-30 flex items-center anim-fade" style={{ background: "linear-gradient(100deg, rgba(4,9,14,0.92) 0%, rgba(4,9,14,0.72) 46%, rgba(4,9,14,0.25) 100%)" }}>
      <div className="pl-[7vw] pr-8 max-w-[640px]">
        <div className="anim-rise flex items-center gap-3 mb-5">
          <span className="h-px w-12 bg-gold-500/70" />
          <span className="text-[11px] tracking-[0.34em] font-bold text-ally-400">
            SEMI-MOBA SKIRMISH · RIGHT-CLICK COMMAND
          </span>
        </div>
        <h1 className="anim-rise-1 title-rift text-[clamp(52px,8.5vw,104px)] font-black leading-[0.95] tracking-[0.02em]">
          RIFTBORNE
        </h1>
        <div className="anim-rise-1 flex items-center gap-4 mt-2 mb-7">
          <Sigil size={34} />
          <p className="font-display font-bold text-[15px] tracking-[0.42em] text-[#c8dcea]">
            A R E N A
          </p>
        </div>

        <p className="anim-rise-2 text-[15px] leading-relaxed text-[#9db6c6] max-w-[480px] mb-7">
          Command the Dawnblade across a living lane: right-click to move, right-click enemies to
          strike, push waves, burn towers and crack the <span className="text-foe-400 font-semibold">Heart of Dusk</span> —
          while <span className="text-foe-400 font-semibold">Vex</span> marches on yours.
        </p>

        <div className="anim-rise-2 hud-panel clip-panel px-5 py-4 mb-8 inline-block">
          <div className="text-[10px] tracking-[0.3em] font-bold text-gold-400 mb-3">FIELD MANUAL</div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-2.5">
            <KeyRow k="RMB" label="Move / attack order" />
            <KeyRow k="SHIFT + RMB" label="Queue waypoints" />
            <KeyRow k="Q" label="Arc Nova (AoE burst)" />
            <KeyRow k="W" label="Blink toward cursor" />
            <KeyRow k="WHEEL" label="Zoom the battlefield" />
            <KeyRow k="P / ESC" label="Pause the match" />
          </div>
        </div>

        <div className="anim-rise-3 flex items-center gap-3">
          <button onClick={onStart} className="btn-gold clip-btn text-[15px] px-9 py-3.5">
            ENTER THE RIFT
          </button>
          <button onClick={onCodex} className="btn-rift clip-btn text-[13px] px-5 py-3.5">
            PLAYER.GD CODEX
          </button>
        </div>
        <p className="anim-rise-3 mt-4 text-[11px] tracking-[0.14em] text-[#6d8799] font-semibold">
          THE BATTLE RAGING BEHIND THIS MENU IS LIVE — THE SAME GDSCRIPT SHIPS IN THE CODEX
        </p>
      </div>
    </div>
  );
}

export function PauseScreen({ onResume, onRestart, onMenu }: { onResume: () => void; onRestart: () => void; onMenu: () => void }): React.ReactElement {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 anim-fade">
      <div className="hud-panel clip-panel px-10 py-8 text-center anim-rise">
        <div className="text-[11px] tracking-[0.34em] font-bold text-ally-400 mb-2">MATCH SUSPENDED</div>
        <h2 className="font-display font-black text-[42px] text-gold-400 tracking-[0.08em] mb-6">PAUSED</h2>
        <div className="flex gap-3 justify-center">
          <button onClick={onResume} className="btn-gold clip-btn text-[13px] px-7 py-3">RESUME</button>
          <button onClick={onRestart} className="btn-rift clip-btn text-[12px] px-5 py-3">RESTART</button>
          <button onClick={onMenu} className="btn-rift clip-btn text-[12px] px-5 py-3">MENU</button>
        </div>
        <p className="mt-5 text-[11px] tracking-[0.12em] text-[#6d8799] font-semibold">
          <span className="kbd">P</span> or <span className="kbd">ESC</span> to resume
        </p>
      </div>
    </div>
  );
}

function fmtTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function OverScreen({ result, hud, onRestart, onMenu }: { result: Result; hud: HudSnapshot; onRestart: () => void; onMenu: () => void }): React.ReactElement {
  const win = result === "victory";
  const stats: { label: string; value: string | number }[] = [
    { label: "DURATION", value: fmtTime(hud.time) },
    { label: "KILLS", value: hud.kills },
    { label: "DEATHS", value: hud.deaths },
    { label: "CREEP SCORE", value: hud.cs },
    { label: "GOLD EARNED", value: hud.gold },
    { label: "LEVEL", value: hud.level },
    { label: "TOWERS DOWN", value: hud.towersDown },
    { label: "WAVES", value: hud.waveCount },
  ];
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center anim-fade" style={{ background: win ? "rgba(6,13,10,0.78)" : "rgba(16,5,7,0.78)" }}>
      <div className="text-center max-w-[560px] px-6">
        <div className={`anim-rise text-[11px] tracking-[0.4em] font-bold mb-3 ${win ? "text-moss-500" : "text-foe-400"}`}>
          {win ? "THE HEART OF DUSK IS SHATTERED" : "THE HEART OF DAWN HAS FALLEN"}
        </div>
        <h2 className={`anim-rise-1 font-display font-black text-[clamp(56px,9vw,96px)] leading-none tracking-[0.04em] mb-8 ${win ? "title-rift" : "title-rift title-foe"}`}>
          {win ? "VICTORY" : "DEFEAT"}
        </h2>
        <div className="anim-rise-2 hud-panel clip-panel px-6 py-5 mb-8">
          <div className="grid grid-cols-4 gap-y-4 gap-x-2">
            {stats.map((s) => (
              <div key={s.label}>
                <div className="font-ui font-bold text-[22px] text-gold-300 tabular-nums leading-none">{s.value}</div>
                <div className="text-[9px] tracking-[0.22em] text-[#6d8799] font-semibold mt-1.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="anim-rise-3 flex gap-3 justify-center">
          <button onClick={onRestart} className="btn-gold clip-btn text-[14px] px-8 py-3.5">
            {win ? "FIGHT AGAIN" : "RECLAIM THE RIFT"}
          </button>
          <button onClick={onMenu} className="btn-rift clip-btn text-[13px] px-6 py-3.5">MENU</button>
        </div>
      </div>
    </div>
  );
}
