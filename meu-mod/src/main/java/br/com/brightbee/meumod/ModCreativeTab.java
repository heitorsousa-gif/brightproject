package br.com.brightbee.meumod;

import net.fabricmc.fabric.api.creativetab.v1.FabricCreativeModeTab;

import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.ItemStack;

/** Aba própria no inventário do modo criativo com todos os itens do mod. */
public final class ModCreativeTab {
	public static final ResourceKey<CreativeModeTab> KEY =
			ResourceKey.create(Registries.CREATIVE_MODE_TAB, MeuMod.id("principal"));

	private ModCreativeTab() {
	}

	static void init() {
		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, KEY, FabricCreativeModeTab.builder()
				.title(Component.translatable("itemGroup.meumod.principal"))
				.icon(() -> new ItemStack(ModItems.VARINHA_DO_TROVAO))
				.displayItems((parameters, output) -> {
					output.accept(ModItems.VARINHA_DO_TROVAO);
					output.accept(ModBlocks.BLOCO_BRILHANTE);
					output.accept(ModItems.SANDERO);
				})
				.build());
	}
}
