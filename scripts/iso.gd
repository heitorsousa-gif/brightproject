class_name Iso
## Conversões entre a grade do mapa e a tela isométrica (tiles 64x32).

const TILE_W := 64.0
const TILE_H := 32.0


static func grid_to_world(cell: Vector2) -> Vector2:
	return Vector2((cell.x - cell.y) * TILE_W / 2.0, (cell.x + cell.y) * TILE_H / 2.0)


static func world_to_grid(pos: Vector2) -> Vector2:
	var a := pos.x / (TILE_W / 2.0)
	var b := pos.y / (TILE_H / 2.0)
	return Vector2((a + b) / 2.0, (b - a) / 2.0)
