extends CanvasLayer

@onready var command_card: Panel = $CommandCard
@onready var unit_name_label: Label = $CommandCard/VBoxContainer/UnitName
@onready var health_bar: ProgressBar = $CommandCard/VBoxContainer/HealthBar
@onready var mana_bar: ProgressBar = $CommandCard/VBoxContainer/ManaBar
@onready var damage_label: Label = $CommandCard/VBoxContainer/DamageLabel
@onready var attack_speed_label: Label = $CommandCard/VBoxContainer/AttackSpeedLabel
@onready var armor_label: Label = $CommandCard/VBoxContainer/ArmorLabel
@onready var move_speed_label: Label = $CommandCard/VBoxContainer/MoveSpeedLabel
@onready var level_label: Label = $CommandCard/VBoxContainer/LevelLabel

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
	health_bar.get_node("Label").text = str(int(unit.hp)) + " / " + str(int(unit.max_hp))
	
	mana_bar.max_value = unit.max_mana
	mana_bar.value = unit.mana
	mana_bar.get_node("Label").text = str(int(unit.mana)) + " / " + str(int(unit.max_mana))
	
	damage_label.text = "Damage: " + str(int(unit.damage))
	attack_speed_label.text = "Attack Speed: " + str("%.2f" % unit.attack_speed)
	move_speed_label.text = "Move Speed: " + str(int(unit.move_speed))
	level_label.text = "Level: " + str(unit.level)
