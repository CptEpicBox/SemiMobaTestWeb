extends Node2D

@onready var camera: Camera2D = $Camera2D
@onready var ground_layer: Node2D = $GroundLayer
@onready var unit_layer: Node2D = $UnitLayer
@onready var effect_layer: Node2D = $EffectLayer
@onready var ui_layer: CanvasLayer = $UILayer

@export var player_unit: Unit

var selected_unit: Unit = null
var mouse_world_pos: Vector2 = Vector2.ZERO
var camera_speed: float = 400.0
var camera_bounds: Rect2 = Rect2(0, 0, 2600, 1500)

var move_marker_scene: PackedScene = preload("res://scenes/move_marker.tscn")

func _ready() -> void:
	set_process(true)
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	
	# Setup camera bounds
	camera.limit_left = 0
	camera.limit_top = 0
	camera.limit_right = 2600
	camera.limit_bottom = 1500
	
	# Spawn initial units
	spawn_units()

func _process(delta: float) -> void:
	handle_camera_movement(delta)
	handle_input()
	update_mouse_position()
	
	if selected_unit and selected_unit.is_alive:
		UIManager.update_command_card(selected_unit)

func handle_camera_movement(delta: float) -> void:
	var cam_move = Vector2.ZERO
	var edge_margin = 15
	
	if Input.is_key_pressed(KEY_W) or (Input.get_mouse_position().y < edge_margin):
		cam_move.y -= 1
	if Input.is_key_pressed(KEY_S) or (Input.get_mouse_position().y > get_viewport_rect().size.y - edge_margin):
		cam_move.y += 1
	if Input.is_key_pressed(KEY_A) or (Input.get_mouse_position().x < edge_margin):
		cam_move.x -= 1
	if Input.is_key_pressed(KEY_D) or (Input.get_mouse_position().x > get_viewport_rect().size.x - edge_margin):
		cam_move.x += 1
	
	if cam_move != Vector2.ZERO:
		cam_move = cam_move.normalized()
		camera.position += cam_move * camera_speed * delta

func handle_input() -> void:
	if Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		handle_left_click()
	
	if Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		handle_right_click()

func handle_left_click() -> void:
	var click_pos = get_global_mouse_position()
	
	# Check if clicking on a unit
	for unit in get_tree().get_nodes_in_group("units"):
		var u: Unit = unit as Unit
		if u and u.is_alive and u.team == Unit.Team.ALLY:
			if click_pos.distance_to(u.global_position) <= u.size + 10:
				select_unit(u)
				return
	
	# Deselect if clicking empty space
	select_unit(null)

func handle_right_click() -> void:
	if not selected_unit or not selected_unit.is_alive:
		return
	
	var click_pos = get_global_mouse_position()
	
	# Check if clicking on enemy unit
	for unit in get_tree().get_nodes_in_group("units"):
		var u: Unit = unit as Unit
		if u and u.is_alive and u.team == Unit.Team.ENEMY:
			if click_pos.distance_to(u.global_position) <= u.size + 10:
				selected_unit.target = u
				create_move_marker(click_pos)
				return
	
	# Move order
	selected_unit.target = null
	selected_unit.path = [click_pos]
	selected_unit.current_path_index = 0
	create_move_marker(click_pos)

func select_unit(unit: Unit) -> void:
	selected_unit = unit
	if unit:
		print("Selected: ", unit.unit_name)

func create_move_marker(pos: Vector2) -> void:
	var marker = move_marker_scene.instantiate()
	marker.global_position = pos
	effect_layer.add_child(marker)

func update_mouse_position() -> void:
	mouse_world_pos = get_global_mouse_position()

func spawn_units() -> void:
	# Player hero
	var player = preload("res://scenes/unit.tscn").instantiate()
	player.unit_kind = Unit.UnitKind.HERO
	player.team = Unit.Team.ALLY
	player.unit_name = "SENNA"
	player.color = Color.CYAN
	player.max_hp = 620
	player.hp = 620
	player.max_mana = 320
	player.mana = 320
	player.damage = 56
	player.attack_speed = 1.47
	player.attack_range = 185
	player.move_speed = 340
	player.is_ranged = true
	player.position = Vector2(450, 1220)
	unit_layer.add_child(player)
	player_unit = player
	select_unit(player)
	
	# Enemy hero
	var enemy = preload("res://scenes/unit.tscn").instantiate()
	enemy.unit_kind = Unit.UnitKind.HERO
	enemy.team = Unit.Team.ENEMY
	enemy.unit_name = "VEX"
	enemy.color = Color.RED
	enemy.max_hp = 595
	enemy.hp = 595
	enemy.damage = 46
	enemy.attack_speed = 1.33
	enemy.attack_range = 175
	enemy.move_speed = 300
	enemy.is_ranged = true
	enemy.position = Vector2(2150, 280)
	unit_layer.add_child(enemy)
	
	# Ally tower
	var ally_tower = preload("res://scenes/unit.tscn").instantiate()
	ally_tower.unit_kind = Unit.UnitKind.TOWER
	ally_tower.team = Unit.Team.ALLY
	ally_tower.unit_name = "Bastion"
	ally_tower.color = Color.DODGER_BLUE
	ally_tower.max_hp = 2300
	ally_tower.hp = 2300
	ally_tower.damage = 70
	ally_tower.attack_speed = 1.0
	ally_tower.attack_range = 470
	ally_tower.size = 46
	ally_tower.position = Vector2(870, 925)
	unit_layer.add_child(ally_tower)
	
	# Enemy tower
	var enemy_tower = preload("res://scenes/unit.tscn").instantiate()
	enemy_tower.unit_kind = Unit.UnitKind.TOWER
	enemy_tower.team = Unit.Team.ENEMY
	enemy_tower.unit_name = "Spire"
	enemy_tower.color = Color.ORANGE_RED
	enemy_tower.max_hp = 2300
	enemy_tower.hp = 2300
	enemy_tower.damage = 70
	enemy_tower.attack_speed = 1.0
	enemy_tower.attack_range = 470
	enemy_tower.size = 46
	enemy_tower.position = Vector2(1730, 575)
	unit_layer.add_child(enemy_tower)
	
	# Ally nexus
	var ally_nexus = preload("res://scenes/unit.tscn").instantiate()
	ally_nexus.unit_kind = Unit.UnitKind.NEXUS
	ally_nexus.team = Unit.Team.ALLY
	ally_nexus.unit_name = "Heart of Dawn"
	ally_nexus.color = Color.AQUAMARINE
	ally_nexus.max_hp = 4000
	ally_nexus.hp = 4000
	ally_nexus.size = 68
	ally_nexus.position = Vector2(330, 1180)
	unit_layer.add_child(ally_nexus)
	
	# Enemy nexus
	var enemy_nexus = preload("res://scenes/unit.tscn").instantiate()
	enemy_nexus.unit_kind = Unit.UnitKind.NEXUS
	enemy_nexus.team = Unit.Team.ENEMY
	enemy_nexus.unit_name = "Heart of Dusk"
	enemy_nexus.color = Color.CRIMSON
	enemy_nexus.max_hp = 4000
	enemy_nexus.hp = 4000
	enemy_nexus.size = 68
	enemy_nexus.position = Vector2(2270, 320)
	unit_layer.add_child(enemy_nexus)
	
	# Spawn some creeps
	spawn_creep_wave()

func spawn_creep_wave() -> void:
	var lane_path: Array[Vector2] = [
		Vector2(330, 1180),
		Vector2(640, 1120),
		Vector2(900, 1020),
		Vector2(1120, 880),
		Vector2(1300, 750),
		Vector2(1480, 620),
		Vector2(1700, 480),
		Vector2(1960, 380),
		Vector2(2270, 320)
	]
	
	# Ally creeps
	for i in range(3):
		var creep = preload("res://scenes/unit.tscn").instantiate()
		creep.unit_kind = Unit.UnitKind.CREEP
		creep.team = Unit.Team.ALLY
		creep.unit_name = "Minion"
		creep.color = Color.LIGHT_GREEN
		creep.max_hp = 200
		creep.hp = 200
		creep.damage = 15
		creep.attack_speed = 1.0
		creep.move_speed = 100
		creep.path = lane_path.duplicate()
		creep.position = Vector2(400 + i * 40, 1200)
		unit_layer.add_child(creep)
	
	# Enemy creeps
	for i in range(3):
		var creep = preload("res://scenes/unit.tscn").instantiate()
		creep.unit_kind = Unit.UnitKind.CREEP
		creep.team = Unit.Team.ENEMY
		creep.unit_name = "Minion"
		creep.color = Color.SALMON
		creep.max_hp = 200
		creep.hp = 200
		creep.damage = 15
		creep.attack_speed = 1.0
		creep.move_speed = 100
		var reversed_path = lane_path.duplicate()
		reversed_path.reverse()
		creep.path = reversed_path
		creep.position = Vector2(2200 - i * 40, 340)
		unit_layer.add_child(creep)

func get_global_mouse_position() -> Vector2:
	var viewport_pos = get_viewport().get_mouse_position()
	return camera.get_screen_transform().xform(viewport_pos)
