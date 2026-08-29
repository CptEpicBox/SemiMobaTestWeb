extends Node

const ALLY_SPAWN: Vector2 = Vector2(330, 1180)
const ENEMY_SPAWN: Vector2 = Vector2(2270, 320)
const ALLY_NEXUS_POS: Vector2 = Vector2(330, 1180)
const ENEMY_NEXUS_POS: Vector2 = Vector2(2270, 320)

var game_ended: bool = false
var result: String = ""

# Player stats
var gold: int = 0
var kills: int = 0
var deaths: int = 0
var cs: int = 0

var float_text_scene: PackedScene = preload("res://scenes/float_text.tscn")
var particle_scene: PackedScene = preload("res://scenes/death_particle.tscn")

func _ready() -> void:
	add_to_group("game_manager")

func get_ally_spawn_point() -> Vector2:
	return ALLY_SPAWN + Vector2(randf_range(-60, 60), randf_range(-60, 60))

func get_enemy_spawn_point() -> Vector2:
	return ENEMY_SPAWN + Vector2(randf_range(-60, 60), randf_range(-60, 60))

func spawn_death_particles(pos: Vector2, color: Color, kind: Unit.UnitKind) -> void:
	var count = 16
	if kind == Unit.UnitKind.TOWER:
		count = 34
	elif kind == Unit.UnitKind.NEXUS:
		count = 60
	
	for i in range(count):
		var particle = particle_scene.instantiate()
		particle.global_position = pos
		particle.color = color if i % 3 != 0 else Color.GOLD
		particle.speed = randf_range(100, 300) if kind == Unit.UnitKind.CREEP else randf_range(150, 400)
		var main = get_tree().current_scene
		if main and main.has_node("EffectLayer"):
			main.get_node("EffectLayer").add_child(particle)
		else:
			get_tree().current_scene.add_child(particle)

func spawn_level_up_effect(pos: Vector2) -> void:
	for i in range(20):
		var particle = particle_scene.instantiate()
		particle.global_position = pos
		particle.color = Color.GOLD
		particle.speed = randf_range(100, 250)
		var main = get_tree().current_scene
		if main and main.has_node("EffectLayer"):
			main.get_node("EffectLayer").add_child(particle)
		else:
			get_tree().current_scene.add_child(particle)

func add_float_text(pos: Vector2, text: String, col: Color, font_size: int = 14) -> void:
	if not float_text_scene:
		return
	var ft = float_text_scene.instantiate()
	ft.global_position = pos
	ft.text = text
	ft.color = col
	ft.font_size = font_size
	var main = get_tree().current_scene
	if main and main.has_node("EffectLayer"):
		main.get_node("EffectLayer").add_child(ft)
	else:
		get_tree().current_scene.add_child(ft)

func end_game(winning_team: Unit.Team) -> void:
	if game_ended:
		return
	game_ended = true
	result = "victory" if winning_team == Unit.Team.ALLY else "defeat"
	print("Game Over: ", result)

func add_gold(amount: int) -> void:
	gold += amount

func add_kill() -> void:
	kills += 1

func add_cs(amount: int) -> void:
	cs += amount
