package br.com.brightbee.meumod;

import java.util.function.Function;

import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;

public final class ModBlocks {
	// Bloco que emite luz no nível máximo, com som de ametista
	public static final Block BLOCO_BRILHANTE = register("bloco_brilhante", Block::new,
			BlockBehaviour.Properties.of()
					.strength(1.5f)
					.lightLevel(state -> 15)
					.sound(SoundType.AMETHYST)
					.requiresCorrectToolForDrops());

	private ModBlocks() {
	}

	/** Registra o bloco e também o item que o representa no inventário. */
	private static Block register(String name, Function<BlockBehaviour.Properties, Block> factory,
			BlockBehaviour.Properties properties) {
		ResourceKey<Block> blockKey = ResourceKey.create(Registries.BLOCK, MeuMod.id(name));
		Block block = Registry.register(BuiltInRegistries.BLOCK, blockKey, factory.apply(properties.setId(blockKey)));

		ResourceKey<Item> itemKey = ResourceKey.create(Registries.ITEM, MeuMod.id(name));
		Registry.register(BuiltInRegistries.ITEM, itemKey,
				new BlockItem(block, new Item.Properties().setId(itemKey).useBlockDescriptionPrefix()));
		return block;
	}

	static void init() {
		// Carrega a classe, o que executa os registros acima
	}
}
