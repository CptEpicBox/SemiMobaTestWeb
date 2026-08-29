extends Node2D

var lifetime: float = 1.0
var color: Color = Color.WHITE
var speed: float = 200.0

@onready var sprite: ColorRect = $ColorRect

func _ready() -> void:
	set_process(true)
	sprite.color = color

func _process(delta: float) -> void:
	lifetime -= delta
	
	# Move particle outward
	position += Vector2.RIGHT.rotated(rotation) * speed * delta
	
	if lifetime <= 0:
		queue_free()
