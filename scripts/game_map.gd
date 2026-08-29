extends Node2D

@onready var ground: ColorRect = $Ground
@onready var lane_path: Line2D = $LanePath
@onready var river: Line2D = $River
@onready var rocks: Node2D = $Rocks
@onready var bushes: Node2D = $Bushes

const WORLD_WIDTH: float = 2600.0
const WORLD_HEIGHT: float = 1500.0

var lane_points: Array[Vector2] = [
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

func _ready() -> void:
	generate_map()

func generate_map() -> void:
	# Ground
	ground.size = Vector2(WORLD_WIDTH, WORLD_HEIGHT)
	ground.color = Color(0.043, 0.102, 0.125)
	
	# Lane path
	lane_path.points = lane_points
	lane_path.width = 120.0
	lane_path.default_color = Color(0.075, 0.173, 0.2)
	
	# River
	var river_points: Array[Vector2] = [
		Vector2(-80, 430),
		Vector2(1250, 640),
		Vector2(2700, 1130)
	]
	river.points = river_points
	river.width = 140.0
	river.default_color = Color(0.051, 0.153, 0.2)
	
	# Generate rocks
	generate_rocks()
	
	# Generate bushes
	generate_bushes()

func generate_rocks() -> void:
	var rng = RandomNumberGenerator.new()
	rng.seed = 1337
	
	var rock_positions: Array[Vector2] = []
	while rock_positions.size() < 26:
		var r = 30.0 + rng.randf() * 42.0
		var x = 90.0 + rng.randf() * (WORLD_WIDTH - 180.0)
		var y = 90.0 + rng.randf() * (WORLD_HEIGHT - 180.0)
		
		# Keep clear of lane
		if dist_to_lane(x, y) < 165:
			continue
		
		# Keep clear of bases
		if Vector2(x, y).distance_to(Vector2(330, 1180)) < 330:
			continue
		if Vector2(x, y).distance_to(Vector2(2270, 320)) < 330:
			continue
		
		# Check distance to other rocks
		var too_close = false
		for pos in rock_positions:
			if Vector2(x, y).distance_to(pos) < r + 26:
				too_close = true
				break
		
		if not too_close:
			rock_positions.append(Vector2(x, y))
			create_rock(x, y, r, rng)

func dist_to_lane(x: float, y: float) -> float:
	var best = INF
	for i in range(lane_points.size() - 1):
		var a = lane_points[i]
		var b = lane_points[i + 1]
		var dx = b.x - a.x
		var dy = b.y - a.y
		var len2 = dx * dx + dy * dy
		var t = ((x - a.x) * dx + (y - a.y) * dy) / len2
		t = clamp(t, 0.0, 1.0)
		var px = a.x + dx * t
		var py = a.y + dy * t
		var d = Vector2(x, y).distance_to(Vector2(px, py))
		if d < best:
			best = d
	return best

func create_rock(x: float, y: float, r: float, rng: RandomNumberGenerator) -> void:
	var rock = ColorRect.new()
	rock.position = Vector2(x - r, y - r * 0.5)
	rock.size = Vector2(r * 2, r)
	rock.color = Color(0.141, 0.204, 0.247)
	rocks.add_child(rock)

func generate_bushes() -> void:
	var rng = RandomNumberGenerator.new()
	rng.seed = 777
	
	var bush_spots: Array[Vector2] = [
		Vector2(620, 945),
		Vector2(1010, 745),
		Vector2(1300, 545),
		Vector2(1590, 705),
		Vector2(1900, 545)
	]
	
	for spot in bush_spots:
		var off = 120.0 + rng.randf() * 40.0
		var side = 1.0 if rng.randf() > 0.5 else -1.0
		create_bush(spot.x + side * off * 0.55, spot.y + side * off, 84.0 + rng.randf() * 26.0)

func create_bush(x: float, y: float, r: float) -> void:
	var bush = ColorRect.new()
	bush.position = Vector2(x - r, y - r)
	bush.size = Vector2(r * 2, r * 2)
	bush.color = Color(0.039, 0.169, 0.129, 0.55)
	bushes.add_child(bush)
