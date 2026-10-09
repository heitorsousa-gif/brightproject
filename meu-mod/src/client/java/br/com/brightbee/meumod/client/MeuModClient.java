package br.com.brightbee.meumod.client;

import br.com.brightbee.meumod.MeuMod;

import net.fabricmc.api.ClientModInitializer;

/** Código que só roda no cliente: renderização, teclas, telas e HUD. */
public class MeuModClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		MeuMod.LOGGER.info("Parte cliente do Meu Mod carregada");
	}
}
