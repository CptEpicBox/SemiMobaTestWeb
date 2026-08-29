extends Node2D
class_name Unit

signal health_changed(new_hp: float, max_hp: float)
signal mana_changed(new_mana: float, max_mana: float)
signal died(unit: Unit)

enum Team { ALLY, ENEMY }
enum UnitKind { HERO, CREEP, TOWER, NEXUS }

@export_group("Unit Stats")
@export var team: Team = Team.ALLY
@export var unit_kind: UnitKind = UnitKind.HERO
@export var unit_name: String = "Unit"
@export var max_hp: float = 100.0
@export var hp: float = 100.0
@export var max_mana: float = 50.0
@export var mana: float = 50.0
@export var damage: float = 10.0
@export var attack_speed: float = 1.0
@export var attack_range: float = 60.0
@export var move_speed: float = 200.0
@export var aggro_range: float = 250.0
@export var is_ranged: bool = false

@export_group("Visual")
@export var color: Color = Color.WHITE
@export var size: float = 20.0

var is_alive: bool = true
var attack_cooldown: float = 0.0
var target: Unit = null
var current_velocity: Vector2 = Vector2.ZERO
var facing_direction: float = 0.0
var flash_timer: float = 0.0
var is_hidden: bool = false

var level: int = 1
var xp: float = 0.0
var xp_to_next_level: float = 80.0
var respawn_timer: float = 0.0

var ai_state: String = "lane"
var ai_timer: float = 0.0
var path: Array[Vector2] = []
var current_path_index: int = 0

func _ready() -> void:
	set_process(true)
	add_to_group("units")
	
	# Update visual color
	update_visuals()

func update_visuals() -> void:
	var sprite = get_node_or_null("Sprite")
	if sprite:
		sprite.color = color
		sprite.size = Vector2(size * 2, size * 2)
		sprite.offset = Vector2(-size, -size)

func _process(delta: float) -> void:
	if not is_alive:
		if respawn_timer > 0:
			respawn_timer -= delta
			if respawn_timer <= 0:
				respawn()
		return
	
	if attack_cooldown > 0:
		attack_cooldown -= delta
	
	if flash_timer > 0:
		flash_timer -= delta
	
	update_ai(delta)
	update_visuals()

func update_ai(delta: float) -> void:
	if unit_kind == UnitKind.HERO and team == Team.ENEMY:
		update_enemy_hero_ai(delta)
	elif unit_kind == UnitKind.CREEP:
		update_creep_ai(delta)
	elif unit_kind == UnitKind.TOWER or unit_kind == UnitKind.NEXUS:
		update_structure_ai(delta)

func update_enemy_hero_ai(delta: float) -> void:
	ai_timer -= delta
	if ai_timer <= 0:
		ai_timer = 1.0 + randf() * 2.0
		choose_new_target()
	
	if target and target.is_alive:
		var dist = global_position.distance_to(target.global_position)
		if dist <= attack_range + target.size:
			current_velocity = Vector2.ZERO
			try_attack()
		else:
			var dir = (target.global_position - global_position).normalized()
			current_velocity = dir * move_speed * 0.7
			position += current_velocity * delta
			facing_direction = dir.angle()
	else:
		choose_new_target()

func update_creep_ai(delta: float) -> void:
	if path.size() > 0 and current_path_index < path.size():
		var target_pos = path[current_path_index]
		var dist = global_position.distance_to(target_pos)
		if dist < 15:
			current_path_index += 1
			if current_path_index >= path.size():
				current_path_index = path.size() - 1
		else:
			var dir = (target_pos - global_position).normalized()
			current_velocity = dir * move_speed
			position += current_velocity * delta
			facing_direction = dir.angle()
		
		check_for_enemies()

func check_for_enemies() -> void:
	if target and target.is_alive:
		return
	
	for enemy in get_tree().get_nodes_in_group("units"):
		var e: Unit = enemy as Unit
		if e and e.is_alive and e.team != team:
			if global_position.distance_to(e.global_position) <= aggro_range:
				target = e
				break

func update_structure_ai(delta: float) -> void:
	if unit_kind == UnitKind.TOWER:
		if target and target.is_alive:
			var dist = global_position.distance_to(target.global_position)
			if dist <= attack_range:
				try_attack()
			else:
				target = null
		else:
			find_nearest_enemy()

func find_nearest_enemy() -> void:
	var nearest_dist = attack_range
	for enemy in get_tree().get_nodes_in_group("units"):
		var e: Unit = enemy as Unit
		if e and e.is_alive and e.team != team:
			var dist = global_position.distance_to(e.global_position)
			if dist < nearest_dist:
				nearest_dist = dist
				target = e

func choose_new_target() -> void:
	var nearest_dist = aggro_range
	for enemy in get_tree().get_nodes_in_group("units"):
		var e: Unit = enemy as Unit
		if e and e.is_alive and e.team != team:
			var dist = global_position.distance_to(e.global_position)
			if dist < nearest_dist:
				nearest_dist = dist
				target = e

func try_attack() -> bool:
	if attack_cooldown > 0:
		return false
	
	if not target or not target.is_alive:
		return false
	
	attack_cooldown = 1.0 / attack_speed
	
	if is_ranged:
		spawn_projectile()
	else:
		target.take_damage(damage, team)
	
	return true

func spawn_projectile() -> void:
	var projectile = preload("res://scenes/projectile.tscn").instantiate()
	projectile.setup(target, damage, team, color)
	# Get the main scene to add projectile to effect layer
	var main = get_tree().current_scene
	if main and main.has_node("EffectLayer"):
		main.get_node("EffectLayer").add_child(projectile)
	else:
		get_parent().add_child(projectile)

func take_damage(amount: float, from_team: Team) -> void:
	if not is_alive:
		return
	
	hp -= amount
	health_changed.emit(hp, max_hp)
	flash_timer = 0.1
	
	if hp <= 0:
		die(from_team)

func die(from_team: Team) -> void:
	is_alive = false
	died.emit(self)
	
	var burst_color = Color.YELLOW if from_team == Team.ALLY else Color.RED
	GameManager.spawn_death_particles(global_position, burst_color, unit_kind)
	GameManager.add_float_text(global_position, str(int(damage)), burst_color)
	
	# Grant XP and gold to killer's team (simplified - just give to ally team for now)
	if from_team == Team.ALLY:
		if unit_kind == UnitKind.CREEP:
			GameManager.add_gold(24)
			GameManager.add_cs(1)
			var player = get_player_unit()
			if player:
				player.gain_xp(42)
		elif unit_kind == UnitKind.HERO and team == Team.ENEMY:
			GameManager.add_gold(150)
			GameManager.add_kill()
			var player = get_player_unit()
			if player:
				player.gain_xp(200)
	
	if unit_kind == UnitKind.HERO:
		respawn_timer = 5.0 + level * 2.0
	elif unit_kind == UnitKind.NEXUS:
		GameManager.end_game(from_team)

func get_player_unit() -> Unit:
	var main = get_tree().current_scene
	if main and main.has_node("UnitLayer"):
		for u in main.get_node("UnitLayer").get_children():
			if u is Unit and u.team == Team.ALLY and u.unit_kind == UnitKind.HERO:
				return u as Unit
	return null

func respawn() -> void:
	is_alive = true
	hp = max_hp
	mana = max_mana
	position = get_spawn_position()
	current_velocity = Vector2.ZERO
	flash_timer = 0.3

func get_spawn_position() -> Vector2:
	if team == Team.ALLY:
		return GameManager.get_ally_spawn_point()
	else:
		return GameManager.get_enemy_spawn_point()

func gain_xp(amount: float) -> void:
	xp += amount
	while xp >= xp_to_next_level and level < 18:
		xp -= xp_to_next_level
		level_up()

func level_up() -> void:
	level += 1
	xp_to_next_level = 80.0 + level * 70.0
	max_hp = 620.0 + 60.0 * (level - 1)
	max_mana = 320.0 + 20.0 * (level - 1)
	damage = 47.0 + 9.0 * level
	hp = max_hp
	mana = max_mana
	GameManager.spawn_level_up_effect(global_position)
	GameManager.add_float_text(global_position, "LEVEL UP!", Color.GOLD, 20)
