extends Node2D
## Desenha o chão isométrico com losangos. Placeholder até termos tiles de verdade.

var size := Vector2i(20, 20)


func _draw() -> void:
	var hw := Iso.TILE_W / 2.0
	var hh := Iso.TILE_H / 2.0
	for x in size.x:
		for y in size.y:
			var c := Iso.grid_to_world(Vector2(x, y))
			var points := PackedVector2Array([
				c + Vector2(0, -hh), c + Vector2(hw, 0), c + Vector2(0, hh), c + Vector2(-hw, 0),
			])
			var shade := 0.22 if (x + y) % 2 == 0 else 0.26
			draw_colored_polygon(points, Color(shade, shade + 0.06, shade - 0.04))
			draw_polyline(points + PackedVector2Array([points[0]]), Color(0, 0, 0, 0.25), 1.0)
