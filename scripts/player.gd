extends CharacterBody2D
## Jogador: anda em 8 direções e ataca os zumbis por perto.

signal health_changed(value: int)
signal died

const SPEED := 140.0
const ATTACK_RANGE := 48.0
const ATTACK_DAMAGE := 1
const ATTACK_COOLDOWN := 0.4

var health := 5
var map_size := Vector2i(20, 20)
var _cooldown := 0.0
var _flash := 0.0


func _ready() -> void:
	var shape := CollisionShape2D.new()
	shape.shape = CircleShape2D.new()
	shape.shape.radius = 8.0
	add_child(shape)


func _physics_process(delta: float) -> void:
	_cooldown = maxf(_cooldown - delta, 0.0)
	_flash = maxf(_flash - delta, 0.0)
	var dir := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	# Achata o eixo vertical para acompanhar a perspectiva isométrica.
	velocity = Vector2(dir.x, dir.y * 0.5).normalized() * SPEED if dir != Vector2.ZERO else Vector2.ZERO
	move_and_slide()
	_clamp_to_map()
	if Input.is_action_just_pressed("attack") and _cooldown == 0.0:
		_attack()
	queue_redraw()


func _clamp_to_map() -> void:
	var cell := Iso.world_to_grid(position)
	cell.x = clampf(cell.x, 0.0, map_size.x - 1)
	cell.y = clampf(cell.y, 0.0, map_size.y - 1)
	position = Iso.grid_to_world(cell)


func _attack() -> void:
	_cooldown = ATTACK_COOLDOWN
	_flash = 0.1
	for zombie in get_tree().get_nodes_in_group("zombies"):
		if position.distance_to(zombie.position) <= ATTACK_RANGE:
			zombie.take_hit(ATTACK_DAMAGE, position)


func take_hit(amount: int) -> void:
	if health <= 0:
		return
	health -= amount
	health_changed.emit(health)
	if health <= 0:
		died.emit()


func _draw() -> void:
	draw_set_transform(Vector2.ZERO, 0.0, Vector2(1, 0.5))
	draw_circle(Vector2.ZERO, 10, Color(0, 0, 0, 0.35))
	if _flash > 0.0:
		draw_circle(Vector2.ZERO, ATTACK_RANGE, Color(1, 1, 1, 0.15))
	draw_set_transform(Vector2.ZERO)
	draw_rect(Rect2(-6, -26, 12, 24), Color(0.85, 0.2, 0.2))
	draw_circle(Vector2(0, -30), 6, Color(0.95, 0.8, 0.65))
