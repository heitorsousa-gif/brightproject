extends Node2D
## Monta a cena de teste: chão isométrico, jogador, zumbis e HUD.

const MAP_SIZE := Vector2i(20, 20)
const ZOMBIE_CELLS := [Vector2(4, 15), Vector2(15, 4), Vector2(16, 16)]

var _hud: Label


func _ready() -> void:
	var ground := preload("res://scripts/iso_ground.gd").new()
	ground.size = MAP_SIZE
	add_child(ground)

	# Ordenação por Y: quem está mais embaixo na tela é desenhado na frente.
	var entities := Node2D.new()
	entities.y_sort_enabled = true
	add_child(entities)

	var player := preload("res://scripts/player.gd").new()
	player.map_size = MAP_SIZE
	player.position = Iso.grid_to_world(Vector2(10, 10))
	entities.add_child(player)

	var camera := Camera2D.new()
	camera.zoom = Vector2(2, 2)
	camera.position_smoothing_enabled = true
	player.add_child(camera)

	for cell in ZOMBIE_CELLS:
		var zombie := preload("res://scripts/zombie.gd").new()
		zombie.position = Iso.grid_to_world(cell)
		zombie.target = player
		entities.add_child(zombie)

	var layer := CanvasLayer.new()
	add_child(layer)
	_hud = Label.new()
	_hud.position = Vector2(12, 8)
	layer.add_child(_hud)
	player.health_changed.connect(_on_health_changed)
	player.died.connect(_on_player_died)
	_on_health_changed(player.health)


func _on_health_changed(value: int) -> void:
	_hud.text = "Vida: %d   |   Setas: andar   Espaço/J: atacar" % value


func _on_player_died() -> void:
	_hud.text = "Você foi mordido. Recomeçando..."
	await get_tree().create_timer(1.5).timeout
	get_tree().reload_current_scene()
