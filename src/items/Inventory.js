// Inventário com limites por item (como em TLOU, o limite força escolhas).
import { ITEMS, RECIPES } from './Items.js';

export class Inventory {
  constructor(events) {
    this.events = events;
    this.items = {};
    this.weapons = {
      cano: { owned: true, durability: 10, maxDurability: 10, upgraded: false },
      revolver: { owned: true, loaded: 3, capacity: 6 },
    };
    this.mask = { owned: true, filter: 0 }; // segundos de filtro restantes
  }

  count(id) { return this.items[id] || 0; }

  /** Adiciona até o limite. Retorna quantos couberam. */
  add(id, qty = 1) {
    const def = ITEMS[id];
    if (!def) return 0;
    const cur = this.count(id);
    const room = Math.max(0, def.max - cur);
    const n = Math.min(room, qty);
    if (n > 0) {
      this.items[id] = cur + n;
      this.events.emit('inventory', { id, qty: n });
    }
    return n;
  }

  remove(id, qty = 1) {
    const cur = this.count(id);
    if (cur < qty) return false;
    this.items[id] = cur - qty;
    if (this.items[id] === 0) delete this.items[id];
    this.events.emit('inventory', { id, qty: -qty });
    return true;
  }

  canCraft(recipe) {
    for (const [id, n] of Object.entries(recipe.cost)) if (this.count(id) < n) return false;
    if (recipe.result && this.count(recipe.result) >= ITEMS[recipe.result].max) return false;
    return true;
  }

  craft(recipeId) {
    const r = RECIPES.find((x) => x.id === recipeId);
    if (!r || !this.canCraft(r)) return false;
    for (const [id, n] of Object.entries(r.cost)) this.remove(id, n);
    if (r.result) this.add(r.result, 1);
    if (r.upgrade === 'cano') {
      const c = this.weapons.cano;
      c.upgraded = true;
      c.maxDurability = 16;
      c.durability = c.maxDurability;
      c.owned = true;
      this.events.emit('inventory', { id: 'cano', qty: 0 });
    }
    return true;
  }

  serialize() {
    return { items: this.items, weapons: this.weapons, mask: this.mask };
  }

  load(data) {
    if (!data) return;
    this.items = { ...data.items };
    this.weapons = JSON.parse(JSON.stringify(data.weapons));
    this.mask = { ...data.mask };
  }
}
