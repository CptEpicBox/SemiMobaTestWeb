import { useCallback, useEffect, useRef, useState } from "react";
import {
  castQ, castW, createGame, makeSnapshot, orderMove, screenToWorld, setViewport, updateGame, zoomBy,
} from "./game/engine";
import { drawGame } from "./game/render";
import { makeGroundCanvas } from "./game/world";
import type { GameState, HudSnapshot, Phase } from "./game/types";
import { ensureAudio, setMuted, sfx } from "./game/audio";
import HUD from "./components/HUD";
import GDScriptPanel from "./components/GDScriptPanel";
import { OverScreen, PauseScreen, StartScreen } from "./components/Screens";

export default function App(): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gsRef = useRef<GameState>(null as unknown as GameState);
  const groundRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<Phase>("menu");

  const [phase, setPhaseState] = useState<Phase>("menu");
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [finalHud, setFinalHud] = useState<HudSnapshot | null>(null);
  const [muted, setMutedState] = useState(false);
  const [showCodex, setShowCodex] = useState(false);

  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const startGame = useCallback(() => {
    ensureAudio();
    sfx.ui();
    const gs = createGame();
    gsRef.current = gs;
    const cv = canvasRef.current;
    if (cv) setViewport(gs, cv.clientWidth || window.innerWidth, cv.clientHeight || window.innerHeight);
    setFinalHud(null);
    setPhase("playing");
  }, [setPhase]);

  const toMenu = useCallback(() => {
    sfx.ui();
    gsRef.current = createGame();
    const cv = canvasRef.current;
    if (cv) setViewport(gsRef.current, cv.clientWidth, cv.clientHeight);
    setFinalHud(null);
    setPhase("menu");
  }, [setPhase]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") {
      sfx.ui();
      setPhase("paused");
    } else if (phaseRef.current === "paused") {
      sfx.ui();
      setPhase("playing");
    }
  }, [setPhase]);

  const toggleMute = useCallback(() => {
    ensureAudio();
    setMutedState((m) => {
      setMuted(!m);
      return !m;
    });
  }, []);

  useEffect(() => {
    const cv = canvasRef.current!;
    const ctx = cv.getContext("2d")!;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);

    const resize = (): void => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = w + "px";
      cv.style.height = h + "px";
      if (gsRef.current) setViewport(gsRef.current, w, h);
    };

    if (!groundRef.current) groundRef.current = makeGroundCanvas();
    gsRef.current = createGame();
    resize();
    window.addEventListener("resize", resize);

    const onKey = (e: KeyboardEvent): void => {
      const k = e.key.toLowerCase();
      const gs = gsRef.current;
      if (k === "p" || k === "escape") {
        if (phaseRef.current === "playing" || phaseRef.current === "paused") {
          e.preventDefault();
          togglePause();
        }
        return;
      }
      if (k === "m") {
        toggleMute();
        return;
      }
      if (phaseRef.current !== "playing" || !gs) return;
      if (k === "q") castQ(gs);
      if (k === "w") {
        const wpt = screenToWorld(gs, gs.mouseX, gs.mouseY);
        castW(gs, wpt.x, wpt.y);
      }
    };

    const onMouseMove = (e: MouseEvent): void => {
      const gs = gsRef.current;
      if (gs) {
        gs.mouseX = e.clientX;
        gs.mouseY = e.clientY;
      }
    };

    const onMouseDown = (e: MouseEvent): void => {
      const gs = gsRef.current;
      if (!gs || phaseRef.current !== "playing") return;
      if (e.button === 2 || e.button === 0) {
        const wpt = screenToWorld(gs, e.clientX, e.clientY);
        orderMove(gs, wpt.x, wpt.y, e.shiftKey);
      }
    };

    const onWheel = (e: WheelEvent): void => {
      const gs = gsRef.current;
      if (!gs) return;
      e.preventDefault();
      zoomBy(gs, e.deltaY > 0 ? 0.92 : 1.09);
    };

    const onCtx = (e: MouseEvent): void => e.preventDefault();

    window.addEventListener("keydown", onKey);
    window.addEventListener("mousemove", onMouseMove);
    cv.addEventListener("mousedown", onMouseDown);
    cv.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("contextmenu", onCtx);

    let raf = 0;
    let last = performance.now();
    let hudAcc = 0;

    const loop = (now: number): void => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const gs = gsRef.current;
      if (!gs) return;

      const p = phaseRef.current;
      if (p === "menu") updateGame(gs, dt, true);
      else if (p === "playing") updateGame(gs, dt, false);
      else if (p === "over") updateGame(gs, dt, false);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGame(ctx, gs, groundRef.current!);

      hudAcc += dt;
      if (hudAcc >= 0.1) {
        hudAcc = 0;
        const snap = makeSnapshot(gs);
        setHud(snap);
        if (snap.result && phaseRef.current === "playing") {
          setFinalHud(snap);
          setPhase("over");
        }
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousemove", onMouseMove);
      cv.removeEventListener("mousedown", onMouseDown);
      cv.removeEventListener("wheel", onWheel);
      window.removeEventListener("contextmenu", onCtx);
    };
  }, [setPhase, togglePause, toggleMute]);

  const showHud = (phase === "playing" || phase === "paused") && hud;

  return (
    <div className="relative w-full h-full bg-abyss-950 overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 cursor-crosshair" />

      {showHud && hud && (
        <HUD hud={hud} muted={muted} onPause={togglePause} onMute={toggleMute} onCodex={() => { sfx.ui(); setShowCodex(true); }} />
      )}

      {phase === "menu" && (
        <StartScreen onStart={startGame} onCodex={() => { ensureAudio(); sfx.ui(); setShowCodex(true); }} />
      )}
      {phase === "paused" && (
        <PauseScreen onResume={togglePause} onRestart={startGame} onMenu={toMenu} />
      )}
      {phase === "over" && finalHud && (
        <OverScreen result={finalHud.result} hud={finalHud} onRestart={startGame} onMenu={toMenu} />
      )}

      {showCodex && <GDScriptPanel onClose={() => { sfx.ui(); setShowCodex(false); }} />}
    </div>
  );
}
