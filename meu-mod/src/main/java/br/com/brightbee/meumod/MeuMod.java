package br.com.brightbee.meumod;

import net.fabricmc.api.ModInitializer;

import net.minecraft.resources.Identifier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class MeuMod implements ModInitializer {
	public static final String MOD_ID = "meumod";

	// Mensagens aparecem no console do "python dev.py testar" e em run/logs/latest.log
	public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

	@Override
	public void onInitialize() {
		ModBlocks.init();
		ModEntities.init();
		ModItems.init();
		ModCreativeTab.init();
		ModCommands.init();

		LOGGER.info("Meu Mod carregado!");
	}

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(MOD_ID, path);
	}
}
