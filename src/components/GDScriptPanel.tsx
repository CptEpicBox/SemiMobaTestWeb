import { useState } from "react";
import { sfx } from "../game/audio";

/* The exact controller mirrored by the browser demo — Godot 4 stable API:
   CharacterBody2D + velocity + move_and_slide(), InputEventMouseButton,
   get_global_mouse_position(). See class_characterbody2d docs. */
export const PLAYER_GD = `extends CharacterBody2D

# ── Semi-MOBA hero controller ────────────────────────────────
# Right-click ground  -> move order  (hold Shift to queue waypoints)
# Right-click enemy   -> attack order (chase + auto-attack)
# Velocity-based, with built-in sliding via move_and_slide().

@export var speed: float = 340.0
@export var acceleration: float = 2600.0
@export var attack_range: float = 185.0
@export var attack_cooldown: float = 0.68
@export var projectile_scene: PackedScene  # assign your bolt scene

var waypoints: Array[Vector2] = []
var target: CharacterBody2D = null
var attack_timer: float = 0.0

@onready var marker: Node2D = $MoveMarker


func _ready() -> void:
    # RTS / MOBA style: keep the OS cursor visible.
    Input.mouse_mode = Input.MOUSE_MODE_VISIBLE


func _unhandled_input(event: InputEvent) -> void:
    if event is InputEventMouseButton \\
            and event.button_index == MOUSE_BUTTON_RIGHT \\
            and event.pressed:
        _issue_order(get_global_mouse_position())


func _issue_order(world_pos: Vector2) -> void:
    var clicked := _pick_enemy_at(world_pos)
    if clicked:
        target = clicked            # smart right-click: attack order
        waypoints.clear()
    else:
        target = null
        if Input.is_key_pressed(KEY_SHIFT):
            waypoints.append(world_pos)     # Shift queues the point
        else:
            waypoints = [world_pos]
        marker.play_at(world_pos)   # your pulsing green diamond


func _physics_process(delta: float) -> void:
    attack_timer = maxf(attack_timer - delta, 0.0)

    if is_instance_valid(target):
        _chase_and_attack(delta)
    elif not waypoints.is_empty():
        _follow_waypoints(delta)
    else:
        velocity = velocity.move_toward(Vector2.ZERO, acceleration * delta)

    move_and_slide()                # engine handles wall sliding


func _follow_waypoints(delta: float) -> void:
    var goal := waypoints[0]
    var dist := global_position.distance_to(goal)
    if dist < 26.0:
        waypoints.remove_at(0)
        if waypoints.is_empty():
            velocity = velocity.move_toward(Vector2.ZERO, acceleration * delta)
        return
    # Ease out near the destination, like an RTS unit.
    var factor := clampf(dist / 78.0, 0.32, 1.0)
    var desired := (goal - global_position).normalized() * speed * factor
    velocity = velocity.move_toward(desired, acceleration * delta)


func _chase_and_attack(delta: float) -> void:
    var gap := global_position.distance_to(target.global_position) - target.radius
    if gap > attack_range:
        var desired := (target.global_position - global_position).normalized() * speed
        velocity = velocity.move_toward(desired, acceleration * delta)
    else:
        velocity = velocity.move_toward(Vector2.ZERO, acceleration * delta)
        if attack_timer <= 0.0:
            attack_timer = attack_cooldown
            _fire_projectile()


func _fire_projectile() -> void:
    if projectile_scene == null:
        return
    var bolt := projectile_scene.instantiate()
    bolt.global_position = global_position
    bolt.target = target            # bolt homes in _physics_process
    get_tree().current_scene.add_child(bolt)


func _pick_enemy_at(world_pos: Vector2) -> CharacterBody2D:
    for node in get_tree().get_nodes_in_group(&"enemies"):
        var body := node as CharacterBody2D
        if body and body.alive \\
                and world_pos.distance_to(body.global_position) < body.radius + 22.0:
            return body
    return null
`;

const SETUP_NOTES: string[] = [
  "Scene tree: CharacterBody2D (Player.gd) → CollisionShape2D with a CircleShape2D, plus a MoveMarker node (Node2D / AnimatedSprite2D) for the green order diamond.",
  "Enemies (creeps, Vex, towers) are CharacterBody2D nodes added to the \"enemies\" group, each exposing `radius` and `alive`.",
  "Movement uses the stable Godot 4 API: set `velocity`, call `move_and_slide()` — walls and rocks make the body slide instead of stick.",
  "Input is read raw in _unhandled_input (MOUSE_BUTTON_RIGHT + KEY_SHIFT), so no Input Map entries are required.",
  "The browser playground runs this exact logic: same 340 speed, 2600 acceleration, 185 attack range, 26 px waypoint snap and Shift-queue.",
];

const RE_TOKEN =
  /("(?:[^"\\]|\\.)*"|&"[^"]*")|(#[^\n]*)|\b(Vector2|PackedScene|Node2D|CharacterBody2D|InputEventMouseButton|InputEvent|Array|Input)\b|\b(extends|func|var|const|if|elif|else|for|in|return|pass|and|or|not|null|true|false|self|signal|class_name|match|while|break|continue|preload|as|is|void|float|int|bool|String|@export|@onready)\b|\b(MOUSE_BUTTON_RIGHT|KEY_SHIFT)\b|(\b\d+(?:\.\d+)?\b)/g;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function highlight(code: string): string {
  let out = "";
  let last = 0;
  RE_TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE_TOKEN.exec(code)) !== null) {
    out += esc(code.slice(last, m.index));
    const [full, str, com, ty, kw, glob, num] = m;
    if (str) out += `<span class="tk-str">${esc(str)}</span>`;
    else if (com) out += `<span class="tk-com">${esc(com)}</span>`;
    else if (ty) out += `<span class="tk-ty">${esc(ty)}</span>`;
    else if (kw) out += `<span class="tk-kw">${esc(kw)}</span>`;
    else if (glob) out += `<span class="tk-num">${esc(glob)}</span>`;
    else if (num) out += `<span class="tk-num">${esc(num)}</span>`;
    else out += esc(full);
    last = m.index + full.length;
  }
  out += esc(code.slice(last));
  return out;
}

export default function GDScriptPanel({ onClose }: { onClose: () => void }): React.ReactElement {
  const [copied, setCopied] = useState(false);

  const copy = async (): Promise<void> => {
    sfx.ui();
    try {
      await navigator.clipboard.writeText(PLAYER_GD);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-label="GDScript codex">
      <button
        aria-label="Close codex"
        className="absolute inset-0 bg-black/55 anim-fade cursor-default"
        onClick={onClose}
      />
      <aside className="anim-slide-left relative h-full w-full max-w-[470px] hud-panel flex flex-col">
        <header className="flex items-center gap-3 px-5 pt-5 pb-4 border-b border-gold-500/25">
          <div className="w-9 h-9 clip-tag flex items-center justify-center bg-gold-500/15 text-gold-400">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M8 6l-5 6 5 6M16 6l5 6-5 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="flex-1">
            <h2 className="font-display font-extrabold text-[15px] tracking-[0.18em] text-gold-400 leading-none">
              PLAYER.GD
            </h2>
            <p className="text-[11px] tracking-[0.22em] text-ally-400/80 font-semibold mt-1">
              GODOT 4 · CHARACTERBODY2D · GDSCRIPT
            </p>
          </div>
          <button onClick={copy} className="btn-rift clip-btn text-[11px] px-3 py-1.5">
            {copied ? "COPIED ✓" : "COPY"}
          </button>
          <button onClick={onClose} aria-label="Close" className="icon-btn clip-tag w-8 h-8 flex items-center justify-center text-gold-400/80 bg-abyss-800">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
              <path d="M5 5l14 14M19 5L5 19" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto script-scroll px-5 py-4">
          <pre className="text-[12px] leading-[1.55] font-mono whitespace-pre text-[#c9dbe6]">
            <code dangerouslySetInnerHTML={{ __html: highlight(PLAYER_GD) }} />
          </pre>

          <div className="mt-5 mb-2 flex items-center gap-2">
            <span className="h-px flex-1 bg-gold-500/25" />
            <span className="font-display text-[11px] font-bold tracking-[0.24em] text-gold-400">SCENE SETUP</span>
            <span className="h-px flex-1 bg-gold-500/25" />
          </div>
          <ul className="space-y-2.5 pb-4">
            {SETUP_NOTES.map((n, i) => (
              <li key={i} className="flex gap-2.5 text-[13px] leading-snug text-[#a9c2d2]">
                <span className="mt-[5px] w-1.5 h-1.5 shrink-0 rotate-45 bg-gold-500" />
                <span>{n}</span>
              </li>
            ))}
          </ul>
        </div>

        <footer className="px-5 py-3 border-t border-gold-500/20 text-[11px] tracking-[0.14em] text-[#6d8799] font-semibold">
          DOCS · CLASS_CHARACTERBODY2D — GODOTENGINE.ORG/EN/STABLE
        </footer>
      </aside>
    </div>
  );
}
