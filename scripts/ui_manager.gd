extends CanvasLayer

@onready var command_card: Panel = $CommandCard
@onready var unit_name_label: Label = $CommandCard/MarginContainer/VBoxContainer/UnitName
@onready var health_bar: ProgressBar = $CommandCard/MarginContainer/VBoxContainer/HealthBar
@onready var mana_bar: ProgressBar = $CommandCard/MarginContainer/VBoxContainer/ManaBar
@onready var damage_label: Label = $CommandCard/MarginContainer/VBoxContainer/DamageLabel
@onready var attack_speed_label: Label = $CommandCard/MarginContainer/VBoxContainer/AttackSpeedLabel
@onready var move_speed_label: Label = $CommandCard/MarginContainer/VBoxContainer/MoveSpeedLabel
@onready var level_label: Label = $CommandCard/MarginContainer/VBoxContainer/LevelLabel

var current_unit: Unit = null

func _ready() -> void:
	command_card.visible = false

func update_command_card(unit: Unit) -> void:
	if not unit:
		command_card.visible = false
		return
	
	current_unit = unit
	command_card.visible = true
	
	unit_name_label.text = unit.unit_name + " (Lv." + str(unit.level) + ")"
	
	health_bar.max_value = unit.max_hp
	health_bar.value = unit.hp
	
	mana_bar.max_value = unit.max_mana
	mana_bar.value = unit.mana
	
	damage_label.text = "Damage: " + str(int(unit.damage))
	attack_speed_label.text = "Attack Speed: " + str("%.2f" % unit.attack_speed)
	move_speed_label.text = "Move Speed: " + str(int(unit.move_speed))
	level_label.text = "Level: " + str(unit.level)
