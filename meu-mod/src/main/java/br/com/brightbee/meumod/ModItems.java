package br.com.brightbee.meumod;

import java.util.function.Function;

import br.com.brightbee.meumod.item.SanderoItem;
import br.com.brightbee.meumod.item.VarinhaDoTrovaoItem;

import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Rarity;

public final class ModItems {
	public static final Item VARINHA_DO_TROVAO = register("varinha_do_trovao", VarinhaDoTrovaoItem::new,
			new Item.Properties().stacksTo(1).rarity(Rarity.EPIC));
	public static final Item SANDERO = register("sandero", SanderoItem::new,
			new Item.Properties().stacksTo(1).rarity(Rarity.RARE));

	private ModItems() {
	}

	private static Item register(String name, Function<Item.Properties, Item> factory, Item.Properties properties) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, MeuMod.id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, factory.apply(properties.setId(key)));
	}

	static void init() {
		// Carrega a classe, o que executa os registros acima
	}
}
