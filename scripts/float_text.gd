extends Node2D

var lifetime: float = 1.5
var text: String = "Text"
var color: Color = Color.WHITE
var font_size: int = 14
var velocity: Vector2 = Vector2(0, -30)

@onready var label: Label = $Label

func _ready() -> void:
	set_process(true)
	label.text = text
	label.add_theme_font_size_override("font_size", font_size)
	label.modulate = color

func _process(delta: float) -> void:
	lifetime -= delta
	position += velocity * delta
	
	label.modulate.a = lifetime / 1.5
	
	if lifetime <= 0:
		queue_free()
