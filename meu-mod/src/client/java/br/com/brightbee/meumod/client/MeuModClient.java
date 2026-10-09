package br.com.brightbee.meumod.client;

import br.com.brightbee.meumod.MeuMod;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.screen.v1.ScreenEvents;
import net.fabricmc.fabric.api.client.screen.v1.Screens;

import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.TitleScreen;
import net.minecraft.client.gui.screens.worldselection.CreateWorldScreen;
import net.minecraft.network.chat.Component;

/** Código que só roda no cliente: renderização, teclas, telas e HUD. */
public class MeuModClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		// Botão "Skin: NOME" no menu principal e na tela de criar mundo
		ScreenEvents.AFTER_INIT.register((client, screen, largura, altura) -> {
			int y;
			if (screen instanceof TitleScreen) {
				TereCraftInstalador.verificar(client.gameDirectory.toPath());
				y = altura / 4 + 48;
			} else if (screen instanceof CreateWorldScreen) {
				y = altura / 2 - 10;
			} else {
				return;
			}
			Button botao = Button.builder(Component.literal("Skin: " + Skins.atual().nome()),
					b -> client.setScreenAndShow(new SkinSelectScreen(screen)))
					.bounds(6, y, 98, 20).build();
			Screens.getWidgets(screen).add(botao);
		});
		MeuMod.LOGGER.info("Parte cliente do Meu Mod carregada");
	}
}
