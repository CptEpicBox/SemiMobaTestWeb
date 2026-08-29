extends Node2D

var lifetime: float = 0.8

@onready var sprite: ColorRect = $ColorRect

func _ready() -> void:
	set_process(true)
	sprite.modulate.a = 0.7

func _process(delta: float) -> void:
	lifetime -= delta
	sprite.scale = Vector2.ONE * (lifetime / 0.8)
	sprite.modulate.a = lifetime / 0.8
	
	if lifetime <= 0:
		queue_free()
