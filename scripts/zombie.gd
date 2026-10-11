extends CharacterBody2D
## Zumbi: persegue o jogador quando ele chega perto e causa dano no contato.

const SPEED := 60.0
const SIGHT := 260.0
const TOUCH_RANGE := 18.0
const BITE_COOLDOWN := 1.0

var target: Node2D
var health := 3
var _bite_timer := 0.0
var _knockback := Vector2.ZERO


func _ready() -> void:
	add_to_group("zombies")
	var shape := CollisionShape2D.new()
	shape.shape = CircleShape2D.new()
	shape.shape.radius = 8.0
	add_child(shape)


func _physics_process(delta: float) -> void:
	_bite_timer = maxf(_bite_timer - delta, 0.0)
	velocity = _knockback
	_knockback = _knockback.move_toward(Vector2.ZERO, 600.0 * delta)
	if target and is_instance_valid(target):
		var to_target := target.position - position
		var dist := to_target.length()
		if dist < SIGHT and _knockback == Vector2.ZERO:
			velocity = to_target.normalized() * SPEED
		if dist < TOUCH_RANGE and _bite_timer == 0.0:
			_bite_timer = BITE_COOLDOWN
			target.take_hit(1)
	move_and_slide()


func take_hit(amount: int, from: Vector2) -> void:
	health -= amount
	_knockback = (position - from).normalized() * 260.0
	if health <= 0:
		queue_free()


func _draw() -> void:
	draw_set_transform(Vector2.ZERO, 0.0, Vector2(1, 0.5))
	draw_circle(Vector2.ZERO, 10, Color(0, 0, 0, 0.35))
	draw_set_transform(Vector2.ZERO)
	draw_rect(Rect2(-6, -26, 12, 24), Color(0.3, 0.45, 0.3))
	draw_circle(Vector2(0, -30), 6, Color(0.55, 0.7, 0.45))
