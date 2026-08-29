/* Tiny procedural WebAudio kit — no assets, RTS/MOBA style blips. */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
const lastPlay: Record<string, number> = {};

export function ensureAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.3;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
}

export function setMuted(m: boolean): void {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.3;
}
export function isMuted(): boolean {
  return muted;
}

interface ToneOpts {
  f0: number;
  f1?: number;
  dur: number;
  type?: OscillatorType;
  vol?: number;
  delay?: number;
}

function tone(key: string, o: ToneOpts, throttleMs = 45): void {
  if (!ctx || !master || muted) return;
  const now = performance.now();
  if (lastPlay[key] && now - lastPlay[key] < throttleMs) return;
  lastPlay[key] = now;

  const t0 = ctx.currentTime + (o.delay ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(Math.max(20, o.f0), t0);
  if (o.f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + o.dur);
  const v = o.vol ?? 0.5;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.02);
}

function noise(key: string, dur: number, vol: number, throttleMs = 45): void {
  if (!ctx || !master || muted) return;
  const now = performance.now();
  if (lastPlay[key] && now - lastPlay[key] < throttleMs) return;
  lastPlay[key] = now;
  const t0 = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = vol;
  const filt = ctx.createBiquadFilter();
  filt.type = "lowpass";
  filt.frequency.value = 900;
  src.connect(filt).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  order(): void {
    tone("order", { f0: 760, f1: 1180, dur: 0.07, type: "triangle", vol: 0.3 });
  },
  queue(): void {
    tone("queue", { f0: 980, f1: 1400, dur: 0.06, type: "triangle", vol: 0.22 });
  },
  attack(): void {
    tone("attack", { f0: 340, f1: 90, dur: 0.09, type: "square", vol: 0.16 });
  },
  vexAttack(): void {
    tone("vexattack", { f0: 260, f1: 70, dur: 0.1, type: "sawtooth", vol: 0.12 });
  },
  hit(): void {
    tone("hit", { f0: 150, f1: 70, dur: 0.08, type: "triangle", vol: 0.3 });
    noise("hitn", 0.06, 0.12);
  },
  hurt(): void {
    tone("hurt", { f0: 200, f1: 90, dur: 0.14, type: "sawtooth", vol: 0.22 });
  },
  kill(): void {
    tone("kill", { f0: 620, f1: 620, dur: 0.07, type: "square", vol: 0.2 });
    tone("kill2", { f0: 930, f1: 930, dur: 0.1, type: "square", vol: 0.18, delay: 0.06 });
  },
  heroDie(): void {
    tone("die", { f0: 320, f1: 46, dur: 0.5, type: "sawtooth", vol: 0.3 });
    noise("dien", 0.35, 0.25);
  },
  slain(): void {
    tone("slain1", { f0: 523, dur: 0.09, type: "square", vol: 0.22 });
    tone("slain2", { f0: 659, dur: 0.09, type: "square", vol: 0.22, delay: 0.08 });
    tone("slain3", { f0: 880, dur: 0.16, type: "square", vol: 0.22, delay: 0.16 });
  },
  levelUp(): void {
    tone("lv1", { f0: 523, dur: 0.09, type: "triangle", vol: 0.3 });
    tone("lv2", { f0: 659, dur: 0.09, type: "triangle", vol: 0.3, delay: 0.07 });
    tone("lv3", { f0: 784, dur: 0.09, type: "triangle", vol: 0.3, delay: 0.14 });
    tone("lv4", { f0: 1046, dur: 0.2, type: "triangle", vol: 0.3, delay: 0.21 });
  },
  nova(): void {
    tone("nova", { f0: 180, f1: 900, dur: 0.24, type: "sawtooth", vol: 0.26 });
    noise("novan", 0.2, 0.2);
  },
  blink(): void {
    tone("blink", { f0: 1500, f1: 300, dur: 0.12, type: "sine", vol: 0.24 });
  },
  towerShot(): void {
    tone("tshot", { f0: 900, f1: 240, dur: 0.12, type: "sawtooth", vol: 0.14 }, 120);
  },
  towerDown(): void {
    tone("tdown", { f0: 120, f1: 30, dur: 0.6, type: "sawtooth", vol: 0.4 });
    noise("tdownn", 0.5, 0.35);
  },
  nexusBoom(): void {
    tone("nexus", { f0: 90, f1: 24, dur: 0.9, type: "sawtooth", vol: 0.5 });
    noise("nexusn", 0.7, 0.4);
  },
  wave(): void {
    tone("wave", { f0: 392, dur: 0.1, type: "triangle", vol: 0.2 });
    tone("wave2", { f0: 523, dur: 0.14, type: "triangle", vol: 0.2, delay: 0.1 });
  },
  error(): void {
    tone("err", { f0: 140, f1: 90, dur: 0.12, type: "square", vol: 0.22 });
  },
  ui(): void {
    tone("ui", { f0: 880, f1: 1320, dur: 0.05, type: "triangle", vol: 0.16 });
  },
  victory(): void {
    [523, 659, 784, 1046, 1318].forEach((f, i) =>
      tone("vic" + i, { f0: f, dur: 0.22, type: "triangle", vol: 0.28, delay: i * 0.13 })
    );
  },
  defeat(): void {
    [392, 330, 262, 196].forEach((f, i) =>
      tone("def" + i, { f0: f, f1: f * 0.94, dur: 0.3, type: "sawtooth", vol: 0.2, delay: i * 0.18 })
    );
  },
};
