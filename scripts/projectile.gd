extends Area2D
class_name Projectile

var target: Unit = null
var damage: float = 10.0
var projectile_team: Unit.Team = Unit.Team.ALLY
var speed: float = 900.0
var color: Color = Color.WHITE

@onready var sprite: ColorRect = $ColorRect

func _ready() -> void:
	set_process(true)

func setup(target_unit: Unit, dmg: float, team: Unit.Team, col: Color) -> void:
	target = target_unit
	damage = dmg
	projectile_team = team
	color = col
	sprite.color = col
	
	var dir = (target.global_position - global_position).normalized()
	rotation = dir.angle()

func _process(delta: float) -> void:
	if not target or not target.is_alive:
		queue_free()
		return
	
	var dir = (target.global_position - global_position).normalized()
	global_position += dir * speed * delta
	rotation = dir.angle()
	
	if global_position.distance_to(target.global_position) < target.size:
		target.take_damage(damage, projectile_team)
		queue_free()
